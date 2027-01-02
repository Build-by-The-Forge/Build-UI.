import { callPage, tenantHeader, type ApiClient } from '@/api/client';
import { ApiError, errorFromResponse, errorFromTransport, FALLBACK_MESSAGE } from '@/api/errors';
import type { StudentDocument } from '@/api/types';
import { fetchAll } from '@/features/academic/api';

export const ACCEPTED_TYPES = ['application/pdf', 'image/png', 'image/jpeg'];
/** The backend's default upload limit. The backend decides; this only spares a doomed upload. */
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export type PickedFile = { readonly uri: string; readonly name: string };

/** Streams a file from the phone's storage as the request body. */
export type SendFile = (
  url: string,
  fileUri: string,
  options: {
    headers: Record<string, string>;
    signal?: AbortSignal;
    onProgress?: (sent: number, total: number) => void;
  },
) => Promise<{ status: number; headers: Record<string, string>; body: string }>;

export type UploadOptions = {
  /** The same key for every retry of one file, so a lost reply can't store it twice. */
  readonly key: string;
  readonly signal?: AbortSignal;
  readonly onProgress?: (fraction: number) => void;
};

export type DocumentsApi = {
  readonly list: () => Promise<readonly StudentDocument[]>;
  readonly upload: (file: PickedFile, options: UploadOptions) => Promise<StudentDocument>;
};

const EXTENSIONS: Record<string, readonly string[]> = {
  'application/pdf': ['.pdf'],
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
};

/** Android can name a file without its extension; the backend refuses a name that disagrees with the content. */
export function withExtension(name: string, mimeType: string | undefined): string {
  const extensions = EXTENSIONS[mimeType ?? ''];
  if (!extensions || extensions.some((e) => name.toLowerCase().endsWith(e))) return name;
  return name + extensions[0];
}

/** The contract allows 255 characters; the extension is kept when a name is cut. */
export function displayName(name: string): string {
  const chars = Array.from(name);
  if (chars.length <= 255) return name;
  const extension = /\.[A-Za-z0-9]{1,8}$/.exec(name)?.[0] ?? '';
  return chars.slice(0, 255 - extension.length).join('') + extension;
}

type Dependencies = {
  readonly client: ApiClient;
  readonly baseUrl: string;
  readonly tenantSlug: string;
  readonly token: () => Promise<string | null>;
  readonly refresh: () => Promise<string>;
  readonly send: SendFile;
};

export function createDocumentsApi({ client, baseUrl, tenantSlug, token, refresh, send }: Dependencies): DocumentsApi {
  const header = tenantHeader(tenantSlug);

  const attempt = async (file: PickedFile, options: UploadOptions, accessToken: string): Promise<StudentDocument> => {
    const { onProgress } = options;
    let response;
    try {
      response = await send(
        `${baseUrl}/content/my-documents?file_name=${encodeURIComponent(displayName(file.name))}`,
        file.uri,
        {
          headers: {
            ...header,
            Authorization: `Bearer ${accessToken}`,
            'Idempotency-Key': options.key,
            'Content-Type': 'application/octet-stream',
          },
          signal: options.signal,
          onProgress: onProgress && ((sent, total) => total > 0 && onProgress(Math.min(1, sent / total))),
        },
      );
    } catch (error) {
      if (options.signal?.aborted) throw error; // the student cancelled
      throw errorFromTransport(error, null);
    }
    let body: unknown = null;
    try {
      body = JSON.parse(response.body);
    } catch {
      // not the contract's envelope; handled below
    }
    if (response.status < 200 || response.status >= 300) {
      throw errorFromResponse(body, { status: response.status, headers: new Headers(response.headers) } as Response);
    }
    const envelope = body as { success?: unknown; data?: StudentDocument } | null;
    if (envelope?.success === true && envelope.data) return envelope.data;
    throw new ApiError('INTERNAL_ERROR', FALLBACK_MESSAGE, response.status, null);
  };

  return {
    list: () =>
      fetchAll((limit, offset) =>
        callPage(client.GET('/content/my-documents', { params: { header, query: { limit, offset } } })),
      ),
    upload: async (file, options) => {
      const first = await token();
      if (!first) throw new ApiError('AUTH_TOKEN_INVALID', 'Please sign in again.', 401, null);
      try {
        return await attempt(file, options, first);
      } catch (error) {
        if (!(error instanceof ApiError && error.code === 'AUTH_TOKEN_INVALID')) throw error;
        return attempt(file, options, await refresh());
      }
    },
  };
}
