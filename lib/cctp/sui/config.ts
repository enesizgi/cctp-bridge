/**
 * Sui CCTP v2 deployment configuration.
 *
 * Source: https://developers.circle.com/cctp/references/sui-packages
 * Sui is CCTP domain 8. Unlike EVM chains, Sui has no TokenMessenger /
 * MessageTransmitter contracts; burn and mint are composed from Move packages
 * inside a single programmable transaction block (PTB).
 */

import type { BridgeEnvironment } from "@/lib/metadata/types";
import {
  SUI_MAINNET_USDC_TYPE,
  SUI_TESTNET_USDC_TYPE,
} from "@/lib/metadata/sui";

/** CCTP domain for Sui on both mainnet and testnet. */
export const SUI_CCTP_DOMAIN = 8;

/** Sui system objects used by the CCTP PTBs. */
export const SUI_CLOCK_OBJECT_ID = "0x6";
export const SUI_DENY_LIST_OBJECT_ID = "0x403";

export interface SuiCctpPackageIds {
  messageTransmitter: string;
  tokenMessengerMinter: string;
  stablecoinHandler: string;
  cctpExtensions: string;
}

export interface SuiCctpStateIds {
  messageTransmitter: string;
  tokenMessengerMinter: string;
  stablecoinHandler: string;
  usdcTreasury: string;
}

export interface SuiCctpConfig {
  domain: typeof SUI_CCTP_DOMAIN;
  usdcCoinType: string;
  packages: SuiCctpPackageIds;
  state: SuiCctpStateIds;
  rpcUrl: string;
}

export const SUI_CCTP_CONFIG: Record<BridgeEnvironment, SuiCctpConfig> = {
  mainnet: {
    domain: SUI_CCTP_DOMAIN,
    usdcCoinType: SUI_MAINNET_USDC_TYPE,
    packages: {
      messageTransmitter:
        "0x16bcfcfc465f96281663a344641c017de84529370e11aa3879d0dce43ad6db87",
      tokenMessengerMinter:
        "0xeb14978abfe93a37c5d5bf86a0623b923553a5f0e794daac7724f1e2fdbfb830",
      stablecoinHandler:
        "0x185ed207c4d64fc594882ab927f9f3c6ff957aad03df8a731ba64378faeeb2bf",
      cctpExtensions:
        "0x194c593691aed72b23b967cacad967a93c0b17ff98180d417e91ac503ce3597d",
    },
    state: {
      messageTransmitter:
        "0x0c067f7d325e5b60e3179712e7783534ba1556cbb3d359d8161497e37689230c",
      tokenMessengerMinter:
        "0x06fb166941cd7bc095edc019d054a753ec3f1e4c25f28f2ecc4a6cfa0a9b1167",
      stablecoinHandler:
        "0xa32de8a6dd0178fb05f662929d55cddb69a25c26bde4b83f89e36d17ead94c41",
      usdcTreasury:
        "0x57d6725e7a8b49a7b2a612f6bd66ab5f39fc95332ca48be421c3229d514a6de7",
    },
    rpcUrl: "https://fullnode.mainnet.sui.io:443",
  },
  testnet: {
    domain: SUI_CCTP_DOMAIN,
    usdcCoinType: SUI_TESTNET_USDC_TYPE,
    packages: {
      messageTransmitter:
        "0xe9678cd42a81886e18e21361088071f275105636a4d3751e1d7f255211f73bbe",
      tokenMessengerMinter:
        "0x267d3c0cb776eace2840f27e4d33da9c6d952f9749403f1fe6579f4962ed3c64",
      stablecoinHandler:
        "0xbe8479044396a45e07de2c7f14789c35b8338406eebc53b2527da56839a91561",
      cctpExtensions:
        "0x3cdb05f9a035c147410f5a9cfe2ccb741f4ab3cd59411e86714ce4b45e2c4d95",
    },
    state: {
      messageTransmitter:
        "0xfee3a2b47f9ef2de2405fc63d79194307945f8ea768815cfc46083bc20fbe6ed",
      tokenMessengerMinter:
        "0x72cb55cd14d01e6361386d6ea93eecda9fa1efc3c202b8dd69c1e4683e4c0ca0",
      stablecoinHandler:
        "0xfbd9c0517c4f0e1817445ee2be598806e3c392a465d7e3d773d1055f3f0eed32",
      usdcTreasury:
        "0x7170137d4a6431bf83351ac025baf462909bffe2877d87716374fb42b9629ebe",
    },
    rpcUrl: "https://fullnode.testnet.sui.io:443",
  },
};

export function getSuiCctpConfig(
  env: BridgeEnvironment
): SuiCctpConfig {
  return SUI_CCTP_CONFIG[env];
}
