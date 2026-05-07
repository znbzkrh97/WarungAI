'use client'
import { useEffect, useState } from 'react'
import axios from 'axios'
import Link from 'next/link'
import { useLanguage } from '../../lib/LanguageContext'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface Log {
  id: number
  run_at: string
  tool_called: string
  decision: string
  status: string
}

const TOOL_EMOJI: Record<string, string> = {
  check_stock_levels: '📦',
  predict_stockout: '⏳',
  compare_supplier_prices: '💰',
  calculate_cashflow_risk: '🏦',
  send_telegram_alert: '📱',
}

export default function LogsPage() {
  const { t } = useLanguage()
  const [logs, setLogs] = useState<Log[]>([])

  useEffect(() => {
    axios.get(`${API}/api/logs`).then(r => setLogs(r.data))
  }, [])

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="bg-green-800 text-white px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <Link href="/" className="text-green-200 hover:text-white text-2xl">←</Link>
          <div>
            <h1 className="text-xl font-bold">📋 {t.logs_title}</h1>
            <p className="text-green-200 text-sm">{t.logs_subtitle}</p>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-6 space-y-3">
        {logs.length === 0 && (
          <div className="text-center text-gray-400 py-12 text-lg">
            {t.logs_empty}
          </div>
        )}
        {logs.map(log => (
          <div key={log.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-start gap-4">
            <span className="text-3xl">{TOOL_EMOJI[log.tool_called] || '🔧'}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-gray-800">{log.tool_called}</span>
                <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${
                  log.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                }`}>
                  {log.status}
                </span>
              </div>
              <p className="text-sm text-gray-500 mt-1">{log.decision}</p>
              <p className="text-xs text-gray-400 mt-1">
                {new Date(log.run_at).toLocaleString('ms-MY')}
              </p>
            </div>
          </div>
        ))}
      </div>
    </main>
  )
}
