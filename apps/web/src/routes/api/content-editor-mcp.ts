import { createFileRoute } from '@tanstack/react-router';

import { handleEditorMcpRequest } from '../../features/content-editor/editorMcp';
import { loadEditorSnapshot } from '../../features/content-editor/editorBackend';

export const Route = createFileRoute('/api/content-editor-mcp')({
  server: {
    handlers: {
      POST: (context) =>
        handleEditorMcpRequest(context.request, () => loadEditorSnapshot()),
      GET: (context) =>
        handleEditorMcpRequest(context.request, () => loadEditorSnapshot()),
      DELETE: (context) =>
        handleEditorMcpRequest(context.request, () => loadEditorSnapshot()),
    },
  },
});
