'use client'
import { useEffect, useState } from 'react'
import axios from 'axios'
import Link from 'next/link'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

const LANGUAGES = [
  { code: 'ms', label: '🇲🇾 Bahasa Malaysia', desc: 'Mesej dalam BM' },
  { code: 'en', label: '🇬🇧 English', desc: 'Messages in English' },
  { code: 'zh', label: '🇨🇳 中文 (Mandarin)', desc: '消息用中文发送' },
  { code: 'ta', label: '🇮🇳 தமிழ் (Tamil)', desc: 'செய்திகள் தமிழில்' },
]

export default function SettingsPage() {
  const [ownerName, setOwnerName] = useState('')
  const [language, setLanguage] = useState('ms')
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    axios.get(`${API}/api/settings`).then(r => {
      setOwnerName(r.data.owner_name)
      setLanguage(r.data.language)
      setLoading(false)
    })
  }, [])

  async function save() {
    await axios.post(`${API}/api/settings`, { owner_name: ownerName, language })
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  if (loading) return <div className="flex items-center justify-center min-h-screen text-gray-400 text-lg">Loading...</div>

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="bg-green-800 text-white px-6 py-4">
        <div className="max-w-lg mx-auto flex items-center gap-4">
          <Link href="/" className="text-green-200 hover:text-white text-2xl">←</Link>
          <div>
            <h1 className="text-xl font-bold">⚙️ Tetapan / Settings</h1>
            <p className="text-green-200 text-sm">Nama kedai & bahasa pilihan</p>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto p-6 space-y-6">
        {/* Owner name */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <label className="block text-gray-700 font-semibold mb-2 text-base">
            👤 Nama Tuan/Puan Kedai
          </label>
          <input
            type="text"
            value={ownerName}
            onChange={e => setOwnerName(e.target.value)}
            placeholder="cth: Puan Azizah / Ah Moi / Lakshmi"
            className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 text-lg focus:outline-none focus:border-green-500"
          />
          <p className="text-xs text-gray-400 mt-1">Nama ini akan digunakan dalam mesej Telegram.</p>
        </div>

        {/* Language selector — big buttons */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <label className="block text-gray-700 font-semibold mb-3 text-base">
            🌏 Bahasa Mesej Telegram
          </label>
          <div className="space-y-2">
            {LANGUAGES.map(lang => (
              <button
                key={lang.code}
                onClick={() => setLanguage(lang.code)}
                className={`w-full text-left px-4 py-4 rounded-xl border-2 transition-all ${
                  language === lang.code
                    ? 'border-green-500 bg-green-50'
                    : 'border-gray-200 hover:border-green-300'
                }`}
              >
                <div className="font-semibold text-gray-800 text-base">{lang.label}</div>
                <div className="text-sm text-gray-400">{lang.desc}</div>
              </button>
            ))}
          </div>
          <p className="text-xs text-gray-400 mt-3">
            AI akan hantar mesej dalam bahasa yang dipilih kepada pemilik kedai.
          </p>
        </div>

        <button
          onClick={save}
          className="w-full py-4 bg-green-700 text-white rounded-2xl text-xl font-bold hover:bg-green-800 transition-all active:scale-95 shadow-md"
        >
          {saved ? '✅ Tersimpan!' : '💾 Simpan Tetapan'}
        </button>
      </div>
    </main>
  )
}
