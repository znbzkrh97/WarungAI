'use client'
import { useState } from 'react'
import { BellRing, Send } from 'lucide-react'
import AlertsPanel from '../../components/AlertsPanel'
import TelegramAlertConfig from '../../components/TelegramAlertConfig'
import { useLanguage } from '../../lib/LanguageContext'

type Tab = 'alerts' | 'telegram'

export default function AlertsPage() {
  const { t } = useLanguage()
  const [tab, setTab] = useState<Tab>('alerts')

  return (
    <div className="min-h-screen bg-gray-50 px-4 sm:px-6 py-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl text-gray-900">{t.alerts_title}</h1>
          <p className="text-sm text-gray-500 mt-0.5">{t.alerts_subtitle}</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-white border border-gray-200 rounded-xl p-1">
          <button
            onClick={() => setTab('alerts')}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm transition-colors ${tab === 'alerts' ? 'bg-red-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
          >
            <BellRing size={15} />{t.alerts_tab_active}
          </button>
          <button
            onClick={() => setTab('telegram')}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm transition-colors ${tab === 'telegram' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
          >
            <Send size={15} />{t.alerts_tab_telegram}
          </button>
        </div>

        {tab === 'alerts' && <AlertsPanel />}
        {tab === 'telegram' && <TelegramAlertConfig />}
      </div>
    </div>
  )
}
