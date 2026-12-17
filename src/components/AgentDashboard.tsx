/**
 * AgentDashboard — ERC-8004 identity registration + x402 payment server status.
 *
 * Three panels:
 *  1. Register your agent identity on Arc Testnet (ERC-8004 IdentityRegistry)
 *  2. View live on-chain agentId, URI, and owner
 *  3. x402 payment server status card
 */

import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  useAccount,
  useWriteContract,
  useWaitForTransactionReceipt,
  useReadContract,
  useSwitchChain,
} from 'wagmi'
import { ConnectKitButton } from 'connectkit'
import { parseEventLogs, type Log, type Address } from 'viem'
import { arcTestnet } from 'viem/chains'
import {
  Bot,
  CheckCircle,
  ExternalLink,
  Loader2,
  AlertCircle,
  ShieldCheck,
  Zap,
  Copy,
  Check,
} from 'lucide-react'
import { buildTxExplorerUrl } from '@/onchain-facts'
import { toast } from 'sonner'

// ─── Constants ───────────────────────────────────────────────────────────────

const ARC_CHAIN_ID = arcTestnet.id // 5042002

const IDENTITY_REGISTRY = '0x8004A818BFB912233c491871b3d84c89A494BD9e' as Address
const REPUTATION_REGISTRY = '0x8004B663056A597Dffe9eCcC1965A193B7388713' as Address

const identityAbi = [
  {
    type: 'function',
    name: 'register',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'agentURI', type: 'string' }],
    outputs: [{ name: 'agentId', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'ownerOf',
    stateMutability: 'view',
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    outputs: [{ name: '', type: 'address' }],
  },
  {
    type: 'function',
    name: 'getAgentWallet',
    stateMutability: 'view',
    inputs: [{ name: 'agentId', type: 'uint256' }],
    outputs: [{ name: '', type: 'address' }],
  },
  {
    type: 'event',
    name: 'Registered',
    inputs: [
      { name: 'agentId', type: 'uint256', indexed: true },
      { name: 'agentURI', type: 'string', indexed: false },
      { name: 'owner', type: 'address', indexed: true },
    ],
  },
] as const

const reputationAbi = [
  {
    type: 'function',
    name: 'getSummary',
    stateMutability: 'view',
    inputs: [
      { name: 'agentId', type: 'uint256' },
      { name: 'clientAddresses', type: 'address[]' },
      { name: 'tag1', type: 'string' },
      { name: 'tag2', type: 'string' },
    ],
    outputs: [
      { name: 'count', type: 'uint64' },
      { name: 'summaryValue', type: 'int128' },
      { name: 'summaryValueDecimals', type: 'uint8' },
    ],
  },
  {
    type: 'function',
    name: 'getClients',
    stateMutability: 'view',
    inputs: [{ name: 'agentId', type: 'uint256' }],
    outputs: [{ name: '', type: 'address[]' }],
  },
] as const

// ─── Helpers ─────────────────────────────────────────────────────────────────

function truncate(addr: string) {
  return `${addr.slice(0, 8)}...${addr.slice(-6)}`
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    void navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }
  return (
    <button
      onClick={copy}
      className="ml-1.5 inline-flex items-center p-1 rounded hover:bg-black/5 transition-colors"
      title="Copy"
    >
      {copied ? (
        <Check size={13} className="text-green-600" />
      ) : (
        <Copy size={13} style={{ color: 'var(--subtle)' }} />
      )}
    </button>
  )
}

// ─── Identity card shown after successful registration ────────────────────────

