import { loadPlannerEvents, savePlannerEvents, type PlannerEvent } from '../studentCalendar';
import { loadStudyShelf, saveStudyShelf } from '../studyShelf';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system', () => ({}));
jest.mock('expo-sharing', () => ({}));

const event: PlannerEvent = {
  id: 'e1', title: 'Study group', type: 'study', date: '2027-01-05', allDay: true,
  startTime: '09:00', endTime: '10:00', courseCode: '', location: '', notes: '',
};

it("never shows one student another's calendar or shelf", async () => {
  await savePlannerEvents('student-a', [event]);
  await saveStudyShelf('student-a', { courses: [{ id: 'c1', code: 'CSC 201', name: 'Programming' }], notes: [] });

  expect(await loadPlannerEvents('student-b')).toEqual([]);
  expect(await loadStudyShelf('student-b')).toEqual({ courses: [], notes: [] });
  expect(await loadPlannerEvents('student-a')).toHaveLength(1);
});

it('refuses to read or write without a signed-in student', async () => {
  await expect(loadStudyShelf('')).rejects.toThrow('No signed-in student.');
  await expect(savePlannerEvents('', [event])).rejects.toThrow('No signed-in student.');
});
