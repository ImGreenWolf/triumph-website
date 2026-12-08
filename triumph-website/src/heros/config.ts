import type { Field } from 'payload'

import {
  FixedToolbarFeature,
  HeadingFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'

import { linkGroup } from '@/fields/linkGroup'
import { textOrMediaField } from '@/fields/textOrMedia'
import { handwritingField, heroFocusField } from './VideoHero/fields'

export const hero: Field = {
  name: 'hero',
  type: 'group',
  fields: [
    {
      name: 'type',
      type: 'select',
      defaultValue: 'lowImpact',
      label: 'Type',
      options: [
        {
          label: 'None',
          value: 'none',
        },
        {
          label: 'High Impact',
          value: 'highImpact',
        },
        {
          label: 'Medium Impact',
          value: 'mediumImpact',
        },
        {
          label: 'Low Impact',
          value: 'lowImpact',
        },
        {
          label: 'Main Hero',
          value: 'mainHero',
        },
        {
          label: 'Video Hero',
          value: 'videoHero',
        },
      ],
      required: true,
    },
    textOrMediaField({
      name: 'title',
      label: 'Title',
      mediaLabel: 'Title media',
      overrides: {
        admin: {
          condition: (_, { type } = {}) => ['videoHero'].includes(type),
        },
      },
      required: true,
    }),
    heroFocusField,
    handwritingField,
    {
      name: 'richText',
      type: 'richText',
      editor: lexicalEditor({
        features: ({ rootFeatures }) => {
          return [
            ...rootFeatures,
            HeadingFeature({ enabledHeadingSizes: ['h1', 'h2', 'h3', 'h4'] }),
            FixedToolbarFeature(),
            InlineToolbarFeature(),
          ]
        },
      }),
      label: false,
    },
    linkGroup({
      overrides: {
        maxRows: 2,
      },
    }),
    {
      name: 'media',
      type: 'upload',
      admin: {
        condition: (_, { type } = {}) => ['highImpact', 'mediumImpact'].includes(type),
      },
      relationTo: 'media',
      required: true,
    },
    {
      name: 'galery',
      type: 'upload',
      hasMany: true,
      maxDepth: 5,
      admin: {
        condition: (_, { type } = {}) => ['mainHero'].includes(type),
      },
      relationTo: 'media',
      required: true,
    },
    {
      name: 'mediaLandscape',
      type: 'upload',
      admin: {
        condition: (_, { type } = {}) => ['videoHero'].includes(type),
      },
      relationTo: 'media',
      required: true,
    },
    {
      name: 'posterLandscape',
      type: 'upload',
      admin: {
        condition: (_, { type } = {}) => ['videoHero'].includes(type),
        description: 'Shown immediately while the landscape hero video loads.',
      },
      filterOptions: {
        mimeType: { contains: 'image' },
      },
      label: 'Landscape poster image',
      relationTo: 'media',
    },
    {
      name: 'mediaVertical',
      type: 'upload',
      admin: {
        condition: (_, { type } = {}) => ['videoHero'].includes(type),
      },
      relationTo: 'media',
      required: true,
    },
    {
      name: 'posterVertical',
      type: 'upload',
      admin: {
        condition: (_, { type } = {}) => ['videoHero'].includes(type),
        description: 'Shown immediately while the mobile hero video loads.',
      },
      filterOptions: {
        mimeType: { contains: 'image' },
      },
      label: 'Mobile poster image',
      relationTo: 'media',
    },
  ],
  label: false,
}
