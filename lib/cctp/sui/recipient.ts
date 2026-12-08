/**
 * Sui address helpers for CCTP mint recipients.
 *
 * Sui addresses are 32 bytes, which makes them a natural fit for CCTP's
 * bytes32 `mintRecipient` field. Unlike EVM (left-pad 20 bytes) or Solana
 * (derive the USDC ATA), a Sui destination address is used verbatim.
 */

import type { SuiAddress } from "../types";

const SUI_ADDRESS_HEX_LENGTH = 64;

/** Check whether a string is a valid full-length Sui address. */
export function isValidSuiAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{64}$/.test(address);
}

/**
 * Normalize a Sui address to its canonical 0x-prefixed, 64-hex-character form.
 * Throws when the value is not a valid Sui address.
 */
export function normalizeSuiAddress(address: string): SuiAddress {
  const trimmed = address.trim().toLowerCase();
  const withoutPrefix = trimmed.startsWith("0x") ? trimmed.slice(2) : trimmed;

  if (!/^[0-9a-f]+$/.test(withoutPrefix) || withoutPrefix.length > SUI_ADDRESS_HEX_LENGTH) {
    throw new Error(`Invalid Sui address: ${address}`);
  }

  // Sui short-form addresses omit leading zeroes; pad them back for bytes32 use.
  const padded = withoutPrefix.padStart(SUI_ADDRESS_HEX_LENGTH, "0");
  return `0x${padded}` as SuiAddress;
}

/**
 * Format a Sui destination address as the 32-byte hex value expected by the
 * CCTP `mintRecipient` field.
 */
export function formatSuiMintRecipient(address: string): `0x${string}` {
  return normalizeSuiAddress(address);
}

/**
 * Convert an arbitrary destination address (EVM or Sui) into a 32-byte hex
 * value. Sui addresses are already 32 bytes; EVM addresses are left-padded.
 */
export function formatAddressAsBytes32(address: string): `0x${string}` {
  const clean = address.trim().toLowerCase().replace(/^0x/, "");
  if (!/^[0-9a-f]{40}$/.test(clean) && !/^[0-9a-f]{1,64}$/.test(clean)) {
    throw new Error(`Invalid address: ${address}`);
  }
  return `0x${clean.padStart(64, "0")}`;
}
