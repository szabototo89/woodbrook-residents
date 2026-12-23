import type { ContentEnvironmentKey } from '../content/contentSourceFactory';
import { loadEditorSnapshot } from './editorBackend';
import { handleEditorMcpRequest } from './editorMcp';

export default {
  fetch(
    request: Request,
    environment: Partial<Record<ContentEnvironmentKey, string>>,
  ) {
    const path = new URL(request.url).pathname;
    if (path === '/' && request.method === 'GET')
      return Response.json({ service: 'Woodbrook Content', mcp: '/mcp' });
    if (path !== '/mcp') return new Response('Not found', { status: 404 });
    return handleEditorMcpRequest(request, () =>
      loadEditorSnapshot(environment),
    );
  },
};
