# Agent Identity App

> Built with Arc Studio — money-powered apps in minutes

## What This App Does

An onchain agent dashboard with two capabilities:
1. **ERC-8004 identity registration** — mints an ERC-721 agent token on Arc Testnet's IdentityRegistry, embedding a JSON agent card (name, description, service endpoint, x402Support flag).
2. **x402 payment server** — an Express backend with Circle Gateway Nanopayments middleware that gates `POST /api/query` at $0.01 USDC per call, settled on Arc Testnet.

## Tech Stack

- Frontend: React 18, Vite, TypeScript, Tailwind CSS (Arc Light design)
- Web3: wagmi v2, viem v2, ConnectKit
- Payments: @circle-fin/x402-batching (Gateway Nanopayments), @x402/core, @x402/evm
- Backend: Express + bun (server.ts)
- Chain: Arc Testnet (Chain ID: 5042002)
- Token: USDC (6 decimals, 0x3600000000000000000000000000000000000000)
- Toasts: Sonner

## Key Addresses (Arc Testnet)

- ERC-8004 IdentityRegistry: `0x8004A818BFB912233c491871b3d84c89A494BD9e`
- ERC-8004 ReputationRegistry: `0x8004B663056A597Dffe9eCcC1965A193B7388713`
- ERC-8004 ValidationRegistry: `0x8004Cb1BF31DAf7788923b405b754f57acEB4272`
- USDC: `0x3600000000000000000000000000000000000000`

## Key Files

- `src/App.tsx` — thin entry, renders AgentDashboard
- `src/components/AgentDashboard.tsx` — ERC-8004 registration form + x402 status card
- `server.ts` — Express x402 payment server (Circle Gateway middleware)

## Setup

```bash
# .env — add your wallet address as the payment receiver
VITE_SELLER_ADDRESS=0xYourArcTestnetAddress
```

## To Run

```bash
bun install
bun run dev          # Vite frontend on port 5173
bun run server       # x402 payment server on port 3001 (separate terminal)
```

## x402 Endpoint

```
POST /api/query    { "prompt": "..." }    → $0.01 USDC via Circle Gateway
GET  /api/health                          → server status (free)
GET  /api/query                           → 402 probe (returns 402 if configured correctly)
```

Test with the Circle CLI:
```bash
circle services pay --url http://localhost:3001/api/query -X POST \
  --body '{"prompt":"hello"}' --max-amount 0.01
```
