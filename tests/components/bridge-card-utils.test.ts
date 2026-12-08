import { describe, expect, it } from "vitest";
import {
  buildChainOptions,
  getEstimateLabels,
  getTotalBridgeFee,
  getYouWillReceive,
  parseChainOptionValue,
} from "@/components/bridge-card/utils";
import { getAllSupportedChains } from "@/lib/metadata";
import type { BridgeEstimate } from "@/lib/cctp/types";

describe("chain option values", () => {
  it("lists Sui as a selectable chain in testnet mode", () => {
    const options = buildChainOptions({
      supportedEvmChains: [],
      allBridgeKitChains: getAllSupportedChains("testnet"),
    });

    const sui = options.find((option) => option.id === "Sui_Testnet");
    expect(sui).toMatchObject({ chainType: "sui", label: "Sui Testnet" });
  });

  it("parses EVM, Solana and Sui select values", () => {
    expect(parseChainOptionValue("8453")).toBe(8453);
    expect(parseChainOptionValue("Solana_Devnet")).toBe("Solana_Devnet");
    expect(parseChainOptionValue("Sui_Testnet")).toBe("Sui_Testnet");
    expect(parseChainOptionValue("Sui")).toBe("Sui");
    expect(parseChainOptionValue("not-a-chain")).toBeNull();
  });
});

describe("bridge-card estimate fee labels", () => {
  const estimate: BridgeEstimate = {
    fees: [
      { amount: "0.000100", type: "provider" as const },
      { amount: "0.000400", type: "kit" as const },
    ],
    gasFees: [],
    receivedAmount: "0.999500",
    sourceAmount: "1.000000",
    estimatedTime: "~20 seconds",
    speed: "fast" as const,
    sourceDomain: 0,
    destinationDomain: 6,
  };

  it("subtracts both provider and app fees from destination receive amount", () => {
    expect(getTotalBridgeFee(estimate)).toBe(0.0005);
    expect(
      getYouWillReceive({
        amount: { str: "1", bigInt: 1_000_000n },
        feeTotal: getTotalBridgeFee(estimate),
      })
    ).toBe("0.999500 USDC");
  });

  it("collapses app fee and provider fee into one generic fee label", () => {
    const labels = getEstimateLabels({
      speed: "fast",
      estimate,
      isEstimating: false,
      amountIsValid: true,
      chainSelectionValid: true,
      hasAmountInput: true,
      amount: { str: "1", bigInt: 1_000_000n },
      activeSourceChainId: null,
      transferSpeedLabel: "~20 seconds",
    });

    expect(labels.feeLabel).toBe("0.000500 USDC");
    expect(labels.receiveLabel).toBe("0.999500 USDC");
  });
  it("bundles app fees with the authorized Circle cap and labels the receive floor", () => {
    const labels = getEstimateLabels({
      speed: "fast", estimate: { ...estimate, forwardingMaxFee: "72000" },
      isEstimating: false, amountIsValid: true, chainSelectionValid: true, hasAmountInput: true,
      amount: { str: "1", bigInt: 1_000_000n }, activeSourceChainId: null, transferSpeedLabel: "~20 seconds",
    });
    expect(labels.feeLabel).toBe("Up to 0.072400 USDC");
    expect(labels.receiveLabel).toBe("At least 0.927600 USDC");
  });

});
