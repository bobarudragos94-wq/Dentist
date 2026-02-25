import { useState } from 'react';
import { Routes, Route, NavLink, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { CalendarPage } from './CalendarPage';
import { RequestsPage } from './RequestsPage';
import { PatientsPage } from './PatientsPage';
import { ProceduresPage } from './ProceduresPage';
import { SettingsPage } from './SettingsPage';

export function Dashboard() {
  const { dentist, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/dashboard/calendar', label: 'Calendar', icon: '📅' },
    { to: '/dashboard/requests', label: 'Cereri', icon: '📋' },
    { to: '/dashboard/patients', label: 'Pacienți', icon: '👥' },
    { to: '/dashboard/procedures', label: 'Proceduri', icon: '🦷' },
    { to: '/dashboard/settings', label: 'Setări', icon: '⚙️' },
  ];

  return (
    <div className="dashboard">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <h2>DentPro</h2>
          <button className="sidebar-close" onClick={() => setSidebarOpen(false)}>✕</button>
        </div>
        <div className="sidebar-clinic">{dentist?.clinic_name}</div>
        <nav className="sidebar-nav">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button onClick={handleLogout} className="btn btn-outline btn-full">Deconectare</button>
        </div>
      </aside>
      <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />
      <main className="main-content">
        <header className="top-bar">
          <button className="hamburger" onClick={() => setSidebarOpen(true)}>☰</button>
          <h1 className="page-title">{dentist?.clinic_name || 'DentPro'}</h1>
          <div className="top-bar-actions">
            <button
              className="btn btn-sm btn-outline"
              onClick={() => {
                const url = `${window.location.origin}/book/${dentist?.slug}`;
                navigator.clipboard.writeText(url);
                alert('Link copiat!');
              }}
            >
              Copiază link programare
            </button>
          </div>
        </header>
        <div className="content">
          <Routes>
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="patients" element={<PatientsPage />} />
            <Route path="procedures" element={<ProceduresPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="" element={<Navigate to="calendar" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}
