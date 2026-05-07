'use client'
import { useState, useEffect, useCallback } from 'react'
import { Package, Search, RefreshCw, Brain, BarChart3 } from 'lucide-react'
import axios from 'axios'
import AIConfidenceTable from '../../components/AIConfidenceTable'
import PriceIntelligenceCard from '../../components/PriceIntelligenceCard'
import { useLanguage } from '../../lib/LanguageContext'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface Product {
  id: number
  name: string
  sku: string
  category: string
  current_stock: number
  reorder_point?: number
  reorder_threshold?: number
  reorder_qty?: number
  unit: string
  unit_cost?: number
  selling_price: number
  ai_assessment?: string | null
  ai_urgency?: string | null
  ai_days_left?: number | null
  ai_recommended_action?: string | null
}

interface MarketPrice {
  item_name: string
  premise_name: string
  district: string
  price: number
}

type Tab = 'stock' | 'ai' | 'prices'

function reorderAt(p: Product) { return p.reorder_threshold ?? p.reorder_point ?? 0 }

function StockBadge({ p }: { p: Product }) {
  const { t } = useLanguage()
  const threshold = reorderAt(p)
  if (p.current_stock === 0)
    return <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full">{t.badge_empty}</span>
  if (p.current_stock <= threshold * 0.5)
    return <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full">{t.badge_critical}</span>
  if (p.current_stock <= threshold)
    return <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs rounded-full">{t.badge_low}</span>
  return <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">{t.badge_ok}</span>
}

