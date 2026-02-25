import { BookingRequest, CsvProcedureRow, SignupRequest, DaySchedule, WorkingHours } from './types';

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validatePhone(phone: string): boolean {
  return /^[\d\s\+\-\(\)]{6,20}$/.test(phone);
}

export function validateTime(time: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export function validateBookingRequest(data: Partial<BookingRequest>): string[] {
  const errors: string[] = [];
  if (!data.first_name?.trim()) errors.push('First name is required');
  if (!data.last_name?.trim()) errors.push('Last name is required');
  if (!data.email || !validateEmail(data.email)) errors.push('Valid email is required');
  if (!data.phone || !validatePhone(data.phone)) errors.push('Valid phone is required');
  if (!data.procedure_id) errors.push('Procedure is required');
  if (!data.requested_date) errors.push('Date is required');
  if (!data.requested_start_time || !validateTime(data.requested_start_time)) errors.push('Valid start time is required');
  return errors;
}

export function validateSignup(data: Partial<SignupRequest>): string[] {
  const errors: string[] = [];
  if (!data.email || !validateEmail(data.email)) errors.push('Valid email is required');
  if (!data.password || data.password.length < 8) errors.push('Password must be at least 8 characters');
  if (!data.clinic_name?.trim()) errors.push('Clinic name is required');
  return errors;
}

export function parseCsvRow(row: Record<string, string>): { data?: CsvProcedureRow; error?: string } {
  const normalizedRow: Record<string, string> = {};
  for (const [key, value] of Object.entries(row)) {
    normalizedRow[key.trim().toLowerCase()] = value.trim();
  }

  const name = normalizedRow['name'];
  const durationStr = normalizedRow['duration_minutes'];
  const priceStr = normalizedRow['price_ron'];

  if (!name) return { error: 'Missing name' };
  if (name.length > 120) return { error: 'Name exceeds 120 characters' };

  const duration = parseInt(durationStr, 10);
  if (isNaN(duration) || duration < 5 || duration > 480) {
    return { error: `Invalid duration: ${durationStr} (must be 5-480)` };
  }

  const price = parseFloat(priceStr);
  if (isNaN(price) || price < 0 || price > 100000) {
    return { error: `Invalid price: ${priceStr} (must be 0-100000)` };
  }

  return {
    data: {
      name,
      duration_minutes: duration,
      price_ron: Math.round(price * 100) / 100,
    },
  };
}

export function parseCsv(content: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = content.split(/\r?\n/).filter(line => line.trim());
  if (lines.length === 0) return { headers: [], rows: [] };

  // Detect delimiter
  const firstLine = lines[0];
  const delimiter = firstLine.includes(';') ? ';' : ',';

  const headers = firstLine.split(delimiter).map(h => h.trim().toLowerCase());
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(delimiter).map(v => v.trim());
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = values[idx] || '';
    });
    rows.push(row);
  }

  return { headers, rows };
}

export function validateDaySchedule(schedule: DaySchedule): string[] {
  const errors: string[] = [];
  if (!validateTime(schedule.start)) errors.push('Invalid start time');
  if (!validateTime(schedule.end)) errors.push('Invalid end time');
  if (schedule.start >= schedule.end) errors.push('Start must be before end');
  if (schedule.break_start && !validateTime(schedule.break_start)) errors.push('Invalid break start');
  if (schedule.break_end && !validateTime(schedule.break_end)) errors.push('Invalid break end');
  if (schedule.break_start && schedule.break_end && schedule.break_start >= schedule.break_end) {
    errors.push('Break start must be before break end');
  }
  return errors;
}

export function validateWorkingHours(hours: WorkingHours): string[] {
  const errors: string[] = [];
  const validDays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  for (const [day, schedule] of Object.entries(hours)) {
    if (!validDays.includes(day)) {
      errors.push(`Invalid day: ${day}`);
      continue;
    }
    if (schedule !== null) {
      const dayErrors = validateDaySchedule(schedule);
      errors.push(...dayErrors.map(e => `${day}: ${e}`));
    }
  }
  return errors;
}
