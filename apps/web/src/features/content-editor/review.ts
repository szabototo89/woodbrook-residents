import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import type { McpUiHostContext } from '@modelcontextprotocol/ext-apps';
import { z } from 'zod';

const reviewSchema = z.object({
  operation: z
    .enum(['create', 'update', 'delete'])
    .default('create')
    .describe('Requested content operation.'),
  valid: z.boolean().describe('Whether backend validation passed.'),
  type: z.string().describe('Public content type.'),
  documentId: z.string().optional().describe('Existing published document ID.'),
  document: z
    .record(z.string(), z.unknown())
    .optional()
    .describe('Validated Sanity document fields.'),
  issues: z
    .array(
      z.object({
        path: z.string().describe('Invalid field path.'),
        message: z.string().describe('Correction for the editor.'),
      }),
    )
    .describe('Backend validation failures.'),
});
const current: { review?: z.infer<typeof reviewSchema>; connected: boolean } = {
  connected: false,
};
const app = new App({ name: 'Woodbrook Content', version: '0.1.0' }, {});

function element(id: string) {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing review element: ${id}`);
  return found;
}

function displayValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return String(value);
  if (value && typeof value === 'object' && 'current' in value)
    return String(value.current);
  return JSON.stringify(value, null, 2) ?? '';
}

function render(input: unknown) {
  const result = reviewSchema.safeParse(input);
  if (!result.success) {
    element('status').textContent =
      'Content could not be displayed. Ask ChatGPT to review it again.';
    return;
  }
  current.review = result.data;
  const review = result.data;
  element('type').textContent =
    review.type === 'survey'
      ? 'Consultation'
      : review.type === 'resource'
        ? 'Local information'
        : review.type;
  element('title').textContent = String(
    review.document?.title ?? review.document?.name ?? 'Content needs changes',
  );
  element('validation').textContent = review.valid
    ? 'Validation passed. No changes saved.'
    : review.issues
        .map((issue) => `${issue.path}: ${issue.message}`)
        .join('\n');
  element('validation').setAttribute('role', review.valid ? 'note' : 'alert');
  element('fields').replaceChildren(
    ...Object.entries(review.document ?? {})
      .filter(
        ([key, value]) =>
          !['title', 'name'].includes(key) && value !== undefined,
      )
      .map(([key, value]) => {
        const row = document.createElement('div');
        if (
          [
            'summary',
            'body',
            'description',
            'details',
            'introduction',
          ].includes(key)
        )
          row.className = 'wide';
        const label = document.createElement('dt');
        label.textContent = key
          .replace(/([A-Z])/g, ' $1')
          .replace(/^./, (letter) => letter.toUpperCase());
        const content = document.createElement('dd');
        content.textContent = displayValue(value);
        row.append(label, content);
        return row;
      }),
  );
  ['save', 'publish'].map((id) =>
    element(id).toggleAttribute(
      'disabled',
      !review.valid || !current.connected || review.operation === 'delete',
    ),
  );
  element('delete').toggleAttribute('hidden', review.operation !== 'delete');
  element('delete').toggleAttribute(
    'disabled',
    !review.valid || !current.connected || review.operation !== 'delete',
  );
}

async function requestAction(action: string) {
  const review = current.review;
  if (!current.connected || !review) {
    element('status').textContent =
      'Use the connected ChatGPT conversation to request changes.';
    return;
  }
  if (!review.valid && action !== 'Ask for changes') return;
  const target = review.documentId
    ? `document ${review.documentId}`
    : `new ${review.type}`;
  const prompt = `${action} for the reviewed Woodbrook ${target}. Use the Woodbrook content workflow, recheck the complete document with review_content and the deployed Sanity schema, and report the exact saved state. Do not treat this request as a successful write.`;
  try {
    const result = await app.sendMessage({
      role: 'user',
      content: [{ type: 'text', text: prompt }],
    });
    element('status').textContent = result.isError
      ? 'ChatGPT could not accept the request. Continue in chat.'
      : 'Requested in chat. Wait for Sanity to confirm the result.';
  } catch {
    element('status').textContent =
      'Connection lost. Continue in chat; no changes were saved by this view.';
  }
}

element('save').addEventListener(
  'click',
  () => void requestAction('Save as draft'),
);
element('publish').addEventListener(
  'click',
  () => void requestAction('Publish'),
);
element('delete').addEventListener(
  'click',
  () => void requestAction('Delete content'),
);
element('edit').addEventListener(
  'click',
  () => void requestAction('Ask for changes'),
);
app.ontoolresult = (result) => render(result.structuredContent);
function applyContext(context: Partial<McpUiHostContext>) {
  if (context.theme) applyDocumentTheme(context.theme);
  if (context.styles?.variables)
    applyHostStyleVariables(context.styles.variables);
  if (context.safeAreaInsets) {
    const insets = context.safeAreaInsets;
    document.body.style.padding = `${Math.max(20, insets.top)}px ${Math.max(16, insets.right)}px ${Math.max(20, insets.bottom)}px ${Math.max(16, insets.left)}px`;
  }
}
app.onhostcontextchanged = applyContext;
app
  .connect()
  .then(() => {
    current.connected = true;
    const context = app.getHostContext();
    if (context) applyContext(context);
    if (current.review) render(current.review);
  })
  .catch(() => {
    element('status').textContent =
      'Open this review inside ChatGPT to request changes.';
  });
