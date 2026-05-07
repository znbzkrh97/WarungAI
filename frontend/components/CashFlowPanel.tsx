'use client'
import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, TrendingUp, TrendingDown, DollarSign, Download } from 'lucide-react'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import axios from 'axios'
import { useLanguage } from '../lib/LanguageContext'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface DayData {
  day: string
  date: string
  sales: number
  expenses: number
}

interface Transaction {
  type: 'income' | 'expense'
  label: string
  amount: number
  date: string
}

interface CashflowData {
  daily: DayData[]
  total_sales: number
  total_expenses: number
  net_profit: number
  transactions: Transaction[]
}

export default function CashFlowPanel() {
  const { t } = useLanguage()
  const [data, setData] = useState<CashflowData | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [chartType, setChartType] = useState<'line' | 'bar'>('line')

  const load = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/api/cashflow`)
      setData(res.data)
    } catch {}
  }, [])

  useEffect(() => { load() }, [load])

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await load()
    setIsRefreshing(false)
  }

  const handleDownload = () => {
    if (!data) return
    const csv = [
      'Date,Day,Sales (RM),Expenses (RM),Net (RM)',
      ...data.daily.map((d) => `${d.date},${d.day},${d.sales},${d.expenses},${(d.sales - d.expenses).toFixed(2)}`),
    ].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `warung-cashflow-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-600 flex items-center justify-center">
            <DollarSign size={20} className="text-white" />
          </div>
          <h2 className="text-xl text-gray-900">{t.cf_title}</h2>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400 text-sm">{t.cf_loading}</div>
      </div>
    )
  }

  const net = data.net_profit
  const isProfit = net >= 0

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-600 flex items-center justify-center">
            <DollarSign size={20} className="text-white" />
          </div>
          <div>
            <h2 className="text-xl text-gray-900">{t.cf_title}</h2>
            <p className="text-xs text-gray-500 mt-0.5">{t.cf_subtitle}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={handleDownload} className="flex items-center gap-2 px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50">
            <Download size={14} />{t.cf_csv}
          </button>
          <button onClick={handleRefresh} disabled={isRefreshing} className="flex items-center gap-2 px-4 py-2 text-sm bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 disabled:opacity-50">
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
            {t.cf_refresh}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp size={15} className="text-green-600" />
            <p className="text-xs text-gray-500">{t.cf_total_sales}</p>
          </div>
          <p className="text-2xl text-green-600">RM {data.total_sales.toLocaleString('en-MY', { minimumFractionDigits: 2 })}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 mb-2">
            <TrendingDown size={15} className="text-red-500" />
            <p className="text-xs text-gray-500">{t.cf_total_exp}</p>
          </div>
          <p className="text-2xl text-red-500">RM {data.total_expenses.toLocaleString('en-MY', { minimumFractionDigits: 2 })}</p>
        </div>
        <div className={`rounded-xl border p-4 ${isProfit ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
          <div className="flex items-center gap-2 mb-2">
            <DollarSign size={15} className={isProfit ? 'text-green-600' : 'text-red-600'} />
            <p className="text-xs text-gray-500">{t.cf_net}</p>
          </div>
          <p className={`text-2xl ${isProfit ? 'text-green-600' : 'text-red-600'}`}>
            {isProfit ? '+' : ''}RM {net.toLocaleString('en-MY', { minimumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* Chart Toggle */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm text-gray-900">{t.cf_chart_title}</h3>
          <div className="flex gap-1 text-xs">
            {(['line', 'bar'] as const).map((ct) => (
              <button key={ct} onClick={() => setChartType(ct)}
                className={`px-3 py-1 rounded-lg capitalize ${chartType === ct ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                {ct === 'line' ? t.cf_line : t.cf_bar}
              </button>
            ))}
          </div>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'line' ? (
              <LineChart data={data.daily}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `RM${v}`} />
                <Tooltip formatter={(v) => `RM ${(v as number).toFixed(2)}`} />
                <Legend />
                <Line type="monotone" dataKey="sales" stroke="#16a34a" strokeWidth={2} dot={false} name={t.cf_sales_legend} />
                <Line type="monotone" dataKey="expenses" stroke="#ef4444" strokeWidth={2} dot={false} name={t.cf_exp_legend} />
              </LineChart>
            ) : (
              <BarChart data={data.daily}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `RM${v}`} />
                <Tooltip formatter={(v) => `RM ${(v as number).toFixed(2)}`} />
                <Legend />
                <Bar dataKey="sales" fill="#16a34a" name={t.cf_sales_legend} radius={[3, 3, 0, 0]} />
                <Bar dataKey="expenses" fill="#ef4444" name={t.cf_exp_legend} radius={[3, 3, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100">
          <h3 className="text-sm text-gray-900">{t.cf_transactions}</h3>
        </div>
        <div className="divide-y divide-gray-100 max-h-64 overflow-y-auto">
          {data.transactions.map((tx, i) => (
            <div key={i} className="flex items-center justify-between px-5 py-3">
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${tx.type === 'income' ? 'bg-green-100' : 'bg-red-100'}`}>
                  {tx.type === 'income'
                    ? <TrendingUp size={14} className="text-green-600" />
                    : <TrendingDown size={14} className="text-red-600" />}
                </div>
                <div>
                  <p className="text-sm text-gray-900">{tx.label}</p>
                  <p className="text-xs text-gray-400">{tx.date}</p>
                </div>
              </div>
              <p className={`text-sm font-medium ${tx.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                {tx.amount >= 0 ? '+' : ''}RM {Math.abs(tx.amount).toFixed(2)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
