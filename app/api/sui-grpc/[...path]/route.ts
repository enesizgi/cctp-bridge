import { NextResponse } from "next/server";
import { getSuiCctpConfig } from "@/lib/cctp/sui/config";

export const runtime = "nodejs";

const SUPPORTED_NETWORKS = new Set(["mainnet", "testnet"]);

const FORWARDED_REQUEST_HEADERS = [
  "content-type",
  "x-grpc-web",
  "grpc-timeout",
  "x-user-agent",
  "accept",
] as const;

const FORWARDED_RESPONSE_HEADERS = [
  "content-type",
  "grpc-status",
  "grpc-message",
  "x-grpc-web",
] as const;

/**
 * Same-origin gRPC-Web proxy for Sui.
 *
 * Sui's public fullnodes do not send CORS headers (and no longer serve
 * JSON-RPC), so the browser SDK must route through this app. The path keeps the
 * gRPC service/method suffix: /api/sui-grpc/<network>/<service>/<method>.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const [network, ...grpcPath] = path;

  if (!network || !SUPPORTED_NETWORKS.has(network) || grpcPath.length === 0) {
    return new NextResponse("Unsupported Sui gRPC request", { status: 404 });
  }

  const upstreamUrl = `${getSuiCctpConfig(network as "mainnet" | "testnet").rpcUrl}/${grpcPath.join("/")}`;

  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const body = await request.arrayBuffer();

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      method: "POST",
      headers,
      body,
      cache: "no-store",
    });
  } catch (error) {
    console.error("[sui-grpc] upstream request failed", error);
    return new NextResponse("Sui fullnode unavailable", { status: 502 });
  }

  const responseHeaders = new Headers();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}
