import { describe, it, expect } from 'vitest';
import { parseCsv, parseCsvRow, validateBookingRequest, validateSignup, validateEmail, validatePhone } from '../validation';

describe('validateEmail', () => {
  it('accepts valid emails', () => {
    expect(validateEmail('test@example.com')).toBe(true);
    expect(validateEmail('user.name@domain.co')).toBe(true);
  });
  it('rejects invalid emails', () => {
    expect(validateEmail('')).toBe(false);
    expect(validateEmail('notanemail')).toBe(false);
    expect(validateEmail('@domain.com')).toBe(false);
  });
});

describe('validatePhone', () => {
  it('accepts valid phones', () => {
    expect(validatePhone('+40721000000')).toBe(true);
    expect(validatePhone('0721 000 000')).toBe(true);
  });
  it('rejects short numbers', () => {
    expect(validatePhone('123')).toBe(false);
  });
});

describe('validateBookingRequest', () => {
  it('returns errors for empty request', () => {
    const errors = validateBookingRequest({});
    expect(errors.length).toBeGreaterThan(0);
    expect(errors).toContain('First name is required');
    expect(errors).toContain('Valid email is required');
  });
  it('returns no errors for valid request', () => {
    const errors = validateBookingRequest({
      first_name: 'Maria',
      last_name: 'Ionescu',
      email: 'maria@example.com',
      phone: '+40721111111',
      procedure_id: 'proc-1',
      requested_date: '2024-12-02',
      requested_start_time: '10:00',
    });
    expect(errors).toHaveLength(0);
  });
});

describe('validateSignup', () => {
  it('rejects short password', () => {
    const errors = validateSignup({ email: 'test@test.com', password: '123', clinic_name: 'Test' });
    expect(errors).toContain('Password must be at least 8 characters');
  });
  it('accepts valid signup', () => {
    const errors = validateSignup({ email: 'test@test.com', password: '12345678', clinic_name: 'My Clinic' });
    expect(errors).toHaveLength(0);
  });
});

describe('parseCsv', () => {
  it('parses comma-separated CSV', () => {
    const csv = 'Name,Duration_Minutes,Price_RON\nConsultatie,30,150\nDetartraj,45,250';
    const { headers, rows } = parseCsv(csv);
    expect(headers).toEqual(['name', 'duration_minutes', 'price_ron']);
    expect(rows).toHaveLength(2);
    expect(rows[0].name).toBe('Consultatie');
  });

  it('parses semicolon-separated CSV', () => {
    const csv = 'name;duration_minutes;price_ron\nConsultatie;30;150';
    const { headers, rows } = parseCsv(csv);
    expect(headers).toEqual(['name', 'duration_minutes', 'price_ron']);
    expect(rows).toHaveLength(1);
  });

  it('handles empty content', () => {
    const { headers, rows } = parseCsv('');
    expect(headers).toHaveLength(0);
    expect(rows).toHaveLength(0);
  });

  it('handles case-insensitive headers', () => {
    const csv = 'NAME,DURATION_MINUTES,PRICE_RON\nTest,30,100';
    const { headers } = parseCsv(csv);
    expect(headers).toEqual(['name', 'duration_minutes', 'price_ron']);
  });
});

describe('parseCsvRow', () => {
  it('parses valid row', () => {
    const result = parseCsvRow({ name: 'Consultatie', duration_minutes: '30', price_ron: '150' });
    expect(result.data).toEqual({ name: 'Consultatie', duration_minutes: 30, price_ron: 150 });
  });

  it('rejects missing name', () => {
    const result = parseCsvRow({ name: '', duration_minutes: '30', price_ron: '150' });
    expect(result.error).toBe('Missing name');
  });

  it('rejects name over 120 chars', () => {
    const result = parseCsvRow({ name: 'A'.repeat(121), duration_minutes: '30', price_ron: '150' });
    expect(result.error).toBe('Name exceeds 120 characters');
  });

  it('rejects invalid duration', () => {
    const result = parseCsvRow({ name: 'Test', duration_minutes: '3', price_ron: '150' });
    expect(result.error).toContain('Invalid duration');
  });

  it('rejects duration over 480', () => {
    const result = parseCsvRow({ name: 'Test', duration_minutes: '500', price_ron: '150' });
    expect(result.error).toContain('Invalid duration');
  });

  it('rejects negative price', () => {
    const result = parseCsvRow({ name: 'Test', duration_minutes: '30', price_ron: '-1' });
    expect(result.error).toContain('Invalid price');
  });

  it('rejects price over 100000', () => {
    const result = parseCsvRow({ name: 'Test', duration_minutes: '30', price_ron: '100001' });
    expect(result.error).toContain('Invalid price');
  });

  it('rounds price to 2 decimal places', () => {
    const result = parseCsvRow({ name: 'Test', duration_minutes: '30', price_ron: '150.999' });
    expect(result.data?.price_ron).toBe(151);
  });
});
