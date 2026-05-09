import type { Metadata } from 'next'
import './globals.css'
import ClientShell from './ClientShell'

export const metadata: Metadata = {
  title: 'Warung AI 🏪',
  description: 'Kedai Kecil Survival Agent',
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ms" style={{ colorScheme: 'light' }}>
      <head>
        <meta name="color-scheme" content="light" />
      </head>
      <body className="bg-gray-50 min-h-screen">
        <ClientShell />
      </body>
    </html>
  )
}
