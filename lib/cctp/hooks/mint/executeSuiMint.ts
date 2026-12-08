import { fetchAttestationUniversal, isCompleteAttestationData } from "@/lib/iris";
import { getExplorerTxUrlUniversal, BRIDGEKIT_ENV } from "@/lib/bridgeConfig";
import {
  extractDestinationDomainFromMessage,
  extractSourceDomainFromMessage,
} from "@/lib/simulation";
import { getCctpDomainSafe } from "../../shared";
import { updateStepsWithMint } from "../../steps";
import { buildSuiReceiveTransaction } from "../../sui/burn";
import { getSuiCctpConfig } from "../../sui/config";
import type {
  ChainId,
  MintParams,
  MintResult,
  SuiChainId,
  UniversalTxHash,
} from "../../types";
import {
  ALREADY_CLAIMED_TOAST_DESCRIPTION,
  ALREADY_CLAIMED_TOAST_TITLE,
  type ToastFn,
  type UpdateTransactionFn,
} from "./errors";
import type { SuiWalletState } from "@/lib/sui/wallet-context";

function looksAlreadyMinted(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("already") ||
    lower.includes("nonce") ||
    lower.includes("usednonce") ||
    lower.includes("ealreadyprocessed") ||
    lower.includes("abort code")
  );
}

function isUserRejected(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("user rejected") ||
    lower.includes("rejected the request") ||
    lower.includes("user cancelled") ||
    lower.includes("user canceled")
  );
}

export async function executeSuiMint(params: {
  burnTxHash: UniversalTxHash;
  sourceChainId: ChainId;
  destinationChainId: SuiChainId;
  targetAddress?: string;
  existingSteps?: MintParams["existingSteps"];
  suiWallet: SuiWalletState;
  updateTransaction: UpdateTransactionFn;
  toast: ToastFn;
}): Promise<MintResult> {
  const {
    burnTxHash,
    sourceChainId,
    destinationChainId,
    targetAddress,
    existingSteps,
    suiWallet,
    updateTransaction,
    toast,
  } = params;

  if (!suiWallet.connected || !suiWallet.address || !suiWallet.client) {
    return { success: false, error: "Sui wallet not connected. Please connect your wallet." };
  }

  const recipient = (targetAddress ?? suiWallet.address).trim();
  if (!recipient) {
    return {
      success: false,
      errorTitle: "Missing recipient wallet",
      error: "This transfer is missing its Sui recipient address.",
    };
  }

  let attestationNonce: string | undefined;

  try {
    toast({
      title: "Fetching attestation",
      description: "Retrieving Circle attestation for your transfer...",
    });

    const attestationData = await fetchAttestationUniversal(
      sourceChainId,
      burnTxHash,
      { forceRefresh: true }
    );

    if (!attestationData) {
      return {
        success: false,
        error:
          "Unable to retrieve the attestation from Circle. It may still be processing, or the request may have failed. Please retry shortly.",
      };
    }

    if (!isCompleteAttestationData(attestationData)) {
      if (attestationData.status !== "complete") {
        return {
          success: false,
          error: "Attestation not ready yet. Please wait a few more minutes.",
        };
      }
      return { success: false, error: "Attestation payload is incomplete. Please try again." };
    }

    attestationNonce = attestationData.nonce;

    const expectedSourceDomain = getCctpDomainSafe(sourceChainId);
    const expectedDestinationDomain = getCctpDomainSafe(destinationChainId);

    if (expectedSourceDomain === null) {
      return { success: false, error: `No CCTP domain found for source chain ${sourceChainId}.` };
    }
    if (expectedDestinationDomain === null) {
      return {
        success: false,
        error: `No CCTP domain found for destination chain ${destinationChainId}.`,
      };
    }

    try {
      const messageSourceDomain = extractSourceDomainFromMessage(attestationData.message);
      const messageDestinationDomain = extractDestinationDomainFromMessage(
        attestationData.message
      );

      if (messageSourceDomain !== expectedSourceDomain) {
        return {
          success: false,
          error: `Wrong source chain: this transfer originated from CCTP domain ${messageSourceDomain}, but source chain ${sourceChainId} has domain ${expectedSourceDomain}.`,
        };
      }
      if (messageDestinationDomain !== expectedDestinationDomain) {
        return {
          success: false,
          error: `Wrong destination chain: this transfer was burned for CCTP domain ${messageDestinationDomain}, but ${destinationChainId} has domain ${expectedDestinationDomain}.`,
        };
      }
    } catch (domainError) {
      console.warn("[useMint] Could not validate Sui CCTP domains:", domainError);
      return {
        success: false,
        error: "Unable to validate CCTP message domains. Please try again.",
      };
    }

    if (recipient !== suiWallet.address) {
      // The CCTP message fixes the mint recipient. Sanity-check that the
      // connected wallet matches the locked destination address.
      console.warn("[useMint] Claim signer differs from the recorded Sui recipient", {
        recipient,
        signer: suiWallet.address,
      });
    }

    const config = getSuiCctpConfig(BRIDGEKIT_ENV);
    const transaction = buildSuiReceiveTransaction({
      message: attestationData.message,
      attestation: attestationData.attestation,
      config,
    });

    toast({
      title: "Sign claim transaction",
      description: "Please approve the claim in your Sui wallet.",
    });

    const { digest } = await suiWallet.signAndExecute(transaction);
    if (!digest) {
      return { success: false, error: "Wallet did not return a Sui transaction digest" };
    }

    const updatedSteps = updateStepsWithMint(existingSteps, digest, false);
    const explorerUrl = getExplorerTxUrlUniversal(
      destinationChainId,
      digest,
      BRIDGEKIT_ENV
    );

    updateTransaction(burnTxHash, {
      claimHash: digest,
      status: "claimed",
      bridgeState: "success",
      completedAt: new Date(),
      steps: updatedSteps,
    });

    toast({
      title: "USDC Claimed!",
      description: explorerUrl
        ? "Your USDC mint transaction is submitted."
        : `Mint digest: ${digest.slice(0, 16)}...`,
    });

    return { success: true, mintTxHash: digest };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);

    if (isUserRejected(message)) {
      return { success: false, error: "Transaction cancelled by user" };
    }

    console.error("Sui mint failed:", {
      ecosystem: "sui",
      burnTxHash,
      timestamp: new Date().toISOString(),
      error,
    });

    if (looksAlreadyMinted(message)) {
      const updatedSteps = updateStepsWithMint(existingSteps, undefined, true);
      updateTransaction(burnTxHash, {
        status: "claimed",
        bridgeState: "success",
        completedAt: new Date(),
        steps: updatedSteps,
      });
      toast({
        title: ALREADY_CLAIMED_TOAST_TITLE,
        description: ALREADY_CLAIMED_TOAST_DESCRIPTION,
      });
      return { success: true, alreadyMinted: true };
    }

    return {
      success: false,
      error: message.slice(0, 300) || "Unable to complete the Sui mint",
      nonce: attestationNonce,
    };
  }
}