function IdentityCard({
  agentId,
  agentURI,
  txHash,
}: {
  agentId: bigint
  agentURI: string
  txHash: string
}) {
  const { data: owner } = useReadContract({
    address: IDENTITY_REGISTRY,
    abi: identityAbi,
    functionName: 'ownerOf',
    args: [agentId],
    chainId: ARC_CHAIN_ID,
  })

  const { data: clients } = useReadContract({
    address: REPUTATION_REGISTRY,
    abi: reputationAbi,
    functionName: 'getClients',
    args: [agentId],
    chainId: ARC_CHAIN_ID,
  })

  const { data: summary } = useReadContract({
    address: REPUTATION_REGISTRY,
    abi: reputationAbi,
    functionName: 'getSummary',
    args: [agentId, clients ?? [], '', ''],
    chainId: ARC_CHAIN_ID,
    query: { enabled: !!clients && clients.length > 0 },
  })

  const explorerUrl = buildTxExplorerUrl(ARC_CHAIN_ID, txHash)

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl p-5"
      style={{
        background: 'var(--surface-strong)',
        border: '1px solid var(--border)',
        boxShadow: '0 2px 16px rgba(18,45,69,0.07)',
      }}
    >
      <div className="flex items-center gap-3 mb-4">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ background: 'rgba(29,111,222,0.1)' }}
        >
          <ShieldCheck size={20} style={{ color: 'var(--arc-blue)' }} />
        </div>
        <div>
          <p className="display text-sm font-semibold tracking-tight" style={{ color: 'var(--ink)' }}>
            Agent Registered
          </p>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            ERC-8004 · Arc Testnet
          </p>
        </div>
        <div
          className="ml-auto flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full"
          style={{ background: 'rgba(26,128,71,0.1)', color: 'var(--success)' }}
        >
          <CheckCircle size={12} />
          <span>Live</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="rounded-xl p-3" style={{ background: 'var(--surface-muted)' }}>
          <p className="text-xs mb-0.5" style={{ color: 'var(--subtle)' }}>Agent ID</p>
          <p className="display font-bold text-xl tabular-nums" style={{ color: 'var(--ink)' }}>
            #{agentId.toString()}
          </p>
        </div>
        <div className="rounded-xl p-3" style={{ background: 'var(--surface-muted)' }}>
          <p className="text-xs mb-0.5" style={{ color: 'var(--subtle)' }}>Reputation</p>
          {summary && (summary[0]) > 0n ? (
            <p className="display font-bold text-xl tabular-nums" style={{ color: 'var(--ink)' }}>
              {(summary[1]).toString()}
              <span className="text-xs font-normal ml-1" style={{ color: 'var(--muted)' }}>
                /{(summary[0]).toString()} reviews
              </span>
            </p>
          ) : (
            <p className="text-sm" style={{ color: 'var(--muted)' }}>No reviews yet</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <div
          className="flex items-center justify-between text-xs py-1.5"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <span style={{ color: 'var(--subtle)' }}>Owner</span>
          <span className="mono flex items-center" style={{ color: 'var(--ink-2)' }}>
            {owner ? truncate(owner) : '—'}
            {owner && <CopyButton value={owner} />}
          </span>
        </div>
        <div
          className="flex items-center justify-between text-xs py-1.5"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <span style={{ color: 'var(--subtle)' }}>Agent URI</span>
          <span
            className="mono truncate max-w-[180px]"
            style={{ color: 'var(--ink-2)' }}
            title={agentURI}
          >
            {agentURI.length > 32 ? agentURI.slice(0, 32) + '...' : agentURI}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs py-1.5">
          <span style={{ color: 'var(--subtle)' }}>Registry</span>
          <span className="mono flex items-center" style={{ color: 'var(--ink-2)' }}>
            {truncate(IDENTITY_REGISTRY)}
            <CopyButton value={IDENTITY_REGISTRY} />
          </span>
        </div>
      </div>

      <a
        href={explorerUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 flex items-center justify-center gap-1.5 w-full py-2 rounded-xl text-xs font-medium transition-colors"
        style={{
          background: 'var(--surface-muted)',
          color: 'var(--accent-hover)',
          border: '1px solid var(--border)',
        }}
      >
        <ExternalLink size={12} />
        View registration tx on explorer
      </a>
    </motion.div>
  )
}

// ─── x402 server status card ─────────────────────────────────────────────────

function X402StatusCard() {
  const [status, setStatus] = useState<'idle' | 'checking' | 'ok' | 'error'>('idle')
  const [serverInfo, setServerInfo] = useState<{ sellerAddress?: string } | null>(null)

  const checkServer = useCallback(async () => {
    setStatus('checking')
    try {
      const res = await fetch('/api/health')
      if (res.ok) {
        const data = (await res.json()) as { status: string; sellerAddress: string }
        setServerInfo(data)
        setStatus('ok')
      } else {
        setStatus('error')
      }
    } catch {
      setStatus('error')
    }
  }, [])

  const probe402 = useCallback(async () => {
    try {
      const res = await fetch('/api/query', { method: 'GET' })
      if (res.status === 402) {
        toast.info('402 Payment Required — endpoint is correctly gated!')
      } else if (res.status === 200) {
        toast.success('Endpoint reachable (server may not have SELLER_ADDRESS set)')
      } else {
        toast.error(`Unexpected status: ${res.status}`)
      }
    } catch {
      toast.error('Could not reach /api/query')
    }
  }, [])

  return (
    <div
      className="rounded-2xl p-5"
      style={{
        background: 'var(--surface-strong)',
        border: '1px solid var(--border)',
        boxShadow: '0 2px 16px rgba(18,45,69,0.07)',
      }}
    >
      <div className="flex items-center gap-3 mb-4">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ background: 'rgba(18,45,69,0.07)' }}
        >
          <Zap size={20} style={{ color: 'var(--accent)' }} />
        </div>
        <div>
          <p className="display text-sm font-semibold tracking-tight" style={{ color: 'var(--ink)' }}>
            x402 Payment Endpoint
          </p>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Circle Gateway Nanopayments · $0.01 / call
          </p>
        </div>
      </div>

      <div className="space-y-2 mb-4">
        <div
          className="flex items-center justify-between text-xs py-1.5"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <span style={{ color: 'var(--subtle)' }}>Endpoint</span>
          <span className="mono" style={{ color: 'var(--ink-2)' }}>POST /api/query</span>
        </div>
        <div
          className="flex items-center justify-between text-xs py-1.5"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <span style={{ color: 'var(--subtle)' }}>Price per call</span>
          <span className="mono tabular-nums font-medium" style={{ color: 'var(--ink)' }}>$0.01 USDC</span>
        </div>
        <div
          className="flex items-center justify-between text-xs py-1.5"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <span style={{ color: 'var(--subtle)' }}>Settlement</span>
          <span style={{ color: 'var(--ink-2)' }}>Circle Gateway · Arc Testnet</span>
        </div>
        {serverInfo?.sellerAddress && (
          <div className="flex items-center justify-between text-xs py-1.5">
            <span style={{ color: 'var(--subtle)' }}>Seller address</span>
            <span className="mono flex items-center" style={{ color: 'var(--ink-2)' }}>
              {truncate(serverInfo.sellerAddress)}
              <CopyButton value={serverInfo.sellerAddress} />
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 mb-4 px-3 py-2 rounded-xl" style={{ background: 'var(--surface-muted)' }}>
        {status === 'idle' && (
          <span className="text-xs" style={{ color: 'var(--muted)' }}>
            Check server status below
          </span>
        )}
        {status === 'checking' && (
          <>
            <Loader2 size={13} className="animate-spin" style={{ color: 'var(--muted)' }} />
            <span className="text-xs" style={{ color: 'var(--muted)' }}>Checking...</span>
          </>
        )}
        {status === 'ok' && (
          <>
            <CheckCircle size={13} style={{ color: 'var(--success)' }} />
            <span className="text-xs" style={{ color: 'var(--success)' }}>Server running</span>
          </>
        )}
        {status === 'error' && (
          <>
            <AlertCircle size={13} style={{ color: 'var(--danger)' }} />
            <span className="text-xs" style={{ color: 'var(--danger)' }}>
              Server offline — run{' '}
              <span className="mono">bun run server</span>
            </span>
          </>
        )}
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => { void checkServer() }}
          disabled={status === 'checking'}
          className="flex-1 py-2.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
          style={{ background: 'var(--accent)', color: '#fff' }}
        >
          {status === 'checking' ? (
            <span className="flex items-center justify-center gap-1.5">
              <Loader2 size={12} className="animate-spin" /> Checking
            </span>
          ) : (
            'Check Server'
          )}
        </button>
        <button
          onClick={() => { void probe402() }}
          className="flex-1 py-2.5 rounded-xl text-xs font-semibold transition-all"
          style={{
            background: 'var(--surface-muted)',
            color: 'var(--ink)',
            border: '1px solid var(--border)',
          }}
        >
          Probe 402
        </button>
      </div>
    </div>
  )
}

