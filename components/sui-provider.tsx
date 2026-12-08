"use client";

import { FC, ReactNode, useCallback, useMemo } from "react";
import {
  SuiClientProvider,
  WalletProvider,
  useCurrentAccount,
  useDisconnectWallet,
  useSignTransaction,
} from "@mysten/dapp-kit";
import type { SuiJsonRpcClient } from "@mysten/sui/jsonRpc";
import type { Transaction } from "@mysten/sui/transactions";
import { fromBase64 } from "@mysten/sui/utils";
import { getSuiClient, SUI_NETWORK } from "@/lib/sui/client";
import {
  SuiWalletStateContext,
  type SuiWalletState,
} from "@/lib/sui/wallet-context";

import "@mysten/dapp-kit/dist/index.css";

const networks = {
  mainnet: {
    url: `/api/sui-grpc/mainnet`,
    network: "mainnet" as const,
  },
  testnet: {
    url: `/api/sui-grpc/testnet`,
    network: "testnet" as const,
  },
};

/**
 * dapp-kit v1 only understands JSON-RPC clients, but Sui public fullnodes have
 * deprecated JSON-RPC. We hand it a gRPC client for transaction resolution and
 * execute signed bytes ourselves through the same client.
 */
const grpcClient = getSuiClient();

function SuiWalletBridge({ children }: { children: ReactNode }) {
  const account = useCurrentAccount();
  const { mutateAsync: signTransaction } = useSignTransaction();
  const { mutateAsync: disconnectWallet } = useDisconnectWallet();

  const signAndExecute = useCallback(
    async (transaction: Transaction): Promise<{ digest: string }> => {
      const { bytes, signature } = await signTransaction({ transaction });
      const result = await grpcClient.executeTransaction({
        transaction: fromBase64(bytes),
        signatures: [signature],
        include: { effects: true },
      });

      if (result.$kind === "FailedTransaction") {
        const failed = result.FailedTransaction;
        const detail =
          failed.status && !failed.status.success
            ? failed.status.error?.message ?? "Transaction failed"
            : "Transaction failed";
        throw Object.assign(new Error(detail), { digest: failed.digest });
      }

      return { digest: result.Transaction.digest };
    },
    [signTransaction]
  );

  const value = useMemo<SuiWalletState>(
    () => ({
      ready: true,
      connected: Boolean(account),
      address: account?.address,
      client: grpcClient,
      signAndExecute,
      disconnect: async () => {
        await disconnectWallet();
      },
    }),
    [account, signAndExecute, disconnectWallet]
  );

  return (
    <SuiWalletStateContext.Provider value={value}>
      {children}
    </SuiWalletStateContext.Provider>
  );
}

interface SuiProviderProps {
  children: ReactNode;
}

/**
 * Sui wallet + gRPC provider. The active network follows
 * NEXT_PUBLIC_BRIDGEKIT_ENV (mainnet -> Sui mainnet, testnet -> Sui testnet).
 */
export const SuiProvider: FC<SuiProviderProps> = ({ children }) => {
  return (
    <SuiClientProvider
      networks={networks}
      defaultNetwork={SUI_NETWORK}
      createClient={() => grpcClient as unknown as SuiJsonRpcClient}
    >
      <WalletProvider autoConnect>
        <SuiWalletBridge>{children}</SuiWalletBridge>
      </WalletProvider>
    </SuiClientProvider>
  );
};
