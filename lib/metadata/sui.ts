/**
 * Static Sui chain metadata.
 *
 * Bridge Kit does not ship a Sui provider, so Sui cannot be discovered through
 * `kit.getSupportedChains()`. These entries are merged into the generated
 * metadata at runtime in `lib/metadata/index.ts` so `metadata:refresh` cannot
 * erase them.
 *
 * Canonical CCTP package/state object IDs live in `lib/cctp/sui/config.ts`.
 */

import type { SuiChainMetadata } from "@/lib/metadata/types";

export const SUI_MAINNET_USDC_TYPE =
  "0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC";

export const SUI_TESTNET_USDC_TYPE =
  "0xa1ec7fc00a6f40db9693ad1415d0c193ad3906494428cf252621037bd7117e29::usdc::USDC";

export const SUI_CHAINS: SuiChainMetadata[] = [
  {
    type: "sui",
    chain: "Sui",
    name: "Sui",
    isTestnet: false,
    explorerUrl: "https://suiscan.xyz/mainnet/tx/{hash}",
    usdcAddress: SUI_MAINNET_USDC_TYPE,
    nativeCurrency: {
      name: "Sui",
      symbol: "SUI",
      decimals: 9,
    },
    rpcEndpoints: ["https://fullnode.mainnet.sui.io:443"],
    cctp: {
      domain: 8,
      // Sui uses Move packages rather than EVM contracts. `type: "move"` is
      // informational; the app resolves package IDs from lib/cctp/sui/config.ts.
      contracts: {
        v2: {
          type: "move",
          confirmations: 1,
        },
      },
      forwarderSupported: {
        source: false,
        destination: false,
      },
    },
  },
  {
    type: "sui",
    chain: "Sui_Testnet",
    name: "Sui Testnet",
    isTestnet: true,
    explorerUrl: "https://suiscan.xyz/testnet/tx/{hash}",
    usdcAddress: SUI_TESTNET_USDC_TYPE,
    nativeCurrency: {
      name: "Sui",
      symbol: "SUI",
      decimals: 9,
    },
    rpcEndpoints: ["https://fullnode.testnet.sui.io:443"],
    cctp: {
      domain: 8,
      contracts: {
        v2: {
          type: "move",
          confirmations: 1,
        },
      },
      forwarderSupported: {
        source: false,
        destination: false,
      },
    },
  },
];
