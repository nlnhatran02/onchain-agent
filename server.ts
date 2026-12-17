/**
 * Agent Payment Server — x402 / Circle Gateway Nanopayments
 *
 * Exposes one paid endpoint: POST /api/query
 * Requires $0.01 USDC per call, settled via Circle Gateway on Arc Testnet.
 * Start with: bun run server
 */

import express from 'express'
import { createGatewayMiddleware } from '@circle-fin/x402-batching/server'

const app = express()
app.use(express.json())

// Seller address where payment receipts accumulate.
// Set VITE_SELLER_ADDRESS in .env (VITE_ prefix so the frontend can read it too).
const sellerAddress = process.env.VITE_SELLER_ADDRESS

if (!sellerAddress) {
  console.error(
    '[server] VITE_SELLER_ADDRESS is not set. Set it in .env to your Arc Testnet EVM address.'
  )
  process.exit(1)
}

// Circle Gateway middleware — handles the 402 handshake and USDC settlement automatically.
const gateway = createGatewayMiddleware({
  sellerAddress,
})

// ─── Health check (unpaid) ────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', sellerAddress })
})

// ─── Paid endpoint ────────────────────────────────────────────────────────────
// Any HTTP client that supports x402 (e.g. circle services pay, or @x402/fetch)
// will automatically pay $0.01 USDC before receiving the 200 response.
app.post('/api/query', gateway.require('$0.01'), (req, res) => {
  const { prompt } = req.body as { prompt?: string }
  res.json({
    response: `Processed: ${prompt ?? '(empty prompt)'}`,
    paidAt: new Date().toISOString(),
  })
})

// ─── 402 probe (unpaid GET so callers can discover payment requirements) ──────
app.get('/api/query', gateway.require('$0.01'), (_req, res) => {
  res.json({ hint: 'Send POST /api/query with { "prompt": "..." }' })
})

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3001
app.listen(PORT, () => {
  console.log(`[server] Agent payment server running on port ${PORT}`)
  console.log(`[server] Seller address: ${sellerAddress}`)
  console.log(`[server] Paid endpoint: POST http://localhost:${PORT}/api/query`)
})
