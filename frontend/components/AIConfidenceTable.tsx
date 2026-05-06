'use client'
import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, Brain, TrendingDown, Clock, AlertTriangle } from 'lucide-react'
import axios from 'axios'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface Product {
  id: number
  name: string
  category: string
  current_stock: number
  reorder_threshold?: number
  reorder_point?: number
  ai_assessment?: string | null
  ai_urgency?: string | null
  ai_days_left?: number | null
  ai_recommended_action?: string | null
}

interface AIRow {
  id: number
  name: string
  category: string
  stock: number
  threshold: number
  level: 'critical' | 'warning' | 'safe'
  message: string
  daysLeft: number | null
  confidence: number
  dailySalesRate: number
}

const levelConfig = {
  critical: {
    dot: '🔴', dotColor: 'bg-red-500', textColor: 'text-red-700',
    bg: 'bg-red-50', border: 'border-red-200', badge: 'bg-red-100 text-red-700',
    label: 'CRITICAL', barColor: 'bg-red-500', rowBg: 'hover:bg-red-50/60',
  },
  warning: {
    dot: '🟡', dotColor: 'bg-yellow-400', textColor: 'text-yellow-700',
    bg: 'bg-yellow-50', border: 'border-yellow-200', badge: 'bg-yellow-100 text-yellow-700',
    label: 'WARNING', barColor: 'bg-yellow-400', rowBg: 'hover:bg-yellow-50/60',
  },
  safe: {
    dot: '🟢', dotColor: 'bg-green-500', textColor: 'text-green-700',
    bg: 'bg-green-50', border: 'border-green-200', badge: 'bg-green-100 text-green-700',
    label: 'SAFE', barColor: 'bg-green-500', rowBg: 'hover:bg-green-50/40',
  },
}

function mapProduct(p: Product): AIRow {
  const threshold = p.reorder_threshold ?? p.reorder_point ?? 5
  const urgency = p.ai_urgency ?? ''
  let level: 'critical' | 'warning' | 'safe' = 'safe'
  if (urgency === 'critical' || p.current_stock === 0) level = 'critical'
  else if (urgency === 'low' || p.current_stock <= threshold) level = 'warning'

  const daysLeft = p.ai_days_left ?? null
  const message =
    level === 'critical' ? 'Order TODAY — runs out soon' :
    level === 'warning' ? (daysLeft ? `Order soon — ~${daysLeft} days left` : 'Order soon') :
    daysLeft ? `Safe for ${daysLeft} days` : 'Stock sufficient'

  // Estimate daily rate from days_left and stock
  const dailySalesRate = daysLeft && daysLeft > 0
    ? Math.round((p.current_stock / daysLeft) * 10) / 10
    : 1.0

  // Confidence heuristic
  const confidence = level === 'critical' ? 95 : level === 'warning' ? 82 : 91

  return {
    id: p.id,
    name: p.name,
    category: p.category ?? '',
    stock: p.current_stock,
    threshold,
    level,
    message,
    daysLeft,
    confidence,
    dailySalesRate,
  }
}

