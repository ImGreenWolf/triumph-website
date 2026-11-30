import type { Metadata } from 'next'
import Link from 'next/link'
import type { CSSProperties } from 'react'

import { LivePreviewListener } from '@/components/LivePreviewListener'
import { PayloadRedirects } from '@/components/PayloadRedirects'
import RichText from '@/components/RichText/server'
import { getEventThemeTextColor } from '@/utilities/eventTheme'
import { generateMeta } from '@/utilities/generateMeta'
import { ArrowLeft } from 'lucide-react'
import { draftMode } from 'next/headers'

import { getEventSignupData, queryEventBySlug } from '../eventData'
import PageClient from '../page.client'
import SignupForm from '../SignupForm'

export const dynamic = 'force-dynamic'

type Args = {
  params: Promise<{
    slug?: string
  }>
}

export default async function EventSignupPage({ params: paramsPromise }: Args) {
  const { isEnabled: draft } = await draftMode()
  const { slug = '' } = await paramsPromise
  const decodedSlug = decodeURIComponent(slug)
  const eventURL = `/events/${decodedSlug}`
  const signupURL = `${eventURL}/signup`
  const event = await queryEventBySlug({ slug: decodedSlug })

  if (!event) return <PayloadRedirects url={signupURL} />

  const signupData = await getEventSignupData(event)
  const accentColor = event.useColors && event.secondaryColor ? event.secondaryColor : '#00a2e0'
  const cardColor = event.useColors && event.cardColor ? event.cardColor : '#141e34'
  const backgroundColor = event.useColors && event.primaryColor ? event.primaryColor : '#141e34'
  const hasDescription = Boolean(event.content?.root?.children?.length)

  return (
    <article
      className="halftone-background min-h-screen bg-background px-4 pb-12 pt-28 text-foreground sm:px-6 lg:px-8"
      style={
        {
          '--event-accent': accentColor,
          '--halftone-color': accentColor,
          backgroundColor,
          color: getEventThemeTextColor(backgroundColor),
        } as CSSProperties
      }
    >
      <PageClient />
      <PayloadRedirects disableNotFound url={signupURL} />
      {draft && <LivePreviewListener />}

      <main className="mx-auto max-w-6xl">
        <header className="mb-6 min-w-0">
          <Link
            className="inline-flex items-center gap-2 text-sm font-bold opacity-70 transition hover:opacity-100"
            href={eventURL}
          >
            <ArrowLeft aria-hidden className="size-4" />
            Înapoi la eveniment
          </Link>

          <h1 className="mt-5 break-words text-3xl font-black leading-tight sm:text-5xl">
            {event.name}
          </h1>
        </header>

        <div
          className={
            hasDescription
              ? 'grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start'
              : 'max-w-2xl'
          }
        >
          <SignupForm
            accentColor={accentColor}
            backgroundColor={backgroundColor}
            backHref={eventURL}
            cardColor={cardColor}
            event={signupData.signupEvent}
            mode="inline"
            slotAvailability={signupData.slotAvailability}
          />

          {hasDescription && (
            <section
              aria-labelledby="event-description-heading"
              className="min-w-0 break-words rounded-2xl p-5 shadow-xl shadow-black/15 md:p-6"
              style={{ backgroundColor: cardColor, color: getEventThemeTextColor(cardColor) }}
            >
              <h2 className="text-2xl font-bold leading-tight" id="event-description-heading">
                Despre eveniment
              </h2>
              <RichText
                className="mt-4 max-w-none [&_p]:leading-7"
                data={event.content}
                enableGutter={false}
                enableProse={false}
              />
            </section>
          )}
        </div>
      </main>
    </article>
  )
}

export async function generateMetadata({ params: paramsPromise }: Args): Promise<Metadata> {
  const { slug = '' } = await paramsPromise
  const event = await queryEventBySlug({ slug: decodeURIComponent(slug) })
  const metadata = await generateMeta({ doc: event })

  return {
    ...metadata,
    title: event ? `Înscriere ${event.name} | Interact București Triumph` : metadata.title,
  }
}
