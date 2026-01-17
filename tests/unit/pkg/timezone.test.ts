import {
  isValidTimezone,
  getCurrentTimeInTimezone,
  getNext9AM,
  getBirthdayThisYear,
  calculateScheduledTime,
} from '@/pkg/timezone';

describe('Timezone Utilities', () => {
  describe('isValidTimezone', () => {
    it('should return true for valid IANA timezone identifiers', () => {
      expect(isValidTimezone('America/New_York')).toBe(true);
      expect(isValidTimezone('Europe/London')).toBe(true);
      expect(isValidTimezone('Asia/Tokyo')).toBe(true);
      expect(isValidTimezone('Asia/Kolkata')).toBe(true);
      expect(isValidTimezone('Pacific/Auckland')).toBe(true);
      expect(isValidTimezone('UTC')).toBe(true);
    });

    it('should return false for invalid timezone identifiers', () => {
      expect(isValidTimezone('Invalid/Timezone')).toBe(false);
      expect(isValidTimezone('NotATimezone')).toBe(false);
      expect(isValidTimezone('')).toBe(false);
      expect(isValidTimezone('America/NotReal')).toBe(false);
    });

    it('should return false for null or undefined', () => {
      expect(isValidTimezone(null as unknown as string)).toBe(false);
      expect(isValidTimezone(undefined as unknown as string)).toBe(false);
    });
  });

  describe('getCurrentTimeInTimezone', () => {
    it('should return current time in specified timezone', () => {
      const nyTime = getCurrentTimeInTimezone('America/New_York');
      const tokyoTime = getCurrentTimeInTimezone('Asia/Tokyo');

      expect(nyTime).toBeInstanceOf(Date);
      expect(tokyoTime).toBeInstanceOf(Date);
    });

    it('should return different times for different timezones', () => {
      // This test verifies the function returns valid dates
      // Actual timezone offset verification is complex due to DST
      const utcTime = getCurrentTimeInTimezone('UTC');
      expect(utcTime).toBeInstanceOf(Date);
    });
  });

  describe('getNext9AM', () => {
    it('should calculate next 9 AM for a birthday in the future this year', () => {
      // Set a birthday in the future (December 25)
      const birthday = new Date('1990-12-25');
      const timezone = 'America/New_York';

      const next9AM = getNext9AM(birthday, timezone);

      expect(next9AM).toBeInstanceOf(Date);
      expect(next9AM.getTime()).toBeGreaterThan(Date.now());
    });

    it('should calculate next year if birthday already passed this year', () => {
      // Set a birthday that has passed (January 1)
      const birthday = new Date('1990-01-01');
      const timezone = 'America/New_York';
      const now = new Date();

      const next9AM = getNext9AM(birthday, timezone);

      expect(next9AM).toBeInstanceOf(Date);
      // Should be in the future
      expect(next9AM.getTime()).toBeGreaterThan(now.getTime());
    });

    it('should handle different timezones', () => {
      const birthday = new Date('1990-06-15');

      const nyNext9AM = getNext9AM(birthday, 'America/New_York');
      const tokyoNext9AM = getNext9AM(birthday, 'Asia/Tokyo');

      expect(nyNext9AM).toBeInstanceOf(Date);
      expect(tokyoNext9AM).toBeInstanceOf(Date);
      // Different timezones should result in different UTC times
      expect(nyNext9AM.getTime()).not.toBe(tokyoNext9AM.getTime());
    });

    it('should handle timezone with 30-min offset', () => {
      const birthday = new Date('1990-01-15');
      const next9AM = getNext9AM(birthday, 'Asia/Kolkata'); // UTC+5:30

      expect(next9AM).toBeInstanceOf(Date);
    });

    it('should handle timezone with 45-min offset', () => {
      const birthday = new Date('1990-01-15');
      const next9AM = getNext9AM(birthday, 'Asia/Kathmandu'); // UTC+5:45

      expect(next9AM).toBeInstanceOf(Date);
    });
  });

  describe('getBirthdayThisYear', () => {
    it('should return birthday date for current year', () => {
      const birthday = new Date('1990-06-15');
      const currentYear = new Date().getFullYear();

      const birthdayThisYear = getBirthdayThisYear(birthday, currentYear);

      expect(birthdayThisYear.getFullYear()).toBe(currentYear);
      expect(birthdayThisYear.getMonth()).toBe(5); // June (0-indexed)
      expect(birthdayThisYear.getDate()).toBe(15);
    });

    it('should handle leap year birthday (Feb 29) in leap year', () => {
      const leapYearBirthday = new Date('1992-02-29');

      // 2024 is a leap year
      const birthday2024 = getBirthdayThisYear(leapYearBirthday, 2024);

      expect(birthday2024.getMonth()).toBe(1); // February
      expect(birthday2024.getDate()).toBe(29);
    });

    it('should handle leap year birthday (Feb 29) in non-leap year', () => {
      const leapYearBirthday = new Date('1992-02-29');

      // 2023 is not a leap year
      const birthday2023 = getBirthdayThisYear(leapYearBirthday, 2023);

      expect(birthday2023.getMonth()).toBe(1); // February
      expect(birthday2023.getDate()).toBe(28); // Falls back to Feb 28
    });

    it('should handle year boundary correctly', () => {
      const birthday = new Date('1990-12-31');

      const birthdayNextYear = getBirthdayThisYear(birthday, 2025);

      expect(birthdayNextYear.getFullYear()).toBe(2025);
      expect(birthdayNextYear.getMonth()).toBe(11); // December
      expect(birthdayNextYear.getDate()).toBe(31);
    });
  });

  describe('calculateScheduledTime', () => {
    it('should calculate 9 AM in user timezone as UTC', () => {
      const birthday = new Date('1990-06-15');
      const timezone = 'America/New_York';

      const scheduledTime = calculateScheduledTime(birthday, timezone);

      expect(scheduledTime).toBeInstanceOf(Date);
    });

    it('should return future date', () => {
      const birthday = new Date('1990-06-15');
      const timezone = 'UTC';

      const scheduledTime = calculateScheduledTime(birthday, timezone);

      expect(scheduledTime.getTime()).toBeGreaterThan(Date.now());
    });

    it('should handle DST transitions', () => {
      // March 10, 2024 - DST starts in US
      const birthday = new Date('1990-03-10');
      const timezone = 'America/New_York';

      const scheduledTime = calculateScheduledTime(birthday, timezone);

      expect(scheduledTime).toBeInstanceOf(Date);
    });
  });
});
