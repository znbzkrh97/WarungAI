'use client'
import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, AlertTriangle, XCircle, Package, Clock } from 'lucide-react'
import axios from 'axios'
import { useLanguage } from '../lib/LanguageContext'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface Alert {
  id: number
  product: string
  category: string
  type: 'out_of_stock' | 'low_stock' | 'price_mismatch'
  priority: 'high' | 'medium'
  message: string
  stock: number
  threshold: number
  days_left: number | null
}

const typeIcon = {
  out_of_stock: <XCircle size={16} />,
  low_stock: <Package size={16} />,
  price_mismatch: <AlertTriangle size={16} />,
}

export default function AlertsPanel() {
  const { t } = useLanguage()
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [total, setTotal] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [filter, setFilter] = useState<'all' | 'high' | 'medium'>('all')
  const [lastUpdated, setLastUpdated] = useState('–')

  const load = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/api/alerts`)
      setAlerts(res.data.alerts)
      setTotal(res.data.total)
      setLastUpdated(new Date().toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' }))
    } catch {}
  }, [])

  useEffect(() => { load() }, [load])

  // Auto-refresh every 2 minutes so dashboard stays current without manual trigger
  useEffect(() => {
    const interval = setInterval(load, 120_000)
    return () => clearInterval(interval)
  }, [load])

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await load()
    setIsRefreshing(false)
  }

  const filtered = filter === 'all' ? alerts : alerts.filter((a) => a.priority === filter)
  const highCount = alerts.filter((a) => a.priority === 'high').length
  const medCount = alerts.filter((a) => a.priority === 'medium').length

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-600 flex items-center justify-center">
            <AlertTriangle size={20} className="text-white" />
          </div>
          <div>
            <h2 className="text-xl text-gray-900">{t.ap_title}</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {t.ap_subtitle} · {total} {t.ap_subtitle_alerts} · {t.ap_subtitle_updated} {lastUpdated}
            </p>
          </div>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-2 px-4 py-2 text-sm bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
          {t.ap_refresh}
        </button>
      </div>

      {/* Priority Filter */}
      <div className="grid grid-cols-3 gap-4">
        {([
          ['all', alerts.length, '⚡', t.ap_all, 'bg-blue-100 border-blue-300 text-blue-600', 'hover:border-blue-200 hover:bg-blue-50'],
          ['high', highCount, '🔴', t.ap_high, 'bg-red-100 border-red-300 text-red-600', 'hover:border-red-200 hover:bg-red-50'],
          ['medium', medCount, '🟡', t.ap_medium, 'bg-yellow-100 border-yellow-300 text-yellow-600', 'hover:border-yellow-200 hover:bg-yellow-50'],
        ] as const).map(([lvl, count, emoji, label, activeClass, hoverClass]) => (
          <button
            key={lvl}
            onClick={() => setFilter(lvl)}
            className={`flex items-center gap-3 p-4 rounded-xl border transition-all ${filter === lvl ? activeClass : `bg-white border-gray-200 ${hoverClass}`}`}
          >
            <span className="text-2xl">{emoji}</span>
            <div className="text-left">
              <p className={`text-2xl ${filter === lvl ? '' : 'text-gray-700'}`}>{count}</p>
              <p className="text-xs text-gray-500">{label}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Alert List */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-2xl mb-2">✅</p>
            <p className="text-gray-500 text-sm">{t.ap_none}</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filtered.map((alert) => {
              const isHigh = alert.priority === 'high'
              const typeLabel = {
                out_of_stock: t.ap_type_out,
                low_stock: t.ap_type_low,
                price_mismatch: t.ap_type_price,
              }
              return (
                <div key={`${alert.id}-${alert.type}`} className={`flex items-start gap-4 px-5 py-4 ${isHigh ? 'bg-red-50' : 'bg-yellow-50/60'}`}>
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${isHigh ? 'bg-red-100 text-red-600' : 'bg-yellow-100 text-yellow-700'}`}>
                    {typeIcon[alert.type]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm text-gray-900">{alert.product}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${isHigh ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                        {isHigh ? t.ap_priority_high : t.ap_priority_med}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
                        {typeLabel[alert.type]}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 mt-0.5">{alert.message}</p>
                    {alert.days_left !== null && (
                      <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                        <Clock size={10} />{alert.days_left === 0 ? t.ap_out_now : `~${alert.days_left} ${t.ap_days_left}`}
                      </p>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs text-gray-500">{alert.stock}/{alert.threshold}</p>
                    <p className="text-xs text-gray-400">{t.ap_stock_label}</p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
