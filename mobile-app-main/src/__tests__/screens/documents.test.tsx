import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';

import { ApiError } from '@/api/errors';
import DocumentsScreen from '@/app/dashboard/documents';

const mockApi = { list: jest.fn(), upload: jest.fn() };
const mockPick = jest.fn();

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/features/documents', () => ({ documentsApi: () => mockApi }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: (...a: unknown[]) => mockPick(...a) }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'key-1' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => ({ back: jest.fn() }), useFocusEffect: (run: () => void) => useEffect(run, [run]) };
});

const doc = (status: string, over: Record<string, unknown> = {}) => ({
  id: 'd1',
  title: 'Week 1.pdf',
  mime_type: 'application/pdf',
  size_bytes: 2_097_152,
  created_at: '2027-01-02T09:00:00Z',
  ingestion: { status, retry_available: false, failure_code: null, failure_message: null },
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.list.mockResolvedValue([]);
  mockPick.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///c/Week 1.pdf', name: 'Week 1.pdf', size: 1000 }] });
});
afterEach(() => jest.useRealTimers());

async function chooseAFile() {
  fireEvent.press((await screen.findAllByText('Add a document'))[0]);
  fireEvent.press(await screen.findByText('Choose a file'));
}

it('invites a first upload when there is nothing yet', async () => {
  render(<DocumentsScreen />);
  expect(await screen.findByText('Add your first document')).toBeTruthy();
});

it('uploads the chosen file and shows it being checked', async () => {
  mockApi.list.mockResolvedValueOnce([]).mockResolvedValue([doc('quarantined')]);
  mockApi.upload.mockResolvedValue(doc('quarantined'));
  render(<DocumentsScreen />);
  await chooseAFile();
  expect(await screen.findByText('Checking it is safe')).toBeTruthy();
  expect(mockApi.upload).toHaveBeenCalledWith({ uri: 'file:///c/Week 1.pdf', name: 'Week 1.pdf' }, expect.objectContaining({ key: 'key-1' }));
});

it("adds the extension Android left off, so a valid file isn't refused", async () => {
  mockPick.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///c/1000', name: 'Handout', mimeType: 'application/pdf', size: 1000 }] });
  mockApi.upload.mockResolvedValue(doc('queued'));
  render(<DocumentsScreen />);
  await chooseAFile();
  await waitFor(() => expect(mockApi.upload.mock.calls[0][0].name).toBe('Handout.pdf'));
});

it('retries a dropped upload with the same key', async () => {
  mockApi.upload.mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'offline', null, null)).mockResolvedValue(doc('queued'));
  render(<DocumentsScreen />);
  await chooseAFile();
  fireEvent.press(await screen.findByText('Try again'));
  await waitFor(() => expect(mockApi.upload).toHaveBeenCalledTimes(2));
  expect(mockApi.upload.mock.calls[1][1].key).toBe('key-1');
  expect(mockPick).toHaveBeenCalledTimes(1);
});

it("says so when the file is already there, and doesn't offer a retry", async () => {
  mockApi.upload.mockRejectedValue(new ApiError('DUPLICATE_CONTENT', 'dup', 409, null));
  render(<DocumentsScreen />);
  await chooseAFile();
  expect(await screen.findByText("You've already added this file.")).toBeTruthy();
  expect(screen.queryByText('Try again')).toBeNull();
});

it('looks again after a lost reply, in case the file was stored', async () => {
  mockApi.upload.mockRejectedValue(new ApiError('NETWORK_ERROR', 'offline', null, null));
  mockApi.list.mockResolvedValueOnce([]).mockResolvedValue([doc('queued')]);
  render(<DocumentsScreen />);
  await chooseAFile();
  expect(await screen.findByText('Waiting to be read')).toBeTruthy();
});

it('can be cancelled while sending, and looks again afterwards', async () => {
  jest.useFakeTimers();
  mockApi.upload.mockImplementation(() => new Promise(() => {}));
  render(<DocumentsScreen />);
  await act(async () => {});
  fireEvent.press(screen.getAllByText('Add a document')[0]);
  await act(async () => {
    fireEvent.press(screen.getByText('Choose a file'));
  });
  await act(async () => {
    fireEvent.press(screen.getByText('Cancel upload'));
  });
  expect(mockApi.upload.mock.calls[0][1].signal.aborted).toBe(true);
  const looked = mockApi.list.mock.calls.length;
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  expect(mockApi.list.mock.calls.length).toBeGreaterThan(looked);
});

it('offers no cancel once the whole file has been sent', async () => {
  mockApi.upload.mockImplementation((_file, options) => {
    options.onProgress(1);
    return new Promise(() => {});
  });
  render(<DocumentsScreen />);
  await chooseAFile();
  expect(await screen.findByText('Sent. Waiting for BUILD to confirm.')).toBeTruthy();
  expect(screen.queryByText('Cancel upload')).toBeNull();
});

it('keeps asking until the document is ready', async () => {
  jest.useFakeTimers();
  mockApi.list.mockResolvedValueOnce([doc('processing')]).mockResolvedValue([doc('ready')]);
  render(<DocumentsScreen />);
  await act(async () => {});
  expect(screen.getAllByText('Reading').length).toBeGreaterThan(0);
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
  expect(screen.getByText('Ready')).toBeTruthy();
  await act(async () => {
    jest.advanceTimersByTime(60_000);
  });
  expect(mockApi.list).toHaveBeenCalledTimes(2);
});
