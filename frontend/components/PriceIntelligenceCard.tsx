'use client'
import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, ChevronDown, TrendingUp, TrendingDown, Zap, Globe, BarChart3, AlertCircle } from 'lucide-react'
import axios from 'axios'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface MarketPrice {
  item_code: number
  item_name: string
  premise_name: string
  district: string
  price: number
}

interface PriceGroup {
  item_code: number
  item_name: string
  avgPrice: number
  minPrice: number
  maxPrice: number
  premises: string[]
}

function groupPrices(rows: MarketPrice[]): PriceGroup[] {
  const map = new Map<number, { name: string; prices: number[]; premises: string[] }>()
  for (const r of rows) {
    if (!map.has(r.item_code)) map.set(r.item_code, { name: r.item_name, prices: [], premises: [] })
    const g = map.get(r.item_code)!
    g.prices.push(r.price)
    if (!g.premises.includes(r.premise_name)) g.premises.push(r.premise_name)
  }
  return Array.from(map.entries()).map(([code, g]) => ({
    item_code: code,
    item_name: g.name,
    avgPrice: Math.round(g.prices.reduce((a, b) => a + b, 0) / g.prices.length * 100) / 100,
    minPrice: Math.min(...g.prices),
    maxPrice: Math.max(...g.prices),
    premises: g.premises,
  }))
}

