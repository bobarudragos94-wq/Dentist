import { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';

type ViewMode = 'day' | 'week';

export function CalendarPage() {
  const { apiFetch } = useApi();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('day');
  const [loading, setLoading] = useState(true);

  const dateStr = (d: Date) => d.toISOString().split('T')[0];

  const getWeekDates = (d: Date) => {
    const day = d.getDay();
    const monday = new Date(d);
    monday.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
    const dates: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(monday);
      date.setDate(monday.getDate() + i);
      dates.push(date);
    }
    return dates;
  };

  useEffect(() => {
    loadAppointments();
  }, [currentDate, viewMode]);

  const loadAppointments = async () => {
    setLoading(true);
    try {
      let dateFrom: string, dateTo: string;
      if (viewMode === 'day') {
        dateFrom = dateTo = dateStr(currentDate);
      } else {
        const weekDates = getWeekDates(currentDate);
        dateFrom = dateStr(weekDates[0]);
        dateTo = dateStr(weekDates[6]);
      }
      const data = await apiFetch(`appointments?date_from=${dateFrom}&date_to=${dateTo}`);
      setAppointments(data.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const navigate = (dir: number) => {
    const d = new Date(currentDate);
    if (viewMode === 'day') d.setDate(d.getDate() + dir);
    else d.setDate(d.getDate() + dir * 7);
    setCurrentDate(d);
  };

  const formatDate = (d: Date) => d.toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const statusColors: Record<string, string> = {
    SCHEDULED: 'var(--blue)',
    COMPLETED: 'var(--green)',
    CANCELLED: 'var(--gray)',
    NO_SHOW: 'var(--red)',
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      await apiFetch('appointments', {
        method: 'PATCH',
        body: JSON.stringify({ id, status }),
      });
      loadAppointments();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const hours = Array.from({ length: 13 }, (_, i) => i + 7);

  const renderDayView = (date: Date) => {
    const ds = dateStr(date);
    const dayAppts = appointments.filter(a => a.date === ds);

    return (
      <div className="day-view" key={ds}>
        <div className="day-header">{formatDate(date)}</div>
        <div className="time-grid">
          {hours.map(hour => (
            <div key={hour} className="time-row">
              <div className="time-label">{String(hour).padStart(2, '0')}:00</div>
              <div className="time-slot">
                {dayAppts
                  .filter(a => {
                    const h = parseInt(a.start_time.slice(0, 2));
                    return h === hour;
                  })
                  .map(a => (
                    <div
                      key={a.id}
                      className="appointment-card"
                      style={{ borderLeft: `4px solid ${statusColors[a.status] || '#888'}` }}
                    >
                      <div className="appt-time">
                        {a.start_time?.slice(0, 5)} - {a.end_time?.slice(0, 5)}
                      </div>
                      <div className="appt-patient">
                        {a.patient?.first_name} {a.patient?.last_name}
                      </div>
                      <div className="appt-procedure">{a.procedure?.name}</div>
                      <div className="appt-actions">
                        {a.status === 'SCHEDULED' && (
                          <>
                            <button className="btn btn-xs btn-green" onClick={() => updateStatus(a.id, 'COMPLETED')}>Finalizat</button>
                            <button className="btn btn-xs btn-red" onClick={() => updateStatus(a.id, 'NO_SHOW')}>Absent</button>
                            <button className="btn btn-xs btn-outline" onClick={() => updateStatus(a.id, 'CANCELLED')}>Anulează</button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="calendar-page">
      <div className="calendar-controls">
        <div className="calendar-nav">
          <button className="btn btn-outline" onClick={() => navigate(-1)}>&#8249;</button>
          <button className="btn btn-outline" onClick={() => setCurrentDate(new Date())}>Azi</button>
          <button className="btn btn-outline" onClick={() => navigate(1)}>&#8250;</button>
        </div>
        <div className="view-toggle">
          <button className={`btn ${viewMode === 'day' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setViewMode('day')}>Zi</button>
          <button className={`btn ${viewMode === 'week' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setViewMode('week')}>Săptămână</button>
        </div>
      </div>
      {loading ? (
        <div className="loading"><div className="spinner" /></div>
      ) : viewMode === 'day' ? (
        renderDayView(currentDate)
      ) : (
        <div className="week-view">
          {getWeekDates(currentDate).map(d => (
            <div key={dateStr(d)} className="week-day">
              <div className="week-day-header">
                {d.toLocaleDateString('ro-RO', { weekday: 'short', day: 'numeric', month: 'short' })}
              </div>
              <div className="week-day-appointments">
                {appointments
                  .filter(a => a.date === dateStr(d))
                  .map(a => (
                    <div
                      key={a.id}
                      className="week-appt-card"
                      style={{ borderLeft: `3px solid ${statusColors[a.status] || '#888'}` }}
                    >
                      <span className="appt-time">{a.start_time?.slice(0, 5)}</span>
                      <span className="appt-patient">{a.patient?.last_name}</span>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
