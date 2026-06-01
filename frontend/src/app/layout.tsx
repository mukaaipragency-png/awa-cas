import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { QueryProvider } from '@/components/providers/QueryProvider'
import { Toaster } from '@/components/ui/toaster'
import { ThemeProvider } from '@/components/providers/ThemeProvider'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Automate With AI — Communication Automation System',
  description: 'Enterprise AI-powered communication automation for Tanzania. Email, WhatsApp, Knowledge Base, Multi-Agent AI.',
  keywords: 'AI automation, WhatsApp bot, email automation, Tanzania, Swahili AI',
  authors: [{ name: 'Automate With AI Tanzania' }],
  openGraph: {
    title: 'AWA-CAS | Automate With AI Tanzania',
    description: 'AI Communication Automation for African Businesses',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          <QueryProvider>
            {children}
            <Toaster />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
