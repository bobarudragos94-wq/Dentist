import { describe, it, expect } from 'vitest';

// Helper that mimics the reminder logic for computing "tomorrow" in Bucharest
function getTomorrowBucharest(now: Date): string {
  const bucharestNow = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Bucharest' }));
  const tomorrow = new Date(bucharestNow);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow.toISOString().split('T')[0];
}

describe('Reminder date computation (Europe/Bucharest)', () => {
  it('computes tomorrow correctly for a normal winter day', () => {
    // Jan 15, 2025 12:00 UTC = 14:00 EET (UTC+2)
    const now = new Date('2025-01-15T12:00:00Z');
    expect(getTomorrowBucharest(now)).toBe('2025-01-16');
  });

  it('computes tomorrow correctly for a normal summer day', () => {
    // Jul 15, 2025 12:00 UTC = 15:00 EEST (UTC+3)
    const now = new Date('2025-07-15T12:00:00Z');
    expect(getTomorrowBucharest(now)).toBe('2025-07-16');
  });

  it('handles DST transition spring forward (last Sunday of March)', () => {
    // March 30, 2025 00:00 UTC - in Bucharest this is still March 30 at 02:00/03:00 EET
    // DST starts: clocks move from 03:00 to 04:00 EEST
    const now = new Date('2025-03-30T10:00:00Z');
    expect(getTomorrowBucharest(now)).toBe('2025-03-31');
  });

  it('handles DST transition fall back (last Sunday of October)', () => {
    // October 26, 2025 00:00 UTC
    const now = new Date('2025-10-26T10:00:00Z');
    expect(getTomorrowBucharest(now)).toBe('2025-10-27');
  });

  it('handles year boundary', () => {
    // Dec 31, 2025 12:00 UTC
    const now = new Date('2025-12-31T12:00:00Z');
    expect(getTomorrowBucharest(now)).toBe('2026-01-01');
  });

  it('handles late-night in UTC that is already next day in Bucharest', () => {
    // Jan 15, 2025 23:00 UTC = Jan 16 01:00 EET
    const now = new Date('2025-01-15T23:00:00Z');
    // Bucharest date is Jan 16, so tomorrow is Jan 17
    expect(getTomorrowBucharest(now)).toBe('2025-01-17');
  });
});
