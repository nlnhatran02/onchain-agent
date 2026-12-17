# Agent Identity

A dashboard for registering an onchain agent identity (ERC-8004) on Arc Testnet and exposing a pay-per-call endpoint that charges $0.01 USDC through x402 and Circle Gateway Nanopayments.

Built with [Arc Studio](https://studio.arc.io)

## Tech stack

- React, Vite, TypeScript, Tailwind CSS
- wagmi, viem, ConnectKit
- Express payment server with `@circle-fin/x402-batching`
- Arc Testnet and USDC

## Development

Prerequisites: [Bun](https://bun.sh).

```bash
bun install
bun run dev      # frontend on port 5173
bun run server   # payment server on port 3001 (separate terminal)
```

Other commands:

```bash
bun run check    # lint and typecheck
bunx vite build  # production build into dist/
```

### Environment variables

- `VITE_SELLER_ADDRESS`: the EVM address that receives USDC payments. Required by the payment server.

## Deployment note

The frontend can be hosted as a static site. The payment server needs a Node or Bun host to run.
