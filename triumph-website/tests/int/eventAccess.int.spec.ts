import { beforeEach, describe, expect, it, vi } from 'vitest'
import ProjectManagerPage from '@/app/(frontend)/members/projects/page'

import {
  canCheckInEvent,
  canManageEvent,
  getEventAccessLevel,
  type EventAccessSource,
  type EventAccessUser,
} from '@/utilities/eventAccess'

const { auth, find } = vi.hoisted(() => ({ auth: vi.fn(), find: vi.fn() }))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: async () => ({ auth, find }) }))
vi.mock('@/utilities/payloadAuth', () => ({ getPayloadAuthHeaders: async () => new Headers() }))
vi.mock('@/utilities/memberReads', () => ({
  getMemberReads: () => ({ find: async () => ({ docs: [] }) }),
}))
vi.mock('@/app/(frontend)/members/_components/MemberDataBoundary', () => ({
  MemberDataBoundary: () => null,
}))
vi.mock('@/app/(frontend)/members/projects/ProjectManagerDashboard', () => ({ default: () => null }))
vi.mock('next/navigation', () => ({
  redirect: (href: string) => {
    throw new Error(href)
  },
}))

const event = {
  checkInMembers: ['check-in-member'],
  coordonators: ['coordinator'],
} satisfies EventAccessSource

describe('event access helpers', () => {
  it('gives board members manager and check-in access to every event', () => {
    const user = { id: 'board-member', role: 'president' } satisfies EventAccessUser

    expect(canManageEvent(event, user)).toBe(true)
    expect(canCheckInEvent(event, user)).toBe(true)
    expect(getEventAccessLevel(event, user)).toBe('manager')
  })

  it('gives coordinators manager and check-in access', () => {
    const user = { id: 'coordinator', role: 'active' } satisfies EventAccessUser

    expect(canManageEvent(event, user)).toBe(true)
    expect(canCheckInEvent(event, user)).toBe(true)
    expect(getEventAccessLevel(event, user)).toBe('manager')
  })

  it('gives check-in members check-in access without manager access', () => {
    const user = { id: 'check-in-member', role: 'aspirer' } satisfies EventAccessUser

    expect(canManageEvent(event, user)).toBe(false)
    expect(canCheckInEvent(event, user)).toBe(true)
    expect(getEventAccessLevel(event, user)).toBe('check-in')
  })

  it('rejects unrelated users', () => {
    const user = { id: 'other-member', role: 'active' } satisfies EventAccessUser

    expect(canManageEvent(event, user)).toBe(false)
    expect(canCheckInEvent(event, user)).toBe(false)
    expect(getEventAccessLevel(event, user)).toBe('none')
  })
})

describe('member Projects event list', () => {
  beforeEach(() => {
    auth.mockReset()
    find.mockReset()
  })

  it('reads the current list for a board member on every request', async () => {
    const user = { id: 'board-member', role: 'president', name: 'Board member' }
    auth.mockResolvedValue({ user })
    find.mockResolvedValueOnce({ docs: [] }).mockResolvedValueOnce({
      docs: [{ id: 'new-event', name: 'New event', slug: 'new-event', days: [] }],
    })

    expect(await (await ProjectManagerPage()).props.children()).toMatchObject({
      props: { events: [] },
    })
    expect(await (await ProjectManagerPage()).props.children()).toMatchObject({
      props: { events: [{ id: 'new-event', accessLevel: 'manager' }] },
    })
    expect(find).toHaveBeenCalledTimes(2)
    expect(find).toHaveBeenLastCalledWith(
      expect.objectContaining({ collection: 'events', user, where: undefined }),
    )
  })

  it('queries only assigned events for other members', async () => {
    const user = { id: 'check-in-member', role: 'active' }
    auth.mockResolvedValue({ user })
    find.mockResolvedValue({ docs: [] })

    await (await ProjectManagerPage()).props.children()

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'events',
        user,
        where: {
          or: [
            { coordonators: { contains: user.id } },
            { checkInMembers: { contains: user.id } },
          ],
        },
      }),
    )
  })

  it('requires a signed-in user before querying events', async () => {
    auth.mockResolvedValue({ user: null })
    await expect(ProjectManagerPage()).rejects.toThrow('/members/login')
    expect(find).not.toHaveBeenCalled()
  })
})
