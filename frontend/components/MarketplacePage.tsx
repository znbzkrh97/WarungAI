'use client'
import { TrendingDown, Store, Star } from 'lucide-react'

const SUPPLIERS = [
  { id: 'ahmad',  name: 'Ahmad Ayam Sdn Bhd',  avatar: '🐔', rating: 4.8 },
  { id: 'sayur',  name: 'Syarikat Sayur Murah', avatar: '🥬', rating: 4.5 },
  { id: 'rice',   name: 'Best Rice Trading',    avatar: '🌾', rating: 4.9 },
  { id: 'golden', name: 'Golden Oil Supply',    avatar: '🫙', rating: 4.7 },
]

const MARKETPLACE: Array<{
  product: string
  icon: string
  unit: string
  category: string
  offers: Array<{ supplierId: string; price: number; stock: string; note?: string }>
}> = [
  {
    product: 'Ayam Standard',
    icon: '🐔',
    unit: 'kg',
    category: 'Daging',
    offers: [
      { supplierId: 'ahmad', price: 8.20, stock: 'Tersedia', note: 'Terbaik' },
      { supplierId: 'sayur', price: 8.80, stock: 'Tersedia' },
      { supplierId: 'golden', price: 9.00, stock: 'Terhad' },
    ],
  },
  {
    product: 'Ayam Kampung',
    icon: '🐓',
    unit: 'kg',
    category: 'Daging',
    offers: [
      { supplierId: 'ahmad', price: 9.50, stock: 'Tersedia', note: 'Terbaik' },
    ],
  },
  {
    product: 'Beras Tempatan',
    icon: '🌾',
    unit: 'kg',
    category: 'Beras',
    offers: [
      { supplierId: 'rice', price: 2.80, stock: 'Tersedia', note: 'Terbaik' },
      { supplierId: 'ahmad', price: 3.10, stock: 'Tersedia' },
    ],
  },
  {
    product: 'Minyak Masak 1L',
    icon: '🫙',
    unit: 'botol',
    category: 'Minyak',
    offers: [
      { supplierId: 'golden', price: 7.50, stock: 'Tersedia', note: 'Terbaik' },
    ],
  },
  {
    product: 'Gula Putih',
    icon: '🍬',
    unit: 'kg',
    category: 'Rempah',
    offers: [
      { supplierId: 'golden', price: 2.85, stock: 'Tersedia', note: 'Terbaik' },
    ],
  },
  {
    product: 'Bayam Merah',
    icon: '🥬',
    unit: 'kg',
    category: 'Sayur',
    offers: [
      { supplierId: 'sayur', price: 2.50, stock: 'Tersedia', note: 'Terbaik' },
      { supplierId: 'ahmad', price: 2.90, stock: 'Tersedia' },
    ],
  },
  {
    product: 'Bawang Merah',
    icon: '🧅',
    unit: 'kg',
    category: 'Rempah',
    offers: [
      { supplierId: 'sayur', price: 6.00, stock: 'Tersedia', note: 'Terbaik' },
      { supplierId: 'golden', price: 6.50, stock: 'Tersedia' },
    ],
  },
  {
    product: 'Tomato',
    icon: '🍅',
    unit: 'kg',
    category: 'Buah',
    offers: [
      { supplierId: 'sayur', price: 4.50, stock: 'Tersedia', note: 'Terbaik' },
    ],
  },
]

const CATEGORY_STYLE: Record<string, { border: string; header: string; badge: string; badgeText: string }> = {
  Daging:  { border: 'border-red-300',    header: 'bg-red-50',    badge: 'bg-red-100',    badgeText: 'text-red-700' },
  Beras:   { border: 'border-amber-300',  header: 'bg-amber-50',  badge: 'bg-amber-100',  badgeText: 'text-amber-700' },
  Minyak:  { border: 'border-orange-300', header: 'bg-orange-50', badge: 'bg-orange-100', badgeText: 'text-orange-700' },
  Rempah:  { border: 'border-violet-300', header: 'bg-violet-50', badge: 'bg-violet-100', badgeText: 'text-violet-700' },
  Sayur:   { border: 'border-emerald-300',header: 'bg-emerald-50',badge: 'bg-emerald-100',badgeText: 'text-emerald-700' },
  Buah:    { border: 'border-pink-300',   header: 'bg-pink-50',   badge: 'bg-pink-100',   badgeText: 'text-pink-700' },
}

