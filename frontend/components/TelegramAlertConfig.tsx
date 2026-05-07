'use client'
import { useState, useEffect } from 'react'
import { Send, Wifi, WifiOff, CheckCircle, XCircle, ExternalLink, RefreshCw } from 'lucide-react'
import axios from 'axios'
import { useLanguage } from '../lib/LanguageContext'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export default function TelegramAlertConfig() {
  const { t } = useLanguage()
  const [connected, setConnected] = useState(false)
  const [botUsername, setBotUsername] = useState<string | null>(null)
  const [isTesting, setIsTesting] = useState(false)
  const [isChecking, setIsChecking] = useState(false)
  const [testStatus, setTestStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [testError, setTestError] = useState('')

  const fetchStatus = async (showLoader = false) => {
    if (showLoader) setIsChecking(true)
    try {
      const res = await axios.get(`${API}/api/telegram/status`)
      setConnected(res.data.connected)
      setBotUsername(res.data.bot_username)
    } catch {
      // silent
    }
    if (showLoader) setIsChecking(false)
  }

  useEffect(() => { fetchStatus() }, [])

  const handleTest = async () => {
    setIsTesting(true)
    setTestStatus('idle')
    setTestError('')
    try {
      await axios.post(`${API}/api/telegram/test`, { chat_id: '' })
      setTestStatus('success')
      setConnected(true)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? t.tg_error_default
      setTestStatus('error')
      setTestError(msg)
    }
    setIsTesting(false)
  }

  const botLink = botUsername ? `https://t.me/${botUsername}` : null

  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center flex-shrink-0">
              <Send size={18} className="text-white" />
            </div>
            <div>
              <h2 className="text-base text-gray-900">{t.tg_title}</h2>
              <p className="text-xs text-gray-500 mt-0.5">{t.tg_subtitle}</p>
            </div>
          </div>
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs flex-shrink-0 ${connected ? 'bg-green-50 border-green-200 text-green-700' : 'bg-gray-50 border-gray-200 text-gray-500'}`}>
            {connected
              ? <><Wifi size={12} className="text-green-600" />{t.tg_connected}<span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse ml-1" /></>
              : <><WifiOff size={12} />{t.tg_not_connected}</>
            }
          </div>
        </div>
      </div>

      {/* Setup steps */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-5">
        <div>
          <h3 className="text-sm font-medium text-gray-900 mb-1">{t.tg_how_title}</h3>
          <p className="text-xs text-gray-500">{t.tg_how_subtitle}</p>
        </div>

        <ol className="space-y-4">
          {/* Step 1 */}
          <li className="flex gap-3">
            <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center flex-shrink-0 mt-0.5">1</span>
            <div className="flex-1 space-y-2">
              <p className="text-sm text-gray-700">{t.tg_step1}</p>
              {botLink ? (
                <a
                  href={botLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm rounded-xl hover:bg-blue-700 transition-colors"
                >
                  <Send size={15} />
                  {t.tg_step1_btn.replace('{username}', botUsername!)}
                  <ExternalLink size={13} className="opacity-70" />
                </a>
              ) : (
                <div className="inline-flex items-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-400 text-sm rounded-xl">
                  <Send size={15} />
                  {t.tg_step1_loading}
                </div>
              )}
            </div>
          </li>

          {/* Step 2 */}
          <li className="flex gap-3">
            <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center flex-shrink-0 mt-0.5">2</span>
            <div className="flex-1">
              <p className="text-sm text-gray-700">{t.tg_step2}</p>
              <p className="text-xs text-gray-400 mt-1">{t.tg_step2_hint}</p>
            </div>
          </li>
        </ol>

        {/* Divider */}
        <div className="border-t border-gray-100" />

        {/* Check + Test buttons */}
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => fetchStatus(true)}
            disabled={isChecking}
            className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 text-gray-600 text-sm rounded-xl hover:bg-gray-50 disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={14} className={isChecking ? 'animate-spin' : ''} />
            {isChecking ? t.tg_checking : t.tg_check}
          </button>

          <button
            onClick={handleTest}
            disabled={isTesting || !connected}
            title={!connected ? t.tg_step2 : ''}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm rounded-xl hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isTesting
              ? <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />{t.tg_testing}</>
              : <><Send size={15} />{t.tg_test}</>
            }
          </button>
        </div>

        {/* Status messages */}
        {testStatus === 'success' && (
          <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
            <CheckCircle size={13} />
            {t.tg_success}
          </div>
        )}
        {testStatus === 'error' && (
          <div className="flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            <XCircle size={13} />
            {testError}
          </div>
        )}
        {!connected && testStatus === 'idle' && (
          <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            <Send size={13} />
            {t.tg_not_registered} <strong className="mx-1">{t.tg_check}</strong>
          </div>
        )}
      </div>

      {/* Sample alert preview */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h3 className="text-sm font-medium text-gray-900 mb-3">{t.tg_sample_title}</h3>
        <div className="bg-gray-50 rounded-xl p-4 font-mono text-xs text-gray-700 space-y-1 leading-relaxed border border-gray-200">
          <p className="font-bold">🏪 WARUNG AI — LAPORAN PINTAR</p>
          <p className="text-gray-500">Kedai Puan Azizah | Khamis, 8 Mei 2026</p>
          <p className="text-gray-400">━━━━━━━━━━━━━━━━━━━</p>
          <p>🔴 <span className="font-bold">KRITIKAL — Kena Order SEKARANG</span></p>
          <p>1️⃣ Milo 400g</p>
          <p className="text-gray-500">   📊 Stok: 8 tin | Jualan: 4.4 tin/hari</p>
          <p className="text-gray-500">   ⏰ Habis dalam: 1.8 hari</p>
          <p className="text-gray-500">   💰 KL Fresh: RM9.50/tin ✅ TERBAIK</p>
          <p className="text-gray-500">   📦 Cadangan: Order 48 tin = RM456</p>
          <p className="text-gray-400 mt-1">━━━━━━━━━━━━━━━━━━━</p>
          <p>🟡 <span className="font-bold">STOK RENDAH</span></p>
          <p className="text-gray-500">   Gula Pasir: 4 unit lagi (had: 10)</p>
          <p className="text-gray-400">━━━━━━━━━━━━━━━━━━━</p>
          <p>🧠 <span className="font-bold">KEPUTUSAN KEWANGAN AI</span></p>
          <p className="text-gray-500">   Wang tunai: RM450 | Order: RM696</p>
          <p className="text-gray-500">   ⚠️ Risiko tinggi — order kritikal dulu</p>
          <p className="text-gray-400 mt-1">─────────────────────</p>
          <p className="text-gray-400 italic">🤖 Warung AI | Claude AI</p>
        </div>
        <p className="text-xs text-gray-400 mt-2">{t.tg_sample_footer}</p>
      </div>

    </div>
  )
}
