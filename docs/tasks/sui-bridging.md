# Sui Bridging Support Implementation

## Overview

Add bidirectional USDC bridging between Sui and the existing EVM/Solana chains
using Circle CCTP v2.

Sui is **CCTP domain 8**. Unlike EVM and Solana, Circle does not ship a Bridge Kit
provider for Sui, and there are no `TokenMessenger`/`MessageTransmitter`
contracts. Burn and mint are composed from Move packages inside a single
programmable transaction block (PTB).

Reference:
- https://developers.circle.com/cctp/references/sui-packages
- https://developers.circle.com/cctp/quickstarts/transfer-usdc-sui-arc
- https://github.com/circlefin/sui-cctp

## Constraints

| Capability | Sui |
|---|---|
| Standard Transfer as source | Yes |
| Fast Transfer as source | N/A |
| Forwarding / auto-claim to Sui | No |
| Upfront fees | No |
| Attestation lookup | `GET /v2/messages/8?transactionHash=<base58 digest>` |

Sui transaction digests are Base58 and **must not** carry a `0x` prefix.
USDC has 6 decimals on Sui.

## Architecture

Sui is a third ecosystem alongside EVM and Solana, not a Bridge Kit chain.

```
lib/metadata/sui.ts            Static Sui chain metadata (mainnet + testnet)
lib/cctp/sui/config.ts         CCTP v2 package/state object IDs per environment
lib/cctp/sui/recipient.ts      Address validation + bytes32 mintRecipient formatting
lib/cctp/sui/burn.ts           Burn + receive PTB builders
lib/cctp/hooks/mint/executeSuiMint.ts  Claim flow
lib/sui/wallet-context.tsx     Framework-agnostic wallet surface
components/sui-provider.tsx    dapp-kit providers -> wallet context
components/sui-wallet-connect.tsx
components/guards/SuiConnectGuard.tsx
```

### Data layer: gRPC, not JSON-RPC

Sui public fullnodes **deprecated JSON-RPC** (methods return `-32601: JSON-RPC on
public fullnodes has been deprecated`) and do not send CORS headers. dapp-kit
v1 is JSON-RPC-based, so it cannot talk to a public fullnode directly.

The integration therefore:

- creates one `SuiGrpcClient` (`lib/sui/client.ts`) pointing at the same-origin
  proxy `/api/sui-grpc/<network>`;
- proxies gRPC-Web requests to the fullnode in
  `app/api/sui-grpc/[...path]/route.ts` (the path keeps the `service/method`
  suffix);
- keeps dapp-kit for wallet discovery/connect UI but signs with
  `useSignTransaction`, then executes the returned bytes with
  `client.executeTransaction(...)`;
- resolves PTB object refs for `Transaction.toJSON` against the gRPC client.

### Why the wallet context

`@mysten/dapp-kit` hooks require its provider tree. Core CCTP code and unit tests
must run without it, so `lib/sui/wallet-context.tsx` exposes a safe default
(`connected: false`, `client: null`) and `components/sui-provider.tsx` fills it
from `useCurrentAccount`, `useSuiClient`, and `useSignAndExecuteTransaction`.
This mirrors how the Solana integration keeps the wallet-adapter out of the
pure CCTP helpers.

### Chain metadata

`scripts/generate-cctp-metadata.ts` drops anything that is not `evm` or
`solana`. Sui entries are therefore appended statically in
`lib/metadata/index.ts`, so `bun run metadata:refresh` cannot erase them.

### Burn PTB

1. `0x2::coin::redeem_funds` for a SIP-58 address balance, or
   `mergeCoins` + `splitCoins` for owned `Coin<USDC>` objects.
2. `TokenMessengerMinterV2::deposit_for_burn::deposit_for_burn`
3. `StablecoinHandler::handler::burn`
4. `TokenMessengerMinterV2::deposit_for_burn::complete_burn`

The builder uses owned coins when they cover the amount and otherwise falls back
to the address balance.

### Mint PTB

1. `MessageTransmitterV2::receive_message::receive_message`
2. `TokenMessengerMinterV2::handle_receive_message::prepare_mint`
3. `StablecoinHandler::handler::mint`
4. `TokenMessengerMinterV2::handle_receive_message::complete_mint`

CCTP mints a `Coin<USDC>` and `public_transfer`s it to the recipient. Folding it
into a SIP-58 address balance would require a second `0x2::coin::send_funds`
transaction; this integration intentionally leaves the USDC as a coin object.

## Changes by area

| Area | Change |
|---|---|
| `lib/types.ts`, `lib/cctp/types.ts` | `SuiChainId`, `ChainType: "sui"`, `isSuiChain`, `isSuiAddress`, `isValidSuiTxHash`, `isNonEvmChain` |
| `lib/metadata/*` | `SuiChainMetadata`, static mainnet/testnet entries, Sui resolvers |
| `lib/chainDefinition.ts` | Structural `ChainDefinition` for Sui (display/persistence only) |
| `lib/cctp/shared.ts` | Domain 8, Sui mintRecipient formatting, finality, Iris host, hash normalization |
| `lib/iris.ts`, `lib/contracts.ts`, `lib/bridgeRoute.ts` | Base58 digest handling and domain 8 routing |
| `lib/validation.ts` | Sui address validation (32-byte, short-form tolerated) |
| `lib/cctp/hooks/useBurn.ts` | Sui burn dispatch; Standard fee reservation is skipped |
| `lib/cctp/hooks/useMint.ts` | Sui destination dispatch |
| `lib/hooks/useClaimHandler.ts` | Sui claim branch |
| `lib/hooks/useBurnPolling.ts` | Sui digest confirmation via `getTransactionBlock` |
| `lib/hooks/useMintPolling.ts` | Sui treated as a non-EVM attestation poll; no EVM simulation |
| `lib/store/transactionStore.ts` | Sui chain extraction + Base58 hash normalization |
| `components/bridge-card*` | Chain options, balance, guards, recipient validation |
| `components/chain-icon.tsx` | SUI token icon |
| `components/bridge-shell-actions.tsx` | Sui wallet button |

## Testing

- Unit: `tests/lib/cctp/sui/burn.test.ts` covers domain resolution, address
  formatting, and both PTB builders.
- Manual testnet:
  1. Set `NEXT_PUBLIC_BRIDGEKIT_ENV=testnet`.
  2. `Sepolia → Sui Testnet`: burn on Sepolia, wait for Iris (`sourceDomain=0`),
     claim on Sui.
  3. `Sui Testnet → Sepolia`: burn on Sui, poll Iris with `sourceDomain=8` and
     the Base58 digest, claim on Sepolia.
  4. Confirm Fast Transfer is unavailable for Sui sources and automatic claim is
     unavailable for Sui destinations.

## Known gaps

- No on-chain Sui nonce pre-check before claiming; "already minted" is detected
  from the execution error.
- Sui mint leaves USDC as a `Coin` object rather than an address balance.
- Fast Transfer and Forwarding are not offered for Sui routes by Circle.
