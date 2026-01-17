import { toZonedTime, fromZonedTime } from 'date-fns-tz';
import { setHours, setMinutes, setSeconds, setMilliseconds, getYear, getMonth, getDate, isAfter } from 'date-fns';

export function isValidTimezone(timezone: string): boolean {
  if (!timezone || typeof timezone !== 'string') {
    return false;
  }

  try {
    Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export function getCurrentTimeInTimezone(timezone: string): Date {
  const now = new Date();
  return toZonedTime(now, timezone);
}

export function getBirthdayThisYear(birthday: Date, year: number): Date {
  const month = getMonth(birthday);
  const day = getDate(birthday);
  if (month === 1 && day === 29) {
    const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    if (!isLeapYear) {

      return new Date(year, 1, 28);
    }
  }

  return new Date(year, month, day);
}

export function getNext9AM(birthday: Date, timezone: string): Date {
  const now = new Date();
  const currentYear = getYear(now);
  let nextBirthday = getBirthdayThisYear(birthday, currentYear);
  let birthdayAt9AM = set9AM(nextBirthday);
  let birthdayAt9AMUtc = fromZonedTime(birthdayAt9AM, timezone);
  if (!isAfter(birthdayAt9AMUtc, now)) {
    nextBirthday = getBirthdayThisYear(birthday, currentYear + 1);
    birthdayAt9AM = set9AM(nextBirthday);
    birthdayAt9AMUtc = fromZonedTime(birthdayAt9AM, timezone);
  }

  return birthdayAt9AMUtc;
}

function set9AM(date: Date): Date {
  let result = setHours(date, 9);
  result = setMinutes(result, 0);
  result = setSeconds(result, 0);
  result = setMilliseconds(result, 0);
  return result;
}

export function calculateScheduledTime(birthday: Date, timezone: string): Date {
  return getNext9AM(birthday, timezone);
}

export function formatInTimezone(date: Date, timezone: string): string {
  const zonedDate = toZonedTime(date, timezone);
  return zonedDate.toISOString();
}

export function getTimezoneOffset(timezone: string, date: Date = new Date()): number {
  const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
  const tzDate = new Date(date.toLocaleString('en-US', { timeZone: timezone }));
  return (tzDate.getTime() - utcDate.getTime()) / (1000 * 60);
}
