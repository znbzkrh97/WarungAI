'use client'
import { useState } from 'react'
import { LogOut, Plus, Package, TrendingUp, TrendingDown, Minus, Users, Phone, Globe } from 'lucide-react'
import { SUPPLIERS } from './LoginPage'
import { useLanguage } from '../lib/LanguageContext'

const LANGUAGE_FLAGS: Record<string, string> = {
  ms: '🇲🇾 BM', en: '🇬🇧 EN', zh: '🇨🇳 中', ta: '🇮🇳 தமிழ்',
}

type Supplier = typeof SUPPLIERS[0]

const SUPPLIER_PRODUCTS: Record<string, Array<{ name: string; price: number; unit: string; stock: number; category: string }>> = {
  ahmad: [
    { name: 'Ayam Kampung',  price: 9.50,  unit: 'kg', stock: 200, category: 'Ayam' },
    { name: 'Ayam Standard', price: 8.20,  unit: 'kg', stock: 350, category: 'Ayam' },
    { name: 'Daging Lembu',  price: 32.00, unit: 'kg', stock: 80,  category: 'Daging' },
    { name: 'Tulang Ayam',   price: 4.50,  unit: 'kg', stock: 100, category: 'Ayam' },
  ],
  sayur: [
    { name: 'Bayam Merah',  price: 2.50, unit: 'kg', stock: 60,  category: 'Sayur' },
    { name: 'Kangkung',     price: 2.00, unit: 'kg', stock: 80,  category: 'Sayur' },
    { name: 'Kubis Bulat',  price: 3.00, unit: 'kg', stock: 120, category: 'Sayur' },
    { name: 'Tomato',       price: 4.50, unit: 'kg', stock: 90,  category: 'Buah' },
    { name: 'Bawang Merah', price: 6.00, unit: 'kg', stock: 50,  category: 'Rempah' },
  ],
  rice: [
    { name: 'Beras Wangi 5kg', price: 14.00, unit: 'pkt', stock: 300, category: 'Beras' },
    { name: 'Beras Tempatan',  price: 2.80,  unit: 'kg',  stock: 500, category: 'Beras' },
    { name: 'Beras Basmati',   price: 8.50,  unit: 'kg',  stock: 80,  category: 'Beras' },
  ],
  golden: [
    { name: 'Minyak Masak 1L', price: 7.50,  unit: 'botol', stock: 200, category: 'Minyak' },
    { name: 'Minyak Masak 5L', price: 34.00, unit: 'tin',   stock: 80,  category: 'Minyak' },
    { name: 'Gula Putih',      price: 2.85,  unit: 'kg',    stock: 400, category: 'Gula' },
    { name: 'Garam Halus',     price: 1.50,  unit: 'kg',    stock: 300, category: 'Rempah' },
  ],
}

const MARKET_PRICES: Record<string, Array<{ name: string; marketPrice: number; unit: string; source: string }>> = {
  ahmad: [
    { name: 'Ayam Kampung',  marketPrice: 11.00, unit: 'kg', source: 'Pasar Tani · Malaysia' },
    { name: 'Ayam Standard', marketPrice: 8.90,  unit: 'kg', source: 'Pasar Borong KL · Malaysia' },
    { name: 'Daging Lembu',  marketPrice: 35.00, unit: 'kg', source: 'Mydin · Malaysia' },
    { name: 'Tulang Ayam',   marketPrice: 5.50,  unit: 'kg', source: 'Pasar Borong · Malaysia' },
  ],
  sayur: [
    { name: 'Bayam Merah',  marketPrice: 3.20, unit: 'kg', source: 'Pasar Borong · Malaysia' },
    { name: 'Kangkung',     marketPrice: 2.50, unit: 'kg', source: 'Giant · Malaysia' },
    { name: 'Kubis Bulat',  marketPrice: 3.80, unit: 'kg', source: 'Tesco · Malaysia' },
    { name: 'Tomato',       marketPrice: 5.20, unit: 'kg', source: 'Cold Storage · Malaysia' },
    { name: 'Bawang Merah', marketPrice: 7.50, unit: 'kg', source: 'Mydin · Malaysia' },
  ],
  rice: [
    { name: 'Beras Wangi 5kg', marketPrice: 17.50, unit: 'pkt', source: 'Giant · Malaysia' },
    { name: 'Beras Tempatan',  marketPrice: 3.20,  unit: 'kg',  source: 'Tesco · Malaysia' },
    { name: 'Beras Basmati',   marketPrice: 10.00, unit: 'kg',  source: 'Cold Storage · Malaysia' },
  ],
  golden: [
    { name: 'Minyak Masak 1L', marketPrice: 8.90,  unit: 'botol', source: 'Giant · Malaysia' },
    { name: 'Minyak Masak 5L', marketPrice: 38.00, unit: 'tin',   source: 'Mydin · Malaysia' },
    { name: 'Gula Putih',      marketPrice: 3.20,  unit: 'kg',    source: 'Tesco · Malaysia' },
    { name: 'Garam Halus',     marketPrice: 2.00,  unit: 'kg',    source: 'Giant · Malaysia' },
  ],
}

