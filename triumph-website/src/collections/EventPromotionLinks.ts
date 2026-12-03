import type { CollectionConfig } from 'payload'
import { promotionMedia } from '@/utilities/eventPromotion'

export const EventPromotionLinks: CollectionConfig = {
  slug: 'event-promotion-links',
  admin: { hidden: true },
  access: {
    create: () => false,
    read: () => false,
    update: () => false,
    delete: () => false,
  },
  indexes: [{ fields: ['event', 'medium', 'source'], unique: true }],
  fields: [
    { name: 'event', type: 'relationship', relationTo: 'events', required: true },
    { name: 'campaign', type: 'text', required: true },
    { name: 'source', type: 'text', required: true, maxLength: 80 },
    {
      name: 'medium',
      type: 'select',
      options: promotionMedia.map(({ value, label }) => ({ value, label })),
      required: true,
    },
  ],
}
