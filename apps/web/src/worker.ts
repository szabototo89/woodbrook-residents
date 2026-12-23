import type { ContentEnvironmentKey } from './features/content/contentSourceFactory';
import { createContentSource } from './features/content/contentSourceFactory';
import { createMobileContentWorker } from './features/content/mobileContentWorker';
import type { MobileContentWorkerEnvironment } from './features/content/mobileContentWorker';
import { loadContentSnapshot } from './features/content/contentSnapshot';
import { handleEditorMcpRequest } from './features/content-editor/editorMcp';
import { loadEditorSnapshot } from './features/content-editor/editorBackend';

type Environment = MobileContentWorkerEnvironment &
  Partial<Record<ContentEnvironmentKey, string>>;

const publicWorker = createMobileContentWorker((environment: Environment) =>
  loadContentSnapshot(createContentSource(environment)),
);

export default {
  fetch(request: Request, environment: Environment) {
    if (new URL(request.url).pathname === '/api/content-editor-mcp') {
      return handleEditorMcpRequest(request, () =>
        loadEditorSnapshot(environment),
      );
    }
    return publicWorker.fetch(request, environment);
  },
};
