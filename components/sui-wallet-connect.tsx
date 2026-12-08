"use client";

import { ConnectModal } from "@mysten/dapp-kit";
import { Button } from "@/components/ui/button";
import { TokenIcon } from "@web3icons/react/dynamic";
import { useSuiWalletState } from "@/lib/sui/wallet-context";

/**
 * Sui wallet connection button. Uses dapp-kit's ConnectModal for wallet
 * discovery while keeping the app's existing button styling.
 */
export function SuiWalletConnect({ navbar = false }: { navbar?: boolean }) {
  const { connected, address, disconnect } = useSuiWalletState();

  const className = navbar
    ? "h-[42px] rounded-lg border-border bg-card px-4 text-sm font-normal text-foreground hover:bg-secondary"
    : "bg-sky-800/50 border-sky-600/50 text-white hover:bg-sky-700/50 hover:border-sky-500/50";

  if (!connected || !address) {
    return (
      <ConnectModal
        trigger={
          <Button variant="outline" className={className}>
            {!navbar && (
              <TokenIcon symbol="SUI" variant="mono" className="h-5 w-5 mr-2" />
            )}
            {navbar ? "Connect Sui" : "Connect"}
          </Button>
        }
      />
    );
  }

  const displayAddress = `${address.slice(0, 6)}...${address.slice(-4)}`;

  return (
    <Button
      onClick={() => void disconnect()}
      variant="outline"
      className={className}
      title={address}
    >
      {!navbar && (
        <TokenIcon symbol="SUI" variant="mono" className="h-5 w-5 mr-2" />
      )}
      {displayAddress}
    </Button>
  );
}
