import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { DM_Sans, Playfair_Display } from 'next/font/google'
import './globals.css'

const bodyFont = DM_Sans({ subsets: ['latin'], variable: '--font-body' })
const displayFont = Playfair_Display({ subsets: ['latin'], variable: '--font-display' })

export const metadata: Metadata = {
  title: 'Hotel Riviera Belvedere | La tua vacanza a Rimini',
  description: 'La guida digitale del tuo soggiorno all’Hotel Riviera Belvedere: servizi, informazioni, chat e assistenza.',
  applicationName: 'Hotel Riviera Belvedere',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Riviera Belvedere', statusBarStyle: 'default' },
  icons: { icon: '/hotel-app-icon-192.png', apple: '/hotel-app-icon-192.png' },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f5f1e7',
  userScalable: true,
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="it" className="bg-background">
      <body className={`${bodyFont.variable} ${displayFont.variable} font-sans antialiased`}>
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
