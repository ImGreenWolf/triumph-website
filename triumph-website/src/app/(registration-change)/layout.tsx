import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '../(frontend)/globals.css'

export const metadata: Metadata = {
  title: 'Modifică înscrierea | Interact București Triumph',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ro" data-theme="light">
      <body>{children}</body>
    </html>
  )
}
