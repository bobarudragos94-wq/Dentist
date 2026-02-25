import { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';

export function RequestsPage() {
  const { apiFetch } = useApi();
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('PENDING');
  const [approveModal, setApproveModal] = useState<any>(null);
  const [adjustDate, setAdjustDate] = useState('');
  const [adjustTime, setAdjustTime] = useState('');

  useEffect(() => { loadRequests(); }, [filter]);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = await apiFetch(`requests?status=${filter}`);
      setRequests(data.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!approveModal) return;
    try {
      await apiFetch('requests', {
        method: 'POST',
        body: JSON.stringify({
          request_id: approveModal.id,
          action: 'approve',
          date: adjustDate || undefined,
          start_time: adjustTime || undefined,
        }),
      });
      setApproveModal(null);
      loadRequests();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleReject = async (id: string, reason?: string) => {
    try {
      await apiFetch('requests', {
        method: 'POST',
        body: JSON.stringify({ request_id: id, action: 'reject', reason }),
      });
      loadRequests();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const openApproveModal = (req: any) => {
    setAdjustDate(req.requested_date);
    setAdjustTime(req.requested_start_time?.slice(0, 5));
    setApproveModal(req);
  };

  return (
    <div className="requests-page">
      <div className="page-header">
        <h2>Cereri de programare</h2>
        <div className="filter-tabs">
          {['PENDING', 'APPROVED', 'REJECTED'].map(s => (
            <button key={s} className={`btn ${filter === s ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFilter(s)}>
              {s === 'PENDING' ? 'În așteptare' : s === 'APPROVED' ? 'Aprobate' : 'Respinse'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="loading"><div className="spinner" /></div>
      ) : requests.length === 0 ? (
        <div className="empty-state">
          <p>Nicio cerere {filter === 'PENDING' ? 'în așteptare' : filter === 'APPROVED' ? 'aprobată' : 'respinsă'}</p>
        </div>
      ) : (
        <div className="requests-list">
          {requests.map(req => (
            <div key={req.id} className="request-card">
              <div className="request-info">
                <div className="request-patient">
                  <strong>{req.patient?.first_name} {req.patient?.last_name}</strong>
                  <span className="text-muted"> - {req.patient?.phone}</span>
                </div>
                <div className="request-details">
                  <span className="badge">{req.procedure?.name}</span>
                  <span>{req.requested_date} la {req.requested_start_time?.slice(0, 5)}</span>
                  {req.procedure?.price_ron && <span>{parseFloat(req.procedure.price_ron).toFixed(0)} RON</span>}
                </div>
                {req.notes && <div className="request-notes">Notă: {req.notes}</div>}
              </div>
              {filter === 'PENDING' && (
                <div className="request-actions">
                  <button className="btn btn-green" onClick={() => openApproveModal(req)}>Aprobă</button>
                  <button className="btn btn-red" onClick={() => handleReject(req.id)}>Respinge</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {approveModal && (
        <div className="modal-overlay" onClick={() => setApproveModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Aprobă cererea</h3>
            <p><strong>{approveModal.patient?.first_name} {approveModal.patient?.last_name}</strong> - {approveModal.procedure?.name}</p>
            <div className="form-group">
              <label>Data</label>
              <input type="date" value={adjustDate} onChange={e => setAdjustDate(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Ora de începere</label>
              <input type="time" value={adjustTime} onChange={e => setAdjustTime(e.target.value)} />
            </div>
            <div className="modal-actions">
              <button className="btn btn-green" onClick={handleApprove}>Confirmă</button>
              <button className="btn btn-outline" onClick={() => setApproveModal(null)}>Anulează</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
