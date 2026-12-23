import { createSanityContentSource } from '../content/contentSourceFactory';
import type { ContentEnvironmentKey } from '../content/contentSourceFactory';

export const editorTarget = {
  projectId: 'ca34quae',
  dataset: 'production',
} as const;

export function loadEditorSnapshot(
  environment:
    | Partial<Record<ContentEnvironmentKey, string>>
    | Partial<Record<string, string | undefined>> = process.env,
) {
  const project =
    environment.SANITY_PROJECT_ID?.trim() ||
    environment.VITE_SANITY_PROJECT_ID?.trim() ||
    editorTarget.projectId;
  const dataset =
    environment.SANITY_DATASET?.trim() ||
    environment.VITE_SANITY_DATASET?.trim() ||
    editorTarget.dataset;
  if (project !== editorTarget.projectId || dataset !== editorTarget.dataset)
    throw new Error('Editor and website content targets differ.');
  return createSanityContentSource(environment).loadIdentitySnapshot();
}
