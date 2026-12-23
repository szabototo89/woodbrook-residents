import { expect, test } from 'vitest';

import { validateEditorDocument } from './editorValidation';

// Sample content only. These records describe no real Woodbrook event.
export const sampleEvent = {
  title: 'Sample event',
  slug: { _type: 'slug', current: 'sample-event' },
  summary: 'Sample content for verification.',
  startsAt: '2026-12-24T10:00:00Z',
  location: 'Sample venue',
  sourceUrl: 'https://example.com/sample',
  sourceReviewedOn: '2026-12-23',
};

test('validates Sanity fields with the website schema and returns a review', () => {
  expect(validateEditorDocument('event', sampleEvent)).toMatchObject({
    valid: true,
    type: 'event',
    document: { ...sampleEvent, featured: false },
    issues: [],
  });
});

test.each([
  ['title', ''],
  ['summary', '   '],
  ['sourceUrl', 'javascript:alert(1)'],
  ['sourceReviewedOn', '2026-02-30'],
  ['startsAt', 'tomorrow'],
  ['slug', { current: '../private' }],
  ['featured', 'yes'],
  ['endsAt', '2026-12-23T09:00:00Z'],
  ['bookingUrl', 'not-a-url'],
])('rejects invalid %s before a write', (field, value) => {
  const result = validateEditorDocument('event', {
    ...sampleEvent,
    [field]: value,
  });
  expect(result.valid).toBe(false);
  expect(result.issues.some((issue) => issue.path.startsWith(field))).toBe(
    true,
  );
  expect(result.document).toBeUndefined();
});

test('rejects private types and unknown fields instead of silently stripping them', () => {
  expect(validateEditorDocument('issueReport', {}).valid).toBe(false);
  expect(
    validateEditorDocument('event', { ...sampleEvent, privateNote: 'secret' })
      .valid,
  ).toBe(false);
  expect(
    validateEditorDocument('event', { ...sampleEvent, _type: 'issueReport' })
      .valid,
  ).toBe(false);
});

test('accepts known Sanity metadata but does not return it as writable fields', () => {
  const result = validateEditorDocument('event', {
    ...sampleEvent,
    _id: 'drafts.sample',
    _type: 'event',
    _rev: 'revision',
    _createdAt: '2026-12-23T10:00:00Z',
    _updatedAt: '2026-12-23T10:00:00Z',
  });
  expect(result.valid).toBe(true);
  expect(result.document).not.toHaveProperty('_rev');
  expect(result.document).not.toHaveProperty('_id');
});

test('validates each website content type and keeps Sanity shapes', () => {
  const source = {
    sourceName: 'Sample source',
    sourceUrl: sampleEvent.sourceUrl,
    sourceReviewedOn: sampleEvent.sourceReviewedOn,
  };
  const identity = {
    title: 'Sample',
    slug: { current: 'sample' },
    summary: 'Sample summary',
  };
  const documents = {
    update: {
      ...identity,
      ...source,
      kind: 'news',
      body: 'Sample body',
      publishedOn: '2026-12-23',
    },
    project: {
      ...identity,
      ...source,
      category: 'community',
      stage: 'active',
      details: 'Sample details',
      updatedOn: '2026-12-23',
    },
    survey: {
      ...identity,
      ...source,
      stage: 'open',
      relatedProject: { _type: 'reference', _ref: 'project-sample' },
    },
    resource: {
      title: 'Sample service',
      slug: { current: 'sample-service' },
      ...source,
      category: 'health',
      serviceType: 'Sample',
      providerType: 'public-service',
      description: 'Sample description',
      displayOrder: 100,
      details: [
        {
          _key: 'detail-1',
          _type: 'resourceDetail',
          label: 'Sample',
          value: 'Sample',
        },
      ],
      collectionDates: [
        {
          _key: 'date-1',
          _type: 'collectionDate',
          date: '2026-12-24',
          stream: 'recycling',
        },
      ],
    },
    siteSetting: {
      name: 'Sample hub',
      location: 'Sample area',
      tagline: 'Sample tagline',
      introduction: 'Sample introduction',
      contactEmail: 'editor@example.com',
    },
  };
  for (const [type, document] of Object.entries(documents)) {
    expect(validateEditorDocument(type, document), type).toMatchObject({
      valid: true,
    });
  }
  expect(
    validateEditorDocument('survey', documents.survey).document,
  ).toHaveProperty('relatedProject._ref', 'project-sample');
  expect(
    validateEditorDocument('resource', documents.resource).document,
  ).toHaveProperty('details.0._key', 'detail-1');
  expect(
    validateEditorDocument('siteSetting', {
      ...documents.siteSetting,
      contactEmail: 'bad',
    }).valid,
  ).toBe(false);
  expect(
    validateEditorDocument('update', { ...documents.update, kind: 'invented' })
      .valid,
  ).toBe(false);
  expect(
    validateEditorDocument('survey', {
      ...documents.survey,
      opensOn: '2026-12-25',
      closesOn: '2026-12-24',
    }).valid,
  ).toBe(false);
  expect(
    validateEditorDocument('update', {
      ...documents.update,
      image: {
        _type: 'image',
        asset: { _type: 'reference', _ref: 'image-sample-100x100-png' },
      },
    }).valid,
  ).toBe(false);
  expect(
    validateEditorDocument('update', {
      ...documents.update,
      featuredUntil: '2026-12-22T10:00:00Z',
    }).valid,
  ).toBe(false);
});
