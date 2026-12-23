import { z } from 'zod';
import { validateContentIdentity } from '../content/contentSource';
import type { ContentIdentitySnapshot } from '../content/contentSource';
import { validateEditorDocument } from './editorValidation';
import type { EditorReview, EditorType } from './editorValidation';

const collectionKeys = {
  update: 'updates',
  project: 'projects',
  event: 'events',
  survey: 'surveys',
  resource: 'resources',
} as const;

function normalizeDocument(
  document: Record<string, unknown>,
  documentId: string,
) {
  const slug = z
    .object({ current: z.string().describe('Public route slug.') })
    .parse(document.slug);
  const relatedProject = z
    .object({ _ref: z.string().describe('Published project ID.') })
    .optional()
    .parse(document.relatedProject);
  return {
    documentId,
    slug: slug.current,
    relatedProjectId: relatedProject?._ref,
  };
}

function reviewDeletion(
  type: EditorType,
  document: Record<string, unknown>,
  documentId?: string,
): EditorReview {
  if (document._type !== undefined && document._type !== type)
    return {
      valid: false,
      type,
      issues: [
        {
          path: '_type',
          message: 'Document type does not match the selected type.',
        },
      ],
    };
  return {
    valid: true,
    type,
    document: {
      title:
        typeof document.title === 'string' && document.title.trim()
          ? document.title
          : documentId,
    },
    issues: [],
  };
}

export function validateEditorSnapshot(
  type: EditorType,
  document: Record<string, unknown>,
  snapshot: ContentIdentitySnapshot,
  documentId?: string,
  operation: 'create' | 'update' | 'delete' = documentId ? 'update' : 'create',
): EditorReview {
  if (
    (operation !== 'create' && !documentId) ||
    (operation === 'delete' && type === 'siteSetting')
  ) {
    return {
      valid: false,
      type,
      issues: [
        {
          path: '_id',
          message:
            'Choose an existing public document. Site settings can only be edited.',
        },
      ],
    };
  }
  const review =
    operation === 'delete'
      ? reviewDeletion(type, document, documentId)
      : validateEditorDocument(type, document);
  if (!review.document) return review;
  if (
    type === 'siteSetting' &&
    (((snapshot.siteSetting || snapshot.siteSettingIds?.length) &&
      (operation === 'create' || !documentId)) ||
      snapshot.siteSettingIds?.some((id) => id !== 'siteSetting') ||
      (documentId && documentId !== 'siteSetting'))
  ) {
    return {
      valid: false,
      type,
      issues: [
        {
          path: '_id',
          message:
            'Edit the existing siteSetting singleton. Do not create another.',
        },
      ],
    };
  }
  const candidate: ContentIdentitySnapshot = { ...snapshot };
  if (type === 'siteSetting') candidate.siteSetting = review.document;
  else {
    const key = collectionKeys[type];
    candidate[key] = [
      ...snapshot[key].filter(
        (item) => operation === 'create' || item.documentId !== documentId,
      ),
      ...(operation === 'delete'
        ? []
        : [
            normalizeDocument(
              review.document,
              documentId ?? '__new_candidate__',
            ),
          ]),
    ];
  }
  try {
    validateContentIdentity(candidate);
    return review;
  } catch (error) {
    return {
      valid: false,
      type,
      issues: [
        {
          path: 'content',
          message:
            error instanceof Error
              ? error.message
              : 'Content consistency checks failed.',
        },
      ],
    };
  }
}
