import { apiConfig } from '@/api/config';
import { getSessionManager } from '@/auth';

import { createDocumentsApi, type DocumentsApi } from './api';
import { sendFile } from './sendFile';

let instance: DocumentsApi | null = null;

/** The documents client for this app's session and tenant. */
export function documentsApi(): DocumentsApi {
  if (!instance) {
    const manager = getSessionManager();
    const config = apiConfig();
    instance = createDocumentsApi({
      client: manager.client,
      baseUrl: config.baseUrl,
      tenantSlug: config.tenantSlug,
      token: () => manager.getAccessToken(),
      refresh: () => manager.refresh(),
      send: sendFile,
    });
  }
  return instance;
}
