import { afterEach, expect, test, vi } from 'vitest';
import worker from './pluginWorker';

afterEach(() => vi.unstubAllGlobals());

test('standalone plugin reports its connection path without reading CMS data', async () => {
  const response = await worker.fetch(
    new Request('https://plugin.example/'),
    {},
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    service: 'Woodbrook Content',
    mcp: '/mcp',
  });
});

test('standalone plugin discovers its read-only tools without assets or a website build', async () => {
  const upstream = vi.fn();
  vi.stubGlobal('fetch', upstream);
  const response = await worker.fetch(
    new Request('https://plugin.example/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
        params: {},
      }),
    }),
    {},
  );
  expect(response.status).toBe(200);
  expect(
    (await response.json()).result.tools.map(
      (tool: { name: string }) => tool.name,
    ),
  ).toEqual(['get_content_contract', 'review_content']);
  expect(upstream).not.toHaveBeenCalled();
});

test('standalone plugin validates against the public identity index despite malformed editorial copy', async () => {
  const upstream = vi.fn(async (input: string) => {
    expect(new URL(input).hostname).toBe('ca34quae.api.sanity.io');
    return Response.json({ result: [] });
  });
  vi.stubGlobal('fetch', upstream);
  const response = await worker.fetch(
    new Request('https://plugin.example/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'review_content',
          arguments: {
            type: 'event',
            document: {
              title: 'Sample',
              slug: { current: 'sample' },
              summary: 'Sample only',
              startsAt: '2027-01-16T10:00:00Z',
              location: 'Sample',
              sourceUrl: 'https://example.com/sample',
              sourceReviewedOn: '2026-12-23',
            },
          },
        },
      }),
    }),
    {},
  );
  expect((await response.json()).result.structuredContent).toMatchObject({
    valid: true,
    saved: false,
  });
  expect(upstream).toHaveBeenCalledTimes(6);
  upstream.mock.calls.map(([url]) =>
    expect(String(url)).not.toContain('issueReport'),
  );
});

test('standalone plugin rejects unrelated routes', async () => {
  expect(
    (await worker.fetch(new Request('https://plugin.example/private'), {}))
      .status,
  ).toBe(404);
});