// Shops that have ordered from this supplier before
const EXISTING_CUSTOMERS: Record<string, Array<{ shop: string; owner: string; phone: string; lastOrder: string; item: string; avatar: string }>> = {
  ahmad: [
    { shop: 'Warung Azizah',       owner: 'Puan Azizah',  phone: '011-2345 6789', lastOrder: 'Ayam Standard · 20kg',  avatar: '🏪' },
    { shop: 'Kedai Mak Teh',       owner: 'Mak Teh',      phone: '012-8877 6655', lastOrder: 'Ayam Kampung · 10kg',   avatar: '🍛' },
    { shop: 'Warung Nasi Pak Ali', owner: 'Pak Ali',       phone: '019-3344 5566', lastOrder: 'Daging Lembu · 5kg',    avatar: '🍚' },
  ],
  sayur: [
    { shop: 'Warung Azizah',  owner: 'Puan Azizah', phone: '011-2345 6789', lastOrder: 'Bayam Merah · 5kg',  avatar: '🏪' },
    { shop: 'Restoran Zana',  owner: 'Kak Zana',    phone: '016-9988 7744', lastOrder: 'Kangkung · 8kg',     avatar: '🍽️' },
  ],
  rice: [
    { shop: 'Kedai Runcit Lim', owner: 'Encik Lim', phone: '013-5566 7788', lastOrder: 'Beras Wangi 5kg · 10pkt', avatar: '🛒' },
    { shop: 'Warung Nasi Pak Ali', owner: 'Pak Ali', phone: '019-3344 5566', lastOrder: 'Beras Tempatan · 50kg',    avatar: '🍚' },
  ],
  golden: [
    { shop: 'Warung Azizah',  owner: 'Puan Azizah',  phone: '011-2345 6789', lastOrder: 'Minyak Masak 5L · 4tin', avatar: '🏪' },
    { shop: 'Kantin Sekolah', owner: 'Cikgu Rohani', phone: '017-4433 2211', lastOrder: 'Gula Putih · 20kg',      avatar: '🏫' },
    { shop: 'Restoran Zana',  owner: 'Kak Zana',     phone: '016-9988 7744', lastOrder: 'Minyak Masak 1L · 12btl', avatar: '🍽️' },
  ],
}

// Shops actively looking for the same products (prospects)
const PROSPECTS: Record<string, Array<{ shop: string; owner: string; phone: string; looking: string; avatar: string; since: string }>> = {
  ahmad: [
    { shop: 'Kedai Runcit Lim',    owner: 'Encik Lim',   phone: '013-5566 7788', looking: 'Ayam Standard · min 15kg/minggu', avatar: '🛒', since: '2 hari lepas' },
    { shop: 'Kantin Sekolah',      owner: 'Cikgu Rohani', phone: '017-4433 2211', looking: 'Ayam Kampung · min 8kg/minggu',   avatar: '🏫', since: '3 hari lepas' },
  ],
  sayur: [
    { shop: 'Warung Nasi Pak Ali', owner: 'Pak Ali',      phone: '019-3344 5566', looking: 'Bayam Merah & Kangkung · berkala', avatar: '🍚', since: '1 hari lepas' },
    { shop: 'Kedai Runcit Lim',   owner: 'Encik Lim',    phone: '013-5566 7788', looking: 'Tomato · min 10kg/minggu',         avatar: '🛒', since: '5 hari lepas' },
  ],
  rice: [
    { shop: 'Restoran Zana',  owner: 'Kak Zana',    phone: '016-9988 7744', looking: 'Beras Wangi 5kg · 5pkt/minggu',  avatar: '🍽️', since: '1 hari lepas' },
    { shop: 'Warung Azizah',  owner: 'Puan Azizah', phone: '011-2345 6789', looking: 'Beras Tempatan · 30kg/bulan',    avatar: '🏪', since: '4 hari lepas' },
  ],
  golden: [
    { shop: 'Kedai Mak Teh', owner: 'Mak Teh',     phone: '012-8877 6655', looking: 'Minyak Masak 1L · 10btl/minggu', avatar: '🍛', since: '2 hari lepas' },
    { shop: 'Kedai Runcit Lim', owner: 'Encik Lim', phone: '013-5566 7788', looking: 'Gula Putih · 10kg/minggu',       avatar: '🛒', since: '3 hari lepas' },
  ],
}