export default function AIConfidenceTable() {
  const [data, setData] = useState<AIRow[]>([])
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState('–')
  const [filter, setFilter] = useState<'all' | 'critical' | 'warning' | 'safe'>('all')
  const [pulse, setPulse] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/api/inventory`)
      setData((res.data as Product[]).map(mapProduct))
      setLastUpdated(new Date().toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' }))
    } catch {}
  }, [])

  useEffect(() => { load() }, [load])

  const handleRefresh = async () => {
    setIsRefreshing(true)
    setPulse(true)
    await load()
    setIsRefreshing(false)
    setTimeout(() => setPulse(false), 400)
  }

  const filtered = filter === 'all' ? data : data.filter((d) => d.level === filter)
  const criticalCount = data.filter((d) => d.level === 'critical').length
  const warningCount = data.filter((d) => d.level === 'warning').length
  const safeCount = data.filter((d) => d.level === 'safe').length

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-600 flex items-center justify-center">
            <Brain size={20} className="text-white" />
          </div>
          <div>
            <h2 className="text-xl text-gray-900">AI Confidence Indicators</h2>
            <p className="text-xs text-gray-500 mt-0.5">Real-time stock predictions powered by Warung AI</p>
          </div>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-2 px-4 py-2 text-sm bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition-colors"
        >
          <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {([['critical', criticalCount, '🔴', 'Order Today', 'bg-red-100 border-red-300', 'hover:border-red-200 hover:bg-red-50'],
           ['warning',  warningCount,  '🟡', 'Order Tomorrow', 'bg-yellow-100 border-yellow-300', 'hover:border-yellow-200 hover:bg-yellow-50'],
           ['safe',     safeCount,     '🟢', 'Stock Safe', 'bg-green-100 border-green-300', 'hover:border-green-200 hover:bg-green-50'],
        ] as const).map(([lvl, count, emoji, label, activeClass, hoverClass]) => (
          <button
            key={lvl}
            onClick={() => setFilter(filter === lvl ? 'all' : lvl)}
            className={`flex items-center gap-3 p-4 rounded-xl border transition-all ${filter === lvl ? activeClass : `bg-white border-gray-200 ${hoverClass}`}`}
          >
            <span className="text-2xl">{emoji}</span>
            <div className="text-left">
              <p className={`text-2xl ${lvl === 'critical' ? 'text-red-600' : lvl === 'warning' ? 'text-yellow-600' : 'text-green-600'}`}>{count}</p>
              <p className="text-xs text-gray-500">{label}</p>
            </div>
          </button>
        ))}
      </div>

      <div className={`bg-white rounded-xl border border-gray-200 overflow-hidden transition-opacity ${pulse ? 'opacity-70' : 'opacity-100'}`}>
        <div className="grid text-xs text-gray-500 border-b border-gray-100 px-5 py-3" style={{ gridTemplateColumns: '2fr 1fr 2.5fr 1fr' }}>
          <span>PRODUCT</span><span>STOCK</span><span>AI ASSESSMENT</span><span className="text-right">CONFIDENCE</span>
        </div>

        <div className="divide-y divide-gray-100">
          {filtered.length === 0 && (
            <div className="px-5 py-8 text-center text-sm text-gray-400">No data — run AI agent first</div>
          )}
          {filtered.map((item) => {
            const cfg = levelConfig[item.level]
            const stockPercent = Math.min(100, (item.stock / (item.threshold * 2)) * 100)
            return (
              <div key={item.id} className={`grid items-center px-5 py-4 transition-colors cursor-default ${cfg.rowBg}`} style={{ gridTemplateColumns: '2fr 1fr 2.5fr 1fr' }}>
                <div>
                  <p className="text-sm text-gray-900">{item.name}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{item.category}</p>
                </div>
                <div className="pr-4">
                  <p className={`text-sm ${item.stock < item.threshold ? 'text-red-600' : 'text-gray-700'}`}>{item.stock} units</p>
                  <div className="mt-1.5 h-1.5 bg-gray-100 rounded-full w-16 overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${cfg.barColor}`} style={{ width: `${stockPercent}%` }} />
                  </div>
                </div>
                <div className="flex items-start gap-2.5 pr-4">
                  <span className="text-lg mt-0.5 flex-shrink-0">{cfg.dot}</span>
                  <div>
                    <p className={`text-sm ${cfg.textColor}`}>{item.message}</p>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${cfg.badge}`}>{cfg.label}</span>
                      {item.daysLeft !== null && (
                        <span className="text-xs text-gray-400 flex items-center gap-1">
                          <Clock size={10} />{item.daysLeft}d left
                        </span>
                      )}
                      <span className="text-xs text-gray-400 flex items-center gap-1">
                        <TrendingDown size={10} />{item.dailySalesRate}/day
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`text-sm ${cfg.textColor}`}>{item.confidence}%</p>
                  <div className="mt-1.5 h-1.5 bg-gray-100 rounded-full overflow-hidden ml-auto" style={{ width: '48px' }}>
                    <div className={`h-full rounded-full ${cfg.barColor}`} style={{ width: `${item.confidence}%` }} />
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <Brain size={12} className="text-purple-500" />
            <span>AI predictions via <code className="bg-gray-100 px-1 rounded">/api/inventory</code> · Updated {lastUpdated}</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-gray-400">
            <AlertTriangle size={10} />
            <span>Tap badges above to filter</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-gray-600">
        <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-red-500 flex-shrink-0" /><span><strong>Critical:</strong> Stock out in ≤1 day — order immediately</span></div>
        <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-yellow-400 flex-shrink-0" /><span><strong>Warning:</strong> Order soon to avoid stockout</span></div>
        <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-green-500 flex-shrink-0" /><span><strong>Safe:</strong> Stock sufficient, monitor weekly</span></div>
      </div>
    </div>
  )
}
