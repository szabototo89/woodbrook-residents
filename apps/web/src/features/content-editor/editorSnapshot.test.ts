import { expect, test } from 'vitest';
import { validateEditorSnapshot } from './editorSnapshot';
import type { ContentSnapshot } from '../content/contentTypes';

const empty: ContentSnapshot = {
  updates: [],
  projects: [],
  events: [],
  surveys: [],
  resources: [],
};
const document = {
  title: 'Sample event',
  slug: { current: 'sample-event' },
  summary: 'Sample only',
  startsAt: '2026-12-24T10:00:00Z',
  location: 'Sample venue',
  sourceUrl: 'https://example.com/sample',
  sourceReviewedOn: '2026-12-23',
};

test('rejects duplicate public routes through the shared backend identity checks', () => {
  const snapshot = {
    ...empty,
    events: [
      {
        documentId: 'original',
        ...document,
        slug: 'sample-event',
        featured: false,
      },
    ],
  };
  expect(validateEditorSnapshot('event', document, snapshot).valid).toBe(false);
  expect(
    validateEditorSnapshot('event', document, snapshot, 'original').valid,
  ).toBe(true);
  expect(
    validateEditorSnapshot('event', document, snapshot, 'original', 'create')
      .valid,
  ).toBe(false);
});

test('rejects broken project references through the shared backend relation checks', () => {
  const survey = {
    title: 'Sample',
    slug: { current: 'sample' },
    summary: 'Sample',
    stage: 'open',
    sourceName: 'Sample',
    sourceUrl: 'https://example.com/sample',
    sourceReviewedOn: '2026-12-23',
    relatedProject: { _ref: 'missing' },
  };
  expect(validateEditorSnapshot('survey', survey, empty)).toMatchObject({
    valid: false,
    issues: [
      { path: 'content', message: expect.stringContaining('missing project') },
    ],
  });
});

test('site settings can only update the singleton and cannot create a second settings document', () => {
  const siteSetting = {
    name: 'Sample',
    location: 'Sample',
    tagline: 'Sample',
    introduction: 'Sample',
  };
  expect(
    validateEditorSnapshot('siteSetting', siteSetting, {
      ...empty,
      siteSetting,
    }).valid,
  ).toBe(false);
  expect(
    validateEditorSnapshot(
      'siteSetting',
      siteSetting,
      { ...empty, siteSetting },
      'siteSetting',
    ).valid,
  ).toBe(true);
  expect(
    validateEditorSnapshot(
      'siteSetting',
      siteSetting,
      { ...empty, siteSetting },
      'siteSetting',
      'create',
    ).valid,
  ).toBe(false);
  expect(
    validateEditorSnapshot('siteSetting', siteSetting, empty, 'other').valid,
  ).toBe(false);
  expect(
    validateEditorSnapshot(
      'siteSetting',
      siteSetting,
      { ...empty, siteSettingIds: ['legacy-settings'] },
      'siteSetting',
    ).valid,
  ).toBe(false);
  expect(
    validateEditorSnapshot(
      'siteSetting',
      siteSetting,
      { ...empty, siteSettingIds: ['siteSetting'] },
      'siteSetting',
    ).valid,
  ).toBe(true);
});

test('malformed public copy can be deleted without weakening reference checks', () => {
  const index = {
    ...empty,
    events: [{ documentId: 'broken-event', slug: 'broken-event' }],
  };
  expect(
    validateEditorSnapshot(
      'event',
      { title: '' },
      index,
      'broken-event',
      'delete',
    ),
  ).toMatchObject({ valid: true });
  expect(
    validateEditorSnapshot(
      'event',
      { _type: 'issueReport' },
      index,
      'broken-event',
      'delete',
    ).valid,
  ).toBe(false);
});

test('delete review refuses a project still used by a consultation', () => {
  const project = {
    documentId: 'project-sample',
    title: 'Sample',
    slug: 'sample',
    summary: 'Sample',
    details: 'Sample',
    category: 'community' as const,
    stage: 'active' as const,
    updatedOn: '2026-12-23',
    sourceName: 'Sample',
    sourceUrl: document.sourceUrl,
    sourceReviewedOn: document.sourceReviewedOn,
    featured: false,
  };
  const survey = {
    documentId: 'survey-sample',
    title: 'Sample',
    slug: 'survey-sample',
    summary: 'Sample',
    stage: 'open' as const,
    sourceName: 'Sample',
    sourceUrl: document.sourceUrl,
    sourceReviewedOn: document.sourceReviewedOn,
    relatedProjectId: project.documentId,
  };
  const input = { ...project, slug: { current: project.slug } };
  const { documentId: unused, ...fields } = input;
  void unused;
  expect(
    validateEditorSnapshot(
      'project',
      fields,
      { ...empty, projects: [project], surveys: [survey] },
      project.documentId,
      'delete',
    ).valid,
  ).toBe(false);
  expect(
    validateEditorSnapshot(
      'project',
      fields,
      { ...empty, projects: [project] },
      project.documentId,
      'delete',
    ).valid,
  ).toBe(true);
  expect(
    validateEditorSnapshot('event', document, empty, undefined, 'delete').valid,
  ).toBe(false);
  expect(
    validateEditorSnapshot('siteSetting', {}, empty, 'siteSetting', 'delete')
      .valid,
  ).toBe(false);
});

test('rejects invalid candidates and checks new settings and nested resource values', () => {
  expect(validateEditorSnapshot('event', {}, empty).valid).toBe(false);
  expect(
    validateEditorSnapshot(
      'siteSetting',
      {
        name: 'Sample',
        location: 'Sample',
        tagline: 'Sample',
        introduction: 'Sample',
      },
      empty,
    ).valid,
  ).toBe(true);
  const resource = {
    title: 'Sample',
    slug: { current: 'sample' },
    category: 'health',
    serviceType: 'Sample',
    providerType: 'public-service',
    description: 'Sample',
    displayOrder: 100,
    sourceName: 'Sample',
    sourceUrl: document.sourceUrl,
    sourceReviewedOn: document.sourceReviewedOn,
    details: [{ _key: 'detail', label: 'Sample', value: 'Sample' }],
  };
  expect(validateEditorSnapshot('resource', resource, empty).valid).toBe(true);
  expect(
    validateEditorSnapshot(
      'resource',
      { ...resource, details: [...resource.details, ...resource.details] },
      empty,
    ).valid,
  ).toBe(false);
});
