'use client'
import { useEffect, useRef, useState, useCallback } from 'react'
import axios from 'axios'
import { RefreshCw, FastForward, Globe, RotateCcw } from 'lucide-react'
import RestockBudgetCard from '../components/RestockBudgetCard'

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

interface Settings {
  owner_name: string
  language: string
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

const UI_TEXT = {
  ms: {
    runAgent: 'Semakan AI', running: 'AI sedang bekerja...', simulate: 'Simulasi 3 Hari',
    simulating: 'Simulasi berjalan...', totalProducts: 'Jumlah Barang', lowStock: 'Stok Rendah',
    critical: 'Kritikal / Kosong', agentFeed: 'Log AI Langsung', priceIntel: 'Harga Pasaran',
    ok: '🟢 OK', low: '🟡 Rendah', critical_badge: '🔴 Kritikal',
    noData: 'AI memantau... sedang menganalisis stok.', greeting: 'Selamat datang',
    resetStock: 'Reset Stok', resetting: 'Muat semula...', nextCheck: 'Semakan dalam',
  },
  en: {
    runAgent: 'Run AI Check', running: 'AI is working...', simulate: 'Simulate 3 Days',
    simulating: 'Simulating...', totalProducts: 'Total Products', lowStock: 'Low Stock',
    critical: 'Critical / Empty', agentFeed: 'Live Agent Log', priceIntel: 'Market Prices',
    ok: '🟢 OK', low: '🟡 Low', critical_badge: '🔴 Critical',
    noData: 'AI monitoring... analysing stock.', greeting: 'Welcome',
    resetStock: 'Reset Stock', resetting: 'Resetting...', nextCheck: 'Next check in',
  },
  zh: {
    runAgent: '运行AI检查', running: 'AI正在工作...', simulate: '模拟3天',
    simulating: '模拟中...', totalProducts: '商品总数', lowStock: '库存不足',
    critical: '紧急 / 空', agentFeed: '实时Agent日志', priceIntel: '市场价格',
    ok: '🟢 正常', low: '🟡 偏低', critical_badge: '🔴 紧急',
    noData: 'AI监控中...', greeting: '欢迎',
    resetStock: '重置库存', resetting: '重置中...', nextCheck: '下次检查',
  },
  ta: {
    runAgent: 'AI இயக்கு', running: 'AI வேலை செய்கிறது...', simulate: '3 நாட்கள் உருவகம்',
    simulating: 'உருவகம்...', totalProducts: 'மொத்த பொருட்கள்', lowStock: 'குறைந்த சரக்கு',
    critical: 'அவசரம் / காலி', agentFeed: 'நேரடி Agent பதிவு', priceIntel: 'சந்தை விலைகள்',
    ok: '🟢 சரி', low: '🟡 குறைவு', critical_badge: '🔴 அவசரம்',
    noData: 'AI கண்காணிக்கிறது...', greeting: 'வரவேற்கிறோம்',
    resetStock: 'சரக்கு மீட்டமை', resetting: 'மீட்டமைக்கிறது...', nextCheck: 'அடுத்த சோதனை',
  },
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
  const [products, setProducts] = useState<Product[]>([])
  const [settings, setSettings] = useState<Settings>({ owner_name: 'Puan Azizah', language: 'ms' })
  const [savingLang, setSavingLang] = useState(false)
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
  const [simulating, setSimulating] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [countdown, setCountdown] = useState<number | null>(null)

  // auto-loop refs — declared before any useEffect that references them
  const autoStarted = useRef(false)
  const loopTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const countdownTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  function clearLoop() {
    if (loopTimer.current) clearTimeout(loopTimer.current)
    if (countdownTimer.current) clearInterval(countdownTimer.current)
    loopTimer.current = null; countdownTimer.current = null
  }

  const t = UI_TEXT[settings.language as keyof typeof UI_TEXT] || UI_TEXT.ms

  const fetchInventory = useCallback(async () => {
    try { const r = await axios.get(`${API}/api/inventory`); setProducts(r.data) } catch {}
  }, [])

  const fetchSettings = useCallback(async () => {
    try { const r = await axios.get(`${API}/api/settings`); setSettings(r.data) } catch {}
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

  // Auto-loop: when agent finishes, wait 2 min then run again.
  // Declared before the mount effect so autoStarted.current is false on first fire.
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

  // Auto-start on page load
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
    startAgent() // immediately analyse after stock is burned down
  }

  async function resetStock() {
    setResetting(true)
    await axios.post(`${API}/api/inventory/reset`)
    await fetchInventory()
    setResetting(false)
    startAgent() // run agent after refill so it detects stock is now OK
  }

  async function changeLanguage(lang: string) {
    setSavingLang(true); setLangOpen(false)
    await axios.post(`${API}/api/settings`, { language: lang })
    setSettings(prev => ({ ...prev, language: lang }))
    setSavingLang(false)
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
    const t2 = reorderAt(p)
    if (p.current_stock === 0 || p.current_stock <= t2 * 0.5)
      return <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full">{t.critical_badge}</span>
    if (p.current_stock <= t2)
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
            <h1 className="text-2xl text-gray-900">Dashboard</h1>
            <p className="text-sm text-gray-500 mt-0.5">{t.greeting}, {settings.owner_name}!</p>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Language dropdown */}
            <div className="relative">
              <button
                onClick={() => setLangOpen(o => !o)}
                disabled={savingLang}
                className="flex items-center gap-1.5 px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              >
                <Globe size={14} />
                {LANGUAGE_FLAGS[settings.language]}
              </button>
              {langOpen && (
                <div className="absolute right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-50 py-1 min-w-[120px]">
                  {Object.entries(LANGUAGE_FLAGS).map(([code, label]) => (
                    <button
                      key={code}
                      onClick={() => changeLanguage(code)}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${settings.language === code ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-50'}`}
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
                <><RefreshCw size={12} className="animate-spin" />AI sedang bekerja...</>
              ) : countdown !== null ? (
                <><span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />{t.nextCheck} {Math.floor(countdown / 60)}m {countdown % 60}s</>
              ) : (
                <><span className="w-2 h-2 rounded-full bg-green-400" />AI aktif</>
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
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs text-gray-500 mb-3">🧠 Multi-Agent Architecture</p>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {ARCH_NODES.map((node, i) => (
              <div key={node.id} className="flex items-center gap-1">
                <div className={`flex flex-col items-center px-3 py-2 rounded-lg border transition-all duration-300 ${
                  isNodeActive(node.id)
                    ? 'bg-blue-600 border-blue-600 text-white shadow-md scale-105'
                    : 'bg-gray-50 border-gray-200 text-gray-500'
                }`}>
                  <span className="text-lg">{node.icon}</span>
                  <span className="text-xs mt-0.5 whitespace-nowrap">{node.label}</span>
                  {isNodeActive(node.id) && (
                    <span className="text-[10px] mt-0.5 animate-pulse text-blue-100">● active</span>
                  )}
                </div>
                {i < ARCH_NODES.length - 1 && (
                  <span className="text-gray-300 text-lg">→</span>
                )}
              </div>
            ))}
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
                    { key: 'all',      label: 'Semua',    count: products.length,                                                                                        activeClass: 'bg-blue-600 text-white' },
                    { key: 'critical', label: 'Kritikal', count: products.filter(p => p.current_stock === 0 || p.current_stock <= reorderAt(p) * 0.5).length,           activeClass: 'bg-red-600 text-white' },
                    { key: 'low',      label: 'Rendah',   count: products.filter(p => p.current_stock > reorderAt(p) * 0.5 && p.current_stock <= reorderAt(p)).length,  activeClass: 'bg-yellow-500 text-white' },
                    { key: 'ok',       label: 'OK',       count: products.filter(p => p.current_stock > reorderAt(p)).length,                                           activeClass: 'bg-green-600 text-white' },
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
                  <span>PRODUK</span><span>STOK</span><span>STATUS</span><span>AI RAMALAN</span><span>HARGA TERBAIK</span>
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
                            <p className="text-xs text-gray-400">had: {reorderAt(p)}</p>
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
                                  {extraCount > 0 && <p className="text-[11px] text-blue-500">+{extraCount} lain</p>}
                                </div>
                              ) : (
                                <span className="text-xs text-gray-300">Tiada data</span>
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

          <RestockBudgetCard products={products} cashOnHand={cashOnHand} language={settings.language} />

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-sm text-gray-700">💹 {t.priceIntel}</h2>
              <button
                onClick={fetchPrices}
                disabled={fetchingPrices}
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 disabled:opacity-50"
              >
                <RefreshCw size={12} className={fetchingPrices ? 'animate-spin' : ''} />
                {fetchingPrices ? 'Memuat...' : 'Muat'}
              </button>
            </div>
            <div className="p-3 space-y-3 overflow-y-auto max-h-[420px]">
              {Object.keys(priceByItem).length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-xs text-gray-400 mb-3">Tiada data harga.</p>
                  <button
                    onClick={fetchPrices}
                    disabled={fetchingPrices}
                    className="px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg disabled:opacity-50"
                  >
                    Fetch Harga Pasaran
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
                        {inStock && <span className="text-[10px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded shrink-0">Stok Anda</span>}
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
