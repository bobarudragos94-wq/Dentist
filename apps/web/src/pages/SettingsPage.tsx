import { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../hooks/useAuth';
import { DAYS_OF_WEEK } from '@dentist/shared';

const DAY_LABELS: Record<string, string> = {
  monday: 'Luni', tuesday: 'Marți', wednesday: 'Miercuri',
  thursday: 'Joi', friday: 'Vineri', saturday: 'Sâmbătă', sunday: 'Duminică',
};

export function SettingsPage() {
  const { apiFetch } = useApi();
  const { dentist, refreshProfile } = useAuth();
  const [settings, setSettings] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);

  useEffect(() => {
    if (dentist) {
      setSettings({
        clinic_name: dentist.clinic_name,
        phone: dentist.phone || '',
        show_prices: dentist.show_prices,
        buffer_minutes: dentist.buffer_minutes,
        push_enabled: dentist.push_enabled,
        working_hours: dentist.working_hours || {},
      });
    }
    setPushSupported('serviceWorker' in navigator && 'PushManager' in window);
  }, [dentist]);

  const save = async () => {
    setSaving(true);
    setMessage('');
    try {
      await apiFetch('settings', { method: 'PUT', body: JSON.stringify(settings) });
      await refreshProfile();
      setMessage('Setări salvate cu succes!');
    } catch (err: any) {
      setMessage('Eroare: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const subscribePush = async () => {
    try {
      const data = await apiFetch('push-subscribe');
      if (!data.data?.publicKey) {
        alert('VAPID keys not configured on server');
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: data.data.publicKey,
      });

      const json = subscription.toJSON();
      await apiFetch('push-subscribe', {
        method: 'POST',
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: json.keys,
          userAgent: navigator.userAgent,
        }),
      });

      setPushSubscribed(true);
      alert('Notificările push au fost activate!');
    } catch (err: any) {
      alert('Eroare: ' + err.message);
    }
  };

  const testPush = async () => {
    try {
      const data = await apiFetch('push-test', { method: 'POST' });
      alert(data.message);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const updateWorkingHours = (day: string, field: string, value: string | null) => {
    const wh = { ...settings.working_hours };
    if (value === null) {
      wh[day] = null;
    } else if (!wh[day]) {
      wh[day] = { start: '09:00', end: '17:00', [field]: value };
    } else {
      wh[day] = { ...wh[day], [field]: value };
    }
    setSettings({ ...settings, working_hours: wh });
  };

  if (!settings) return <div className="loading"><div className="spinner" /></div>;

  return (
    <div className="settings-page">
      <div className="page-header"><h2>Setări</h2></div>

      {message && <div className={`alert ${message.startsWith('Eroare') ? 'alert-error' : 'alert-success'}`}>{message}</div>}

      <div className="settings-section">
        <h3>General</h3>
        <div className="form-group">
          <label>Numele cabinetului</label>
          <input value={settings.clinic_name} onChange={e => setSettings({ ...settings, clinic_name: e.target.value })} />
        </div>
        <div className="form-group">
          <label>Telefon</label>
          <input value={settings.phone} onChange={e => setSettings({ ...settings, phone: e.target.value })} />
        </div>
        <div className="form-group">
          <label className="checkbox-label">
            <input type="checkbox" checked={settings.show_prices} onChange={e => setSettings({ ...settings, show_prices: e.target.checked })} />
            Afișează prețurile pe pagina de programare
          </label>
        </div>
        <div className="form-group">
          <label>Timp tampon între programări (minute)</label>
          <input type="number" min={0} max={60} value={settings.buffer_minutes} onChange={e => setSettings({ ...settings, buffer_minutes: parseInt(e.target.value) || 0 })} />
        </div>
      </div>

      <div className="settings-section">
        <h3>Program de lucru</h3>
        <div className="working-hours-grid">
          {DAYS_OF_WEEK.map(day => {
            const schedule = settings.working_hours[day];
            const enabled = schedule !== null && schedule !== undefined;
            return (
              <div key={day} className="wh-row">
                <label className="checkbox-label wh-day">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={e => {
                      if (e.target.checked) updateWorkingHours(day, 'start', '09:00');
                      else updateWorkingHours(day, '', null);
                    }}
                  />
                  {DAY_LABELS[day]}
                </label>
                {enabled && (
                  <div className="wh-times">
                    <input type="time" value={schedule?.start || '09:00'} onChange={e => updateWorkingHours(day, 'start', e.target.value)} />
                    <span>-</span>
                    <input type="time" value={schedule?.end || '17:00'} onChange={e => updateWorkingHours(day, 'end', e.target.value)} />
                    <input type="time" value={schedule?.break_start || ''} onChange={e => updateWorkingHours(day, 'break_start', e.target.value)} placeholder="Pauza de la" />
                    <span>-</span>
                    <input type="time" value={schedule?.break_end || ''} onChange={e => updateWorkingHours(day, 'break_end', e.target.value)} placeholder="Pauza până la" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="settings-section">
        <h3>Notificări push</h3>
        {pushSupported ? (
          <div className="push-settings">
            <button className="btn btn-primary" onClick={subscribePush} disabled={pushSubscribed}>
              {pushSubscribed ? 'Notificări activate' : 'Activează notificări'}
            </button>
            <button className="btn btn-outline" onClick={testPush}>Test push</button>
          </div>
        ) : (
          <p className="text-muted">Notificările push nu sunt suportate pe acest browser.</p>
        )}
      </div>

      <div className="settings-section">
        <h3>Link programare publică</h3>
        <div className="booking-link">
          <code>{window.location.origin}/book/{dentist?.slug}</code>
          <button className="btn btn-outline btn-sm" onClick={() => {
            navigator.clipboard.writeText(`${window.location.origin}/book/${dentist?.slug}`);
            setMessage('Link copiat!');
          }}>Copiază</button>
        </div>
      </div>

      <button className="btn btn-primary btn-lg" onClick={save} disabled={saving}>
        {saving ? 'Se salvează...' : 'Salvează setări'}
      </button>
    </div>
  );
}
