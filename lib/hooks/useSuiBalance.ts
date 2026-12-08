"use client";

import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { BRIDGEKIT_ENV } from "@/lib/bridgeConfig";
import { getSuiCctpConfig } from "@/lib/cctp/sui/config";
import { useSuiWalletState } from "@/lib/sui/wallet-context";

interface UseSuiBalanceOptions {
  /** Polling interval in ms (default: 30000) */
  refetchInterval?: number;
  /** Whether to enable the query (default: true) */
  enabled?: boolean;
}

interface SuiBalanceResult {
  /** Raw balance in USDC base units (6 decimals) */
  usdcBalance: bigint | undefined;
  /** Formatted balance string (e.g., "100.000000") */
  usdcFormatted: string | undefined;
  /** Native SUI balance in MIST */
  suiBalance: bigint | undefined;
  /** Formatted SUI balance */
  suiFormatted: string | undefined;
  /** Loading state */
  isLoading: boolean;
  /** Error state */
  error: Error | null;
  /** Refetch function */
  refetch: () => void;
  /** Connected Sui address */
  address: string | undefined;
  /** Whether a Sui wallet is connected */
  connected: boolean;
  /** Check if balance >= amount (in USDC base units) */
  hasSufficientBalance: (amount: bigint) => boolean;
}

/**
 * Hook for fetching Sui USDC and SUI balances for the connected wallet.
 * Sui has no Bridge Kit metadata, so the USDC coin type is resolved from the
 * local CCTP config.
 */
export const useSuiBalance = (
  options: UseSuiBalanceOptions = {}
): SuiBalanceResult => {
  const { refetchInterval = 30000, enabled = true } = options;
  const { address, connected, client } = useSuiWalletState();

  const config = getSuiCctpConfig(BRIDGEKIT_ENV);
  const usdcCoinType = config.usdcCoinType;
  const isReady = enabled && connected && Boolean(address) && Boolean(client);

  const {
    data: usdcData,
    isLoading: usdcLoading,
    error: usdcError,
    refetch: refetchUsdc,
  } = useQuery({
    queryKey: ["sui-usdc-balance", address, usdcCoinType],
    queryFn: async () => {
      if (!client || !address) return null;
      const result = await client.getBalance({
        owner: address,
        coinType: usdcCoinType,
      });
      const balance = BigInt(result.balance.balance);
      return {
        balance,
        formatted: (Number(balance) / 1_000_000).toFixed(6),
      };
    },
    enabled: isReady,
    refetchInterval,
    retry: false,
    staleTime: 15000,
    gcTime: 60000,
  });

  const {
    data: suiData,
    isLoading: suiLoading,
    error: suiError,
    refetch: refetchSui,
  } = useQuery({
    queryKey: ["sui-native-balance", address],
    queryFn: async () => {
      if (!client || !address) return null;
      const result = await client.getBalance({ owner: address });
      const balance = BigInt(result.balance.balance);
      return {
        balance,
        formatted: (Number(balance) / 1_000_000_000).toFixed(9),
      };
    },
    enabled: isReady,
    refetchInterval,
    retry: false,
    staleTime: 15000,
    gcTime: 60000,
  });

  const refetch = useCallback(() => {
    void refetchUsdc();
    void refetchSui();
  }, [refetchUsdc, refetchSui]);

  const hasSufficientBalance = useCallback(
    (amount: bigint) => (usdcData?.balance ? usdcData.balance >= amount : false),
    [usdcData?.balance]
  );

  return {
    usdcBalance: usdcData?.balance,
    usdcFormatted: usdcData?.formatted,
    suiBalance: suiData?.balance,
    suiFormatted: suiData?.formatted,
    isLoading: usdcLoading || suiLoading,
    error: (usdcError || suiError) as Error | null,
    refetch,
    address,
    connected,
    hasSufficientBalance,
  };
};
