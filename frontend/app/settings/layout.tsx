import { LanguageProvider } from '../../lib/LanguageContext'

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return <LanguageProvider>{children}</LanguageProvider>
}
