import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import ConnectGuard from "@/components/guards/ConnectGuard";
import SolanaConnectGuard from "@/components/guards/SolanaConnectGuard";
import SuiConnectGuard from "@/components/guards/SuiConnectGuard";
import type { ChainType } from "@/lib/types";
import type { ClaimSectionProps } from "./types";

/**
 * The claim transaction must be submitted by a wallet on the destination chain.
 * Reuse the same connect guards as the bridge form so a disconnected wallet
 * shows "Connect…" instead of a "Switch chain" button that cannot work.
 */
function DestinationWalletGuard({
  chainType,
  children,
}: {
  chainType?: ChainType;
  children: ReactNode;
}) {
  if (chainType === "sui") return <SuiConnectGuard>{children}</SuiConnectGuard>;
  if (chainType === "solana") {
    return <SolanaConnectGuard>{children}</SolanaConnectGuard>;
  }
  return <ConnectGuard>{children}</ConnectGuard>;
}

export function ClaimSection({
  automaticClaim,
  forwardingDelayed,
  onCheckForwarding,
  showClaimButton,
  amount,
  destinationLabel,
  destinationChainType,
  onDestinationChain,
  isClaiming,
  isCheckingMint,
  isSwitchingChain,
  onClaim,
  messageExpired,
  onReattest,
  isReattesting,
  isAwaitingReattestation,
  reattestTimedOut,
}: ClaimSectionProps) {
  if (automaticClaim) return (
    <div className="flex flex-col gap-2">
      <Button className="w-full" disabled={!forwardingDelayed} onClick={onCheckForwarding}>
        {forwardingDelayed ? "Check claim status" : "Claiming automatically…"}
      </Button>
      <p className="text-xs text-slate-400 text-center">{forwardingDelayed ? "Your transfer is sent. The claim is taking longer." : "No action needed. Circle will complete the claim."}</p>
    </div>
  );

  // Awaiting new attestation after auto re-request — show polling spinner
  if (isAwaitingReattestation) {
    return (
      <div className="flex flex-col gap-2">
        <Button
          className="w-full bg-amber-600/80 text-white cursor-default"
          disabled
        >
          <span className="flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Waiting for new attestation…
          </span>
        </Button>
        <p className="text-xs text-amber-600 text-center">
          Polling Circle every 15 s for a fresh attestation.
        </p>
      </div>
    );
  }

  // Re-attestation API call in-flight
  if (isReattesting) {
    return (
      <div className="flex flex-col gap-2">
        <Button
          className="w-full bg-amber-600/80 text-white cursor-default"
          disabled
        >
          <span className="flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Requesting new attestation…
          </span>
        </Button>
      </div>
    );
  }

  // Expired but auto-reattest hasn't kicked in yet (or failed) — manual fallback
  if (messageExpired && onReattest) {
    return (
      <div className="flex flex-col gap-2">
        <Button
          className="w-full bg-amber-600 hover:bg-amber-700 text-white"
          onClick={onReattest}
        >
          Attestation expired — request new attestation
        </Button>
        {reattestTimedOut && (
          <p className="text-xs text-amber-600 text-center">
            Automatic re-attestation timed out after 10 minutes. Retry manually.
          </p>
        )}
      </div>
    );
  }

  if (!showClaimButton) return null;

  return (
    <div className="flex flex-col gap-2">
      <DestinationWalletGuard chainType={destinationChainType}>
        <Button
          className="w-full bg-blue-600 hover:bg-blue-700 text-white"
          disabled={isSwitchingChain || isClaiming}
          onClick={onClaim}
        >
          {isClaiming ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Claiming...
            </span>
          ) : onDestinationChain ? (
            `Claim ${amount} USDC`
          ) : (
            `Switch chain to ${destinationLabel}`
          )}
        </Button>
      </DestinationWalletGuard>
      {isCheckingMint && (
        <p className="text-xs text-slate-500 text-center">
          Checking mint status...
        </p>
      )}
    </div>
  );
}
