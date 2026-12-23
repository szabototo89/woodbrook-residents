import { expect, test, vi } from 'vitest';
import { handleEditorMcpRequest } from './editorMcp';

const snapshot = {
  updates: [],
  projects: [],
  events: [],
  surveys: [],
  resources: [],
};
const loader = vi.fn(async () => snapshot);
const sample = {
  title: 'Sample event',
  slug: { current: 'sample-event' },
  summary: 'Sample only',
  startsAt: '2026-12-24T10:00:00Z',
  location: 'Sample venue',
  sourceUrl: 'https://example.com/sample',
  sourceReviewedOn: '2026-12-23',
};
function request(method: string, params: Record<string, unknown> = {}) {
  return new Request('https://example.com/api/content-editor-mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
}

test('discovers only read-only review and contract tools, with mobile-capable UI metadata', async () => {
  const response = await handleEditorMcpRequest(request('tools/list'), loader);
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body.result.tools.map((tool: { name: string }) => tool.name)).toEqual([
    'get_content_contract',
    'review_content',
  ]);
  expect(
    body.result.tools.every(
      (tool: { annotations: { readOnlyHint: boolean } }) =>
        tool.annotations.readOnlyHint,
    ),
  ).toBe(true);
  expect(body.result.tools[1]._meta.ui.resourceUri).toBe(
    'ui://woodbrook/content-review.html',
  );
});

test('returns a backend review without performing mutations or returning credentials', async () => {
  const response = await handleEditorMcpRequest(
    request('tools/call', {
      name: 'review_content',
      arguments: { type: 'event', document: sample },
    }),
    loader,
  );
  const body = await response.json();
  expect(body.result.structuredContent).toMatchObject({
    valid: true,
    type: 'event',
    document: { title: 'Sample event' },
    projectId: 'ca34quae',
    dataset: 'production',
  });
  expect(body.result.structuredContent).toHaveProperty('checkedAt');
  expect(response.headers.get('cache-control')).toBe('no-store');
});

test('fails closed when the published backend content cannot be checked', async () => {
  const response = await handleEditorMcpRequest(
    request('tools/call', {
      name: 'review_content',
      arguments: { type: 'event', document: sample },
    }),
    async () => {
      throw new Error('upstream-secret');
    },
  );
  const body = await response.json();
  expect(body.result.structuredContent.valid).toBe(false);
  expect(body.result.isError).toBe(true);
  expect(JSON.stringify(body)).not.toContain('upstream-secret');
});

test('returns field errors and refuses private types', async () => {
  const response = await handleEditorMcpRequest(
    request('tools/call', {
      name: 'review_content',
      arguments: { type: 'event', document: { ...sample, title: '' } },
    }),
    loader,
  );
  expect((await response.json()).result.structuredContent).toMatchObject({
    valid: false,
    issues: [{ path: 'title' }],
  });
  const privateResponse = await handleEditorMcpRequest(
    request('tools/call', {
      name: 'review_content',
      arguments: { type: 'issueReport', document: {} },
    }),
    loader,
  );
  expect((await privateResponse.json()).result.isError).toBe(true);
});

test('reviews deletion of malformed public content using identity and reference checks', async () => {
  const response = await handleEditorMcpRequest(
    request('tools/call', {
      name: 'review_content',
      arguments: {
        type: 'event',
        documentId: 'broken-event',
        operation: 'delete',
        document: { title: '' },
      },
    }),
    async () => ({
      ...snapshot,
      events: [{ documentId: 'broken-event', slug: 'broken-event' }],
    }),
  );
  expect((await response.json()).result.structuredContent).toMatchObject({
    valid: true,
    operation: 'delete',
    saved: false,
    document: { title: 'broken-event' },
  });
});

test('exposes strict Sanity field contracts and the settings singleton', async () => {
  const response = await handleEditorMcpRequest(
    request('tools/call', {
      name: 'get_content_contract',
      arguments: { type: 'siteSetting' },
    }),
    loader,
  );
  expect((await response.json()).result.structuredContent).toMatchObject({
    singletonId: 'siteSetting',
    schema: {
      additionalProperties: false,
      required: expect.arrayContaining(['name', 'introduction']),
    },
  });
});

test('serves a bundled UI resource with no external network permissions', async () => {
  const response = await handleEditorMcpRequest(
    request('resources/read', { uri: 'ui://woodbrook/content-review.html' }),
    loader,
  );
  const body = await response.json();
  expect(body.result.contents[0].mimeType).toBe('text/html;profile=mcp-app');
  expect(body.result.contents[0].text).toContain('Woodbrook Content');
  expect(body.result.contents[0]._meta.ui.csp).toMatchObject({
    connectDomains: [],
    resourceDomains: [],
  });
});

test('initializes the standard MCP protocol', async () => {
  const response = await handleEditorMcpRequest(
    request('initialize', {
      protocolVersion: '2025-11-25',
      capabilities: {},
      clientInfo: { name: 'test', version: '1' },
    }),
    loader,
  );
  expect((await response.json()).result.serverInfo.name).toBe(
    'woodbrook-content',
  );
});

test('limits request size and rejects unexpected browser origins', async () => {
  const oversized = request('tools/list');
  oversized.headers.set('Content-Length', '200000');
  expect((await handleEditorMcpRequest(oversized, loader)).status).toBe(413);
  const foreign = request('tools/list');
  foreign.headers.set('Origin', 'https://evil.example');
  expect((await handleEditorMcpRequest(foreign, loader)).status).toBe(403);
  const allowed = request('tools/list');
  allowed.headers.set('Origin', 'https://chatgpt.com');
  expect((await handleEditorMcpRequest(allowed, loader)).status).toBe(200);
});

test.each(['update', 'project', 'event', 'survey', 'resource'])(
  'serves the %s contract without any content request',
  async (type) => {
    const unusedLoader = vi.fn(async () => snapshot);
    const response = await handleEditorMcpRequest(
      request('tools/call', {
        name: 'get_content_contract',
        arguments: { type },
      }),
      unusedLoader,
    );
    expect(
      (await response.json()).result.structuredContent.schema,
    ).toMatchObject({ additionalProperties: false });
    expect(unusedLoader).not.toHaveBeenCalled();
  },
);

test.each(['drafts.sample', 'versions.release.sample'])(
  'refuses ambiguous ID %s',
  async (documentId) => {
    const response = await handleEditorMcpRequest(
      request('tools/call', {
        name: 'review_content',
        arguments: { type: 'event', documentId, document: sample },
      }),
      loader,
    );
    expect((await response.json()).result.isError).toBe(true);
  },
);
