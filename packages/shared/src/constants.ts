export const TIMEZONE = 'Europe/Bucharest';
export const SLOT_INCREMENT_MINUTES = 15;
export const DEFAULT_BUFFER_MINUTES = 0;

export const APPOINTMENT_REQUEST_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export const APPOINTMENT_STATUSES = ['SCHEDULED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'] as const;

export const DAYS_OF_WEEK = [
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'
] as const;

export const API_BASE = '/api';

export const MAX_PROCEDURE_NAME_LENGTH = 120;
export const MIN_DURATION_MINUTES = 5;
export const MAX_DURATION_MINUTES = 480;
export const MIN_PRICE_RON = 0;
export const MAX_PRICE_RON = 100000;
