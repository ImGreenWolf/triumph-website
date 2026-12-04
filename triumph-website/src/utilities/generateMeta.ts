import type { Metadata } from 'next'

import type { Media, Page, Post, Config, Event } from '../payload-types'

import { mergeOpenGraph } from './mergeOpenGraph'
import { getServerSideURL } from './getURL'
import { getCachedGlobal } from './getGlobals'

const getImageURL = (image?: Media | Config['db']['defaultIDType'] | null) => {
  if (!image || typeof image !== 'object' || !('url' in image)) return

  const ogUrl = image.sizes?.og?.url
  if (ogUrl?.startsWith('https')) return ogUrl
  return getServerSideURL() + (ogUrl || image.url)
}

export const generateMeta = async (args: {
  doc: Partial<Page> | Partial<Post> | Partial<Event> | null
}): Promise<Metadata> => {
  const { doc } = args
  const config = await getCachedGlobal('siteConfig', 1)()

  const ogImage = getImageURL(doc?.meta?.image)

  const title =
    doc && 'name' in doc
      ? doc.name
      : doc && 'title' in doc && doc.meta?.title
        ? doc.meta.title + ''
        : 'Interact Bucureşti Triumph'

  return {
    description: doc?.meta?.description,
    // icons: [
    //     {
    //       rel: 'icon',
    //       type: 'image/png',
    //       url: '/logo.png'
    //     }
    //   ],
    openGraph: mergeOpenGraph(config.defaultOGImage, {
      description: doc?.meta?.description || config.defaultDescription || '',
      images: ogImage
        ? [
            {
              url: ogImage,
            },
          ]
        : undefined,
      title,
      url: Array.isArray(doc?.slug) ? doc?.slug.join('/') : '/',
    }),
    title,
  }
}
