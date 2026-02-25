import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';

type Step = 'loading' | 'procedure' | 'date' | 'time' | 'info' | 'success' | 'error';

export function BookingPage() {
  const { slug } = useParams();
  const [step, setStep] = useState<Step>('loading');
  const [dentist, setDentist] = useState<any>(null);
  const [procedures, setProcedures] = useState<any[]>([]);
  const [selectedProcedure, setSelectedProcedure] = useState<any>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState<any[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<any>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', phone: '', notes: '' });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    loadDentist();
  }, [slug]);

  const loadDentist = async () => {
    try {
      const res = await fetch(`/api/booking?slug=${slug}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setDentist(data.data.dentist);
      setProcedures(data.data.procedures);
      setStep('procedure');
    } catch (e: any) {
      setErrorMsg(e.message || 'Cabinet negăsit');
      setStep('error');
    }
  };

  const loadSlots = async (date: string) => {
    if (!selectedProcedure || !date) return;
    setSlotsLoading(true);
    try {
      const res = await fetch(`/api/availability?dentist_id=${dentist.id}&procedure_id=${selectedProcedure.id}&date=${date}`);
      const data = await res.json();
      setSlots(data.data || []);
    } catch (e) {
      setSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  };

  const handleDateSelect = (date: string) => {
    setSelectedDate(date);
    setSelectedSlot(null);
    loadSlots(date);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/booking-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dentist_id: dentist.id,
          procedure_id: selectedProcedure.id,
          requested_date: selectedDate,
          requested_start_time: selectedSlot.start_time,
          ...form,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStep('success');
    } catch (e: any) {
      setErrorMsg(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Generate next 14 days for date selection
  const getNextDays = () => {
    const days: string[] = [];
    const today = new Date();
    for (let i = 1; i <= 14; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      days.push(d.toISOString().split('T')[0]);
    }
    return days;
  };

  const stepLabels = ['Procedură', 'Data', 'Ora', 'Date personale'];
  const currentStepIdx = step === 'procedure' ? 0 : step === 'date' ? 1 : step === 'time' ? 2 : step === 'info' ? 3 : -1;

  if (step === 'loading') return (
    <div className="booking-page"><div className="loading-screen"><div className="spinner" /></div></div>
  );

  if (step === 'error') return (
    <div className="booking-page">
      <div className="booking-container">
        <div className="booking-error">
          <h2>Eroare</h2>
          <p>{errorMsg}</p>
        </div>
      </div>
    </div>
  );

  if (step === 'success') return (
    <div className="booking-page">
      <div className="booking-container">
        <div className="booking-success">
          <div className="success-icon">&#10003;</div>
          <h2>Cerere trimisă cu succes!</h2>
          <p>Veți primi un email de confirmare când programarea va fi aprobată.</p>
          {dentist?.phone && <p>Pentru urgențe, sunați la: <strong>{dentist.phone}</strong></p>}
          <button className="btn btn-primary" onClick={() => {
            setStep('procedure');
            setSelectedProcedure(null);
            setSelectedDate('');
            setSelectedSlot(null);
            setForm({ first_name: '', last_name: '', email: '', phone: '', notes: '' });
          }}>Programare nouă</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="booking-page">
      <div className="booking-container">
        <div className="booking-header">
          <h1>{dentist?.clinic_name}</h1>
          <p>Programare online</p>
        </div>

        {/* Stepper */}
        <div className="stepper">
          {stepLabels.map((label, idx) => (
            <div key={label} className={`step ${idx === currentStepIdx ? 'active' : idx < currentStepIdx ? 'completed' : ''}`}>
              <div className="step-number">{idx < currentStepIdx ? '✓' : idx + 1}</div>
              <div className="step-label">{label}</div>
            </div>
          ))}
        </div>

        {/* Step: Procedure */}
        {step === 'procedure' && (
          <div className="booking-step">
            <h3>Alegeți procedura</h3>
            <div className="procedure-grid">
              {procedures.map(proc => (
                <button
                  key={proc.id}
                  className={`procedure-card ${selectedProcedure?.id === proc.id ? 'selected' : ''}`}
                  onClick={() => {
                    setSelectedProcedure(proc);
                    setStep('date');
                  }}
                >
                  <div className="proc-name">{proc.name}</div>
                  <div className="proc-meta">
                    <span>{proc.duration_minutes} min</span>
                    {proc.price_ron !== undefined && <span>{proc.price_ron} RON</span>}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step: Date */}
        {step === 'date' && (
          <div className="booking-step">
            <h3>Alegeți data</h3>
            <div className="date-grid">
              {getNextDays().map(date => {
                const d = new Date(date + 'T12:00:00');
                return (
                  <button
                    key={date}
                    className={`date-card ${selectedDate === date ? 'selected' : ''}`}
                    onClick={() => {
                      handleDateSelect(date);
                      setStep('time');
                    }}
                  >
                    <div className="date-day">{d.toLocaleDateString('ro-RO', { weekday: 'short' })}</div>
                    <div className="date-num">{d.getDate()}</div>
                    <div className="date-month">{d.toLocaleDateString('ro-RO', { month: 'short' })}</div>
                  </button>
                );
              })}
            </div>
            <button className="btn btn-outline" onClick={() => setStep('procedure')}>Înapoi</button>
          </div>
        )}

        {/* Step: Time */}
        {step === 'time' && (
          <div className="booking-step">
            <h3>Alegeți ora - {new Date(selectedDate + 'T12:00:00').toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
            {slotsLoading ? (
              <div className="loading"><div className="spinner" /></div>
            ) : slots.length === 0 ? (
              <div className="empty-state">
                <p>Nu sunt locuri disponibile în această zi.</p>
                <button className="btn btn-outline" onClick={() => setStep('date')}>Alegeți altă dată</button>
              </div>
            ) : (
              <>
                <div className="time-grid-select">
                  {slots.map(slot => (
                    <button
                      key={slot.start_time}
                      className={`time-card ${selectedSlot?.start_time === slot.start_time ? 'selected' : ''}`}
                      onClick={() => {
                        setSelectedSlot(slot);
                        setStep('info');
                      }}
                    >
                      {slot.start_time}
                    </button>
                  ))}
                </div>
                <button className="btn btn-outline" onClick={() => setStep('date')}>Înapoi</button>
              </>
            )}
          </div>
        )}

        {/* Step: Info */}
        {step === 'info' && (
          <div className="booking-step">
            <h3>Completați datele dumneavoastră</h3>
            <div className="booking-summary">
              <p><strong>{selectedProcedure?.name}</strong> - {selectedDate} la {selectedSlot?.start_time}</p>
            </div>
            <form onSubmit={handleSubmit} className="booking-form">
              {errorMsg && <div className="alert alert-error">{errorMsg}</div>}
              <div className="form-row">
                <div className="form-group">
                  <label>Prenume *</label>
                  <input required value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Nume *</label>
                  <input required value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label>Email *</label>
                <input type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Telefon *</label>
                <input type="tel" required value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Observații (opțional)</label>
                <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={3} />
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-outline" onClick={() => setStep('time')}>Înapoi</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Se trimite...' : 'Trimite cererea'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
