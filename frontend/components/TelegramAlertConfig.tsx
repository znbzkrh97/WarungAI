'use client'
import { useState } from 'react'
import { Send, Wifi, WifiOff, CheckCircle, XCircle } from 'lucide-react'
import axios from 'axios'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export default function TelegramAlertConfig() {
  const [chatId, setChatId] = useState('')
  const [isConnected, setIsConnected] = useState(false)
  const [isTesting, setIsTesting] = useState(false)
  const [testStatus, setTestStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [testError, setTestError] = useState('')

  const handleTest = async () => {
    setIsTesting(true)
    setTestStatus('idle')
    setTestError('')
    try {
      await axios.post(`${API}/api/telegram/test`, { chat_id: chatId.trim() })
      setTestStatus('success')
      setIsConnected(true)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? 'Connection failed'
      setTestStatus('error')
      setTestError(msg)
      setIsConnected(false)
    }
    setIsTesting(false)
  }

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
              <h2 className="text-base text-gray-900">Telegram Alerts</h2>
              <p className="text-xs text-gray-500 mt-0.5">Laporan AI dihantar terus ke Telegram anda</p>
            </div>
          </div>
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs flex-shrink-0 ${isConnected ? 'bg-green-50 border-green-200 text-green-700' : 'bg-gray-50 border-gray-200 text-gray-500'}`}>
            {isConnected
              ? <><Wifi size={12} className="text-green-600" />Connected<span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /></>
              : <><WifiOff size={12} />Not Connected</>
            }
          </div>
        </div>
      </div>

      {/* Setup steps */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <div>
          <h3 className="text-sm text-gray-900 mb-3">Cara setup (3 langkah sahaja)</h3>
          <ol className="space-y-2 text-sm text-gray-600">
            <li className="flex gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center flex-shrink-0 mt-0.5">1</span>
              <span>Buka Telegram → cari <span className="font-mono bg-gray-100 px-1.5 py-0.5 rounded text-xs">@userinfobot</span> → tekan Start</span>
            </li>
            <li className="flex gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center flex-shrink-0 mt-0.5">2</span>
              <span>Copy nombor Chat ID yang diberikan (contoh: <span className="font-mono text-xs">-1001234567890</span>)</span>
            </li>
            <li className="flex gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center flex-shrink-0 mt-0.5">3</span>
              <span>Tampal di bawah dan tekan <strong>Test Alert</strong></span>
            </li>
          </ol>
        </div>

        {/* Input */}
        <div className="space-y-3">
          <div className="relative">
            <input
              type="text"
              value={chatId}
              onChange={(e) => { setChatId(e.target.value); setTestStatus('idle'); setIsConnected(false) }}
              onKeyDown={(e) => e.key === 'Enter' && handleTest()}
              placeholder="Kosongkan jika Chat ID sudah dalam .env — atau tampal ID baru di sini"
              className={`w-full px-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 pr-10 transition-colors ${
                testStatus === 'success' ? 'border-green-400 bg-green-50'
                : testStatus === 'error' ? 'border-red-400 bg-red-50'
                : 'border-gray-200 bg-white'
              }`}
            />
            {testStatus === 'success' && <CheckCircle size={16} className="absolute right-3 top-3.5 text-green-500" />}
            {testStatus === 'error' && <XCircle size={16} className="absolute right-3 top-3.5 text-red-500" />}
          </div>

          {testStatus === 'success' && (
            <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
              <CheckCircle size={13} />
              Berjaya! Semak Telegram anda — contoh laporan AI telah dihantar. Chat ID disimpan secara automatik.
            </div>
          )}
          {testStatus === 'error' && (
            <div className="flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              <XCircle size={13} />
              {testError || 'Chat ID tidak sah. Semak semula dan cuba lagi.'}
            </div>
          )}

          <button
            onClick={handleTest}
            disabled={isTesting}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white text-sm rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isTesting
              ? <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Menghantar...</>
              : <><Send size={15} />Test Alert</>
            }
          </button>
        </div>
      </div>

      {/* What you'll receive */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h3 className="text-sm text-gray-900 mb-3">Contoh laporan yang akan anda terima</h3>
        <div className="bg-gray-50 rounded-xl p-4 font-mono text-xs text-gray-700 space-y-1 leading-relaxed border border-gray-200">
          <p className="font-bold">🏪 WARUNG AI — LAPORAN PINTAR</p>
          <p className="text-gray-500">Kedai Puan Azizah | Rabu, 7 Mei 2026</p>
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
        <p className="text-xs text-gray-400 mt-2">Laporan ini dijana secara automatik setiap kali AI agen berjalan</p>
      </div>

    </div>
  )
}
