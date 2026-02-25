import { useState, useEffect, useRef } from 'react';
import { useApi } from '../hooks/useApi';

export function ProceduresPage() {
  const { apiFetch } = useApi();
  const [procedures, setProcedures] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', duration_minutes: 30, price_ron: 0 });
  const [importResult, setImportResult] = useState<any>(null);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => { loadProcedures(); }, []);

  const loadProcedures = async () => {
    setLoading(true);
    try {
      const data = await apiFetch('procedures');
      setProcedures(data.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('procedures', { method: 'POST', body: JSON.stringify(form) });
      setForm({ name: '', duration_minutes: 30, price_ron: 0 });
      setShowForm(false);
      loadProcedures();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleImport = async (file: File) => {
    setImporting(true);
    setImportResult(null);
    try {
      const text = await file.text();
      const data = await apiFetch('procedures-import', {
        method: 'POST',
        body: text,
        headers: { 'Content-Type': 'text/plain' },
      });
      setImportResult(data.data);
      loadProcedures();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setImporting(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleImport(file);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleImport(file);
  };

  const toggleActive = async (proc: any) => {
    try {
      await apiFetch('procedures', {
        method: 'PUT',
        body: JSON.stringify({ id: proc.id, is_active: !proc.is_active }),
      });
      loadProcedures();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="procedures-page">
      <div className="page-header">
        <h2>Proceduri</h2>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Anulează' : '+ Procedură nouă'}
        </button>
      </div>

      {/* CSV Import */}
      <div
        className={`import-zone ${dragOver ? 'drag-over' : ''}`}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
      >
        <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={handleFileSelect} />
        <p>{importing ? 'Se importă...' : 'Trageți un fișier CSV aici sau click pentru a selecta'}</p>
        <small>Format: name, duration_minutes, price_ron</small>
      </div>

      {importResult && (
        <div className="card import-result">
          <h4>Rezultat import</h4>
          <div className="import-stats">
            <span className="stat-green">Create: {importResult.created}</span>
            <span className="stat-blue">Actualizate: {importResult.updated}</span>
            <span className="stat-red">Ignorate: {importResult.skipped}</span>
          </div>
          {importResult.errors?.length > 0 && (
            <div className="import-errors">
              {importResult.errors.map((err: any, i: number) => (
                <div key={i} className="error-line">Rând {err.row}: {err.reason}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {showForm && (
        <form className="card form-card" onSubmit={handleAdd}>
          <div className="form-group">
            <label>Nume procedură</label>
            <input required maxLength={120} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Durată (minute)</label>
              <input type="number" min={5} max={480} required value={form.duration_minutes} onChange={e => setForm({ ...form, duration_minutes: parseInt(e.target.value) })} />
            </div>
            <div className="form-group">
              <label>Preț (RON)</label>
              <input type="number" min={0} max={100000} step={0.01} required value={form.price_ron} onChange={e => setForm({ ...form, price_ron: parseFloat(e.target.value) })} />
            </div>
          </div>
          <button type="submit" className="btn btn-primary">Adaugă procedură</button>
        </form>
      )}

      {loading ? (
        <div className="loading"><div className="spinner" /></div>
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Procedură</th>
                <th>Durată</th>
                <th>Preț (RON)</th>
                <th>Status</th>
                <th>Acțiuni</th>
              </tr>
            </thead>
            <tbody>
              {procedures.map(p => (
                <tr key={p.id} className={!p.is_active ? 'row-inactive' : ''}>
                  <td><strong>{p.name}</strong></td>
                  <td>{p.duration_minutes} min</td>
                  <td>{parseFloat(p.price_ron).toFixed(2)}</td>
                  <td><span className={`badge ${p.is_active ? 'badge-green' : 'badge-gray'}`}>{p.is_active ? 'Activă' : 'Inactivă'}</span></td>
                  <td><button className="btn btn-xs btn-outline" onClick={() => toggleActive(p)}>{p.is_active ? 'Dezactivează' : 'Activează'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
