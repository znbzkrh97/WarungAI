'use client'
import { useEffect, useState } from 'react'
import axios from 'axios'
import { ScrollText } from 'lucide-react'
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
  check_stock_levels:      '📦',
  predict_stockout:        '⏳',
  compare_supplier_prices: '💰',
  calculate_cashflow_risk: '🏦',
  send_telegram_alert:     '📱',
}

export default function LogsPage() {
  const { t } = useLanguage()
  const [logs, setLogs] = useState<Log[]>([])

  useEffect(() => {
    axios.get(`${API}/api/logs`).then(r => setLogs(r.data))
  }, [])

  return (
    <div className="min-h-screen bg-gray-50 pb-20 sm:pb-6">

      {/* Light header */}
      <div className="bg-white border-b border-gray-200 px-6 py-5 shadow-sm">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gray-100 flex items-center justify-center">
            <ScrollText size={22} className="text-gray-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t.logs_title}</h1>
            <p className="text-sm text-gray-500">{t.logs_subtitle}</p>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-3">
        {logs.length === 0 && (
          <div className="text-center text-gray-400 py-16 text-base">
            {t.logs_empty}
          </div>
        )}
        {logs.map(log => (
          <div
            key={log.id}
            className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 flex items-start gap-4"
          >
            <span className="text-4xl leading-none">{TOOL_EMOJI[log.tool_called] || '🔧'}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="font-semibold text-gray-800 text-base">{log.tool_called}</span>
                <span className={`px-3 py-0.5 text-sm rounded-full font-medium border ${
                  log.status === 'completed'
                    ? 'bg-green-100 text-green-700 border-green-200'
                    : 'bg-red-100 text-red-700 border-red-200'
                }`}>
                  {log.status}
                </span>
              </div>
              <p className="text-base text-gray-600 mt-1">{log.decision}</p>
              <p className="text-sm text-gray-400 mt-2">
                {new Date(log.run_at).toLocaleString('ms-MY')}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