type PortalTab = 'products' | 'customers' | 'prices'

interface Props {
  supplier: Supplier
  onLogout: () => void
}

export default function SupplierPortal({ supplier, onLogout }: Props) {
  const { lang, setLang } = useLanguage()
  const products    = SUPPLIER_PRODUCTS[supplier.id] ?? []
  const marketPrices = MARKET_PRICES[supplier.id] ?? []
  const customers   = EXISTING_CUSTOMERS[supplier.id] ?? []
  const prospects   = PROSPECTS[supplier.id] ?? []

  const [editPrices, setEditPrices] = useState<Record<number, number>>({})
  const [showAdd, setShowAdd] = useState(false)
  const [activeTab, setActiveTab] = useState<PortalTab>('products')
  const [langOpen, setLangOpen] = useState(false)

  const getPrice = (i: number) => editPrices[i] ?? products[i].price
  const myPriceMap = Object.fromEntries(products.map((p, i) => [p.name, getPrice(i)]))

  const TAB_CONFIG: { key: PortalTab; label: string; icon: string; activeColor: string; count?: number }[] = [
    { key: 'products',  label: 'Produk Saya',         icon: '📦', activeColor: 'bg-teal-600 text-white' },
    { key: 'customers', label: 'Pelanggan & Prospek',  icon: '👥', activeColor: 'bg-violet-600 text-white', count: customers.length + prospects.length },
    { key: 'prices',    label: 'Perisikan Harga',      icon: '💹', activeColor: 'bg-amber-500 text-white' },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header — teal gradient matching supplier theme */}
      <nav className="bg-gradient-to-r from-teal-600 via-cyan-600 to-teal-700 shadow-lg shadow-teal-500/30 px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-2xl border border-white/30">
            {supplier.avatar}
          </div>
          <div>
            <p className="text-white font-bold text-sm leading-tight">{supplier.name}</p>
            <p className="text-teal-200 text-xs">{supplier.category} · Portal Pembekal</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Language switcher */}
          <div className="relative">
            <button
              onClick={() => setLangOpen(o => !o)}
              className="flex items-center gap-1.5 px-3 py-2 text-sm bg-white/20 border border-white/30 rounded-xl text-white hover:bg-white/30 transition-colors"
            >
              <Globe size={15} />
              {LANGUAGE_FLAGS[lang]}
            </button>
            {langOpen && (
              <div className="absolute right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-50 py-1 min-w-[130px]">
                {Object.entries(LANGUAGE_FLAGS).map(([code, label]) => (
                  <button
                    key={code}
                    onClick={() => { setLang(code as 'ms' | 'en' | 'zh' | 'ta'); setLangOpen(false) }}
                    className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${lang === code ? 'bg-teal-50 text-teal-700 font-medium' : 'text-gray-700 hover:bg-gray-50'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-2 text-sm bg-white/20 border border-white/30 rounded-xl text-white hover:bg-white/30 transition-colors"
          >
            <LogOut size={15} />
            Log Keluar
          </button>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-5">

        {/* Stats — solid colored cards */}
        <div className="grid grid-cols-4 gap-3">
          <div className="bg-blue-500 rounded-2xl shadow-md shadow-blue-200 p-4 text-center">
            <p className="text-3xl font-bold text-white">{products.length}</p>
            <p className="text-xs text-blue-100 mt-1">Produk</p>
          </div>
          <div className="bg-emerald-500 rounded-2xl shadow-md shadow-emerald-200 p-4 text-center">
            <p className="text-3xl font-bold text-white">{customers.length}</p>
            <p className="text-xs text-emerald-100 mt-1">Pelanggan</p>
          </div>
          <div className="bg-violet-500 rounded-2xl shadow-md shadow-violet-200 p-4 text-center">
            <p className="text-3xl font-bold text-white">{prospects.length}</p>
            <p className="text-xs text-violet-100 mt-1">Prospek Baru</p>
          </div>
          <div className="bg-amber-400 rounded-2xl shadow-md shadow-amber-200 p-4 text-center">
            <p className="text-3xl font-bold text-white">18</p>
            <p className="text-xs text-amber-100 mt-1">Hari ke Aidiladha</p>
          </div>
        </div>

        {/* Privacy + tip notice */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-teal-50 border border-teal-200 rounded-2xl px-4 py-3 flex gap-3">
            <span className="text-teal-500 mt-0.5 text-lg">🔒</span>
            <div>
              <p className="text-sm font-semibold text-teal-800">Privasi Terjamin</p>
              <p className="text-xs text-teal-600 mt-0.5">Pesaing tidak dapat melihat harga anda.</p>
            </div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex gap-3">
            <span className="text-xl">🌙</span>
            <p className="text-xs text-amber-700 mt-0.5">
              <strong className="text-amber-800">Peluang Aidiladha.</strong>{' '}
              Ramai warung akan tambah stok minggu ini. Pastikan harga kompetitif!
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1.5 bg-white border border-gray-200 rounded-2xl p-1.5 shadow-sm">
          {TAB_CONFIG.map(t => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 rounded-xl text-sm font-medium transition-all ${
                activeTab === t.key ? t.activeColor + ' shadow-sm' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <span>{t.icon}</span>
              <span className="hidden sm:inline">{t.label}</span>
              {t.count !== undefined && (
                <span className={`px-1.5 py-0.5 rounded-full text-xs font-semibold ${
                  activeTab === t.key ? 'bg-white/30 text-white' : 'bg-gray-100 text-gray-500'
                }`}>{t.count}</span>
              )}
            </button>
          ))}
        </div>

        {/* Tab: Products */}
        {activeTab === 'products' && (
          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package size={18} className="text-teal-600" />
                <h2 className="font-semibold text-gray-800">Senarai Produk Saya</h2>
              </div>
              <button
                onClick={() => setShowAdd(v => !v)}
                className="flex items-center gap-1.5 text-sm bg-teal-600 text-white px-4 py-2 rounded-xl hover:bg-teal-700 transition-colors"
              >
                <Plus size={14} />
                Tambah Produk
              </button>
            </div>
            {showAdd && (
              <div className="px-5 py-3 bg-teal-50 border-b border-teal-100 text-center">
                <p className="text-sm text-teal-600">✓ Demo mode — borang tambah produk akan tersedia selepas pendaftaran penuh</p>
              </div>
            )}
            <div className="overflow-x-auto">
              <div className="grid text-sm font-medium text-gray-500 border-b border-gray-100 px-5 py-3 bg-gray-50"
                style={{ gridTemplateColumns: '2fr 1fr 1fr 1fr 1.5fr' }}>
                <span>Produk</span><span>Harga</span><span>Stok</span><span>Kategori</span><span>Kemaskini Harga</span>
              </div>
              <div className="divide-y divide-gray-100">
                {products.map((p, i) => (
                  <div key={i} className="grid items-center px-5 py-4 hover:bg-gray-50 transition-colors"
                    style={{ gridTemplateColumns: '2fr 1fr 1fr 1fr 1.5fr' }}>
                    <span className="text-base font-medium text-gray-800">{p.name}</span>
                    <span className="text-base text-emerald-600 font-semibold">RM{getPrice(i).toFixed(2)}</span>
                    <span className="text-base text-gray-600">{p.stock} {p.unit}</span>
                    <span className="text-sm text-gray-400">{p.category}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={getPrice(i)}
                        step="0.10"
                        min="0"
                        onChange={e => setEditPrices(prev => ({ ...prev, [i]: parseFloat(e.target.value) || 0 }))}
                        className="w-20 text-sm border border-gray-200 rounded-xl px-2 py-1.5 focus:outline-none focus:border-teal-400"
                      />
                      <button
                        onClick={() => setEditPrices(prev => ({ ...prev, [i]: getPrice(i) }))}
                        className="text-sm text-teal-600 font-medium hover:text-teal-800"
                      >
                        Simpan
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab: Customers & Prospects */}
        {activeTab === 'customers' && (
          <div className="space-y-4">

            {/* Existing customers */}
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
                <Users size={18} className="text-emerald-500" />
                <h2 className="font-semibold text-gray-800">Pelanggan Sedia Ada</h2>
                <span className="ml-auto text-sm bg-emerald-100 text-emerald-700 px-3 py-0.5 rounded-full font-medium">{customers.length} warung</span>
              </div>
              <div className="divide-y divide-gray-100">
                {customers.map((c, i) => (
                  <div key={i} className="flex items-center gap-3 px-5 py-4 hover:bg-gray-50 transition-colors">
                    <span className="text-3xl">{c.avatar}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-base font-semibold text-gray-800">{c.shop}</p>
                      <p className="text-sm text-gray-500">{c.owner}</p>
                      <p className="text-sm text-gray-400 mt-0.5">Order terakhir: {c.lastOrder}</p>
                    </div>
                    <div className="flex items-center gap-1.5 text-sm text-gray-600 bg-gray-100 px-3 py-2 rounded-xl shrink-0">
                      <Phone size={13} />
                      {c.phone}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Prospects */}
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
                <span>🔍</span>
                <h2 className="font-semibold text-gray-800">Prospek — Warung Cari Produk Sama</h2>
                <span className="ml-auto text-sm bg-violet-100 text-violet-700 px-3 py-0.5 rounded-full font-medium">{prospects.length} baru</span>
              </div>
              <p className="px-5 pt-3 text-sm text-gray-400">Warung-warung ini sedang mencari produk yang anda jual. Hubungi mereka sekarang.</p>
              <div className="divide-y divide-gray-100 mt-2">
                {prospects.map((p, i) => (
                  <div key={i} className="flex items-center gap-3 px-5 py-4 hover:bg-violet-50/40 transition-colors">
                    <span className="text-3xl">{p.avatar}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-base font-semibold text-gray-800">{p.shop}</p>
                        <span className="text-xs bg-violet-100 text-violet-600 px-2 py-0.5 rounded-full font-medium">Prospek</span>
                      </div>
                      <p className="text-sm text-gray-500">{p.owner}</p>
                      <p className="text-sm text-violet-600 mt-0.5 font-medium">Cari: {p.looking}</p>
                      <p className="text-xs text-gray-400">{p.since}</p>
                    </div>
                    <div className="flex items-center gap-1.5 text-sm text-gray-600 bg-gray-100 px-3 py-2 rounded-xl shrink-0">
                      <Phone size={13} />
                      {p.phone}
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* Tab: Price Intelligence */}
        {activeTab === 'prices' && (
          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
              <span>💹</span>
              <h2 className="font-semibold text-gray-800">Perisikan Harga — Harga Pasaran Semasa</h2>
            </div>
            <p className="px-5 pt-3 text-sm text-gray-400">Bandingkan harga anda dengan harga pasaran runcit untuk kekal kompetitif.</p>
            <div className="p-4 space-y-3">
              {marketPrices.map((m) => {
                const myPrice = myPriceMap[m.name]
                const diff = myPrice !== undefined ? myPrice - m.marketPrice : null
                const cheaper = diff !== null && diff < 0
                const pricier = diff !== null && diff > 0
                return (
                  <div
                    key={m.name}
                    className={`rounded-2xl p-4 border ${cheaper ? 'border-green-200 bg-green-50' : pricier ? 'border-orange-200 bg-orange-50' : 'border-gray-100 bg-gray-50'}`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <p className="text-base font-semibold text-gray-800">{m.name}</p>
                      {diff !== null && (
                        <span className={`flex items-center gap-1 text-sm px-2.5 py-1 rounded-full font-medium shrink-0 ${
                          cheaper ? 'bg-green-100 text-green-700' : pricier ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-gray-500'
                        }`}>
                          {cheaper ? <TrendingDown size={13} /> : pricier ? <TrendingUp size={13} /> : <Minus size={13} />}
                          {cheaper ? `RM${Math.abs(diff).toFixed(2)} lebih murah` : pricier ? `RM${Math.abs(diff).toFixed(2)} lebih mahal` : 'Sama'}
                        </span>
                      )}
                    </div>
                    <div className="flex items-end justify-between">
                      <div>
                        <p className="text-xl text-emerald-600 font-bold">
                          RM{m.marketPrice.toFixed(2)}<span className="text-sm text-gray-400 font-normal">/{m.unit}</span>
                        </p>
                        <p className="text-sm text-gray-400">{m.source}</p>
                      </div>
                      {myPrice !== undefined && (
                        <div className="text-right">
                          <p className="text-sm text-gray-500">Harga anda</p>
                          <p className={`text-lg font-bold ${cheaper ? 'text-emerald-600' : pricier ? 'text-orange-600' : 'text-gray-600'}`}>
                            RM{myPrice.toFixed(2)}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
