/**
 * Sui CCTP v2 burn transaction builder.
 *
 * Sui burns are composed in a single programmable transaction block:
 *   1. `0x2::coin::redeem_funds` (address balance) or split from Coin objects
 *   2. `deposit_for_burn::deposit_for_burn`
 *   3. `handler::burn`
 *   4. `deposit_for_burn::complete_burn`
 *
 * Reference: https://developers.circle.com/cctp/quickstarts/transfer-usdc-sui-arc
 */

import { Transaction } from "@mysten/sui/transactions";
import type { ChainId, TransferSpeed } from "../types";
import {
  type SuiCctpConfig,
  SUI_CLOCK_OBJECT_ID,
  SUI_DENY_LIST_OBJECT_ID,
} from "./config";
import { formatMintRecipientHex, getCctpDomain } from "../shared";

/** A USDC coin object owned by the sender. */
export interface SuiCoinObject {
  coinObjectId: string;
  balance: bigint;
}

export interface SuiBurnParams {
  /** Amount to burn in USDC atomic units (6 decimals). */
  amount: bigint;
  destinationChainId: ChainId;
  /** Raw recipient address on the destination chain. */
  mintRecipient: string;
  config: SuiCctpConfig;
  /**
   * USDC coin objects owned by the sender. Pass an empty array when the funds
   * are held as a SIP-58 address balance instead of discrete coins.
   */
  coins: SuiCoinObject[];
  transferSpeed: TransferSpeed;
  maxFee: bigint;
  hookData?: Uint8Array;
}

/** CCTP v2 finality thresholds (protocol constants). */
export const SUI_FINALITY_THRESHOLDS = {
  fast: 1000,
  standard: 2000,
} as const;

/**
 * CCTP domain of the chain a Sui burn targets. Never use the Sui config domain
 * here: that is the source domain (8) and makes the Move call abort looking up
 * a remote TokenMessenger for Sui.
 */
export function getSuiBurnDestinationDomain(
  destinationChainId: ChainId
): number {
  return getCctpDomain(destinationChainId);
}

export function getSuiFinalityThreshold(speed: TransferSpeed): number {
  // Circle does not offer Fast Transfer on Sui as a source today. Standard is
  // the only meaningful route; Fast still maps to 1000 for completeness.
  return speed === "fast"
    ? SUI_FINALITY_THRESHOLDS.fast
    : SUI_FINALITY_THRESHOLDS.standard;
}

/**
 * Build (but do not sign or submit) a Sui CCTP v2 `depositForBurn` transaction.
 */
