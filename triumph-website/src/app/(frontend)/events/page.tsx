import type { Metadata } from 'next/types'

import { EventsPageContent } from './EventsPageContent'
import { queryEventsPage } from './queryEvents'
import { getCachedGlobal } from '@/utilities/getGlobals'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'

export default async function Page() {
  const eventsPage = await queryEventsPage()

  return <EventsPageContent {...eventsPage} />
}

export async function generateMetadata(): Promise<Metadata> {
  const { defaultOGImage } = await getCachedGlobal('siteConfig', 1)()
  const title = 'Evenimente | Interact București Triumph'
  const description = 'Descoperă și explorează evenimentele organizate de Interact București Triumph.'

  return {
    openGraph: mergeOpenGraph(defaultOGImage, { description, title }),
    description,
    title,
  }
}