const DEFAULT_STYLE = { border: 'border-gray-300', header: 'bg-gray-50', badge: 'bg-gray-100', badgeText: 'text-gray-600' }

const SUPPLIER_MAP = Object.fromEntries(SUPPLIERS.map(s => [s.id, s]))

export default function MarketplacePage() {
  return (
    <div className="min-h-screen bg-gray-50 px-4 sm:px-6 py-6 pb-20 sm:pb-6">
      <div className="max-w-4xl mx-auto space-y-5">

        {/* Header */}
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Store size={20} className="text-violet-600" />
            <h1 className="text-2xl font-bold text-gray-900">Marketplace Pembekal</h1>
          </div>
          <p className="text-sm text-gray-500">Bandingkan harga dari semua pembekal berdaftar.</p>
        </div>

        {/* Supplier directory */}
        <div className="bg-white rounded-2xl border-2 border-violet-200 shadow-md overflow-hidden">
          <div className="px-5 py-3 border-b-2 border-violet-100 bg-violet-50">
            <p className="text-sm font-semibold text-violet-800">🏪 Pembekal Berdaftar</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4">
            {SUPPLIERS.map(s => (
              <div key={s.id} className="flex items-center gap-2.5 p-3 bg-gray-50 rounded-xl border border-gray-200 hover:border-violet-300 hover:bg-violet-50 transition-colors">
                <span className="text-2xl">{s.avatar}</span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-gray-800 truncate">{s.name}</p>
                  <p className="text-[10px] text-yellow-500 flex items-center gap-0.5 mt-0.5">
                    <Star size={9} className="fill-yellow-400 stroke-yellow-400" /> {s.rating}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Product comparison cards */}
        <div className="space-y-4">
          {MARKETPLACE.map(item => {
            const sorted = [...item.offers].sort((a, b) => a.price - b.price)
            const cheapestPrice = sorted[0].price
            const style = CATEGORY_STYLE[item.category] ?? DEFAULT_STYLE
            return (
              <div key={item.product} className={`bg-white rounded-2xl border-2 ${style.border} shadow-md overflow-hidden`}>
                {/* Product header — tinted by category */}
                <div className={`px-5 py-4 border-b-2 border-opacity-60 flex items-center gap-3 ${style.header}`}
                  style={{ borderBottomColor: 'inherit' }}>
                  <span className="text-3xl">{item.icon}</span>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-gray-800">{item.product}</h3>
                      <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${style.badge} ${style.badgeText}`}>
                        {item.category}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">per {item.unit}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="flex items-center gap-1 text-green-700 font-semibold">
                      <TrendingDown size={14} />
                      <span className="text-sm">Terbaik: RM{cheapestPrice.toFixed(2)}</span>
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">{sorted.length} pembekal</p>
                  </div>
                </div>

                {/* Supplier rows */}
                <div className="divide-y divide-gray-100">
                  {sorted.map((offer, idx) => {
                    const sup = SUPPLIER_MAP[offer.supplierId]
                    const isCheapest = offer.price === cheapestPrice
                    const savings = offer.price - cheapestPrice
                    return (
                      <div
                        key={offer.supplierId}
                        className={`flex items-center gap-4 px-5 py-4 transition-colors ${
                          isCheapest
                            ? 'bg-green-50 border-l-4 border-green-500'
                            : idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/70'
                        }`}
                      >
                        <span className="text-2xl w-8 shrink-0">{sup.avatar}</span>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-semibold ${isCheapest ? 'text-gray-900' : 'text-gray-700'}`}>
                            {sup.name}
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5">{offer.stock}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className={`text-base font-bold ${isCheapest ? 'text-green-600' : 'text-gray-600'}`}>
                            RM{offer.price.toFixed(2)}
                          </p>
                          {isCheapest ? (
                            <span className="text-xs bg-green-100 text-green-700 border border-green-200 px-2 py-0.5 rounded-full font-medium">
                              ✓ Termurah
                            </span>
                          ) : (
                            <span className="text-xs text-orange-500 font-medium">+RM{savings.toFixed(2)}</span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>

      </div>
    </div>
  )
}
