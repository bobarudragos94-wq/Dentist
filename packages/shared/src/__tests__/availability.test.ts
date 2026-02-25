import { describe, it, expect } from 'vitest';
import { generateAvailableSlots, checkOverlap, timeToMinutes, minutesToTime, getDayOfWeek } from '../availability';
import { WorkingHours } from '../types';

const DEFAULT_HOURS: WorkingHours = {
  monday: { start: '09:00', end: '17:00' },
  tuesday: { start: '09:00', end: '17:00' },
  wednesday: { start: '09:00', end: '17:00' },
  thursday: { start: '09:00', end: '17:00' },
  friday: { start: '09:00', end: '17:00' },
  saturday: null,
  sunday: null,
};

describe('timeToMinutes', () => {
  it('converts 09:00 to 540', () => {
    expect(timeToMinutes('09:00')).toBe(540);
  });
  it('converts 17:00 to 1020', () => {
    expect(timeToMinutes('17:00')).toBe(1020);
  });
  it('converts 00:00 to 0', () => {
    expect(timeToMinutes('00:00')).toBe(0);
  });
});

describe('minutesToTime', () => {
  it('converts 540 to 09:00', () => {
    expect(minutesToTime(540)).toBe('09:00');
  });
  it('converts 0 to 00:00', () => {
    expect(minutesToTime(0)).toBe('00:00');
  });
});

describe('getDayOfWeek', () => {
  it('returns correct day for a known Monday', () => {
    // 2024-12-02 is a Monday
    expect(getDayOfWeek('2024-12-02')).toBe('monday');
  });
  it('returns correct day for a known Sunday', () => {
    // 2024-12-01 is a Sunday
    expect(getDayOfWeek('2024-12-01')).toBe('sunday');
  });
  it('returns correct day for a known Wednesday', () => {
    // 2024-12-04 is a Wednesday
    expect(getDayOfWeek('2024-12-04')).toBe('wednesday');
  });
});

describe('generateAvailableSlots', () => {
  it('generates slots for a full day with no appointments', () => {
    // Monday with 30-min procedure, 09:00-17:00
    const slots = generateAvailableSlots('2024-12-02', DEFAULT_HOURS, 30, []);
    expect(slots.length).toBeGreaterThan(0);
    expect(slots[0].start_time).toBe('09:00');
    expect(slots[0].end_time).toBe('09:30');
    // Last slot should end at 17:00
    const lastSlot = slots[slots.length - 1];
    expect(timeToMinutes(lastSlot.end_time)).toBeLessThanOrEqual(timeToMinutes('17:00'));
  });

  it('returns empty for non-working days', () => {
    // Sunday
    const slots = generateAvailableSlots('2024-12-01', DEFAULT_HOURS, 30, []);
    expect(slots).toHaveLength(0);
  });

  it('excludes slots that overlap with existing appointments', () => {
    const existing = [{ date: '2024-12-02', start_time: '10:00', end_time: '10:30' }];
    const slots = generateAvailableSlots('2024-12-02', DEFAULT_HOURS, 30, existing);
    // 10:00 slot should not be available
    const tenAm = slots.find(s => s.start_time === '10:00');
    expect(tenAm).toBeUndefined();
    // 09:00 should still be available
    const nineAm = slots.find(s => s.start_time === '09:00');
    expect(nineAm).toBeDefined();
  });

  it('respects buffer minutes', () => {
    const existing = [{ date: '2024-12-02', start_time: '10:00', end_time: '10:30' }];
    const slots = generateAvailableSlots('2024-12-02', DEFAULT_HOURS, 30, existing, 15);
    // With 15-min buffer, 09:30-10:00 should also be blocked (too close before)
    // And 10:30-11:00 should also be blocked (too close after)
    const slot930 = slots.find(s => s.start_time === '09:30');
    const slot945 = slots.find(s => s.start_time === '09:45');
    expect(slot930).toBeUndefined(); // 09:30-10:00 overlaps with buffer before 10:00
    expect(slot945).toBeUndefined(); // 09:45-10:15 overlaps with appointment
  });

  it('handles break time in working hours', () => {
    const hours: WorkingHours = {
      ...DEFAULT_HOURS,
      monday: { start: '09:00', end: '17:00', break_start: '12:00', break_end: '13:00' },
    };
    const slots = generateAvailableSlots('2024-12-02', hours, 30, []);
    // No slot should start during break
    const breakSlots = slots.filter(s =>
      timeToMinutes(s.start_time) >= timeToMinutes('12:00') &&
      timeToMinutes(s.start_time) < timeToMinutes('13:00')
    );
    expect(breakSlots).toHaveLength(0);
    // Slot ending in break should not exist
    const slotEndingInBreak = slots.find(s =>
      timeToMinutes(s.start_time) < timeToMinutes('12:00') &&
      timeToMinutes(s.end_time) > timeToMinutes('12:00')
    );
    expect(slotEndingInBreak).toBeUndefined();
  });

  it('handles long procedures that span multiple slots', () => {
    // 2-hour procedure
    const slots = generateAvailableSlots('2024-12-02', DEFAULT_HOURS, 120, []);
    expect(slots.length).toBeGreaterThan(0);
    // First slot: 09:00-11:00
    expect(slots[0].start_time).toBe('09:00');
    expect(slots[0].end_time).toBe('11:00');
    // Last slot must end by 17:00
    const lastSlot = slots[slots.length - 1];
    expect(timeToMinutes(lastSlot.end_time)).toBeLessThanOrEqual(1020);
  });

  it('returns no slots when entire day is booked', () => {
    const existing = [{ date: '2024-12-02', start_time: '09:00', end_time: '17:00' }];
    const slots = generateAvailableSlots('2024-12-02', DEFAULT_HOURS, 30, existing);
    expect(slots).toHaveLength(0);
  });
});

describe('checkOverlap', () => {
  it('detects overlap', () => {
    const existing = [{ date: '2024-12-02', start_time: '10:00', end_time: '11:00' }];
    expect(checkOverlap('2024-12-02', '10:30', '11:30', existing)).toBe(true);
  });

  it('no overlap when adjacent', () => {
    const existing = [{ date: '2024-12-02', start_time: '10:00', end_time: '11:00' }];
    expect(checkOverlap('2024-12-02', '11:00', '12:00', existing)).toBe(false);
  });

  it('detects overlap with buffer', () => {
    const existing = [{ date: '2024-12-02', start_time: '10:00', end_time: '11:00' }];
    // With 15-min buffer, 11:00-11:15 is within buffer zone
    expect(checkOverlap('2024-12-02', '11:00', '11:30', existing, 15)).toBe(true);
  });

  it('no overlap on different date', () => {
    const existing = [{ date: '2024-12-02', start_time: '10:00', end_time: '11:00' }];
    expect(checkOverlap('2024-12-03', '10:00', '11:00', existing)).toBe(false);
  });
});
