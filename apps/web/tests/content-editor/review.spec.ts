import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import html from '../../src/features/content-editor/review.generated';

const review = {
  valid: true,
  type: 'event',
  saved: false,
  projectId: 'ca34quae',
  dataset: 'production',
  checkedAt: '2026-12-23T12:00:00Z',
  issues: [],
  document: {
    title: 'Sample community event',
    slug: { current: 'sample-community-event' },
    summary:
      'Sample content for reviewing the editor. This is not a real event.',
    startsAt: '2027-01-16T10:00:00Z',
    location: 'Sample venue',
    sourceUrl: 'https://example.com/sample',
    sourceReviewedOn: '2026-12-23',
    featured: false,
  },
};

async function openReview(
  page: Page,
  data: Record<string, unknown> = review,
  hostContext: Record<string, unknown> = {
    theme: 'light',
    displayMode: 'inline',
  },
) {
  await page.setContent(
    '<style>body{margin:0}iframe{display:block;width:100%;height:100vh;border:0}</style><iframe title="Woodbrook Content"></iframe>',
  );
  await page.evaluate(
    ({ html, data, hostContext }) => {
      const frame = document.querySelector('iframe');
      if (!frame) throw new Error('Review frame missing');
      window.addEventListener('message', (event) => {
        if (event.source !== frame.contentWindow) return;
        const message = event.data;
        if (message.method === 'ui/initialize')
          frame.contentWindow?.postMessage(
            {
              jsonrpc: '2.0',
              id: message.id,
              result: {
                protocolVersion: message.params.protocolVersion,
                hostInfo: { name: 'Playwright test host', version: '1' },
                hostCapabilities: { message: { text: {} } },
                hostContext,
              },
            },
            '*',
          );
        if (message.method === 'ui/notifications/initialized')
          frame.contentWindow?.postMessage(
            {
              jsonrpc: '2.0',
              method: 'ui/notifications/tool-result',
              params: {
                structuredContent: data,
                content: [{ type: 'text', text: JSON.stringify(data) }],
              },
            },
            '*',
          );
        if (message.method === 'ui/message') {
          document.body.dataset.requestedMessage =
            message.params.content[0].text;
          frame.contentWindow?.postMessage(
            { jsonrpc: '2.0', id: message.id, result: {} },
            '*',
          );
        }
      });
      frame.srcdoc = html;
    },
    { html, data, hostContext },
  );
}

for (const viewport of [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'mobile', width: 390, height: 844 },
]) {
  test(`${viewport.name}: reviews content and requests a draft through the host`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openReview(page);
    const app = page.frameLocator('iframe');
    await expect(
      app.getByRole('heading', { name: 'Sample community event' }),
    ).toBeVisible();
    await expect(
      app.getByText('Validation passed. No changes saved.'),
    ).toBeVisible();
    expect(
      await app
        .locator('body')
        .evaluate((body) => body.scrollWidth <= window.innerWidth),
    ).toBe(true);
    const height = await app
      .locator('body')
      .evaluate((body) => body.scrollHeight);
    await page
      .locator('iframe')
      .evaluate(
        (frame, height) => frame.setAttribute('style', `height:${height}px`),
        height,
      );
    await page.screenshot({
      path: resolve(
        import.meta.dirname,
        `../../../../docs/handoffs/woodbrook-chatgpt-content/assets/${viewport.name}.png`,
      ),
      fullPage: true,
    });
    await app.getByRole('button', { name: 'Save draft' }).click();
    await expect(page.locator('body')).toHaveAttribute(
      'data-requested-message',
      /Save.*draft/,
    );
    await expect(app.getByRole('status')).toContainText('Requested in chat');
  });
}

test('invalid content disables saving and renders markup as text', async ({
  page,
}) => {
  await openReview(page, {
    ...review,
    valid: false,
    document: { title: '<script>bad()</script>' },
    issues: [{ path: 'sourceUrl', message: 'Enter a valid source URL.' }],
  });
  const app = page.frameLocator('iframe');
  await expect(app.getByRole('button', { name: 'Save draft' })).toBeDisabled();
  await expect(app.getByRole('alert')).toContainText('sourceUrl');
  await expect(
    app.getByRole('heading', { name: '<script>bad()</script>' }),
  ).toBeVisible();
});

test('deletion review offers only the selected deletion action', async ({
  page,
}) => {
  await openReview(page, {
    ...review,
    operation: 'delete',
    documentId: 'selected-event',
  });
  const app = page.frameLocator('iframe');
  await expect(app.getByRole('button', { name: 'Save draft' })).toBeDisabled();
  await expect(
    app.getByRole('button', { name: 'Publish', exact: true }),
  ).toBeDisabled();
  await app.getByRole('button', { name: 'Delete content' }).click();
  await expect(page.locator('body')).toHaveAttribute(
    'data-requested-message',
    /Delete content.*selected-event/,
  );
});

test('applies the initial host theme and safe areas', async ({ page }) => {
  await openReview(page, review, {
    theme: 'dark',
    displayMode: 'inline',
    safeAreaInsets: { top: 48, right: 8, bottom: 12, left: 8 },
  });
  const app = page.frameLocator('iframe');
  await expect(
    app.getByRole('heading', { name: 'Sample community event' }),
  ).toBeVisible();
  await expect(app.locator('body')).toHaveCSS('padding-top', '48px');
  await expect(app.locator('html')).toHaveCSS(
    'background-color',
    'rgb(25, 34, 28)',
  );
});
