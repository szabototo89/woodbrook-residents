import { z } from 'zod';

import {
  eventSchema,
  projectSchema,
  resourceSchema,
  siteSettingSchema,
  surveySchema,
  updateSchema,
} from '../content/contentSchemas';

export const editorTypes = [
  'update',
  'project',
  'event',
  'survey',
  'resource',
  'siteSetting',
] as const;
export type EditorType = (typeof editorTypes)[number];
export type EditorIssue = { path: string; message: string };
export type EditorReview = {
  valid: boolean;
  type: string;
  issues: EditorIssue[];
  document?: Record<string, unknown>;
};

const text = z.string().trim().min(1, 'Enter a value.');
const url = z.url({ protocol: /^https?$/ });
const date = z.iso.date();
const dateTime = z.iso.datetime({ offset: true });
const slug = z.strictObject({
  _type: z.literal('slug').default('slug').describe('Sanity slug object type.'),
  current: z
    .string()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Use lowercase words separated by hyphens.',
    )
    .max(96)
    .describe('Public route ending.'),
});
const reference = z.strictObject({
  _type: z
    .literal('reference')
    .default('reference')
    .describe('Sanity reference object type.'),
  _ref: z
    .string()
    .regex(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/)
    .refine(
      (value) => !value.startsWith('drafts.') && !value.startsWith('versions.'),
      'Reference a published document.',
    )
    .describe('Published Sanity document ID.'),
});
const image = z
  .strictObject({
    _type: z
      .literal('image')
      .default('image')
      .describe('Sanity image object type.'),
    asset: reference
      .extend({
        _ref: z
          .string()
          .regex(/^image-[a-zA-Z0-9]+-\d+x\d+-[a-zA-Z0-9]+$/)
          .describe('Existing Sanity image asset ID.'),
      })
      .describe('Reference to an uploaded Sanity image.'),
    alt: text.describe('Description of the image for screen readers.'),
    credit: text.optional().describe('Image attribution.'),
    creditUrl: url.optional().describe('Public attribution URL.'),
    crop: z
      .strictObject({
        _type: z
          .literal('sanity.imageCrop')
          .optional()
          .describe('Sanity crop object type.'),
        top: z.number().min(0).max(1).describe('Image top fraction.'),
        bottom: z.number().min(0).max(1).describe('Image bottom fraction.'),
        left: z.number().min(0).max(1).describe('Image left fraction.'),
        right: z.number().min(0).max(1).describe('Image right fraction.'),
      })
      .optional()
      .describe('Existing Studio image framing.'),
    hotspot: z
      .strictObject({
        _type: z
          .literal('sanity.imageHotspot')
          .optional()
          .describe('Sanity hotspot object type.'),
        x: z.number().min(0).max(1).describe('Image x fraction.'),
        y: z.number().min(0).max(1).describe('Image y fraction.'),
        height: z.number().min(0).max(1).describe('Image height fraction.'),
        width: z.number().min(0).max(1).describe('Image width fraction.'),
      })
      .optional()
      .describe('Existing Studio image framing.'),
  })
  .optional();
const identity = { title: text, slug, summary: text };
const provenance = { sourceName: text, sourceUrl: url, sourceReviewedOn: date };
const imageFields = { image };
const omitImage = {
  documentId: true,
  imagePath: true,
  imageAlt: true,
  imageCredit: true,
  imageCreditUrl: true,
} as const;

