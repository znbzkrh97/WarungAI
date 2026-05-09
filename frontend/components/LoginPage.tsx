'use client'
import { useState } from 'react'

export const SUPPLIERS = [
  { id: 'ahmad',  name: 'Ahmad Ayam Sdn Bhd',    category: 'Ayam & Daging',    phone: '60123456789',  avatar: '🐔' },
  { id: 'sayur',  name: 'Syarikat Sayur Murah',   category: 'Sayur-Sayuran',    phone: '60198765432',  avatar: '🥬' },
  { id: 'rice',   name: 'Best Rice Trading',       category: 'Beras & Bijirin',  phone: '60112223333',  avatar: '🌾' },
  { id: 'golden', name: 'Golden Oil Supply',       category: 'Minyak & Rempah',  phone: '60167778888',  avatar: '🫙' },
]

interface Props {
  onLogin: (role: 'owner' | 'supplier', supplier?: typeof SUPPLIERS[0]) => void
}

export default function LoginPage({ onLogin }: Props) {
  const [step, setStep] = useState<'choose' | 'supplier'>('choose')

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-violet-950 to-slate-900 flex flex-col items-center justify-center px-4">
      {/* Logo */}
      <div className="flex items-center gap-3 mb-10">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500 to-cyan-400 flex items-center justify-center shadow-xl shadow-violet-500/40">
          <span className="text-white font-bold text-xl">W</span>
        </div>
        <span className="text-white font-bold text-3xl tracking-tight">
          Warung<span className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-transparent">AI</span>
        </span>
      </div>

      {step === 'choose' && (
        <>
          <p className="text-slate-400 text-sm mb-8 text-center">Pilih peranan anda / Choose your role</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 w-full max-w-lg">

            {/* Shop Owner */}
            <button
              onClick={() => onLogin('owner')}
              className="group bg-slate-800 hover:bg-violet-600 border border-slate-700 hover:border-violet-500 rounded-2xl p-6 text-left transition-all duration-200 hover:shadow-xl hover:shadow-violet-600/25"
            >
              <div className="text-4xl mb-3">🏪</div>
              <p className="text-white font-semibold text-lg">Shop Owner</p>
              <p className="text-slate-400 group-hover:text-violet-200 text-sm mt-1">Pemilik Warung</p>
              <div className="mt-4 flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-cyan-400 flex items-center justify-center text-xs font-bold text-white">A</div>
                <span className="text-slate-300 text-sm">Puan Azizah</span>
              </div>
              <div className="mt-4 space-y-1">
                <p className="text-xs text-slate-500 group-hover:text-violet-300">✓ View all supplier prices</p>
                <p className="text-xs text-slate-500 group-hover:text-violet-300">✓ AI demand predictor</p>
                <p className="text-xs text-slate-500 group-hover:text-violet-300">✓ Inventory management</p>
              </div>
            </button>

            {/* Supplier */}
            <button
              onClick={() => setStep('supplier')}
              className="group bg-slate-800 hover:bg-cyan-600 border border-slate-700 hover:border-cyan-500 rounded-2xl p-6 text-left transition-all duration-200 hover:shadow-xl hover:shadow-cyan-600/25"
            >
              <div className="text-4xl mb-3">🚚</div>
              <p className="text-white font-semibold text-lg">Supplier</p>
              <p className="text-slate-400 group-hover:text-cyan-200 text-sm mt-1">Pembekal</p>
              <div className="mt-4 flex items-center gap-2">
                <span className="text-slate-300 text-sm">4 pembekal berdaftar</span>
              </div>
              <div className="mt-4 space-y-1">
                <p className="text-xs text-slate-500 group-hover:text-cyan-300">✓ Manage your listings</p>
                <p className="text-xs text-slate-500 group-hover:text-cyan-300">✓ View shop inquiries</p>
                <p className="text-xs text-slate-500 group-hover:text-cyan-300">✓ Your prices only (private)</p>
              </div>
            </button>
          </div>

          <p className="text-slate-600 text-xs mt-10">Demo mode — no password required</p>
        </>
      )}

      {step === 'supplier' && (
        <>
          <p className="text-slate-400 text-sm mb-6 text-center">Pilih akaun pembekal anda</p>
          <div className="w-full max-w-md space-y-3">
            {SUPPLIERS.map(s => (
              <button
                key={s.id}
                onClick={() => onLogin('supplier', s)}
                className="w-full flex items-center gap-4 bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-cyan-500 rounded-xl px-5 py-4 text-left transition-all duration-200 group"
              >
                <span className="text-3xl">{s.avatar}</span>
                <div className="flex-1">
                  <p className="text-white font-medium">{s.name}</p>
                  <p className="text-slate-400 text-sm">{s.category}</p>
                </div>
                <span className="text-slate-500 group-hover:text-cyan-400 text-sm">→</span>
              </button>
            ))}
          </div>
          <button onClick={() => setStep('choose')} className="mt-6 text-slate-500 hover:text-slate-300 text-sm">
            ← Kembali
          </button>
        </>
      )}
    </div>
  )
}
