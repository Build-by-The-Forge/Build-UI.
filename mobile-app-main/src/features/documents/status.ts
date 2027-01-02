import type { ApiError } from '@/api/errors';
import type { StudentDocument } from '@/api/types';

/** The three steps a student sees between choosing a file and having it ready. */
export const STEPS = ['Safety check', 'Reading', 'Ready'] as const;

export type Stage = {
  readonly step: 0 | 1 | 2;
  readonly state: 'working' | 'ready' | 'failed';
  readonly label: string;
  readonly detail?: string;
};

/** The backend's ingestion status, in the student's terms. Only `ready` is ready. */
export function stageOf(ingestion: StudentDocument['ingestion']): Stage {
  switch (ingestion.status) {
    case 'uploaded':
    case 'quarantined':
      return { step: 0, state: 'working', label: 'Checking it is safe' };
    case 'queued':
      return { step: 1, state: 'working', label: 'Waiting to be read' };
    case 'ready':
      return { step: 2, state: 'ready', label: 'Ready' };
    case 'rejected':
      return { step: 0, state: 'failed', label: "This file didn't pass the safety check" };
    case 'failed':
      return { step: 1, state: 'failed', label: "We couldn't read this one", detail: ingestion.failure_message ?? undefined };
    default:
      return { step: 1, state: 'working', label: 'Reading' };
  }
}

const AGAIN = new Set<ApiError['code']>([
  'NETWORK_ERROR',
  'TIMEOUT',
  'UPLOAD_READ_TIMEOUT',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
  'SERVICE_UNAVAILABLE',
  'OBJECT_STORAGE_UNAVAILABLE',
]);

/** What to tell a student whose upload failed, and whether sending it again can help. */
export function uploadProblem(error: ApiError): { message: string; retry: boolean } {
  const retry = AGAIN.has(error.code);
  switch (error.code) {
    case 'DUPLICATE_CONTENT':
      return { message: "You've already added this file.", retry };
    case 'UPLOAD_TOO_LARGE':
      return { message: 'That file is too large. The limit is 25 MB.', retry };
    case 'UNSUPPORTED_MEDIA_TYPE':
      return { message: 'Only PDF, PNG and JPEG files can be added.', retry };
    case 'EMPTY_UPLOAD':
      return { message: 'That file is empty.', retry };
    case 'RATE_LIMITED':
      return { message: 'Too many uploads at once. Wait a moment, then try again.', retry };
    case 'NETWORK_ERROR':
    case 'TIMEOUT':
    case 'UPLOAD_READ_TIMEOUT':
      return { message: "The upload didn't finish. Check your connection and try again.", retry };
    default:
      return { message: error.message, retry };
  }
}
