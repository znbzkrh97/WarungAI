'use client'

interface Product {
  id: number
  name: string
  sku: string
  current_stock: number
  reorder_point?: number
  reorder_threshold?: number
  reorder_qty?: number
  unit: string
  unit_cost?: number
}

interface Props {
  products: Product[]
  cashOnHand: number
  language: string
}

const TEXT = {
  ms: {
    title: 'Bajet Restok',
    cashOnHand: 'Wang Tunai',
    estCost: 'Anggaran Kos Restok',
    surplus: 'Lebih',
    deficit: 'Kurang',
    enough: 'Mencukupi',
    insufficient: 'Tidak Mencukupi',
    noRestock: 'Semua stok mencukupi',
    qty: 'pesan',
  },
  en: {
    title: 'Restock Budget',
    cashOnHand: 'Cash on Hand',
    estCost: 'Est. Restock Cost',
    surplus: 'Surplus',
    deficit: 'Deficit',
    enough: 'Sufficient',
    insufficient: 'Insufficient',
    noRestock: 'All stock levels OK',
    qty: 'order',
  },
  zh: {
    title: '补货预算',
    cashOnHand: '现金',
    estCost: '预计补货费用',
    surplus: '盈余',
    deficit: '不足',
    enough: '充足',
    insufficient: '不足',
    noRestock: '所有库存充足',
    qty: '订购',
  },
  ta: {
    title: 'மறுசேமிப்பு பட்ஜெட்',
    cashOnHand: 'கையிருப்பு',
    estCost: 'மதிப்பீட்டு செலவு',
    surplus: 'மிகை',
    deficit: 'பற்றாக்குறை',
    enough: 'போதுமானது',
    insufficient: 'போதாது',
    noRestock: 'அனைத்து சரக்கும் சரி',
    qty: 'ஆர்டர்',
  },
}

export default function RestockBudgetCard({ products, cashOnHand, language }: Props) {
  const t = TEXT[language as keyof typeof TEXT] || TEXT.ms

  const reorderAt = (p: Product) => p.reorder_threshold ?? p.reorder_point ?? 0

  const restockItems = products.filter(p => p.current_stock <= reorderAt(p))

  const totalCost = restockItems.reduce((sum, p) => {
    const qty = p.reorder_qty ?? 10
    const cost = p.unit_cost ?? 0
    return sum + qty * cost
  }, 0)

  const diff = cashOnHand - totalCost
  const isSufficient = diff >= 0

  if (restockItems.length === 0) {
    return (
      <div className="bg-white rounded-2xl border-2 border-blue-200 shadow-md p-4">
        <h2 className="text-sm text-gray-700 mb-3">💰 {t.title}</h2>
        <p className="text-xs text-green-600 text-center py-4">{t.noRestock}</p>
      </div>
    )
  }

  return (
    <div className="bg-blue-50/30 rounded-2xl border-2 border-blue-200 shadow-md overflow-hidden">
      <div className="px-4 py-3 border-b-2 border-blue-100 bg-blue-50">
        <h2 className="text-sm font-semibold text-blue-800">💰 {t.title}</h2>
      </div>

      {/* Cash vs Cost summary */}
      <div className="grid grid-cols-2 divide-x divide-gray-100 border-b border-gray-100">
        <div className="p-4 text-center">
          <p className="text-xs text-gray-400 mb-1">{t.cashOnHand}</p>
          <p className="text-xl text-green-600">RM {cashOnHand.toFixed(2)}</p>
        </div>
        <div className="p-4 text-center">
          <p className="text-xs text-gray-400 mb-1">{t.estCost}</p>
          <p className={`text-xl ${isSufficient ? 'text-blue-600' : 'text-red-600'}`}>
            RM {totalCost.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Budget status banner */}
      <div className={`px-4 py-2.5 flex items-center justify-between ${isSufficient ? 'bg-green-50' : 'bg-red-50'}`}>
        <span className={`text-xs font-medium ${isSufficient ? 'text-green-700' : 'text-red-700'}`}>
          {isSufficient ? `✅ ${t.enough}` : `⚠️ ${t.insufficient}`}
        </span>
        <span className={`text-sm font-semibold ${isSufficient ? 'text-green-700' : 'text-red-700'}`}>
          {isSufficient ? '+' : '-'} RM {Math.abs(diff).toFixed(2)} {isSufficient ? t.surplus : t.deficit}
        </span>
      </div>

      {/* Per-item breakdown */}
      <div className="divide-y divide-gray-50 max-h-48 overflow-y-auto">
        {restockItems.map(p => {
          const qty = p.reorder_qty ?? 10
          const cost = (p.unit_cost ?? 0) * qty
          return (
            <div key={p.id} className="flex items-center justify-between px-4 py-2.5">
              <div>
                <p className="text-xs text-gray-800">{p.name}</p>
                <p className="text-[11px] text-gray-400">{t.qty} {qty} {p.unit}</p>
              </div>
              <span className="text-xs text-gray-700 tabular-nums">RM {cost.toFixed(2)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
