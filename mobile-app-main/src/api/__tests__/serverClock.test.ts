import { noteServerDate, resetServerClock, serverNow } from '../serverClock';

afterEach(resetServerClock);

it('follows the server, and ignores a response without a usable date', () => {
  const hourAgo = Date.now() - 3600_000;
  noteServerDate(new Date(hourAgo).toUTCString());
  noteServerDate(null);
  noteServerDate('not a date');
  expect(Math.abs(serverNow() - hourAgo)).toBeLessThan(2000);
});
