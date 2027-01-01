const TIME_24H_REGEX = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/**
 * Converts a 24-hour "HH:MM" time string (e.g. "14:30") into
 * a 12-hour AM/PM display string (e.g. "2:30 PM").
 * Leaves invalid or empty values unchanged so storage/API formats stay safe.
 */
export function formatTime12Hour(timeStr) {
  if (typeof timeStr !== 'string') return '';
  const trimmed = timeStr.trim();
  const match = trimmed.match(TIME_24H_REGEX);
  if (!match) return trimmed;

  const hours24 = Number(match[1]);
  const minutes = match[2];
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${minutes} ${period}`;
}

/**
 * Formats a start/end 24-hour pair as a 12-hour range, e.g. "10:00 AM – 10:50 AM".
 */
export function formatTimeRange12Hour(startTime, endTime) {
  const start = formatTime12Hour(startTime);
  const end = formatTime12Hour(endTime);
  if (start && end) return `${start} – ${end}`;
  return start || end || '';
}
