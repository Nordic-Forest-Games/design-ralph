import '@/styles/globals.css'
import { DesignKit } from '@harness/design-kit'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { ToastProvider } from '@/components/ui'

export const metadata: Metadata = {
  title: { template: '%s · Harness', default: 'Harness' },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <DesignKit>
          <ToastProvider>{children}</ToastProvider>
        </DesignKit>
      </body>
    </html>
  )
}
