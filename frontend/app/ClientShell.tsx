'use client'
import { useState, useRef, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import NavBar from '../components/NavBar'
import DashboardPage from './page'
import InventoryPage from './inventory/page'
import CashFlowPage from './cashflow/page'
import AlertsPage from './alerts/page'
import LogsPage from './logs/page'
import { LanguageProvider } from '../lib/LanguageContext'

type Tab = 'dashboard' | 'inventory' | 'cashflow' | 'alerts' | 'logs'

const PATH_TO_TAB: Record<string, Tab> = {
  '/': 'dashboard',
  '/inventory': 'inventory',
  '/cashflow': 'cashflow',
  '/alerts': 'alerts',
  '/logs': 'logs',
}

const TAB_TO_PATH: Record<Tab, string> = {
  dashboard: '/',
  inventory: '/inventory',
  cashflow: '/cashflow',
  alerts: '/alerts',
  logs: '/logs',
}

export default function ClientShell() {
  const pathname = usePathname()
  const initTab = PATH_TO_TAB[pathname] ?? 'dashboard'
  const [tab, setTab] = useState<Tab>(initTab)
  const visited = useRef<Set<Tab>>(new Set([initTab]))

  function switchTab(t: string) {
    const newTab = t as Tab
    visited.current.add(newTab)
    setTab(newTab)
    window.history.pushState({}, '', TAB_TO_PATH[newTab] ?? '/')
  }

  // Sync tab with browser back/forward
  useEffect(() => {
    const handler = () => {
      const t = PATH_TO_TAB[window.location.pathname] ?? 'dashboard'
      visited.current.add(t)
      setTab(t)
    }
    window.addEventListener('popstate', handler)
    return () => window.removeEventListener('popstate', handler)
  }, [])

  return (
    <LanguageProvider>
      <NavBar activeTab={tab} onTabChange={switchTab} />
      <div className="pt-14">
        <div className={tab !== 'dashboard' ? 'hidden' : ''}>
          {visited.current.has('dashboard') && <DashboardPage />}
        </div>
        <div className={tab !== 'inventory' ? 'hidden' : ''}>
          {visited.current.has('inventory') && <InventoryPage />}
        </div>
        <div className={tab !== 'cashflow' ? 'hidden' : ''}>
          {visited.current.has('cashflow') && <CashFlowPage />}
        </div>
        <div className={tab !== 'alerts' ? 'hidden' : ''}>
          {visited.current.has('alerts') && <AlertsPage />}
        </div>
        <div className={tab !== 'logs' ? 'hidden' : ''}>
          {visited.current.has('logs') && <LogsPage />}
        </div>
      </div>
    </LanguageProvider>
  )
}
