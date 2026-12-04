import type { WidgetServerProps } from 'payload'

import { filterActionsForRole, getActionItems, type ActionTone } from '../data/actions'
import { getDismissedActions } from '../data/dismissedActions'
import { ActionCenterList, type ActionListItem } from './ActionCenterList.client'
import { WidgetCard } from './shared'
import type { StatusTone } from './StatusPill'

import '../dashboard.css'

const TONE_ORDER: Record<ActionTone, number> = {
  critical: 0,
  info:     2,
  warning:  1,
}

const TONE_LABELS: Record<ActionTone, { label: string; tone: StatusTone }> = {
  critical: { label: 'Urgent', tone: 'critical' },
  info:     { label: 'Info', tone: 'info' },
  warning:  { label: 'De făcut', tone: 'warning' },
}

export default async function ActionCenterWidget({ req }: WidgetServerProps) {

  const [allItems, dismissed] = await Promise.all([getActionItems(req.payload), getDismissedActions(req)])
  const items: ActionListItem[] = filterActionsForRole(allItems, req.user?.role)
    .sort((left, right) => TONE_ORDER[left.tone] - TONE_ORDER[right.tone])
    .map((item) => ({
      count:     item.count,
      detail:    item.detail,
      href:      item.href,
      key:       item.key,
      label:     item.label,
      pill:      TONE_LABELS[item.tone],
      signature: item.signature,
    }))

  return (
    <WidgetCard eyebrow="Acum" title="Necesită atenție">
      <ActionCenterList initialDismissed={dismissed} items={items} />
    </WidgetCard>
  )
}
