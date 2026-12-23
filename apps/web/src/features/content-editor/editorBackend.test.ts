import { afterEach, expect, test, vi } from 'vitest';
import { loadEditorSnapshot } from './editorBackend';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test.each([
  {},
  { SANITY_PROJECT_ID: ' ca34quae ', SANITY_DATASET: ' production ' },
  { VITE_SANITY_PROJECT_ID: 'ca34quae', VITE_SANITY_DATASET: 'production' },
])(
  'uses the verified target with server and public configuration %j',
  async (environment) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ result: [] })),
    );
    expect((await loadEditorSnapshot(environment)).events).toEqual([]);
  },
);

test('default runtime environment is checked before any content request', () => {
  vi.stubEnv('SANITY_PROJECT_ID', 'different-project');
  expect(() => loadEditorSnapshot()).toThrow('targets differ');
});

test.each([
  { SANITY_PROJECT_ID: 'different' },
  { SANITY_DATASET: 'different' },
])('refuses a mismatched target %j', (environment) => {
  expect(() => loadEditorSnapshot(environment)).toThrow('targets differ');
});