export const editorSchemas = {
  update: updateSchema
    .omit(omitImage)
    .extend({
      ...identity,
      ...provenance,
      ...imageFields,
      body: text,
      publishedOn: date,
      featuredUntil: dateTime.optional(),
    })
    .strict(),
  project: projectSchema
    .omit(omitImage)
    .extend({
      ...identity,
      ...provenance,
      ...imageFields,
      details: text,
      updatedOn: date,
      nextStep: text.optional(),
    })
    .strict(),
  event: eventSchema
    .omit({ documentId: true, allDay: true })
    .extend({
      ...identity,
      startsAt: dateTime,
      endsAt: dateTime.optional(),
      location: text,
      bookingUrl: url.optional(),
      sourceUrl: url,
      sourceReviewedOn: date,
    })
    .strict(),
  survey: surveySchema
    .omit({ documentId: true, relatedProjectId: true })
    .extend({
      ...identity,
      ...provenance,
      opensOn: date.optional(),
      closesOn: date.optional(),
      responseUrl: url.optional(),
      relatedProject: reference.optional(),
    })
    .strict(),
  resource: resourceSchema
    .omit({ documentId: true })
    .extend({
      title: text,
      slug,
      ...provenance,
      serviceType: text,
      description: text,
      url: url.optional(),
      documentUrl: url.optional(),
      email: z.email().optional(),
      phone: text.optional(),
      documentLabel: text.optional(),
      details: z
        .array(
          resourceSchema.shape.details
            .unwrap()
            .element.omit({ id: true })
            .extend({
              _type: z.literal('resourceDetail').default('resourceDetail'),
              _key: text,
              label: text,
              value: text,
            })
            .strict(),
        )
        .default([]),
      collectionDates: z
        .array(
          resourceSchema.shape.collectionDates
            .unwrap()
            .element.omit({ id: true })
            .extend({
              _type: z.literal('collectionDate').default('collectionDate'),
              _key: text,
              date,
            })
            .strict(),
        )
        .default([]),
    })
    .strict(),
  siteSetting: siteSettingSchema
    .extend({
      name: text,
      location: text,
      tagline: text,
      introduction: text,
      contactEmail: z.email().optional(),
    })
    .strict(),
};

const metadataKeys = new Set([
  '_id',
  '_type',
  '_rev',
  '_createdAt',
  '_updatedAt',
]);

function chronologyIssues(document: Record<string, unknown>): EditorIssue[] {
  const ranges: ReadonlyArray<readonly [string, string]> = [
    ['startsAt', 'endsAt'],
    ['opensOn', 'closesOn'],
    ['publishedOn', 'featuredUntil'],
  ];
  const dateIssues = ranges.flatMap(([start, end]): EditorIssue[] => {
    const first = document[start];
    const last = document[end];
    return typeof first === 'string' &&
      typeof last === 'string' &&
      Date.parse(last) < Date.parse(first)
      ? [{ path: end, message: `Must be on or after ${start}.` }]
      : [];
  });
  const keyIssues = ['details', 'collectionDates'].flatMap(
    (field): EditorIssue[] => {
      const entries = document[field];
      if (!Array.isArray(entries)) return [];
      const keys = entries.map((entry: { _key?: string }) => entry._key);
      return new Set(keys).size !== keys.length
        ? [{ path: field, message: 'Array item keys must be unique.' }]
        : [];
    },
  );
  return [...dateIssues, ...keyIssues];
}

export function validateEditorDocument(
  type: string,
  document: Record<string, unknown>,
): EditorReview {
  const parsedType = z.enum(editorTypes).safeParse(type);
  if (!parsedType.success)
    return {
      valid: false,
      type,
      issues: [
        { path: '_type', message: 'Choose a supported public content type.' },
      ],
    };
  if (document._type !== undefined && document._type !== type)
    return {
      valid: false,
      type,
      issues: [
        {
          path: '_type',
          message: 'Document type does not match the selected type.',
        },
      ],
    };
  const fields = Object.fromEntries(
    Object.entries(document).filter(([key]) => !metadataKeys.has(key)),
  );
  const result = editorSchemas[parsedType.data].safeParse(fields);
  if (!result.success)
    return {
      valid: false,
      type,
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    };
  const issues = chronologyIssues(result.data);
  if (issues.length) return { valid: false, type, issues };
  return { valid: true, type, document: result.data, issues: [] };
}