export default function InventoryPage() {
  const { t } = useLanguage()
  const [tab, setTab] = useState<Tab>('stock')
  const [products, setProducts] = useState<Product[]>([])
  const [marketPrices, setMarketPrices] = useState<MarketPrice[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [lastUpdated, setLastUpdated] = useState('–')

  const loadPrices = useCallback(async () => {
    try {
      const mktRes = await axios.get(`${API}/api/market-prices`).catch(() => ({ data: [] }))
      setMarketPrices(mktRes.data)
    } catch {}
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [invRes, mktRes] = await Promise.all([
        axios.get(`${API}/api/inventory`),
        axios.get(`${API}/api/market-prices`).catch(() => ({ data: [] })),
      ])
      setProducts(invRes.data)
      setMarketPrices(mktRes.data)
      setLastUpdated(new Date().toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' }))
    } catch {}
    setLoading(false)
  }, [])

  function getBestMarketPrice(product: Product): { price: number; premise: string; extraCount: number } | null {
    if (product.current_stock > reorderAt(product)) return null
    const keywords = product.name.toLowerCase().split(/\s+/).filter(w => w.length > 2)
    if (keywords.length === 0) return null
    const matches = marketPrices.filter(mp =>
      keywords.some(kw => mp.item_name.toLowerCase().includes(kw))
    )
    if (matches.length === 0) return null
    const sorted = [...matches].sort((a, b) => a.price - b.price)
    const lowest = sorted[0].price
    const atLowest = sorted.filter(m => m.price === lowest)
    return { price: lowest, premise: sorted[0].premise_name, extraCount: atLowest.length - 1 }
  }

  useEffect(() => { load() }, [load])

  // Re-fetch market prices every 30s so agent-searched prices appear without manual refresh
  useEffect(() => {
    const interval = setInterval(loadPrices, 30_000)
    return () => clearInterval(interval)
  }, [loadPrices])

  const filtered = search.trim()
    ? products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()) || p.category?.toLowerCase().includes(search.toLowerCase()))
    : products

  const lowCount = products.filter((p) => p.current_stock <= reorderAt(p)).length
  const critCount = products.filter((p) => p.current_stock === 0 || p.current_stock <= reorderAt(p) * 0.5).length

  const TABS = [
    { id: 'stock' as Tab,   label: t.inv_tab_stock,   icon: <Package size={15} /> },
    { id: 'ai' as Tab,     label: t.inv_tab_ai,     icon: <Brain size={15} /> },
    { id: 'prices' as Tab,  label: t.inv_tab_prices,  icon: <BarChart3 size={15} /> },
  ]

  return (
    <div className="min-h-screen bg-gray-50 px-4 sm:px-6 py-6">
      <div className="max-w-5xl mx-auto space-y-5">

        {/* Page Header */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl text-gray-900">{t.inv_title}</h1>
            <p className="text-sm text-gray-500 mt-0.5">{products.length} {t.inv_subtitle_products} · {t.inv_subtitle_updated} {lastUpdated}</p>
          </div>
          <button onClick={load} disabled={loading} className="flex items-center gap-2 px-4 py-2 text-sm bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 disabled:opacity-50">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            {t.refresh}
          </button>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <p className="text-2xl text-blue-600">{products.length}</p>
            <p className="text-xs text-gray-500 mt-1">{t.inv_total}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <p className="text-2xl text-yellow-600">{lowCount}</p>
            <p className="text-xs text-gray-500 mt-1">{t.inv_low}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <p className="text-2xl text-red-600">{critCount}</p>
            <p className="text-xs text-gray-500 mt-1">{t.inv_critical}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-white border border-gray-200 rounded-xl p-1">
          {TABS.map((tab_item) => (
            <button
              key={tab_item.id}
              onClick={() => setTab(tab_item.id)}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm transition-colors ${tab === tab_item.id ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              {tab_item.icon}{tab_item.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {tab === 'stock' && (
          <div className="space-y-4">
            {/* Search */}
            <div className="relative">
              <Search size={16} className="absolute left-3 top-3 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.inv_search}
                className="w-full pl-9 pr-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              />
            </div>

            {/* Stock Table */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="grid text-xs text-gray-500 border-b border-gray-100 px-5 py-3 bg-gray-50" style={{ gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr 1.2fr 1.5fr' }}>
                <span>{t.inv_col_product}</span><span>{t.inv_col_cat}</span><span>{t.inv_col_stock}</span><span>{t.inv_col_reorder}</span><span>{t.inv_col_price}</span><span>{t.inv_col_market_price}</span><span>{t.inv_col_status}</span>
              </div>
              <div className="divide-y divide-gray-100">
                {filtered.length === 0 && (
                  <div className="px-5 py-10 text-center text-sm text-gray-400">
                    {search ? t.inv_no_search : t.inv_no_data}
                  </div>
                )}
                {filtered.map((p) => {
                  const bestPrice = getBestMarketPrice(p)
                  const needsRestock = p.current_stock <= reorderAt(p)
                  return (
                    <div key={p.id} className={`grid items-center px-5 py-3.5 hover:bg-gray-50 transition-colors ${p.current_stock === 0 ? 'bg-red-50/40' : needsRestock ? 'bg-yellow-50/40' : ''}`} style={{ gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr 1.2fr 1.5fr' }}>
                      <div>
                        <p className="text-sm text-gray-900">{p.name}</p>
                        <p className="text-xs text-gray-400">{p.sku}</p>
                      </div>
                      <p className="text-xs text-gray-600">{p.category}</p>
                      <p className={`text-sm ${needsRestock ? 'text-red-600' : 'text-gray-700'}`}>
                        {p.current_stock} {p.unit}
                      </p>
                      <p className="text-xs text-gray-500">{reorderAt(p)} {p.unit}</p>
                      <p className="text-sm text-gray-700">RM {p.selling_price?.toFixed(2)}</p>
                      <div>
                        {needsRestock ? (
                          bestPrice ? (
                            <div>
                              <p className="text-sm text-green-600 tabular-nums">RM {bestPrice.price.toFixed(2)}</p>
                              <p className="text-[11px] text-gray-400 truncate">{bestPrice.premise}</p>
                              {bestPrice.extraCount > 0 && (
                                <p className="text-[11px] text-blue-500">+{bestPrice.extraCount} tempat lain</p>
                              )}
                            </div>
                          ) : (
                            <p className="text-xs text-gray-300">Tiada data</p>
                          )
                        ) : (
                          <p className="text-xs text-gray-300">—</p>
                        )}
                      </div>
                      <div className="space-y-1">
                        <StockBadge p={p} />
                        {p.ai_recommended_action && (
                          <p className="text-xs text-gray-500 truncate">{p.ai_recommended_action}</p>
                        )}
                        {!p.ai_recommended_action && needsRestock && (
                          <p className="text-xs text-orange-600">Order {p.reorder_qty ?? 10} {p.unit}</p>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'ai' && <AIConfidenceTable />}
        {tab === 'prices' && <PriceIntelligenceCard />}
      </div>
    </div>
  )
}
