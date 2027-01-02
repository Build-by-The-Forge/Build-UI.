import { File, UploadType } from 'expo-file-system';

import type { SendFile } from './api';

export const sendFile: SendFile = (url, fileUri, { headers, signal, onProgress }) =>
  new File(fileUri).upload(url, {
    httpMethod: 'POST',
    uploadType: UploadType.BINARY_CONTENT,
    mimeType: 'application/octet-stream',
    headers,
    signal,
    onProgress: onProgress && (({ bytesSent, totalBytes }) => onProgress(bytesSent, totalBytes)),
  });
