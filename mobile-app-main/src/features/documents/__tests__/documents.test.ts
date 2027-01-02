import { ApiError } from '@/api/errors';
import type { StudentDocument } from '@/api/types';

import { createDocumentsApi, displayName, type SendFile } from '../api';
import { stageOf, uploadProblem } from '../status';

const ok = (data: unknown, status = 201) => ({ status, headers: {}, body: JSON.stringify({ success: true, data }) });
const refused = (status: number, code: string) => ({
  status,
  headers: {},
  body: JSON.stringify({ success: false, error: { code, message: 'no' }, meta: {} }),
});

function setup(send: jest.Mock) {
  const refresh = jest.fn().mockResolvedValue('new-token');
  const api = createDocumentsApi({
    client: {} as never,
    baseUrl: 'https://api.test',
    tenantSlug: 'futa',
    token: () => Promise.resolve('old-token'),
    refresh,
    send: send as unknown as SendFile,
  });
  return { api, refresh };
}

const file = { uri: 'file:///cache/w%201.pdf', name: 'Week 1 & 2.pdf' };

it('sends the file with its name, tenant, token and key', async () => {
  const send = jest.fn().mockResolvedValue(ok({ id: 'd1' }));
  await expect(setup(send).api.upload(file, { key: 'k-1' })).resolves.toEqual({ id: 'd1' });
  const [url, uri, options] = send.mock.calls[0];
  expect(url).toBe('https://api.test/content/my-documents?file_name=Week%201%20%26%202.pdf');
  expect(uri).toBe(file.uri);
  expect(options.headers).toMatchObject({ Authorization: 'Bearer old-token', 'Idempotency-Key': 'k-1', 'X-Tenant-Slug': 'futa' });
});

it('refreshes an expired token once and sends again with the same key', async () => {
  const send = jest.fn().mockResolvedValueOnce(refused(401, 'AUTH_TOKEN_INVALID')).mockResolvedValue(ok({ id: 'd1' }));
  const { api, refresh } = setup(send);
  await api.upload(file, { key: 'k-1' });
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[1][2].headers).toMatchObject({ Authorization: 'Bearer new-token', 'Idempotency-Key': 'k-1' });
});

it("reports the backend's refusal and a lost connection", async () => {
  const duplicate = setup(jest.fn().mockResolvedValue(refused(409, 'DUPLICATE_CONTENT'))).api;
  await expect(duplicate.upload(file, { key: 'k' })).rejects.toMatchObject({ code: 'DUPLICATE_CONTENT' });
  const offline = setup(jest.fn().mockRejectedValue(new Error('offline'))).api;
  await expect(offline.upload(file, { key: 'k' })).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
});

it('offers a retry only where sending again can help', () => {
  const error = (code: ApiError['code']) => new ApiError(code, 'said the server', null, null);
  expect(uploadProblem(error('NETWORK_ERROR')).retry).toBe(true);
  expect(uploadProblem(error('DUPLICATE_CONTENT')).retry).toBe(false);
  expect(uploadProblem(error('QUOTA_EXCEEDED'))).toEqual({ message: 'said the server', retry: false });
});

it('keeps the extension when a name is too long', () => {
  const name = displayName(`${'a'.repeat(300)}.pdf`);
  expect(name).toHaveLength(255);
  expect(name.endsWith('.pdf')).toBe(true);
});

it('calls only a ready document ready', () => {
  const ingestion = (status: string) => ({ status, retry_available: false, failure_code: null, failure_message: null }) as StudentDocument['ingestion'];
  for (const status of ['uploaded', 'quarantined', 'queued', 'processing', 'extracted', 'chunked', 'indexed']) {
    expect(stageOf(ingestion(status)).state).toBe('working');
  }
  expect(stageOf(ingestion('ready')).state).toBe('ready');
  expect(stageOf(ingestion('rejected')).state).toBe('failed');
  expect(stageOf(ingestion('failed')).state).toBe('failed');
});
