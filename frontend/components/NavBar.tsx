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

  const Logo = () => (
    <div className="flex items-center gap-2.5">
      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-violet-500/30">
        <span className="text-white font-bold text-sm">W</span>
      </div>
      <span className="text-white font-semibold text-base tracking-tight">
        Warung<span className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-transparent"> AI</span>
      </span>
    </div>
  )

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-40 bg-slate-900 border-b border-slate-700/60 shadow-lg shadow-slate-900/50">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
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
              const cls = `flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                active
                  ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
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
          </div>

          {/* Settings icon (mobile) */}
          {onTabChange ? (
            <button onClick={() => onTabChange('logs')} className="text-slate-400 hover:text-white transition-colors sm:hidden">
              <Settings size={20} />
            </button>
          ) : (
            <Link href="/logs" className="text-slate-400 hover:text-white transition-colors sm:hidden">
              <Settings size={20} />
            </Link>
          )}
        </div>

        {/* Mobile Bottom Nav */}
        <div className="sm:hidden fixed bottom-0 left-0 right-0 bg-slate-900 border-t border-slate-700/60 flex z-40">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item)
            const cls = `flex-1 flex flex-col items-center py-2 gap-0.5 text-xs font-medium transition-colors ${
              active ? 'text-violet-400' : 'text-slate-500'
            }`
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
