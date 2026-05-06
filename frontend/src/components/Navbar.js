// src/components/Navbar.js
import { NavLink, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";

export default function Navbar() {
  const [token, setToken] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    setToken(localStorage.getItem('admin_token'));
    const onStorage = () => setToken(localStorage.getItem('admin_token'));
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function parseJwt(t) {
    try {
      const p = t.split('.')[1];
      const json = JSON.parse(decodeURIComponent(atob(p.replace(/-/g, '+').replace(/_/g, '/')).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join('')));
      return json;
    } catch (e) { return null; }
  }

  const payload = token ? parseJwt(token) : null;
  const username = payload?.user || payload?.username || null;

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    setToken(null);
    navigate('/admin/login');
  };

  return (
    <nav className="navbar">
      <NavLink to="/" className="navbar-brand">
        🏛️ Ensemble Approach for Automated Municipal Complaint
      </NavLink>
      <ul className="navbar-links">
        <li><NavLink to="/" end>Home</NavLink></li>
        <li><NavLink to="/submit">Submit Complaint</NavLink></li>
        <li><NavLink to="/track">Track Complaint</NavLink></li>
        <li><NavLink to="/admin">Admin Dashboard</NavLink></li>
      </ul>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {token ? (
          <>
            <div style={{ fontSize: '0.9rem', color: '#2d3748', display: 'flex', gap: 12, alignItems: 'center' }}>
              <div>Admin: <strong style={{ color: '#2b6cb0' }}>{username || 'Signed in'}</strong></div>
              <NavLink to="/admin/profile" style={{ fontSize: '0.85rem', color: '#4a5568' }}>Profile</NavLink>
            </div>
            <button className="btn btn-small" onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <NavLink to="/admin/login" className="btn btn-small">Admin Login</NavLink>
        )}
      </div>
    </nav>
  );
}
