import { SuiGrpcClient } from "@mysten/sui/grpc";
import { BRIDGEKIT_ENV } from "@/lib/bridgeConfig";

export type SuiNetwork = "mainnet" | "testnet";

export const SUI_NETWORK: SuiNetwork =
  BRIDGEKIT_ENV === "mainnet" ? "mainnet" : "testnet";

let browserClient: SuiGrpcClient | null = null;

/**
 * Sui public fullnodes have deprecated JSON-RPC and do not send CORS headers,
 * so the browser talks to this app's same-origin gRPC-Web proxy. The route
 * forwards to the fullnode configured in `lib/cctp/sui/config.ts`.
 */
export function getSuiClient(): SuiGrpcClient {
  browserClient ??= new SuiGrpcClient({
    network: SUI_NETWORK,
    baseUrl: `/api/sui-grpc/${SUI_NETWORK}`,
  });
  return browserClient;
}
