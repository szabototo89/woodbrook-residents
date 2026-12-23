import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { z } from 'zod';

import type { ContentIdentitySnapshot } from '../content/contentSource';
import { validateEditorSnapshot } from './editorSnapshot';
import {
  editorSchemas,
  editorTypes,
  validateEditorDocument,
} from './editorValidation';
import reviewHtml from './review.generated';
import { editorTarget } from './editorBackend';

const resourceUri = 'ui://woodbrook/content-review.html';
const mimeType = 'text/html;profile=mcp-app';
const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
type SnapshotLoader = () => Promise<ContentIdentitySnapshot>;

function createEditorServer(loadSnapshot: SnapshotLoader) {
  const server = new McpServer({ name: 'woodbrook-content', version: '0.1.0' });
  server.registerTool(
    'get_content_contract',
    {
      title: 'Get Woodbrook content fields',
      description:
        'Get the supported Sanity fields for Woodbrook public content. Writes use the separately authenticated Sanity connection. Private issue reports are outside this workflow.',
      inputSchema: { type: z.enum(editorTypes) },
      annotations,
    },
    async ({ type }) => {
      const contract = {
        ...editorTarget,
        type,
        singletonId: type === 'siteSetting' ? 'siteSetting' : undefined,
        schema: z.toJSONSchema(editorSchemas[type]),
        validationRequired: true,
      };
      return {
        structuredContent: contract,
        content: [{ type: 'text', text: JSON.stringify(contract) }],
      };
    },
  );
  server.registerTool(
    'review_content',
    {
      title: 'Review Woodbrook content',
      description:
        'Validate a complete Sanity document against the website backend before creating or editing a draft or publishing. Checks public route uniqueness and project references. Does not save, publish, or delete. For updates supply the published documentId, without drafts. prefix. Re-run after every edit. Only use valid:true results, then validate the exact draft through Sanity before publishing.',
      inputSchema: {
        type: z.enum(editorTypes),
        document: z.record(z.string(), z.unknown()),
        operation: z.enum(['create', 'update', 'delete']).optional(),
        documentId: z
          .string()
          .regex(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/)
          .refine(
            (value) =>
              !value.startsWith('drafts.') && !value.startsWith('versions.'),
          )
          .optional(),
      },
      annotations,
      _meta: { ui: { resourceUri }, 'ui/resourceUri': resourceUri },
    },
    async ({ type, document, documentId, operation }) => {
      const localReview =
        operation === 'delete'
          ? { valid: true }
          : validateEditorDocument(type, document);
      const review = await (async () => {
        if (!localReview.valid) return localReview;
        try {
          return validateEditorSnapshot(
            type,
            document,
            await loadSnapshot(),
            documentId,
            operation,
          );
        } catch {
          return {
            valid: false,
            type,
            issues: [
              {
                path: 'content',
                message:
                  'Published content cannot be checked. Retry later; do not save or publish.',
              },
            ],
          };
        }
      })();
      const result = {
        ...review,
        documentId,
        operation: operation ?? (documentId ? 'update' : 'create'),
        ...editorTarget,
        checkedAt: new Date().toISOString(),
        saved: false,
      };
      return {
        isError: !review.valid,
        structuredContent: result,
        content: [{ type: 'text', text: JSON.stringify(result) }],
      };
    },
  );
  server.registerResource(
    'Woodbrook content review',
    resourceUri,
    { mimeType },
    async () => ({
      contents: [
        {
          uri: resourceUri,
          mimeType,
          text: reviewHtml,
          _meta: {
            ui: {
              csp: { connectDomains: [], resourceDomains: [] },
              prefersBorder: true,
            },
          },
        },
      ],
    }),
  );
  return server;
}

export async function handleEditorMcpRequest(
  request: Request,
  loadSnapshot: SnapshotLoader,
): Promise<Response> {
  const origin = request.headers.get('origin');
  if (
    origin &&
    origin !== new URL(request.url).origin &&
    !['https://chatgpt.com', 'https://chat.openai.com'].includes(origin)
  )
    return new Response('Origin not allowed', { status: 403 });
  if (Number(request.headers.get('content-length')) > 131072)
    return new Response('Request too large', { status: 413 });
  const server = createEditorServer(loadSnapshot);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    maxRequestBodySize: 131072,
  });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } finally {
    await server.close();
  }
}
