'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, Package, DollarSign, BellRing, ScrollText, Store, LogOut } from 'lucide-react'
import ChatBox from './ChatBox'
import { useLanguage } from '../lib/LanguageContext'

interface NavBarProps {
  activeTab?: string
  onTabChange?: (tab: string) => void
  showMarketplace?: boolean
  onLogout?: () => void
}

/* Icon accent colors used in the mobile bottom bar */
const TAB_ICON_COLORS: Record<string, string> = {
  dashboard:   'text-blue-500',
  inventory:   'text-emerald-500',
  cashflow:    'text-violet-500',
  alerts:      'text-red-500',
  logs:        'text-gray-500',
  marketplace: 'text-teal-500',
}

export default function NavBar({ activeTab, onTabChange, showMarketplace, onLogout }: NavBarProps = {}) {
  const pathname = usePathname()
  const { t } = useLanguage()

  const NAV_ITEMS = [
    { href: '/',          tab: 'dashboard', label: t.nav_dashboard, icon: <LayoutDashboard size={18} /> },
    { href: '/inventory', tab: 'inventory', label: t.nav_inventory, icon: <Package size={18} /> },
    { href: '/cashflow',  tab: 'cashflow',  label: t.nav_cashflow,  icon: <DollarSign size={18} /> },
    { href: '/alerts',    tab: 'alerts',    label: t.nav_alerts,    icon: <BellRing size={18} /> },
    { href: '/logs',      tab: 'logs',      label: t.nav_logs,      icon: <ScrollText size={18} /> },
    ...(showMarketplace ? [{ href: '/', tab: 'marketplace', label: 'Marketplace', icon: <Store size={18} /> }] : []),
  ]

  const isActive = (item: typeof NAV_ITEMS[0]) =>
    activeTab ? activeTab === item.tab : pathname === item.href

  const Logo = () => (
    <div className="flex items-center gap-2.5">
      <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shadow-sm border border-white/30">
        <span className="text-white font-bold text-base">W</span>
      </div>
      <span className="font-bold text-lg tracking-tight text-white drop-shadow-sm">
        Warung <span className="text-yellow-300">AI</span>
      </span>
    </div>
  )

  return (
    <>
      {/* Top NavBar — colorful gradient */}
      <nav className="fixed top-0 left-0 right-0 z-40 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 shadow-lg shadow-indigo-500/30">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">

          {/* Brand */}
          {onTabChange ? (
            <button onClick={() => onTabChange('dashboard')}><Logo /></button>
          ) : (
            <Link href="/"><Logo /></Link>
          )}

          {/* Desktop Nav */}
          <div className="hidden sm:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item)
              const cls = `flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                active
                  ? 'bg-white text-indigo-700 shadow-md shadow-black/10'
                  : 'text-white/80 hover:bg-white/15 hover:text-white'
              }`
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

            {onLogout && (
              <button
                onClick={onLogout}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium text-white/80 hover:bg-white/15 hover:text-white transition-all duration-200 ml-2"
              >
                <LogOut size={17} />
                Log Keluar
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Mobile Bottom Nav */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 bg-white border-t-2 border-indigo-100 shadow-xl z-40">
        <div className="flex">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item)
            const iconColor = TAB_ICON_COLORS[item.tab] ?? 'text-gray-500'
            const cls = `flex-1 flex flex-col items-center py-2.5 gap-0.5 text-[11px] font-semibold transition-colors ${
              active ? `${iconColor}` : 'text-gray-400'
            }`
            const indicator = active ? (
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-1 rounded-b-full bg-current" />
            ) : null
            return onTabChange ? (
              <button key={item.tab} onClick={() => onTabChange(item.tab)} className={`${cls} relative pt-3`}>
                {indicator}{item.icon}<span>{item.label}</span>
              </button>
            ) : (
              <Link key={item.href} href={item.href} className={`${cls} relative pt-3`}>
                {indicator}{item.icon}<span>{item.label}</span>
              </Link>
            )
          })}
        </div>
      </div>

      {/* Floating ChatBox — available on all pages */}
      <ChatBox />
    </>
  )
}
