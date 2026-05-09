'use client'
import { useEffect, useRef, useState, useCallback } from 'react'
import axios from 'axios'
import { RefreshCw, FastForward, Globe, RotateCcw, Package, TrendingDown, AlertTriangle, Bot, ChevronDown, ChevronUp } from 'lucide-react'
import RestockBudgetCard from '../components/RestockBudgetCard'
import FestiveBanner from '../components/RamadanBanner'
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

const AGENT_PILLS = [
  { id: 'orchestrator', label: 'Orchestrator', icon: '🤖', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  { id: 'stock',        label: 'Stock',        icon: '📦', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  { id: 'price',        label: 'Price',        icon: '🌐', color: 'bg-violet-100 text-violet-700 border-violet-200' },
  { id: 'financial',    label: 'Financial',    icon: '💰', color: 'bg-amber-100 text-amber-700 border-amber-200' },
  { id: 'telegram',     label: 'Telegram',     icon: '📱', color: 'bg-teal-100 text-teal-700 border-teal-200' },
]

const EVENT_BG: Record<string, string> = {
  start:    'bg-blue-50 border-blue-200 text-blue-800',
  thinking: 'bg-purple-50 border-purple-200 text-purple-800',
  result:   'bg-green-50 border-green-200 text-green-800',
  alert:    'bg-red-50 border-red-200 text-red-800',
  insight:  'bg-yellow-50 border-yellow-200 text-yellow-800',
  warning:  'bg-orange-50 border-orange-200 text-orange-800',
  decision: 'bg-cyan-50 border-cyan-200 text-cyan-800',
  done:     'bg-emerald-50 border-emerald-200 text-emerald-800',
  error:    'bg-red-50 border-red-200 text-red-900',
}

export default function Dashboard() {
  const { t, lang, setLang } = useLanguage()
  const [ownerName, setOwnerName] = useState('Puan Azizah')
  const [langOpen, setLangOpen] = useState(false)
  const [showDemoTools, setShowDemoTools] = useState(false)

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
      return <span className="px-3 py-1 bg-red-100 text-red-700 text-sm font-medium rounded-full border border-red-200">{t.critical_badge}</span>
    if (p.current_stock <= threshold)
      return <span className="px-3 py-1 bg-yellow-100 text-yellow-700 text-sm font-medium rounded-full border border-yellow-200">{t.low}</span>
    return <span className="px-3 py-1 bg-green-100 text-green-700 text-sm font-medium rounded-full border border-green-200">{t.ok}</span>
  }

  function getAgentId(agentName: string | null) {
    if (!agentName) return null
    const map: Record<string, string> = {
      'Stock Agent': 'stock', 'Price Agent': 'price', 'Financial Agent': 'financial',
      'Telegram Agent': 'telegram', 'Orchestrator': 'orchestrator',
    }
    return map[agentName] ?? null
  }

  const priceByItem: Record<string, MarketPrice[]> = {}
  for (const mp of marketPrices) {
    priceByItem[mp.item_name] = priceByItem[mp.item_name] || []
    priceByItem[mp.item_name].push(mp)
  }
  for (const k of Object.keys(priceByItem)) priceByItem[k].sort((a, b) => a.price - b.price)

  const inventoryWords = products.flatMap(p => p.name.toLowerCase().split(/\s+/).filter(w => w.length > 3))
  const isInInventory = (name: string) => inventoryWords.some(w => name.toLowerCase().includes(w))

  const activeAgentId = getAgentId(activeAgent)

  return (
    <div className="min-h-screen bg-gray-50 px-4 sm:px-6 py-6 pb-20 sm:pb-6">
      <div className="max-w-6xl mx-auto space-y-5">

        {/* ── Page header ── */}
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{t.dash_title}</h1>
            <p className="text-base text-gray-500 mt-1">
              {t.greeting},{' '}
              <span className="font-semibold bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">
                {ownerName}
              </span>!
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Language */}
            <div className="relative">
              <button
                onClick={() => setLangOpen(o => !o)}
                className="flex items-center gap-1.5 px-3 py-2 text-sm bg-white border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50 shadow-sm"
              >
                <Globe size={15} />
                {LANGUAGE_FLAGS[lang]}
              </button>
              {langOpen && (
                <div className="absolute right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-50 py-1 min-w-[130px]">
                  {Object.entries(LANGUAGE_FLAGS).map(([code, label]) => (
                    <button
                      key={code}
                      onClick={() => { setLang(code as 'ms' | 'en' | 'zh' | 'ta'); setLangOpen(false) }}
                      className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${lang === code ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-700 hover:bg-gray-50'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Demo tools toggle */}
            <button
              onClick={() => setShowDemoTools(v => !v)}
              className="flex items-center gap-1.5 px-3 py-2 text-sm bg-white border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50 shadow-sm"
            >
              Demo Tools {showDemoTools ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>
        </div>

        {/* Demo tools (collapsed by default) */}
        {showDemoTools && (
          <div className="flex items-center gap-3 flex-wrap bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <span className="text-sm text-gray-500 font-medium">Alat Demo:</span>
            <button
              onClick={simulateDays}
              disabled={simulating || !agentDone}
              className="flex items-center gap-2 px-4 py-2 text-sm bg-blue-50 border border-blue-200 rounded-xl text-blue-700 hover:bg-blue-100 disabled:opacity-50"
            >
              <FastForward size={14} />
              {simulating ? t.simulating : t.simulate}
            </button>
            <button
              onClick={resetStock}
              disabled={resetting || !agentDone}
              className="flex items-center gap-2 px-4 py-2 text-sm bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              <RotateCcw size={14} className={resetting ? 'animate-spin' : ''} />
              {resetting ? t.resetting : t.resetStock}
            </button>
          </div>
        )}

        {/* ── Stats row ── */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-blue-500 rounded-2xl shadow-md shadow-blue-200 p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
              <Package size={22} className="text-white" />
            </div>
            <div>
              <p className="text-4xl font-bold text-white leading-none">{products.length}</p>
              <p className="text-sm text-blue-100 mt-1">{t.totalProducts}</p>
            </div>
          </div>
          <div className="bg-amber-400 rounded-2xl shadow-md shadow-amber-200 p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
              <TrendingDown size={22} className="text-white" />
            </div>
            <div>
              <p className="text-4xl font-bold text-white leading-none">{lowCount}</p>
              <p className="text-sm text-amber-100 mt-1">{t.lowStock}</p>
            </div>
          </div>
          <div className="bg-red-500 rounded-2xl shadow-md shadow-red-200 p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
              <AlertTriangle size={22} className="text-white" />
            </div>
            <div>
              <p className="text-4xl font-bold text-white leading-none">{critCount}</p>
              <p className="text-sm text-red-100 mt-1">{t.critical}</p>
            </div>
          </div>
        </div>

        {/* ── Festive demand predictor ── */}
        <FestiveBanner />

        {/* ── AI Status Card (replaces dark Multi-Agent block) ── */}
        <div className={`rounded-2xl border-2 p-5 shadow-md ${
          !agentDone
            ? 'bg-blue-50 border-blue-300'
            : 'bg-white border-gray-200'
        }`}>
          <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${!agentDone ? 'bg-blue-600' : 'bg-gray-100'}`}>
                <Bot size={22} className={!agentDone ? 'text-white' : 'text-gray-500'} />
              </div>
              <div>
                <p className="font-semibold text-gray-800">
                  {!agentDone ? '🤖 AI sedang bekerja untuk anda...' : '✅ AI Warung — Sedia'}
                </p>
                <p className="text-sm text-gray-500">
                  {!agentDone
                    ? 'Sedang semak stok, harga & kewangan secara automatik'
                    : countdown !== null
                    ? `⏳ Semakan seterusnya dalam ${Math.floor(countdown / 60)}m ${countdown % 60}s`
                    : 'Semua data dikemas kini'}
                </p>
              </div>
            </div>
            <button
              onClick={startAgent}
              disabled={!agentDone}
              className="flex items-center gap-2 px-4 py-2 text-sm bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              <RefreshCw size={14} className={!agentDone ? 'animate-spin' : ''} />
              {!agentDone ? t.running : 'Jalankan AI'}
            </button>
          </div>

          {/* Agent pills */}
          <div className="flex flex-wrap gap-2">
            {AGENT_PILLS.map(pill => {
              const isActive = activeAgentId === pill.id && !agentDone
              return (
                <span
                  key={pill.id}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-all duration-300 ${
                    isActive
                      ? `${pill.color} ring-2 ring-offset-1 ring-current`
                      : `bg-gray-50 text-gray-400 border-gray-200`
                  }`}
                >
                  {pill.icon} {pill.label}
                  {isActive && (
                    <span className="relative flex h-2 w-2 ml-1">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-current" />
                    </span>
                  )}
                </span>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

          {/* ── Left: feed + inventory ── */}
          <div className="xl:col-span-2 space-y-5">

            {/* Live agent feed — human-readable style */}
            <div className="bg-violet-50/40 rounded-2xl border-2 border-violet-200 shadow-md overflow-hidden">
              <div className="px-5 py-4 border-b-2 border-violet-100 bg-violet-50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-lg">⚡</span>
                  <span className="font-semibold text-violet-800">{t.agentFeed}</span>
                </div>
                {!agentDone
                  ? <span className="text-sm text-blue-600 font-medium animate-pulse">● Berjalan...</span>
                  : countdown !== null
                  ? <span className="text-sm text-gray-400">{Math.floor(countdown / 60)}m {countdown % 60}s</span>
                  : null
                }
              </div>
              <div ref={feedRef} className="h-52 overflow-y-auto p-4 space-y-2">
                {events.length === 0 ? (
                  <p className="text-gray-400 text-sm italic text-center pt-8">{t.noData}</p>
                ) : (
                  events.map((ev, i) => (
                    <div
                      key={i}
                      className={`flex items-start gap-3 px-3 py-2 rounded-xl border text-sm ${EVENT_BG[ev.type] || 'bg-gray-50 border-gray-200 text-gray-700'}`}
                    >
                      <span className="text-base leading-snug">{ev.icon}</span>
                      <div className="flex-1 min-w-0">
                        <span className="font-medium">[{ev.agent}]</span>{' '}
                        <span className="break-words">{ev.message}</span>
                      </div>
                      <span className="text-xs opacity-60 shrink-0 pt-0.5">{ev.timestamp}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Inventory table */}
            <div className="bg-emerald-50/30 rounded-2xl border-2 border-emerald-200 shadow-md overflow-hidden">
              <div className="px-5 py-4 border-b-2 border-emerald-100 bg-emerald-50 flex items-center justify-between flex-wrap gap-3">
                <h2 className="font-semibold text-emerald-800 flex items-center gap-2">
                  <Package size={18} className="text-emerald-600" /> Inventori
                </h2>
                {/* Filter pills */}
                <div className="flex items-center gap-2 flex-wrap">
                  {([
                    { key: 'all',      label: t.dash_filter_all,      count: products.length,                                                                                        activeClass: 'bg-blue-600 text-white border-blue-600' },
                    { key: 'critical', label: t.dash_filter_critical, count: products.filter(p => p.current_stock === 0 || p.current_stock <= reorderAt(p) * 0.5).length,           activeClass: 'bg-red-600 text-white border-red-600' },
                    { key: 'low',      label: t.dash_filter_low,      count: products.filter(p => p.current_stock > reorderAt(p) * 0.5 && p.current_stock <= reorderAt(p)).length,  activeClass: 'bg-yellow-500 text-white border-yellow-500' },
                    { key: 'ok',       label: t.dash_filter_ok,       count: products.filter(p => p.current_stock > reorderAt(p)).length,                                           activeClass: 'bg-emerald-600 text-white border-emerald-600' },
                  ] as const).map(f => (
                    <button
                      key={f.key}
                      onClick={() => setStockFilter(f.key)}
                      className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${stockFilter === f.key ? f.activeClass : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'}`}
                    >
                      {f.label} ({f.count})
                    </button>
                  ))}
                </div>
              </div>
              <div className="overflow-x-auto">
                {/* 3-column simplified header */}
                <div className="grid text-sm font-semibold text-emerald-700 border-b border-emerald-100 px-5 py-3 bg-emerald-50/60" style={{ gridTemplateColumns: '2fr 1fr 1.5fr' }}>
                  <span>{t.dash_col_product}</span>
                  <span>{t.dash_col_status}</span>
                  <span>{t.dash_col_price}</span>
                </div>
                <div className="divide-y divide-gray-100">
                  {products.length === 0 && (
                    <div className="px-5 py-10 text-center text-sm text-gray-400">{t.noData}</div>
                  )}
                  {products
                    .filter(p => {
                      if (stockFilter === 'critical') return p.current_stock === 0 || p.current_stock <= reorderAt(p) * 0.5
                      if (stockFilter === 'low')      return p.current_stock > reorderAt(p) * 0.5 && p.current_stock <= reorderAt(p)
                      if (stockFilter === 'ok')       return p.current_stock > reorderAt(p)
                      return true
                    })
                    .map(p => {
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
                          className={`grid items-center px-5 py-4 hover:bg-gray-50 transition-colors ${
                            p.current_stock === 0 ? 'bg-red-50/60' : needsRestock ? 'bg-yellow-50/60' : ''
                          }`}
                          style={{ gridTemplateColumns: '2fr 1fr 1.5fr' }}
                        >
                          <div>
                            <p className="text-base font-medium text-gray-900">{p.name}</p>
                            <p className="text-sm text-gray-400">{p.category} · {p.current_stock} {p.unit}</p>
                          </div>
                          <div>{stockBadge(p)}</div>
                          <div>
                            {needsRestock ? (
                              best ? (
                                <div>
                                  <p className="text-base font-semibold text-green-600">RM {best.price.toFixed(2)}</p>
                                  <p className="text-sm text-gray-500 truncate">{best.premise_name}</p>
                                  {extraCount > 0 && <p className="text-sm text-blue-500">+{extraCount} {t.dash_other}</p>}
                                </div>
                              ) : (
                                <span className="text-sm text-gray-400">{t.dash_no_data_price}</span>
                              )
                            ) : (
                              <span className="text-sm text-gray-300">—</span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                </div>
              </div>
            </div>
          </div>

          {/* ── Right: restock budget + price intelligence ── */}
          <div className="space-y-5">
            <RestockBudgetCard products={products} cashOnHand={cashOnHand} language={lang} />

            <div className="bg-amber-50/30 rounded-2xl border-2 border-amber-200 shadow-md overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b-2 border-amber-100 bg-amber-50 flex items-center justify-between">
                <h2 className="font-semibold text-amber-800 flex items-center gap-2">
                  💹 {t.priceIntel}
                </h2>
                <button
                  onClick={fetchPrices}
                  disabled={fetchingPrices}
                  className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-800 disabled:opacity-50"
                >
                  <RefreshCw size={13} className={fetchingPrices ? 'animate-spin' : ''} />
                  {fetchingPrices ? t.loading : t.refresh}
                </button>
              </div>
              <div className="p-4 space-y-3 overflow-y-auto max-h-[440px]">
                {Object.keys(priceByItem).length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-sm text-gray-400 mb-3">{t.noPrice}</p>
                    <button
                      onClick={fetchPrices}
                      disabled={fetchingPrices}
                      className="px-4 py-2 text-sm bg-blue-600 text-white rounded-xl disabled:opacity-50 hover:bg-blue-700 transition-colors"
                    >
                      {t.fetchPrice}
                    </button>
                  </div>
                ) : (
                  Object.entries(priceByItem).map(([itemName, stores]) => {
                    const cheapest = stores[0]
                    const inStock = isInInventory(itemName)
                    return (
                      <div key={itemName} className={`rounded-xl p-4 border ${inStock ? 'border-blue-200 bg-blue-50' : 'border-gray-100 bg-gray-50'}`}>
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <p className="text-sm font-medium text-gray-800 flex-1">{itemName}</p>
                          {inStock && <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full shrink-0 font-medium">{t.yourStock}</span>}
                        </div>
                        <p className="text-xl font-bold text-green-600">RM{cheapest.price.toFixed(2)}</p>
                        <p className="text-sm text-gray-500 truncate">{cheapest.premise_name} · {cheapest.district}</p>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
