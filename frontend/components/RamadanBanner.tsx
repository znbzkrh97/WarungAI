'use client'
import { useState } from 'react'
import { X, TrendingUp } from 'lucide-react'

interface Festive {
  name: string
  emoji: string
  date: Date
  priceRise: string
  tagline: string
  items: Array<{
    name: string
    lastYear: number
    current: number
    unit: string
    spike: string
    urgency: 'high' | 'medium' | 'low'
    price: string
  }>
  aiTip: string
}

const FESTIVES: Festive[] = [
  {
    name: 'Hari Raya Aidiladha',
    emoji: '🐄',
    date: new Date('2026-05-27'),
    priceRise: '20–30%',
    tagline: 'Musim korban — permintaan daging lembu & kambing meningkat mendadak',
    items: [
      { name: 'Daging Lembu', lastYear: 120, current: 15, unit: 'kg',   spike: '5x',   urgency: 'high',   price: 'RM32/kg' },
      { name: 'Kambing',      lastYear: 40,  current: 5,  unit: 'kg',   spike: '4x',   urgency: 'high',   price: 'RM28/kg' },
      { name: 'Ayam',         lastYear: 80,  current: 25, unit: 'kg',   spike: '2x',   urgency: 'medium', price: 'RM8.50/kg' },
      { name: 'Beras',        lastYear: 60,  current: 18, unit: 'kg',   spike: '2x',   urgency: 'medium', price: 'RM2.80/kg' },
      { name: 'Minyak Masak', lastYear: 35,  current: 14, unit: 'liter',spike: '1.5x', urgency: 'low',    price: 'RM7.50/L' },
    ],
    aiTip: 'Order 5× kuantiti biasa untuk Daging Lembu dan Kambing minggu ini. Harga dijangka naik RM5–8/kg menjelang tarikh korban.',
  },
  {
    name: 'Hari Merdeka',
    emoji: '🇲🇾',
    date: new Date('2026-08-31'),
    priceRise: '10–15%',
    tagline: 'Sambutan kebangsaan — jualan makanan & minuman meningkat',
    items: [
      { name: 'Ayam',         lastYear: 90,  current: 30, unit: 'kg',   spike: '2.5x', urgency: 'high',   price: 'RM8.50/kg' },
      { name: 'Minuman',      lastYear: 500, current: 80, unit: 'tin',  spike: '3x',   urgency: 'high',   price: 'RM1.80/tin' },
      { name: 'Beras',        lastYear: 50,  current: 20, unit: 'kg',   spike: '1.5x', urgency: 'medium', price: 'RM2.80/kg' },
      { name: 'Roti',         lastYear: 200, current: 60, unit: 'biji', spike: '2x',   urgency: 'medium', price: 'RM1.50/biji' },
      { name: 'Gula',         lastYear: 25,  current: 10, unit: 'kg',   spike: '1.5x', urgency: 'low',    price: 'RM2.85/kg' },
    ],
    aiTip: 'Stok minuman dan ayam 3× lebih awal. Permintaan di kawasan bandar dijangka tinggi sepanjang minggu perayaan.',
  },
  {
    name: 'Deepavali',
    emoji: '🪔',
    date: new Date('2026-11-08'),
    priceRise: '10–15%',
    tagline: 'Perayaan cahaya — permintaan bahan masakan India meningkat',
    items: [
      { name: 'Tepung',       lastYear: 80,  current: 20, unit: 'kg',   spike: '3x',   urgency: 'high',   price: 'RM2.50/kg' },
      { name: 'Gula',         lastYear: 40,  current: 12, unit: 'kg',   spike: '2.5x', urgency: 'high',   price: 'RM2.85/kg' },
      { name: 'Minyak Masak', lastYear: 35,  current: 14, unit: 'liter',spike: '2x',   urgency: 'medium', price: 'RM7.50/L' },
      { name: 'Beras Basmati',lastYear: 50,  current: 15, unit: 'kg',   spike: '2x',   urgency: 'medium', price: 'RM8.50/kg' },
      { name: 'Susu',         lastYear: 100, current: 40, unit: 'tin',  spike: '1.5x', urgency: 'low',    price: 'RM5.90/tin' },
    ],
    aiTip: 'Stok tepung dan gula 3× lebih banyak. Permintaan kuih tradisional India dijangka tinggi 2 minggu sebelum Deepavali.',
  },
  {
    name: 'Krismas',
    emoji: '🎄',
    date: new Date('2026-12-25'),
    priceRise: '10–15%',
    tagline: 'Musim perayaan hujung tahun — permintaan makanan & minuman tinggi',
    items: [
      { name: 'Ayam',         lastYear: 100, current: 30, unit: 'kg',   spike: '2.5x', urgency: 'high',   price: 'RM8.50/kg' },
      { name: 'Minuman',      lastYear: 400, current: 60, unit: 'tin',  spike: '3x',   urgency: 'high',   price: 'RM1.80/tin' },
      { name: 'Tepung',       lastYear: 60,  current: 20, unit: 'kg',   spike: '2x',   urgency: 'medium', price: 'RM2.50/kg' },
      { name: 'Gula',         lastYear: 30,  current: 10, unit: 'kg',   spike: '2x',   urgency: 'medium', price: 'RM2.85/kg' },
      { name: 'Beras',        lastYear: 50,  current: 18, unit: 'kg',   spike: '1.5x', urgency: 'low',    price: 'RM2.80/kg' },
    ],
    aiTip: 'Stok ayam dan minuman lebih awal. Permintaan pesta hujung tahun dijangka tinggi bermula 2 minggu sebelum Krismas.',
  },
]

