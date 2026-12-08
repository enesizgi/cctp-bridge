import { describe, expect, it } from "vitest";
import {
  buildSuiBurnTransaction,
  buildSuiReceiveTransaction,
  getSuiBurnDestinationDomain,
  getSuiFinalityThreshold,
} from "@/lib/cctp/sui/burn";
import { SUI_CCTP_CONFIG } from "@/lib/cctp/sui/config";
import {
  formatSuiMintRecipient,
  isValidSuiAddress,
  normalizeSuiAddress,
} from "@/lib/cctp/sui/recipient";
import { formatMintRecipientHex, getCctpDomainSafe } from "@/lib/cctp/shared";

const SUI_ADDRESS =
  "0x00000000000000000000000000000000000000000000000000000000000000ab";
const EVM_ADDRESS = "0x5555555555555555555555555555555555555555";

const config = SUI_CCTP_CONFIG.testnet;

function targetList(transaction: ReturnType<typeof buildSuiBurnTransaction>): string[] {
  const data = transaction.getData();
  return data.commands.flatMap((command) =>
    "MoveCall" in command && command.MoveCall
      ? [command.MoveCall.function]
      : []
  );
}

describe("Sui CCTP config", () => {
  it("maps Sui to CCTP domain 8", () => {
    // The default bridge environment is testnet, so the testnet chain entry is
    // the one present unless NEXT_PUBLIC_BRIDGEKIT_ENV=mainnet.
    expect(getCctpDomainSafe("Sui_Testnet")).toBe(8);
  });

  it("uses standard finality unless fast is requested", () => {
    expect(getSuiFinalityThreshold("standard")).toBe(2000);
    expect(getSuiFinalityThreshold("fast")).toBe(1000);
  });

  it("targets the destination chain domain, not Sui's own domain", () => {
    expect(getSuiBurnDestinationDomain(11155111)).toBe(0); // Ethereum Sepolia
    expect(getSuiBurnDestinationDomain(84532)).toBe(6); // Base Sepolia
    expect(getSuiBurnDestinationDomain("Solana_Devnet")).toBe(5);
  });
});

describe("Sui address handling", () => {
  it("accepts full 32-byte Sui addresses only", () => {
    expect(isValidSuiAddress(SUI_ADDRESS)).toBe(true);
    expect(isValidSuiAddress("0x1234")).toBe(false);
    expect(isValidSuiAddress(EVM_ADDRESS)).toBe(false);
  });

  it("normalizes short-form addresses and preserves the 32-byte value", () => {
    expect(normalizeSuiAddress("0xab")).toBe(
      "0x00000000000000000000000000000000000000000000000000000000000000ab"
    );
    expect(formatSuiMintRecipient(SUI_ADDRESS)).toBe(SUI_ADDRESS);
  });

  it("uses Sui addresses verbatim for mintRecipient", () => {
    expect(formatMintRecipientHex(SUI_ADDRESS, "Sui")).toBe(SUI_ADDRESS);
  });

  it("left-pads EVM recipients when the destination is EVM", () => {
    expect(formatMintRecipientHex(EVM_ADDRESS, 8453)).toBe(
      "0x0000000000000000000000005555555555555555555555555555555555555555"
    );
  });
});

describe("Sui burn PTB", () => {
  it("builds deposit_for_burn from owned coins and completes the burn", () => {
    const transaction = buildSuiBurnTransaction({
      amount: 1_000_000n,
      destinationChainId: 84532,
      mintRecipient: EVM_ADDRESS,
      config,
      coins: [
        {
          coinObjectId:
            "0x00000000000000000000000000000000000000000000000000000000000000cd",
          balance: 2_000_000n,
        },
      ],
      transferSpeed: "standard",
      maxFee: 0n,
    });

    const functions = targetList(transaction);
    expect(functions).toContain("deposit_for_burn");
    expect(functions).toContain("burn");
    expect(functions).toContain("complete_burn");
    // Owned coins must not use the SIP-58 address-balance path.
    expect(functions).not.toContain("redeem_funds");
  });

  it("falls back to redeem_funds when no coin objects cover the amount", () => {
    const transaction = buildSuiBurnTransaction({
      amount: 1_000_000n,
      destinationChainId: 11155111,
      mintRecipient: EVM_ADDRESS,
      config,
      coins: [],
      transferSpeed: "standard",
      maxFee: 0n,
    });

    const functions = targetList(transaction);
    expect(functions).toContain("redeem_funds");
    expect(functions).toContain("deposit_for_burn");
  });

  it("rejects a max fee greater than or equal to the amount", () => {
    expect(() =>
      buildSuiBurnTransaction({
        amount: 1_000_000n,
        destinationChainId: 84532,
        mintRecipient: EVM_ADDRESS,
        config,
        coins: [],
        transferSpeed: "standard",
        maxFee: 1_000_000n,
      })
    ).toThrow(/Max fee must be less than burn amount/);
  });
});

describe("Sui receive PTB", () => {
  it("composes receive, prepare, mint and complete calls", () => {
    const transaction = buildSuiReceiveTransaction({
      message: "0x1234",
      attestation: "0xabcd",
      config,
    });

    const functions = targetList(transaction);
    expect(functions).toEqual([
      "receive_message",
      "prepare_mint",
      "mint",
      "complete_mint",
    ]);
  });
});