export function buildSuiBurnTransaction(params: SuiBurnParams): Transaction {
  const {
    amount,
    destinationChainId,
    mintRecipient,
    config,
    coins,
    transferSpeed,
    maxFee,
    hookData,
  } = params;

  if (amount <= 0n) {
    throw new Error("Burn amount must be positive");
  }
  if (maxFee < 0n) {
    throw new Error("Max fee cannot be negative");
  }
  if (maxFee >= amount) {
    throw new Error("Max fee must be less than burn amount");
  }

  const tx = new Transaction();
  // `config.domain` is Sui's own domain (8). The burn must target the
  // destination chain's CCTP domain (e.g. 0 for Ethereum Sepolia).
  const destinationDomain = getSuiBurnDestinationDomain(destinationChainId);
  const mintRecipientBytes32 = formatMintRecipientHex(
    mintRecipient,
    destinationChainId
  );

  const coinTotal = coins.reduce((total, coin) => total + coin.balance, 0n);

  let burnCoin;
  if (coinTotal >= amount) {
    // Use owned Coin<USDC> objects.
    const [primary, ...rest] = coins;
    if (rest.length > 0) {
      tx.mergeCoins(
        tx.object(primary.coinObjectId),
        rest.map((coin) => tx.object(coin.coinObjectId))
      );
    }
    [burnCoin] = tx.splitCoins(tx.object(primary.coinObjectId), [amount]);
  } else {
    // Fall back to the SIP-58 address balance.
    const [redeemedCoin] = tx.moveCall({
      target: "0x2::coin::redeem_funds",
      typeArguments: [config.usdcCoinType],
      arguments: [
        // `withdrawal` is part of the SIP-58 address-balance API.
        tx.withdrawal({ amount, type: config.usdcCoinType }),
      ],
    });
    burnCoin = redeemedCoin;
  }

  const [burnReceipt, returnedCoin] = tx.moveCall({
    target: `${config.packages.tokenMessengerMinter}::deposit_for_burn::deposit_for_burn`,
    typeArguments: [config.usdcCoinType],
    arguments: [
      burnCoin,
      tx.pure.u32(destinationDomain),
      tx.pure.address(mintRecipientBytes32),
      tx.pure.address("0x0"),
      tx.pure.u256(maxFee),
      tx.pure.u32(getSuiFinalityThreshold(transferSpeed)),
      tx.pure.vector("u8", Array.from(hookData ?? [])),
      tx.object(config.state.tokenMessengerMinter),
    ],
  });

  const [completeBurnTicket] = tx.moveCall({
    target: `${config.packages.stablecoinHandler}::handler::burn`,
    arguments: [
      tx.object(config.state.stablecoinHandler),
      burnReceipt,
      returnedCoin,
      tx.object(SUI_DENY_LIST_OBJECT_ID),
      tx.object(config.state.usdcTreasury),
    ],
  });

  tx.moveCall({
    target: `${config.packages.tokenMessengerMinter}::deposit_for_burn::complete_burn`,
    typeArguments: [
      config.usdcCoinType,
      `${config.packages.stablecoinHandler}::handler::Auth`,
    ],
    arguments: [
      completeBurnTicket,
      tx.object(config.state.tokenMessengerMinter),
      tx.object(config.state.messageTransmitter),
    ],
  });

  return tx;
}

/**
 * Build the Sui mint (receive message) transaction:
 *   1. `receive_message::receive_message`
 *   2. `handle_receive_message::prepare_mint`
 *   3. `handler::mint`
 *   4. `handle_receive_message::complete_mint`
 */
export function buildSuiReceiveTransaction(params: {
  message: string;
  attestation: string;
  config: SuiCctpConfig;
}): Transaction {
  const { message, attestation, config } = params;
  const messageBytes = hexToBytes(message);
  const attestationBytes = hexToBytes(attestation);

  const tx = new Transaction();

  const [receipt] = tx.moveCall({
    target: `${config.packages.messageTransmitter}::receive_message::receive_message`,
    arguments: [
      tx.pure.vector("u8", Array.from(messageBytes)),
      tx.pure.vector("u8", Array.from(attestationBytes)),
      tx.object(config.state.messageTransmitter),
    ],
  });

  const [mintReceipt] = tx.moveCall({
    target: `${config.packages.tokenMessengerMinter}::handle_receive_message::prepare_mint`,
    typeArguments: [config.usdcCoinType],
    arguments: [
      receipt,
      tx.object(config.state.tokenMessengerMinter),
      tx.object(SUI_CLOCK_OBJECT_ID),
    ],
  });

  const [completeMintTicket] = tx.moveCall({
    target: `${config.packages.stablecoinHandler}::handler::mint`,
    arguments: [
      tx.object(config.state.stablecoinHandler),
      mintReceipt,
      tx.object(config.state.tokenMessengerMinter),
      tx.object(config.state.usdcTreasury),
      tx.object(SUI_DENY_LIST_OBJECT_ID),
    ],
  });

  tx.moveCall({
    target: `${config.packages.tokenMessengerMinter}::handle_receive_message::complete_mint`,
    typeArguments: [
      config.usdcCoinType,
      `${config.packages.stablecoinHandler}::handler::Auth`,
    ],
    arguments: [
      completeMintTicket,
      tx.object(config.state.tokenMessengerMinter),
      tx.object(config.state.messageTransmitter),
    ],
  });

  return tx;
}

function hexToBytes(value: string): Uint8Array {
  const normalized = value.startsWith("0x") ? value.slice(2) : value;
  if (normalized.length % 2 !== 0) {
    throw new Error("Invalid hex string: odd length");
  }
  const bytes = new Uint8Array(normalized.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(normalized.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}
