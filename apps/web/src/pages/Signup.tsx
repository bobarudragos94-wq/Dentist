import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export function Signup() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { signup } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signup(email, password, clinicName, phone || undefined);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <h1>DentPro</h1>
          <p>Înregistrare cabinet nou</p>
        </div>
        <form onSubmit={handleSubmit}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="form-group">
            <label>Numele cabinetului</label>
            <input type="text" value={clinicName} onChange={e => setClinicName(e.target.value)} required placeholder="Cabinet Dr. Popescu" />
          </div>
          <div className="form-group">
            <label>Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="email@exemplu.ro" />
          </div>
          <div className="form-group">
            <label>Parolă (minim 8 caractere)</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} placeholder="Parola dumneavoastră" />
          </div>
          <div className="form-group">
            <label>Telefon (opțional)</label>
            <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+40721000000" />
          </div>
          <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
            {loading ? 'Se creează contul...' : 'Creează cont'}
          </button>
        </form>
        <p className="auth-link">Aveți deja cont? <Link to="/login">Autentificare</Link></p>
      </div>
    </div>
  );
}
