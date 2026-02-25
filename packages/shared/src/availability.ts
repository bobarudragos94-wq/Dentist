import { DaySchedule, WorkingHours, AvailableSlot } from './types';
import { SLOT_INCREMENT_MINUTES, DAYS_OF_WEEK } from './constants';

interface ExistingAppointment {
  date: string;
  start_time: string;
  end_time: string;
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getDayOfWeek(dateStr: string): string {
  const date = new Date(dateStr + 'T12:00:00Z');
  const dayIndex = date.getUTCDay();
  // getUTCDay: 0=Sunday, 1=Monday, ..., 6=Saturday
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  return days[dayIndex];
}

function getWorkingIntervals(schedule: DaySchedule): Array<{ start: number; end: number }> {
  const intervals: Array<{ start: number; end: number }> = [];
  const dayStart = timeToMinutes(schedule.start);
  const dayEnd = timeToMinutes(schedule.end);

  if (schedule.break_start && schedule.break_end) {
    const breakStart = timeToMinutes(schedule.break_start);
    const breakEnd = timeToMinutes(schedule.break_end);
    if (dayStart < breakStart) intervals.push({ start: dayStart, end: breakStart });
    if (breakEnd < dayEnd) intervals.push({ start: breakEnd, end: dayEnd });
  } else {
    intervals.push({ start: dayStart, end: dayEnd });
  }

  return intervals;
}

export function generateAvailableSlots(
  date: string,
  workingHours: WorkingHours,
  procedureDurationMinutes: number,
  existingAppointments: ExistingAppointment[],
  bufferMinutes: number = 0
): AvailableSlot[] {
  const dayName = getDayOfWeek(date);
  const daySchedule = workingHours[dayName];

  if (!daySchedule) return [];

  const intervals = getWorkingIntervals(daySchedule);
  const slots: AvailableSlot[] = [];

  // Filter appointments for the given date
  const dayAppointments = existingAppointments
    .filter(a => a.date === date)
    .map(a => ({
      start: timeToMinutes(a.start_time),
      end: timeToMinutes(a.end_time),
    }));

  for (const interval of intervals) {
    let cursor = interval.start;

    while (cursor + procedureDurationMinutes <= interval.end) {
      const slotStart = cursor;
      const slotEnd = cursor + procedureDurationMinutes;

      // Check for overlap with existing appointments (including buffer)
      const hasOverlap = dayAppointments.some(appt => {
        const apptStartWithBuffer = appt.start - bufferMinutes;
        const apptEndWithBuffer = appt.end + bufferMinutes;
        return slotStart < apptEndWithBuffer && slotEnd > apptStartWithBuffer;
      });

      if (!hasOverlap) {
        slots.push({
          date,
          start_time: minutesToTime(slotStart),
          end_time: minutesToTime(slotEnd),
        });
      }

      cursor += SLOT_INCREMENT_MINUTES;
    }
  }

  return slots;
}

export function checkOverlap(
  date: string,
  startTime: string,
  endTime: string,
  existingAppointments: ExistingAppointment[],
  bufferMinutes: number = 0,
  excludeAppointmentId?: string
): boolean {
  const slotStart = timeToMinutes(startTime);
  const slotEnd = timeToMinutes(endTime);

  const dayAppointments = existingAppointments
    .filter(a => a.date === date)
    .map(a => ({
      start: timeToMinutes(a.start_time),
      end: timeToMinutes(a.end_time),
    }));

  return dayAppointments.some(appt => {
    const apptStartWithBuffer = appt.start - bufferMinutes;
    const apptEndWithBuffer = appt.end + bufferMinutes;
    return slotStart < apptEndWithBuffer && slotEnd > apptStartWithBuffer;
  });
}

export { timeToMinutes, minutesToTime, getDayOfWeek };