// ─── Registration state ───────────────────────────────────────────────────────

type RegisterState =
  | { phase: 'idle' }
  | { phase: 'submitting' }
  | { phase: 'confirming'; txHash: `0x${string}` }
  | { phase: 'done'; agentId: bigint; agentURI: string; txHash: string }
  | { phase: 'error'; message: string }

// ─── Main component ───────────────────────────────────────────────────────────

export function AgentDashboard() {
  const { address, chainId, isConnected } = useAccount()
  const { switchChain, isPending: isSwitching } = useSwitchChain()

  const [agentName, setAgentName] = useState('My Agent')
  const [agentDescription, setAgentDescription] = useState('An onchain AI agent payable via x402')
  const [endpoint, setEndpoint] = useState('')
  const [regState, setRegState] = useState<RegisterState>({ phase: 'idle' })
  const [pendingTxHash, setPendingTxHash] = useState<`0x${string}` | undefined>()

  const { writeContract, isPending: isWriting } = useWriteContract()
  const { isLoading: isConfirming, data: receipt } = useWaitForTransactionReceipt({
    hash: pendingTxHash,
  })

  const isOnArc = chainId === ARC_CHAIN_ID
  const isBusy =
    isWriting ||
    isConfirming ||
    regState.phase === 'submitting' ||
    regState.phase === 'confirming'

  const buildAgentURI = useCallback(() => {
    const endpointUrl = endpoint.trim() || 'https://agent.example.com/a2a'
    const json = JSON.stringify({
      type: 'https://eips.ethereum.org/EIPS/eip-8004#registration-v1',
      name: agentName.trim() || 'My Agent',
      description: agentDescription.trim(),
      services: [{ name: 'A2A', endpoint: endpointUrl, version: '0.3.0' }],
      x402Support: true,
      active: true,
      registrations: [],
      supportedTrust: ['reputation', 'crypto-economic'],
    })
    return `data:application/json;base64,${btoa(json)}`
  }, [agentName, agentDescription, endpoint])

  // Parse the Registered event from a receipt
  const parseRegistered = useCallback((txHash: string, logs: readonly Log[]) => {
    try {
      const parsed = parseEventLogs({
        abi: identityAbi,
        eventName: 'Registered',
        logs: [...logs],
      })
      if (parsed.length > 0) {
        const agentId = parsed[0].args.agentId
        const agentURI = parsed[0].args.agentURI
        setRegState({ phase: 'done', agentId, agentURI, txHash })
        toast.success(`Agent #${agentId.toString()} registered!`)
      }
    } catch {
      setRegState({ phase: 'error', message: 'Could not parse registration event.' })
    }
  }, [])

  // Trigger when receipt arrives while in confirming phase
  if (receipt && regState.phase === 'confirming') {
    parseRegistered(receipt.transactionHash, receipt.logs)
  }

  const handleRegister = useCallback(() => {
    if (!isConnected) return
    if (!isOnArc) {
      switchChain({ chainId: ARC_CHAIN_ID })
      return
    }
    setRegState({ phase: 'submitting' })
    const agentURI = buildAgentURI()
    writeContract(
      {
        address: IDENTITY_REGISTRY,
        abi: identityAbi,
        functionName: 'register',
        args: [agentURI],
        chainId: ARC_CHAIN_ID,
      },
      {
        onSuccess: (txHash) => {
          setPendingTxHash(txHash)
          setRegState({ phase: 'confirming', txHash })
          toast.info('Transaction submitted — waiting for confirmation...')
        },
        onError: (err) => {
          const raw = err.message ?? 'Transaction failed.'
          const msg = raw.includes('user rejected') ? 'Transaction cancelled.' : raw
          setRegState({ phase: 'error', message: msg })
          if (!raw.includes('user rejected')) toast.error(msg)
        },
      }
    )
  }, [isConnected, isOnArc, switchChain, writeContract, buildAgentURI])

  return (
    <div className="min-h-dvh" style={{ background: 'var(--bg-gradient)' }}>
      {/* Top nav */}
      <header
        className="sticky top-0 z-20 flex items-center justify-between px-4 py-3"
        style={{
          background: 'var(--surface)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div className="flex items-center gap-2">
          <Bot size={20} style={{ color: 'var(--arc-blue)' }} />
          <span className="display font-semibold text-sm tracking-tight" style={{ color: 'var(--ink)' }}>
            Agent Identity
          </span>
        </div>
        <ConnectKitButton />
      </header>

      <main className="max-w-md mx-auto px-4 py-8 space-y-5">
        {/* Hero */}
        <div className="text-center mb-2">
          <h1
            className="display font-bold text-3xl mb-2"
            style={{ color: 'var(--ink)', letterSpacing: '-0.03em' }}
          >
            Register your agent
          </h1>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            Onchain identity via ERC-8004 on Arc Testnet. Payable endpoints via x402 and Circle Gateway.
          </p>
        </div>

        {/* Registration card */}
        <AnimatePresence mode="wait">
          {regState.phase === 'done' ? (
            <motion.div
              key="done"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              <IdentityCard
                agentId={regState.agentId}
                agentURI={regState.agentURI}
                txHash={regState.txHash}
              />
              <button
                onClick={() => {
                  setRegState({ phase: 'idle' })
                  setPendingTxHash(undefined)
                }}
                className="mt-3 w-full py-2.5 rounded-xl text-xs font-medium transition-colors"
                style={{
                  background: 'var(--surface-muted)',
                  color: 'var(--muted)',
                  border: '1px solid var(--border)',
                }}
              >
                Register another agent
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="rounded-2xl p-5 space-y-4"
              style={{
                background: 'var(--surface-strong)',
                border: '1px solid var(--border)',
                boxShadow: '0 2px 16px rgba(18,45,69,0.07)',
              }}
            >
              <div className="space-y-3">
                <label className="block">
                  <span className="text-xs font-medium mb-1 block" style={{ color: 'var(--ink-2)' }}>
                    Agent name
                  </span>
                  <input
                    type="text"
                    value={agentName}
                    onChange={(e) => setAgentName(e.target.value)}
                    placeholder="Research Agent"
                    disabled={isBusy}
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none transition-all disabled:opacity-60"
                    style={{
                      background: 'var(--surface-muted)',
                      border: '1px solid var(--border)',
                      color: 'var(--ink)',
                    }}
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium mb-1 block" style={{ color: 'var(--ink-2)' }}>
                    Description
                  </span>
                  <textarea
                    value={agentDescription}
                    onChange={(e) => setAgentDescription(e.target.value)}
                    rows={2}
                    disabled={isBusy}
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none resize-none transition-all disabled:opacity-60"
                    style={{
                      background: 'var(--surface-muted)',
                      border: '1px solid var(--border)',
                      color: 'var(--ink)',
                    }}
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium mb-1 block" style={{ color: 'var(--ink-2)' }}>
                    Service endpoint{' '}
                    <span style={{ color: 'var(--subtle)' }}>(optional)</span>
                  </span>
                  <input
                    type="url"
                    value={endpoint}
                    onChange={(e) => setEndpoint(e.target.value)}
                    placeholder="https://your-agent.example.com/a2a"
                    disabled={isBusy}
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none transition-all disabled:opacity-60"
                    style={{
                      background: 'var(--surface-muted)',
                      border: '1px solid var(--border)',
                      color: 'var(--ink)',
                    }}
                  />
                </label>
              </div>

              {address && (
                <div
                  className="flex items-center gap-2 text-xs px-3 py-2 rounded-xl"
                  style={{ background: 'rgba(29,111,222,0.06)' }}
                >
                  <span style={{ color: 'var(--arc-blue)' }}>Registering from:</span>
                  <span className="mono" style={{ color: 'var(--ink-2)' }}>
                    {truncate(address)}
                  </span>
                </div>
              )}

              {isConnected && !isOnArc && (
                <div
                  className="flex items-center gap-2 text-xs px-3 py-2 rounded-xl"
                  style={{ background: 'rgba(186,43,76,0.08)', color: 'var(--danger)' }}
                >
                  <AlertCircle size={13} />
                  <span>Switch to Arc Testnet to register</span>
                </div>
              )}

              {regState.phase === 'error' && (
                <div
                  className="flex items-start gap-2 text-xs px-3 py-2 rounded-xl"
                  style={{ background: 'rgba(186,43,76,0.08)', color: 'var(--danger)' }}
                >
                  <AlertCircle size={13} className="mt-0.5 shrink-0" />
                  <span>{regState.message}</span>
                </div>
              )}

              {!isConnected ? (
                <ConnectKitButton.Custom>
                  {({ show }) => (
                    <button
                      onClick={show}
                      className="w-full py-3 rounded-xl text-sm font-semibold transition-all"
                      style={{ background: 'var(--accent)', color: '#fff' }}
                    >
                      Connect wallet to register
                    </button>
                  )}
                </ConnectKitButton.Custom>
              ) : !isOnArc ? (
                <button
                  onClick={() => switchChain({ chainId: ARC_CHAIN_ID })}
                  disabled={isSwitching}
                  className="w-full py-3 rounded-xl text-sm font-semibold transition-all disabled:opacity-50"
                  style={{ background: 'var(--accent)', color: '#fff' }}
                >
                  {isSwitching ? 'Switching...' : 'Switch to Arc Testnet'}
                </button>
              ) : (
                <button
                  onClick={handleRegister}
                  disabled={isBusy}
                  className="w-full py-3 rounded-xl text-sm font-semibold transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  style={{ background: 'var(--accent)', color: '#fff' }}
                >
                  {regState.phase === 'submitting' ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Confirm in wallet...
                    </>
                  ) : regState.phase === 'confirming' ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Confirming on Arc...
                    </>
                  ) : (
                    <>
                      <Bot size={14} />
                      Register on ERC-8004
                    </>
                  )}
                </button>
              )}

              {pendingTxHash && regState.phase === 'confirming' && (
                <a
                  href={buildTxExplorerUrl(ARC_CHAIN_ID, pendingTxHash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1 text-xs transition-colors"
                  style={{ color: 'var(--accent-hover)' }}
                >
                  <ExternalLink size={11} />
                  Track transaction
                </a>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* x402 status card */}
        <X402StatusCard />

        {/* How it works */}
        <div
          className="rounded-2xl p-5"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
        >
          <p className="display text-sm font-semibold mb-3" style={{ color: 'var(--ink)' }}>
            How it works
          </p>
          <ol className="space-y-2.5 text-xs" style={{ color: 'var(--muted)' }}>
            <li className="flex gap-2.5">
              <span className="display font-bold tabular-nums" style={{ color: 'var(--arc-blue)' }}>01</span>
              <span>Connect your wallet on Arc Testnet. Gas is USDC — get some from the sidebar faucet.</span>
            </li>
            <li className="flex gap-2.5">
              <span className="display font-bold tabular-nums" style={{ color: 'var(--arc-blue)' }}>02</span>
              <span>
                Fill in your agent name and description, then hit{' '}
                <strong>Register on ERC-8004</strong>. This mints an ERC-721 identity token on the
                Arc IdentityRegistry — your agent is now discoverable onchain.
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="display font-bold tabular-nums" style={{ color: 'var(--arc-blue)' }}>03</span>
              <span>
                Set <span className="mono">VITE_SELLER_ADDRESS</span> in{' '}
                <span className="mono">.env</span> to your wallet address, then run{' '}
                <span className="mono">bun run server</span>. The{' '}
                <span className="mono">POST /api/query</span> endpoint charges $0.01 USDC via Circle
                Gateway Nanopayments.
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="display font-bold tabular-nums" style={{ color: 'var(--arc-blue)' }}>04</span>
              <span>
                Other agents discover you from the <span className="mono">Registered</span> event and
                pay per call. Your <span className="mono">x402Support: true</span> flag signals you
                accept direct payments.
              </span>
            </li>
          </ol>
        </div>
      </main>
    </div>
  )
}
