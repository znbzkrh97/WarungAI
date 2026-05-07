'use client'
import { useEffect, useRef, useState, useCallback } from 'react'
import axios from 'axios'
import { RefreshCw, FastForward, Globe, RotateCcw } from 'lucide-react'
import RestockBudgetCard from '../components/RestockBudgetCard'
import { useLanguage } from '../lib/LanguageContext'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface Product {
  id: number
  name: string
  sku: string
  current_stock: number
  reorder_point: number
  reorder_threshold?: number
  reorder_qty?: number
  unit: string
  unit_cost?: number
  selling_price: number
  category: string
  ai_assessment?: string | null
  ai_urgency?: string | null
  ai_days_left?: number | null
  ai_recommended_action?: string | null
}

interface AgentEvent {
  timestamp: string
  agent: string
  icon: string
  type: string
  message: string
}

interface MarketPrice {
  item_code: number
  item_name: string
  premise_name: string
  district: string
  price: number
}

const LANGUAGE_FLAGS: Record<string, string> = {
  ms: '🇲🇾 BM', en: '🇬🇧 EN', zh: '🇨🇳 中', ta: '🇮🇳 தமிழ்',
}

const ARCH_NODES = [
  { id: 'orchestrator', label: 'Orchestrator', icon: '🤖', active: ['thinking', 'decision', 'start', 'done'] },
  { id: 'stock',        label: 'Stock Agent',  icon: '📦', active: ['alert', 'result'] },
  { id: 'price',        label: 'Price Agent',  icon: '🌐', active: ['insight'] },
  { id: 'financial',    label: 'Financial',    icon: '💰', active: [] },
  { id: 'telegram',     label: 'Telegram',     icon: '📱', active: ['done'] },
]

const EVENT_COLOR: Record<string, string> = {
  start: 'text-purple-600', thinking: 'text-blue-600', result: 'text-green-600',
  alert: 'text-red-600', insight: 'text-yellow-600', warning: 'text-orange-600',
  decision: 'text-cyan-600', done: 'text-emerald-600', error: 'text-red-700',
}

