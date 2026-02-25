// === Database Models ===

export interface Dentist {
  id: string;
  email: string;
  password_hash: string;
  clinic_name: string;
  phone: string | null;
  slug: string;
  show_prices: boolean;
  working_hours: WorkingHours;
  buffer_minutes: number;
  push_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface DentistPublic {
  id: string;
  clinic_name: string;
  slug: string;
  show_prices: boolean;
  phone: string | null;
  working_hours: WorkingHours;
  buffer_minutes: number;
}

export interface WorkingHours {
  [day: string]: DaySchedule | null;
}

export interface DaySchedule {
  start: string; // "09:00"
  end: string;   // "17:00"
  break_start?: string; // "12:00"
  break_end?: string;   // "13:00"
}

export const DEFAULT_WORKING_HOURS: WorkingHours = {
  monday: { start: '09:00', end: '17:00' },
  tuesday: { start: '09:00', end: '17:00' },
  wednesday: { start: '09:00', end: '17:00' },
  thursday: { start: '09:00', end: '17:00' },
  friday: { start: '09:00', end: '17:00' },
  saturday: null,
  sunday: null,
};

export interface DentistPushSubscription {
  id: string;
  dentist_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string | null;
  created_at: string;
}

export interface Patient {
  id: string;
  dentist_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Procedure {
  id: string;
  dentist_id: string;
  name: string;
  duration_minutes: number;
  price_ron: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type AppointmentRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface AppointmentRequest {
  id: string;
  dentist_id: string;
  patient_id: string;
  procedure_id: string;
  requested_date: string;
  requested_start_time: string;
  notes: string | null;
  status: AppointmentRequestStatus;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  patient?: Patient;
  procedure?: Procedure;
}

export type AppointmentStatus = 'SCHEDULED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';

export interface Appointment {
  id: string;
  dentist_id: string;
  patient_id: string;
  procedure_id: string;
  appointment_request_id: string | null;
  date: string;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  patient?: Patient;
  procedure?: Procedure;
}

export interface Attachment {
  id: string;
  dentist_id: string;
  patient_id: string;
  appointment_id: string | null;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_key: string;
  created_at: string;
}

export interface Reminder {
  id: string;
  appointment_id: string;
  type: 'dentist_push' | 'patient_email';
  scheduled_for: string;
  sent_at: string | null;
  error: string | null;
  created_at: string;
}

// === API Types ===

export interface TimeSlot {
  start: string; // "09:00"
  end: string;   // "09:30"
}

export interface AvailableSlot {
  date: string;
  start_time: string;
  end_time: string;
}

export interface BookingRequest {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  procedure_id: string;
  requested_date: string;
  requested_start_time: string;
  notes?: string;
}

export interface ApproveRequestBody {
  date?: string;
  start_time?: string;
}

export interface CsvImportResult {
  created: number;
  updated: number;
  skipped: number;
  errors: Array<{ row: number; reason: string }>;
}

export interface CsvProcedureRow {
  name: string;
  duration_minutes: number;
  price_ron: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  total: number;
  page: number;
  limit: number;
}

// === Auth ===

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  clinic_name: string;
  phone?: string;
}

export interface AuthResponse {
  token: string;
  dentist: Omit<Dentist, 'password_hash'>;
}

// === Settings ===

export interface UpdateSettingsRequest {
  clinic_name?: string;
  phone?: string;
  show_prices?: boolean;
  working_hours?: WorkingHours;
  buffer_minutes?: number;
  push_enabled?: boolean;
}

export interface PushSubscriptionRequest {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
}
