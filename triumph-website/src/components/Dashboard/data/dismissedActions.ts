import 'server-only'

import type { PayloadRequest } from 'payload'

import { COLLECTIONS, DISMISSED_ACTIONS_PREFERENCE, PREFERENCES_COLLECTION } from '../constants'

/** Item key → signature of the situation the user dismissed. */
export type DismissedActions = Record<string, string>

export type DismissedActionsPreference = {
  dismissed?: DismissedActions
}

/** The current user's dismissed items, read the way Payload reads its own preferences. */
export async function getDismissedActions(req: PayloadRequest): Promise<DismissedActions> {

  if (!req.user)
    return {}

  const result = await req.payload.find({
    collection: PREFERENCES_COLLECTION,
    depth:      0,
    limit:      1,
    pagination: false,
    where:      {
      and: [
        { key: { equals: DISMISSED_ACTIONS_PREFERENCE } },
        { 'user.relationTo': { equals: COLLECTIONS.users } },
        { 'user.value': { equals: req.user.id } },
      ],
    },
  })
  const value = result.docs[0]?.value as DismissedActionsPreference | undefined

  return value?.dismissed ?? {}
}
