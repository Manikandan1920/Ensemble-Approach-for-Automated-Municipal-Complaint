import { useState } from 'react';
import { adminLogin } from '../services/api';
import { useNavigate } from 'react-router-dom';

function copyToClipboard(text) {
  try { navigator.clipboard.writeText(text); } catch (e) { /* ignore */ }
}

export default function AdminLogin() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  // Friendly default credentials hint (change in backend .env)
  const defaultUser = 'admin';
  const defaultPass = 'password';

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await adminLogin({ username, password });
      const token = res.token;
      if (token) {
        localStorage.setItem('admin_token', token);
        navigate('/admin');
      } else {
        setError('No token returned');
      }
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-left">
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <div style={{ fontSize: 40 }}>🔒</div>
            <div>
              <h2>Admin Portal</h2>
              <div className="small-meta">Secure management and analytics for complaints</div>
            </div>
          </div>

          <p style={{ marginTop: 18, lineHeight: 1.5 }}>
            Manage complaints, review model outputs, and tune system settings from a secure admin area.
          </p>

          <div className="feature-list">
            <div className="feature-item">✅ View per-complaint ML outputs</div>
            <div className="feature-item">📈 Model metrics and charts</div>
            <div className="feature-item">🔁 Refresh metrics on demand</div>
          </div>

          <div style={{ marginTop: 20, fontSize: '0.85rem', opacity: 0.95 }}>
            Tip: use the demo credentials on the right to sign in quickly.
          </div>
        </div>

        <div className="auth-right">
          <div className="card" style={{ flex: 1, padding: 20 }}>
            <h3 style={{ marginTop: 0 }}>Sign in to Admin</h3>
            {error && <div className="alert alert-error" style={{ marginTop: 12 }}>{error}</div>}

            <form onSubmit={submit} style={{ marginTop: 12 }}>
              <div className="form-group">
                <label>Username</label>
                <input className="" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="admin" />
              </div>

              <div className="form-group">
                <label>Password</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input style={{ flex: 1 }} type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password" />
                  <button type="button" className="btn btn-sm" onClick={() => setShowPassword((s) => !s)}>{showPassword ? 'Hide' : 'Show'}</button>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
                <button type="button" className="btn btn-sm" onClick={() => { setUsername(defaultUser); setPassword(defaultPass); }}>{loading ? '…' : 'Fill demo'}</button>
              </div>
            </form>
          </div>

          <div style={{ marginTop: 12 }} className="credential-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '0.85rem', color: '#4a5568' }}>Demo Credentials</div>
                <div style={{ fontWeight: 800, marginTop: 4 }}>{defaultUser} / {defaultPass}</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="copy-btn" onClick={() => { copyToClipboard(defaultUser); }}>Copy User</button>
                <button className="copy-btn" onClick={() => { copyToClipboard(defaultPass); }}>Copy Pass</button>
              </div>
            </div>
            <div style={{ marginTop: 10 }} className="small-meta">Change these in the backend `.env` or via the Profile page.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
