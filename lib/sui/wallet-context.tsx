"use client";

import { createContext, useContext } from "react";
import type { SuiGrpcClient } from "@mysten/sui/grpc";
import type { Transaction } from "@mysten/sui/transactions";

/**
 * Minimal Sui wallet surface consumed by the bridge library.
 *
 * Core CCTP code intentionally depends on this context rather than on
 * `@mysten/dapp-kit` hooks directly so unit tests and non-Sui routes can run
 * without a Sui provider. `components/sui-provider.tsx` supplies the real
 * implementation from dapp-kit.
 */
export interface SuiWalletState {
  /** True once the dapp-kit provider has mounted. */
  ready: boolean;
  connected: boolean;
  address?: string;
  client: SuiGrpcClient | null;
  signAndExecute: (transaction: Transaction) => Promise<{ digest: string }>;
  disconnect: () => Promise<void>;
}

const unavailable = async (): Promise<never> => {
  throw new Error("Sui wallet is not available. Connect a Sui wallet first.");
};

export const DEFAULT_SUI_WALLET_STATE: SuiWalletState = {
  ready: false,
  connected: false,
  address: undefined,
  client: null,
  signAndExecute: unavailable,
  disconnect: unavailable,
};

export const SuiWalletStateContext = createContext<SuiWalletState>(
  DEFAULT_SUI_WALLET_STATE
);

export function useSuiWalletState(): SuiWalletState {
  return useContext(SuiWalletStateContext);
}
