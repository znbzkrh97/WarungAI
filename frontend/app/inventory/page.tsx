'use client'
import { useState, useEffect, useCallback } from 'react'
import { Package, Search, RefreshCw, Brain, BarChart3, TrendingDown, AlertTriangle } from 'lucide-react'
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
    return <span className="px-3 py-1 bg-red-100 text-red-700 text-sm font-medium rounded-full border border-red-200">{t.badge_empty}</span>
  if (p.current_stock <= threshold * 0.5)
    return <span className="px-3 py-1 bg-red-100 text-red-700 text-sm font-medium rounded-full border border-red-200">{t.badge_critical}</span>
  if (p.current_stock <= threshold)
    return <span className="px-3 py-1 bg-yellow-100 text-yellow-700 text-sm font-medium rounded-full border border-yellow-200">{t.badge_low}</span>
  return <span className="px-3 py-1 bg-green-100 text-green-700 text-sm font-medium rounded-full border border-green-200">{t.badge_ok}</span>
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
    { id: 'stock' as Tab,  label: t.inv_tab_stock,  icon: <Package size={17} /> },
    { id: 'ai' as Tab,    label: t.inv_tab_ai,    icon: <Brain size={17} /> },
    { id: 'prices' as Tab, label: t.inv_tab_prices, icon: <BarChart3 size={17} /> },
  ]

  return (
    <div className="min-h-screen bg-gray-50 px-4 sm:px-6 py-6 pb-20 sm:pb-6">
      <div className="max-w-5xl mx-auto space-y-5">

        {/* Page Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{t.inv_title}</h1>
            <p className="text-base text-gray-500 mt-1">
              {products.length} {t.inv_subtitle_products} · {t.inv_subtitle_updated} {lastUpdated}
            </p>
          </div>
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2.5 text-sm bg-white border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50 disabled:opacity-50 shadow-sm"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            {t.refresh}
          </button>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-blue-500 rounded-2xl shadow-md shadow-blue-200 p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
              <Package size={22} className="text-white" />
            </div>
            <div>
              <p className="text-4xl font-bold text-white leading-none">{products.length}</p>
              <p className="text-sm text-blue-100 mt-1">{t.inv_total}</p>
            </div>
          </div>
          <div className="bg-amber-400 rounded-2xl shadow-md shadow-amber-200 p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
              <TrendingDown size={22} className="text-white" />
            </div>
            <div>
              <p className="text-4xl font-bold text-white leading-none">{lowCount}</p>
              <p className="text-sm text-amber-100 mt-1">{t.inv_low}</p>
            </div>
          </div>
          <div className="bg-red-500 rounded-2xl shadow-md shadow-red-200 p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
              <AlertTriangle size={22} className="text-red-600" />
            </div>
            <div>
              <p className="text-4xl font-bold text-white leading-none">{critCount}</p>
              <p className="text-sm text-red-100 mt-1">{t.inv_critical}</p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1.5 bg-white border border-gray-200 rounded-2xl p-1.5 shadow-sm">
          {TABS.map((tab_item) => (
            <button
              key={tab_item.id}
              onClick={() => setTab(tab_item.id)}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                tab === tab_item.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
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
              <Search size={17} className="absolute left-4 top-3.5 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.inv_search}
                className="w-full pl-11 pr-4 py-3 border border-gray-200 rounded-2xl text-base focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white shadow-sm"
              />
            </div>

            {/* Stock Table — 5 columns (removed Category + Reorder Point) */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <div
                className="grid text-sm font-medium text-gray-500 border-b border-gray-100 px-5 py-3.5 bg-gray-50"
                style={{ gridTemplateColumns: '2fr 1fr 1.2fr 1.5fr 1.5fr' }}
              >
                <span>{t.inv_col_product}</span>
                <span>{t.inv_col_stock}</span>
                <span>{t.inv_col_price}</span>
                <span>{t.inv_col_market_price}</span>
                <span>{t.inv_col_status}</span>
              </div>
              <div className="divide-y divide-gray-100">
                {filtered.length === 0 && (
                  <div className="px-5 py-12 text-center text-base text-gray-400">
                    {search ? t.inv_no_search : t.inv_no_data}
                  </div>
                )}
                {filtered.map((p) => {
                  const bestPrice = getBestMarketPrice(p)
                  const needsRestock = p.current_stock <= reorderAt(p)
                  return (
                    <div
                      key={p.id}
                      className={`grid items-center px-5 py-4 hover:bg-gray-50 transition-colors ${
                        p.current_stock === 0 ? 'bg-red-50/50' : needsRestock ? 'bg-yellow-50/50' : ''
                      }`}
                      style={{ gridTemplateColumns: '2fr 1fr 1.2fr 1.5fr 1.5fr' }}
                    >
                      <div>
                        <p className="text-base font-medium text-gray-900">{p.name}</p>
                        <p className="text-sm text-gray-400">{p.category}</p>
                      </div>
                      <p className={`text-base font-semibold ${needsRestock ? 'text-red-600' : 'text-gray-700'}`}>
                        {p.current_stock} {p.unit}
                      </p>
                      <p className="text-base text-gray-700">RM {p.selling_price?.toFixed(2)}</p>
                      <div>
                        {needsRestock ? (
                          bestPrice ? (
                            <div>
                              <p className="text-base font-semibold text-green-600">RM {bestPrice.price.toFixed(2)}</p>
                              <p className="text-sm text-gray-400 truncate">{bestPrice.premise}</p>
                              {bestPrice.extraCount > 0 && (
                                <p className="text-sm text-blue-500">+{bestPrice.extraCount} tempat lain</p>
                              )}
                            </div>
                          ) : (
                            <p className="text-sm text-gray-400">Tiada data</p>
                          )
                        ) : (
                          <p className="text-sm text-gray-300">—</p>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <StockBadge p={p} />
                        {p.ai_recommended_action && (
                          <p className="text-sm text-gray-500">{p.ai_recommended_action}</p>
                        )}
                        {!p.ai_recommended_action && needsRestock && (
                          <p className="text-sm text-orange-600 font-medium">Order {p.reorder_qty ?? 10} {p.unit}</p>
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
