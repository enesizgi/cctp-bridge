"use client";

import { ConnectModal } from "@mysten/dapp-kit";
import React from "react";
import { Button } from "../ui/button";
import { useSuiWalletState } from "@/lib/sui/wallet-context";

interface SuiConnectGuardProps {
  children?: React.ReactNode;
  /** Custom message to show when not connected */
  message?: string;
}

/**
 * Guard component that shows children only when a Sui wallet is connected.
 * Otherwise shows a connect button.
 */
export default function SuiConnectGuard({
  children,
  message = "Connect Sui Wallet",
}: SuiConnectGuardProps) {
  const { connected } = useSuiWalletState();

  if (connected) {
    return <>{children}</>;
  }

  return (
    <ConnectModal
      trigger={
        <Button className="w-full bg-sky-600 hover:bg-sky-700 text-white font-medium py-3">
          {message}
        </Button>
      }
    />
  );
}
