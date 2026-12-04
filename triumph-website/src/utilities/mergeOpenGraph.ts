import type { SiteConfig } from '@/payload-types'
import type { Metadata } from 'next'
import { getServerSideURL } from './getURL'

export const mergeOpenGraph = (
  defaultImage: SiteConfig['defaultOGImage'],
  og?: Metadata['openGraph'],
): Metadata['openGraph'] => {
  const defaultImageURL = typeof defaultImage === 'object' ? defaultImage?.sizes?.og?.url : defaultImage

  return {
    type: 'website',
    locale: 'ro_RO',
    description: 'Site-ul oficial al clubului Interact București Triumph.',
    siteName: 'Interact București Triumph',
    title: 'Interact București Triumph',
    ...og,
    images: og?.images || [{ url: defaultImageURL || `${getServerSideURL()}/website-template-OG.webp` }],
  }
}
