import { useState } from 'react';
import { adminChangePassword } from '../services/api';

export default function AdminProfile() {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setMessage(null);
    if (newPassword !== confirm) return setMessage({ type: 'error', text: 'New passwords do not match' });
    setLoading(true);
    try {
      await adminChangePassword({ oldPassword, newPassword });
      setMessage({ type: 'success', text: 'Password changed successfully' });
      setOldPassword(''); setNewPassword(''); setConfirm('');
    } catch (err) {
      setMessage({ type: 'error', text: err?.response?.data?.error || err.message || 'Failed' });
    } finally { setLoading(false); }
  };

  return (
    <div className="container" style={{ maxWidth: 720, marginTop: 24 }}>
      <div className="card">
        <h3>Admin Profile</h3>
        <p style={{ color: '#718096' }}>Change the admin password used to sign in to the dashboard.</p>
        {message && (
          <div className={`alert ${message.type === 'error' ? 'alert-danger' : 'alert-success'}`}>{message.text}</div>
        )}

        <form onSubmit={submit} style={{ marginTop: 12 }}>
          <div style={{ marginBottom: 8 }}>
            <label>Current Password</label>
            <input value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} type="password" />
          </div>
          <div style={{ marginBottom: 8 }}>
            <label>New Password</label>
            <input value={newPassword} onChange={(e) => setNewPassword(e.target.value)} type="password" />
          </div>
          <div style={{ marginBottom: 8 }}>
            <label>Confirm New Password</label>
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} type="password" />
          </div>
          <div style={{ marginTop: 12 }}>
            <button className="btn" type="submit" disabled={loading}>{loading ? 'Saving…' : 'Change Password'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
