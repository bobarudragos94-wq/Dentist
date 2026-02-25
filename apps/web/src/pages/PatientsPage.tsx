import { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';

export function PatientsPage() {
  const { apiFetch } = useApi();
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', phone: '', notes: '' });

  useEffect(() => { loadPatients(); }, [search]);

  const loadPatients = async () => {
    setLoading(true);
    try {
      const data = await apiFetch(`patients?search=${encodeURIComponent(search)}&limit=50`);
      setPatients(data.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('patients', { method: 'POST', body: JSON.stringify(form) });
      setForm({ first_name: '', last_name: '', email: '', phone: '', notes: '' });
      setShowForm(false);
      loadPatients();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="patients-page">
      <div className="page-header">
        <h2>Pacienți</h2>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Anulează' : '+ Pacient nou'}
        </button>
      </div>

      <div className="search-bar">
        <input
          type="text"
          placeholder="Caută pacient (nume, email, telefon)..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {showForm && (
        <form className="card form-card" onSubmit={handleAdd}>
          <div className="form-row">
            <div className="form-group">
              <label>Prenume</label>
              <input required value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Nume</label>
              <input required value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Email</label>
              <input type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Telefon</label>
              <input type="tel" required value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <div className="form-group">
            <label>Notițe</label>
            <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} />
          </div>
          <button type="submit" className="btn btn-primary">Adaugă pacient</button>
        </form>
      )}

      {loading ? (
        <div className="loading"><div className="spinner" /></div>
      ) : patients.length === 0 ? (
        <div className="empty-state"><p>Niciun pacient găsit</p></div>
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Nume</th>
                <th>Email</th>
                <th>Telefon</th>
                <th>Adăugat</th>
              </tr>
            </thead>
            <tbody>
              {patients.map(p => (
                <tr key={p.id}>
                  <td><strong>{p.first_name} {p.last_name}</strong></td>
                  <td>{p.email}</td>
                  <td>{p.phone}</td>
                  <td>{new Date(p.created_at).toLocaleDateString('ro-RO')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
