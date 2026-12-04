import type { Metadata } from 'next'

import { cn } from '@/utilities/ui'
import { GeistMono } from 'geist/font/mono'
import React from 'react'

import { AdminBar } from '@/components/AdminBar'
import { Footer } from '@/Footer/Component'
import { Header } from '@/Header/Component'
import { SiteMotion } from '@/components/SiteMotion'
import { Providers } from '@/providers'
import { InitTheme } from '@/providers/Theme/InitTheme'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { draftMode } from 'next/headers'
import localFont from 'next/font/local'

import './globals.css'
import { getServerSideURL } from '@/utilities/getURL'
import { getCachedGlobal } from '@/utilities/getGlobals'
import type { Media } from '@/payload-types'

import { GoogleAnalytics } from '@/lib/ga4'

const getMediaURL = (media?: Media | string | null) =>
  typeof media === 'string' ? media : media?.url

const poppinsFont = localFont({
  src: [
    { path: '../../../public/fonts/Poppins-Thin.ttf', weight: '100', style: 'normal' },
    { path: '../../../public/fonts/Poppins-Regular.ttf', weight: '400', style: 'normal' },
    { path: '../../../public/fonts/Poppins-Italic.ttf', weight: '400', style: 'italic' },
    { path: '../../../public/fonts/Poppins-Medium.ttf', weight: '500', style: 'normal' },
    { path: '../../../public/fonts/Poppins-SemiBold.ttf', weight: '600', style: 'normal' },
    { path: '../../../public/fonts/Poppins-Bold.ttf', weight: '700', style: 'normal' },
    { path: '../../../public/fonts/Poppins-BoldItalic.ttf', weight: '700', style: 'italic' },
    { path: '../../../public/fonts/Poppins-Black.ttf', weight: '900', style: 'normal' },
  ],
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
  variable: '--font-poppins',
})

// Keep the existing font exports without requiring network access during builds.
export const outlineFont = localFont({
  src: '../../../public/fonts/fonnts.com-Mont_Blanc_ExtraBold.ttf',
  weight: '800',
  display: 'swap',
})
export const fancyFont = localFont({
  src: '../../../public/fonts/fonnts.com-Mont_Blanc_Bold_Italic.ttf',
  weight: '700',
  style: 'italic',
  display: 'swap',
})

// Render the Payload-backed frontend on request and keep its tagged data caches.
export const revalidate = 0

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { isEnabled } = await draftMode()
  const config = await getCachedGlobal('siteConfig', 1)()
  const icoUrl = getMediaURL(config.faviconIco)
  const svgUrl = getMediaURL(config.faviconSvg)
  const siteConfig = {
    darkModeIcon: getMediaURL(config.darkModeIcon),
    darkModeLogo: getMediaURL(config.darkModeLogo),
    lightModeIcon: getMediaURL(config.lightModeIcon),
    lightModeLogo: getMediaURL(config.lightModeLogo),
  }

  return (
    <html
      className={cn(
        poppinsFont.variable,
        GeistMono.variable,
        poppinsFont.className,
        'overscroll-y-none',
      )}
      lang="ro"
      suppressHydrationWarning
    >
      <head>
        <InitTheme />
        <link href={icoUrl || '/favicon.ico'} rel="icon" sizes="32x32" />
        {/* {svgUrl && <link href={svgUrl || '/favicon.svg'} rel="icon" type="image/svg+xml" />} */}
      </head>
      <body className="isolate overscroll-y-none" suppressHydrationWarning>
        <GoogleAnalytics />
        <Providers siteConfig={siteConfig}>
          {/* <AdminBar
            adminBarProps={{
              preview: isEnabled,
              logo: <Logo/>,
              className:'z-100 fixed top-0'
            }}
          /> */}

          <SiteMotion>
            <div
              data-site-page
              className="relative z-10 min-h-svh shrink-0 bg-background [background-image:inherit] [background-size:inherit]"
            >
              <Header />
              {children}
            </div>
            <Footer />
          </SiteMotion>
        </Providers>
      </body>
    </html>
  )
}

export async function generateMetadata(): Promise<Metadata> {
  const { defaultOGImage } = await getCachedGlobal('siteConfig', 1)()

  return {
    metadataBase: new URL(getServerSideURL()),
    title: 'Interact București Triumph',
    description:
      'Club de voluntariat pentru tineri de 12–18 ani din București, sponsorizat de Rotary Cișmigiu.',
    openGraph: mergeOpenGraph(defaultOGImage),
    twitter: {
      card: 'summary_large_image',
    },
  }
}
