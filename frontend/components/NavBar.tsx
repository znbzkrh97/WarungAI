'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, Package, DollarSign, BellRing, ScrollText, Settings } from 'lucide-react'
import ChatBox from './ChatBox'
import { useLanguage } from '../lib/LanguageContext'

interface NavBarProps {
  activeTab?: string
  onTabChange?: (tab: string) => void
}

export default function NavBar({ activeTab, onTabChange }: NavBarProps = {}) {
  const pathname = usePathname()
  const { t } = useLanguage()

  const NAV_ITEMS = [
    { href: '/',          tab: 'dashboard', label: t.nav_dashboard, icon: <LayoutDashboard size={18} /> },
    { href: '/inventory', tab: 'inventory', label: t.nav_inventory, icon: <Package size={18} /> },
    { href: '/cashflow',  tab: 'cashflow',  label: t.nav_cashflow,  icon: <DollarSign size={18} /> },
    { href: '/alerts',    tab: 'alerts',    label: t.nav_alerts,    icon: <BellRing size={18} /> },
    { href: '/logs',      tab: 'logs',      label: t.nav_logs,      icon: <ScrollText size={18} /> },
  ]

  const isActive = (item: typeof NAV_ITEMS[0]) =>
    activeTab ? activeTab === item.tab : pathname === item.href

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-40 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          {/* Brand */}
          {onTabChange ? (
            <button onClick={() => onTabChange('dashboard')} className="flex items-center gap-2 text-gray-900">
              <span className="text-xl">🏪</span>
              <span className="text-base">Warung AI</span>
            </button>
          ) : (
            <Link href="/" className="flex items-center gap-2 text-gray-900">
              <span className="text-xl">🏪</span>
              <span className="text-base">Warung AI</span>
            </Link>
          )}

          {/* Desktop Nav */}
          <div className="hidden sm:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item)
              const cls = `flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${active ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`
              return onTabChange ? (
                <button key={item.tab} onClick={() => onTabChange(item.tab)} className={cls}>
                  {item.icon}{item.label}
                </button>
              ) : (
                <Link key={item.href} href={item.href} className={cls}>
                  {item.icon}{item.label}
                </Link>
              )
            })}
          </div>

          {/* Right: Settings icon (mobile) */}
          {onTabChange ? (
            <button onClick={() => onTabChange('logs')} className="text-gray-500 hover:text-gray-700 transition-colors sm:hidden">
              <Settings size={20} />
            </button>
          ) : (
            <Link href="/logs" className="text-gray-500 hover:text-gray-700 transition-colors sm:hidden">
              <Settings size={20} />
            </Link>
          )}
        </div>

        {/* Mobile Bottom Nav */}
        <div className="sm:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex z-40">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item)
            const cls = `flex-1 flex flex-col items-center py-2 gap-0.5 text-xs transition-colors ${active ? 'text-blue-600' : 'text-gray-500'}`
            return onTabChange ? (
              <button key={item.tab} onClick={() => onTabChange(item.tab)} className={cls}>
                {item.icon}<span>{item.label}</span>
              </button>
            ) : (
              <Link key={item.href} href={item.href} className={cls}>
                {item.icon}<span>{item.label}</span>
              </Link>
            )
          })}
        </div>
      </nav>

      {/* Floating ChatBox — available on all pages */}
      <ChatBox />
    </>
  )
}