const URGENCY_COLOR: Record<string, string> = {
  high:   'text-red-600 bg-red-100',
  medium: 'text-orange-600 bg-orange-100',
  low:    'text-yellow-600 bg-yellow-100',
}

function daysUntil(date: Date): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(date)
  target.setHours(0, 0, 0, 0)
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

function getNextFestive(): Festive & { daysLeft: number } {
  const upcoming = FESTIVES
    .map(f => ({ ...f, daysLeft: daysUntil(f.date) }))
    .filter(f => f.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft)
  return upcoming[0] ?? { ...FESTIVES[0], daysLeft: 0 }
}

export default function FestiveBanner() {
  const [open, setOpen] = useState(true)
  const [expanded, setExpanded] = useState(false)

  const festive = getNextFestive()

  if (!open) return null

  return (
    <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-start gap-3 px-4 py-3">
        <span className="text-2xl mt-0.5">{festive.emoji}</span>
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-amber-800 text-sm">{festive.name} Alert</span>
            <span className="px-2 py-0.5 bg-amber-500 text-white text-xs rounded-full font-medium">
              {festive.daysLeft} hari lagi
            </span>
            <span className="text-xs text-amber-600">Harga dijangka naik {festive.priceRise}</span>
          </div>
          <p className="text-xs text-amber-700 mt-1">{festive.tagline}</p>
        </div>
        <button onClick={() => setOpen(false)} className="text-amber-400 hover:text-amber-600 shrink-0">
          <X size={16} />
        </button>
      </div>

      {/* Item cards */}
      <div className="px-4 pb-3">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {festive.items.map(item => {
            const pct = Math.round((item.current / item.lastYear) * 100)
            return (
              <div key={item.name} className="bg-white rounded-lg border border-amber-100 p-2.5">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-gray-700">{item.name}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${URGENCY_COLOR[item.urgency]}`}>
                    {item.spike}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-gray-100 rounded-full mb-1.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      item.urgency === 'high' ? 'bg-red-400' :
                      item.urgency === 'medium' ? 'bg-orange-400' : 'bg-yellow-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-gray-400">
                  <span>Stok: {item.current}{item.unit}</span>
                  <span>{pct}%</span>
                </div>
                <p className="text-[10px] text-green-600 mt-1">{item.price}</p>
              </div>
            )
          })}
        </div>

        {/* Expanded detail */}
        {expanded && (
          <div className="mt-3 bg-white rounded-lg border border-amber-100 p-3">
            <div className="flex items-center gap-1.5 mb-3">
              <TrendingUp size={13} className="text-amber-500" />
              <span className="text-xs font-medium text-gray-700">Perbandingan: {festive.name} Lalu vs Stok Semasa</span>
            </div>
            <div className="space-y-2.5">
              {festive.items.map(item => {
                const needed = Math.ceil(item.lastYear * 0.8)
                const deficit = Math.max(0, needed - item.current)
                return (
                  <div key={item.name} className="flex items-center gap-3">
                    <span className="text-xs text-gray-600 w-24 shrink-0">{item.name}</span>
                    <div className="flex-1 relative h-5 bg-gray-100 rounded overflow-hidden">
                      <div className="absolute inset-y-0 left-0 bg-amber-200 rounded" style={{ width: '100%' }} />
                      <div
                        className={`absolute inset-y-0 left-0 rounded ${
                          item.urgency === 'high' ? 'bg-red-400' :
                          item.urgency === 'medium' ? 'bg-orange-400' : 'bg-yellow-400'
                        }`}
                        style={{ width: `${Math.round((item.current / item.lastYear) * 100)}%` }}
                      />
                      <span className="absolute inset-0 flex items-center px-2 text-[10px] font-medium text-gray-700">
                        {item.current}/{item.lastYear} {item.unit}
                      </span>
                    </div>
                    {deficit > 0 && (
                      <span className="text-[10px] text-red-600 w-20 shrink-0">
                        Kurang {deficit} {item.unit}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
            <div className="mt-3 pt-3 border-t border-amber-100">
              <p className="text-xs text-amber-700 flex items-start gap-1.5">
                <span>💡</span>
                <span><strong>Cadangan AI:</strong> {festive.aiTip}</span>
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 mt-2.5">
          <button
            onClick={() => setExpanded(e => !e)}
            className="flex items-center gap-1.5 text-xs text-amber-700 hover:text-amber-900 font-medium"
          >
            <TrendingUp size={12} />
            {expanded ? 'Sembunyikan' : 'Lihat analisis lengkap'}
          </button>
        </div>
      </div>
    </div>
  )
}