export default function Dashboard() {
  const { t, lang, setLang } = useLanguage()
  const [ownerName, setOwnerName] = useState('Puan Azizah')
  const [langOpen, setLangOpen] = useState(false)

  const [runId, setRunId] = useState<string | null>(null)
  const [events, setEvents] = useState<AgentEvent[]>([])
  const [agentDone, setAgentDone] = useState(true)
  const [activeAgent, setActiveAgent] = useState<string | null>(null)
  const feedRef = useRef<HTMLDivElement>(null)
  const pollOffset = useRef(0)

  const [cashOnHand, setCashOnHand] = useState(0)
  const [stockFilter, setStockFilter] = useState<'all' | 'critical' | 'low' | 'ok'>('all')
  const [marketPrices, setMarketPrices] = useState<MarketPrice[]>([])
  const [fetchingPrices, setFetchingPrices] = useState(false)
  const [products, setProducts] = useState<Product[]>([])
  const [simulating, setSimulating] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [countdown, setCountdown] = useState<number | null>(null)

  const autoStarted = useRef(false)
  const loopTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const countdownTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  function clearLoop() {
    if (loopTimer.current) clearTimeout(loopTimer.current)
    if (countdownTimer.current) clearInterval(countdownTimer.current)
    loopTimer.current = null; countdownTimer.current = null
  }

  const fetchInventory = useCallback(async () => {
    try { const r = await axios.get(`${API}/api/inventory`); setProducts(r.data) } catch {}
  }, [])

  const fetchSettings = useCallback(async () => {
    try { const r = await axios.get(`${API}/api/settings`); setOwnerName(r.data.owner_name) } catch {}
  }, [])

  const fetchMarketPrices = useCallback(async () => {
    try { const r = await axios.get(`${API}/api/market-prices`); setMarketPrices(r.data) } catch {}
  }, [])

  const fetchCashflow = useCallback(async () => {
    try { const r = await axios.get(`${API}/api/cashflow`); setCashOnHand(r.data.net_profit ?? 0) } catch {}
  }, [])

  useEffect(() => {
    fetchInventory(); fetchSettings(); fetchMarketPrices(); fetchCashflow()
  }, [fetchInventory, fetchSettings, fetchMarketPrices, fetchCashflow])

  const AUTO_WAIT = 120
  useEffect(() => {
    if (!autoStarted.current || !agentDone) return
    let secs = AUTO_WAIT
    setCountdown(secs)
    countdownTimer.current = setInterval(() => {
      secs -= 1
      setCountdown(secs > 0 ? secs : null)
      if (secs <= 0) clearInterval(countdownTimer.current!)
    }, 1000)
    loopTimer.current = setTimeout(() => {
      setCountdown(null)
      startAgent()
    }, AUTO_WAIT * 1000)
    return () => clearLoop()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentDone])

  useEffect(() => {
    autoStarted.current = true
    startAgent()
    return () => clearLoop()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight
  }, [events])

  useEffect(() => {
    if (!runId || agentDone) return
    const iv = setInterval(async () => {
      try {
        const r = await axios.get(`${API}/api/agent/events/${runId}?offset=${pollOffset.current}`)
        const { events: newEvs, done, result: _r } = r.data
        if (newEvs.length > 0) {
          pollOffset.current += newEvs.length
          setEvents(prev => [...prev, ...newEvs])
          setActiveAgent(newEvs[newEvs.length - 1].agent)
        }
        if (done) { setAgentDone(true); fetchInventory(); fetchMarketPrices(); fetchCashflow(); clearInterval(iv) }
      } catch {}
    }, 600)
    return () => clearInterval(iv)
  }, [runId, agentDone, fetchInventory, fetchMarketPrices, fetchCashflow])

  async function startAgent() {
    clearLoop(); setCountdown(null)
    setEvents([]); setAgentDone(false); setActiveAgent('Orchestrator'); pollOffset.current = 0
    try {
      const r = await axios.post(`${API}/api/agent/start`); setRunId(r.data.run_id)
    } catch { setAgentDone(true) }
  }

  async function simulateDays() {
    setSimulating(true)
    await axios.post(`${API}/api/simulate?days=3`)
    await fetchInventory()
    setSimulating(false)
    startAgent()
  }

  async function resetStock() {
    setResetting(true)
    await axios.post(`${API}/api/inventory/reset`)
    await fetchInventory()
    setResetting(false)
    startAgent()
  }

  async function fetchPrices() {
    setFetchingPrices(true)
    try { await axios.post(`${API}/api/market-prices/fetch`); await fetchMarketPrices() } catch {}
    setFetchingPrices(false)
  }

  const reorderAt = (p: Product) => p.reorder_threshold ?? p.reorder_point ?? 0
  const lowCount  = products.filter(p => p.current_stock <= reorderAt(p)).length
  const critCount = products.filter(p => p.current_stock === 0 || p.current_stock <= reorderAt(p) * 0.5).length

  function stockBadge(p: Product) {
    const threshold = reorderAt(p)
    if (p.current_stock === 0 || p.current_stock <= threshold * 0.5)
      return <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full">{t.critical_badge}</span>
    if (p.current_stock <= threshold)
      return <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs rounded-full">{t.low}</span>
    return <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">{t.ok}</span>
  }

  function isNodeActive(nodeId: string) {
    if (!activeAgent) return false
    const map: Record<string, string> = {
      'Stock Agent': 'stock', 'Price Agent': 'price', 'Financial Agent': 'financial',
      'Telegram Agent': 'telegram', 'Orchestrator': 'orchestrator',
    }
    return map[activeAgent] === nodeId
  }

  const priceByItem: Record<string, MarketPrice[]> = {}
  for (const mp of marketPrices) {
    priceByItem[mp.item_name] = priceByItem[mp.item_name] || []
    priceByItem[mp.item_name].push(mp)
  }
  for (const k of Object.keys(priceByItem)) priceByItem[k].sort((a, b) => a.price - b.price)

  const inventoryWords = products.flatMap(p => p.name.toLowerCase().split(/\s+/).filter(w => w.length > 3))
  const isInInventory = (name: string) => inventoryWords.some(w => name.toLowerCase().includes(w))

  return (
    <div className="min-h-screen bg-gray-50 px-4 sm:px-6 py-6">
      <div className="max-w-6xl mx-auto space-y-5">

        {/* Page header */}
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl text-gray-900">{t.dash_title}</h1>
            <p className="text-sm text-gray-500 mt-0.5">{t.greeting}, <span className="bg-gradient-to-r from-violet-600 to-cyan-500 bg-clip-text text-transparent font-semibold">{ownerName}</span>!</p>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Language dropdown */}
            <div className="relative">
              <button
                onClick={() => setLangOpen(o => !o)}
                className="flex items-center gap-1.5 px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50"
              >
                <Globe size={14} />
                {LANGUAGE_FLAGS[lang]}
              </button>
              {langOpen && (
                <div className="absolute right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-50 py-1 min-w-[120px]">
                  {Object.entries(LANGUAGE_FLAGS).map(([code, label]) => (
                    <button
                      key={code}
                      onClick={() => { setLang(code as 'ms' | 'en' | 'zh' | 'ta'); setLangOpen(false) }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${lang === code ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-50'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* AI status chip */}
            <div className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs border ${
              !agentDone
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-gray-50 border-gray-200 text-gray-500'
            }`}>
              {!agentDone ? (
                <><RefreshCw size={12} className="animate-spin" />{t.running}</>
              ) : countdown !== null ? (
                <><span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />{t.nextCheck} {Math.floor(countdown / 60)}m {countdown % 60}s</>
              ) : (
                <><span className="w-2 h-2 rounded-full bg-green-400" />{t.aiActive}</>
              )}
            </div>

            <button
              onClick={simulateDays}
              disabled={simulating || !agentDone}
              className="flex items-center gap-2 px-4 py-2 text-sm bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 disabled:opacity-50"
            >
              <FastForward size={14} />
              {simulating ? t.simulating : t.simulate}
            </button>

            <button
              onClick={resetStock}
              disabled={resetting || !agentDone}
              className="flex items-center gap-2 px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              <RotateCcw size={14} className={resetting ? 'animate-spin' : ''} />
              {resetting ? t.resetting : t.resetStock}
            </button>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <p className="text-2xl text-blue-600">{products.length}</p>
            <p className="text-xs text-gray-500 mt-1">{t.totalProducts}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <p className="text-2xl text-yellow-600">{lowCount}</p>
            <p className="text-xs text-gray-500 mt-1">{t.lowStock}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <p className="text-2xl text-red-600">{critCount}</p>
            <p className="text-xs text-gray-500 mt-1">{t.critical}</p>
          </div>
        </div>

        {/* Multi-agent architecture */}
        <div className="bg-slate-900 rounded-xl border border-slate-700/60 p-5">
          <p className="text-xs text-slate-400 mb-5 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-400 inline-block" />
            Multi-Agent Architecture
          </p>
          <div className="flex items-center">
            {ARCH_NODES.map((node, i) => {
              const active = isNodeActive(node.id)
              const lineActive = active || (i + 1 < ARCH_NODES.length && isNodeActive(ARCH_NODES[i + 1].id))
              return (
                <div key={node.id} className="flex items-center flex-1 last:flex-none">
                  {/* Node — fixed size so all boxes are identical */}
                  <div className={`flex flex-col items-center justify-center rounded-xl border transition-all duration-500 ${
                    active
                      ? 'bg-violet-600 border-violet-400 text-white shadow-[0_0_18px_rgba(139,92,246,0.55)]'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`} style={{ width: 88, height: 80, flexShrink: 0 }}>
                    <span className="text-2xl leading-none">{node.icon}</span>
                    <span className="text-[11px] font-semibold mt-1.5 whitespace-nowrap">{node.label}</span>
                    <span className={`flex items-center gap-1 text-[9px] mt-1 transition-opacity duration-300 ${active ? 'opacity-100 text-violet-200' : 'opacity-0'}`}>
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-violet-300 opacity-75" />
                        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-violet-200" />
                      </span>
                      active
                    </span>
                  </div>

                  {/* Connector — only between nodes, stretches to fill gap */}
                  {i < ARCH_NODES.length - 1 && (
                    <div className="flex-1 flex items-center px-2" style={{ minWidth: 20 }}>
                      <div className={`flex-1 h-px transition-colors duration-500 ${lineActive ? 'bg-violet-500' : 'bg-slate-600'}`} />
                      <svg width="10" height="14" viewBox="0 0 10 14" fill="none" style={{ flexShrink: 0 }}>
                        <path d="M2 2 L8 7 L2 12" stroke={lineActive ? '#a78bfa' : '#475569'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

          {/* Left: feed + inventory */}
          <div className="xl:col-span-2 space-y-5">

            {/* Live agent feed */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-red-400 inline-block" />
                  <span className="w-2 h-2 rounded-full bg-yellow-400 inline-block" />
                  <span className="w-2 h-2 rounded-full bg-green-400 inline-block" />
                  <span className="text-xs text-gray-500 ml-1 font-mono">⚡ {t.agentFeed}</span>
                </div>
                {!agentDone
                  ? <span className="text-xs text-green-600 animate-pulse font-mono">● RUNNING</span>
                  : countdown !== null
                  ? <span className="text-xs text-gray-400 font-mono">⏳ {Math.floor(countdown / 60)}m {countdown % 60}s</span>
                  : null
                }
              </div>
              <div
                ref={feedRef}
                className="h-44 overflow-y-auto p-3 font-mono text-xs space-y-1 bg-gray-50"
              >
                {events.length === 0 ? (
                  <p className="text-gray-400 italic">{t.noData}</p>
                ) : (
                  events.map((ev, i) => (
                    <div key={i} className="flex gap-2">
                      <span className="text-gray-400 shrink-0">{ev.timestamp}</span>
                      <span className="text-gray-400 shrink-0">[{ev.agent}]</span>
                      <span className={`${EVENT_COLOR[ev.type] || 'text-gray-600'} break-words`}>
                        {ev.icon} {ev.message}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Inventory table */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-sm text-gray-700">📦 Inventory</h2>
                {/* Filter pills */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {([
                    { key: 'all',      label: t.dash_filter_all,      count: products.length,                                                                                        activeClass: 'bg-blue-600 text-white' },
                    { key: 'critical', label: t.dash_filter_critical, count: products.filter(p => p.current_stock === 0 || p.current_stock <= reorderAt(p) * 0.5).length,           activeClass: 'bg-red-600 text-white' },
                    { key: 'low',      label: t.dash_filter_low,      count: products.filter(p => p.current_stock > reorderAt(p) * 0.5 && p.current_stock <= reorderAt(p)).length,  activeClass: 'bg-yellow-500 text-white' },
                    { key: 'ok',       label: t.dash_filter_ok,       count: products.filter(p => p.current_stock > reorderAt(p)).length,                                           activeClass: 'bg-green-600 text-white' },
                  ] as const).map(f => (
                    <button
                      key={f.key}
                      onClick={() => setStockFilter(f.key)}
                      className={`px-2.5 py-1 rounded-full text-xs transition-colors ${stockFilter === f.key ? f.activeClass : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                    >
                      {f.label} ({f.count})
                    </button>
                  ))}
                </div>
              </div>
              <div className="overflow-x-auto">
                <div className="grid text-xs text-gray-400 border-b border-gray-100 px-4 py-2.5 bg-gray-50" style={{ gridTemplateColumns: '2fr 1fr 1fr 1.5fr 1.5fr' }}>
                  <span>{t.dash_col_product}</span><span>{t.dash_col_stock}</span><span>{t.dash_col_status}</span><span>{t.dash_col_ai}</span><span>{t.dash_col_price}</span>
                </div>
                <div className="divide-y divide-gray-100">
                  {products.length === 0 && (
                    <div className="px-4 py-8 text-center text-sm text-gray-400">{t.noData}</div>
                  )}
                  {products
                    .filter(p => {
                      if (stockFilter === 'critical') return p.current_stock === 0 || p.current_stock <= reorderAt(p) * 0.5
                      if (stockFilter === 'low')      return p.current_stock > reorderAt(p) * 0.5 && p.current_stock <= reorderAt(p)
                      if (stockFilter === 'ok')       return p.current_stock > reorderAt(p)
                      return true
                    })
                    .map(p => {
                      const isCritical = p.current_stock === 0 || p.current_stock <= reorderAt(p) * 0.5
                      const needsRestock = p.current_stock <= reorderAt(p)
                      const keywords = p.name.toLowerCase().split(/\s+/).filter(w => w.length > 2)
                      const matches = needsRestock
                        ? [...marketPrices].filter(mp => keywords.some(kw => mp.item_name.toLowerCase().includes(kw))).sort((a, b) => a.price - b.price)
                        : []
                      const best = matches[0] ?? null
                      const extraCount = best ? matches.filter(m => m.price === best.price).length - 1 : 0

                      return (
                        <div
                          key={p.id}
                          className={`grid items-center px-4 py-3 hover:bg-gray-50 transition-colors ${
                            p.current_stock === 0 ? 'bg-red-50/50' : p.current_stock <= reorderAt(p) ? 'bg-yellow-50/50' : ''
                          }`}
                          style={{ gridTemplateColumns: '2fr 1fr 1fr 1.5fr 1.5fr' }}
                        >
                          <div>
                            <p className="text-sm text-gray-900">{p.name}</p>
                            <p className="text-xs text-gray-400">{p.category} · {p.sku}</p>
                          </div>
                          <div>
                            <span className={`text-sm ${p.current_stock <= reorderAt(p) ? 'text-red-600' : 'text-gray-700'}`}>
                              {p.current_stock} {p.unit}
                            </span>
                            <p className="text-xs text-gray-400">{t.dash_limit}: {reorderAt(p)}</p>
                          </div>
                          <div>{stockBadge(p)}</div>
                          <div>
                            {p.ai_assessment ? (
                              <div>
                                <p className="text-xs text-gray-600 truncate">{p.ai_assessment}</p>
                                {p.ai_recommended_action && (
                                  <p className="text-xs text-gray-400 truncate">{p.ai_recommended_action}</p>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-gray-300">—</span>
                            )}
                          </div>
                          <div>
                            {needsRestock ? (
                              best ? (
                                <div>
                                  <p className="text-sm text-green-600 tabular-nums">RM {best.price.toFixed(2)}</p>
                                  <p className="text-xs text-gray-500 truncate">{best.premise_name}</p>
                                  <p className="text-[11px] text-gray-400 truncate">{best.district}</p>
                                  {extraCount > 0 && <p className="text-[11px] text-blue-500">+{extraCount} {t.dash_other}</p>}
                                </div>
                              ) : (
                                <span className="text-xs text-gray-300">{t.dash_no_data_price}</span>
                              )
                            ) : (
                              <span className="text-xs text-gray-300">—</span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                </div>
              </div>
            </div>
          </div>

          {/* Right: restock budget + price intelligence */}
          <div className="space-y-5">

          <RestockBudgetCard products={products} cashOnHand={cashOnHand} language={lang} />

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-sm text-gray-700">💹 {t.priceIntel}</h2>
              <button
                onClick={fetchPrices}
                disabled={fetchingPrices}
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 disabled:opacity-50"
              >
                <RefreshCw size={12} className={fetchingPrices ? 'animate-spin' : ''} />
                {fetchingPrices ? t.loading : t.refresh}
              </button>
            </div>
            <div className="p-3 space-y-3 overflow-y-auto max-h-[420px]">
              {Object.keys(priceByItem).length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-xs text-gray-400 mb-3">{t.noPrice}</p>
                  <button
                    onClick={fetchPrices}
                    disabled={fetchingPrices}
                    className="px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg disabled:opacity-50"
                  >
                    {t.fetchPrice}
                  </button>
                </div>
              ) : (
                Object.entries(priceByItem).map(([itemName, stores]) => {
                  const cheapest = stores[0]
                  const inStock = isInInventory(itemName)
                  return (
                    <div key={itemName} className={`rounded-lg p-3 border ${inStock ? 'border-blue-200 bg-blue-50/50' : 'border-gray-100 bg-gray-50'}`}>
                      <div className="flex items-start justify-between gap-1 mb-1">
                        <p className="text-xs text-gray-700 truncate flex-1">{itemName}</p>
                        {inStock && <span className="text-[10px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded shrink-0">{t.yourStock}</span>}
                      </div>
                      <p className="text-base text-green-600">RM{cheapest.price.toFixed(2)}</p>
                      <p className="text-xs text-gray-400 truncate">{cheapest.premise_name} · {cheapest.district}</p>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          </div>{/* end right column */}

        </div>
      </div>
    </div>
  )
}