export default function PriceIntelligenceCard() {
  const [groups, setGroups] = useState<PriceGroup[]>([])
  const [selectedCode, setSelectedCode] = useState<number | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastSync, setLastSync] = useState('–')
  const [fetching, setFetching] = useState(false)
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/api/market-prices`)
      const g = groupPrices(res.data as MarketPrice[])
      setGroups(g)
      if (g.length > 0 && selectedCode === null) setSelectedCode(g[0].item_code)
      setLastSync(new Date().toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' }))
    } catch {}
  }, [selectedCode])

  useEffect(() => { load() }, [load])

  const handleRefresh = async () => {
    setIsRefreshing(true)
    setFetching(true)
    try { await axios.post(`${API}/api/market-prices/fetch`) } catch {}
    await load()
    setIsRefreshing(false)
    setFetching(false)
  }

  const selected = groups.find((g) => g.item_code === selectedCode) ?? groups[0]
  const filtered = search.trim()
    ? groups.filter((g) => g.item_name.toLowerCase().includes(search.toLowerCase()))
    : groups

  if (groups.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-700 flex items-center justify-center">
            <BarChart3 size={20} className="text-white" />
          </div>
          <div>
            <h2 className="text-xl text-gray-900">AI Price Intelligence</h2>
            <p className="text-xs text-gray-500">Market prices from data.gov.my</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
          <p className="text-gray-500 text-sm mb-3">No price data loaded yet.</p>
          <button onClick={handleRefresh} disabled={fetching} className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50">
            {fetching ? 'Loading…' : '↺ Fetch Prices'}
          </button>
        </div>
      </div>
    )
  }

  const savingsVsMax = selected ? selected.maxPrice - selected.minPrice : 0
  const spreadPct = selected ? ((savingsVsMax / selected.maxPrice) * 100).toFixed(1) : '0'

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-700 flex items-center justify-center">
            <BarChart3 size={20} className="text-white" />
          </div>
          <div>
            <h2 className="text-xl text-gray-900">AI Price Intelligence</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Market prices from <span className="text-blue-600">data.gov.my</span> · Read-only
            </p>
          </div>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-2 px-4 py-2 text-sm bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition-colors"
        >
          <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
          Sync Prices
        </button>
      </div>

      {/* Search */}
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Cari barang…"
        className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />

      {/* Product Selector */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <label className="text-xs text-gray-500 mb-2 block">Select Product</label>
        <div className="relative">
          <select
            value={selectedCode ?? ''}
            onChange={(e) => setSelectedCode(Number(e.target.value))}
            className="w-full appearance-none border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white pr-10"
          >
            {groups.map((g) => (
              <option key={g.item_code} value={g.item_code}>{g.item_name}</option>
            ))}
          </select>
          <ChevronDown size={16} className="absolute right-3 top-3.5 text-gray-400 pointer-events-none" />
        </div>
      </div>

      {/* Main Price Card */}
      {selected && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-900 to-blue-700 px-6 py-5 text-white">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-blue-200 text-xs mb-1">Product</p>
                <h3 className="text-lg">{selected.item_name}</h3>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-xs bg-blue-800 px-2 py-0.5 rounded-full text-blue-200">
                    {selected.premises.length} premises
                  </span>
                </div>
              </div>
              <div className="text-right">
                <p className="text-blue-200 text-xs">Avg Market Price</p>
                <p className="text-2xl text-white mt-1">RM {selected.avgPrice.toFixed(2)}</p>
                <p className="text-xs mt-1 flex items-center gap-1 justify-end text-green-300">
                  <TrendingDown size={12} />
                  Best: RM {selected.minPrice.toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 divide-x divide-gray-100">
            <div className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <Globe size={15} className="text-blue-500" />
                <p className="text-xs text-gray-500">Lowest Price</p>
              </div>
              <p className="text-2xl text-gray-900">RM {selected.minPrice.toFixed(2)}</p>
              <p className="text-xs text-gray-400 mt-1">Best deal found</p>
              <div className="mt-3 flex items-center gap-1.5 text-xs bg-blue-50 text-blue-700 px-2.5 py-1.5 rounded-lg">
                <Zap size={11} />
                Auto-fetched · {lastSync}
              </div>
            </div>
            <div className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp size={15} className="text-orange-500" />
                <p className="text-xs text-gray-500">Highest Price</p>
              </div>
              <p className="text-2xl text-orange-600">RM {selected.maxPrice.toFixed(2)}</p>
              <p className="text-xs text-gray-400 mt-1">Max observed</p>
              <div className="mt-3 flex items-center gap-1.5 text-xs bg-orange-50 text-orange-700 px-2.5 py-1.5 rounded-lg">
                <AlertCircle size={11} />
                Spread: {spreadPct}% variance
              </div>
            </div>
          </div>
        </div>
      )}

      {/* All Products Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100">
          <h3 className="text-sm text-gray-900">All Market Prices ({filtered.length})</h3>
        </div>
        <div className="divide-y divide-gray-100 max-h-72 overflow-y-auto">
          {filtered.map((item) => (
            <button
              key={item.item_code}
              onClick={() => setSelectedCode(item.item_code)}
              className={`w-full grid items-center px-5 py-3.5 text-left transition-colors hover:bg-gray-50 ${selectedCode === item.item_code ? 'bg-blue-50 border-l-2 border-blue-600' : ''}`}
              style={{ gridTemplateColumns: '2fr 1fr 1fr 1fr' }}
            >
              <div>
                <p className="text-sm text-gray-900 truncate">{item.item_name}</p>
                <p className="text-xs text-gray-400">{item.premises.length} premises</p>
              </div>
              <div className="text-sm text-green-600">RM {item.minPrice.toFixed(2)}</div>
              <div className="text-sm text-gray-700">RM {item.avgPrice.toFixed(2)}</div>
              <div className="text-right">
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                  {item.premises.length} premises
                </span>
              </div>
            </button>
          ))}
        </div>
        <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 grid text-xs text-gray-400" style={{ gridTemplateColumns: '2fr 1fr 1fr 1fr' }}>
          <span>PRODUCT</span><span>MIN</span><span>AVG</span><span className="text-right">STORES</span>
        </div>
      </div>

      <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4">
        <AlertCircle size={15} className="text-amber-600 mt-0.5 flex-shrink-0" />
        <p className="text-xs text-amber-800">
          <strong>Read-only:</strong> Prices auto-fetched from <code className="bg-amber-100 px-1 rounded">data.gov.my PriceCatcher</code>. Last sync: {lastSync}.
        </p>
      </div>
    </div>
  )
}
