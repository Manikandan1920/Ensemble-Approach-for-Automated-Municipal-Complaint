// src/pages/AdminDashboard.js
// Admin view: stats cards + 4 charts + complaint management table

import { useState, useEffect } from "react";
import { useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { getStats, getComplaints, updateStatus, getMLAnalytics } from "../services/api";
import { getModelMetrics, getComplaintById } from "../services/api";

const COLORS = ["#4299e1", "#48bb78", "#ed8936", "#9f7aea", "#fc8181"];

export default function AdminDashboard() {
  const [stats, setStats]           = useState(null);
  const [mlData, setMlData]         = useState(null);
  const [modelMetrics, setModelMetrics] = useState(null);
  const [refreshingMetrics, setRefreshingMetrics] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading]       = useState(true);
  const navigate = useNavigate();

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [s, ml, c, mm] = await Promise.all([
        getStats().catch(() => null),
        getMLAnalytics().catch(() => null),
        getComplaints({ limit: 50 }).catch(() => ({ complaints: [] })),
        getModelMetrics().catch(() => null),
      ]);
      setStats(s);
      setMlData(ml?.analytics);
      setModelMetrics(mm?.metrics || mm?.metrics === null ? mm?.metrics : null);
      setComplaints(c.complaints || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    if (!token) navigate('/admin/login');
  }, [navigate]);

  const handleStatusChange = async (id, status) => {
    try {
      await updateStatus(id, status);
      setComplaints((prev) =>
        prev.map((c) => (c._id === id ? { ...c, status } : c))
      );
    } catch { /* ignore */ }
  };

  // ── Chart data helpers ──────────────────────────────────────────────────────
  const categoryChartData = mlData
    ? Object.entries(mlData.category_distribution).map(([name, value]) => ({ name, value }))
    : stats
    ? Object.entries(stats.by_category || {}).map(([name, value]) => ({ name, value }))
    : [];

  const priorityChartData = mlData
    ? Object.entries(mlData.priority_distribution).map(([name, value]) => ({ name, value }))
    : stats
    ? Object.entries(stats.by_priority || {}).map(([name, value]) => ({ name, value }))
    : [];

  const resolutionChartData = mlData
    ? Object.entries(mlData.avg_resolution_by_category).map(([name, days]) => ({ name, days }))
    : [];

  const monthlyChartData = mlData
    ? Object.entries(mlData.monthly_volume)
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-12)
        .map(([month, count]) => ({ month: month.slice(5), count }))
    : [];

  if (loading) {
    return (
      <div className="container" style={{ textAlign: "center", paddingTop: "4rem" }}>
        <span className="spinner" style={{ borderTopColor: "#4299e1", borderColor: "#e2e8f0", width: 32, height: 32 }} />
        <p style={{ marginTop: "1rem", color: "#718096" }}>Loading dashboard...</p>
      </div>
    );
  }

  // Determine best trained category model (highest accuracy among category_* keys)
  const bestTrainedCategoryModelKey = (() => {
    if (!modelMetrics) return null;
    const entries = Object.entries(modelMetrics)
      .filter(([k, v]) => k.startsWith('category_') && v && typeof v.accuracy === 'number');
    if (entries.length === 0) return null;
    entries.sort((a, b) => b[1].accuracy - a[1].accuracy);
    return entries[0][0];
  })();

  const total    = stats?.total    || mlData?.total_complaints || 0;
  const pending  = stats?.by_status?.Pending  || 0;
  const resolved = stats?.by_status?.Resolved || 0;
  const high     = stats?.by_priority?.High   || 0;

  return (
    <div className="container">
      <h2 style={{ marginBottom: "1.5rem", color: "#1a365d" }}>📊 Admin Dashboard</h2>

      {/* ── Stats Cards ─────────────────────────────────────────────────────── */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Complaints</div>
          <div className="stat-value">{total}</div>
        </div>
        <div className="stat-card red">
          <div className="stat-label">Pending</div>
          <div className="stat-value">{pending}</div>
        </div>
        <div className="stat-card green">
          <div className="stat-label">Resolved</div>
          <div className="stat-value">{resolved}</div>
        </div>
        <div className="stat-card yellow">
          <div className="stat-label">High Priority</div>
          <div className="stat-value">{high}</div>
        </div>
      </div>

      {/* ── Model Metrics Card ─────────────────────────────────────────────── */}
      <div style={{ marginTop: 16, marginBottom: 12 }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="card-title">Model Metrics</div>
            <div>
              <button
                className="btn btn-sm"
                onClick={async () => {
                  setRefreshingMetrics(true);
                  try {
                    const mm = await getModelMetrics();
                    setModelMetrics(mm?.metrics || mm?.metrics === null ? mm?.metrics : null);
                  } catch (err) {
                    // ignore errors silently for now
                  } finally {
                    setRefreshingMetrics(false);
                  }
                }}
                disabled={refreshingMetrics}
              >
                {refreshingMetrics ? 'Refreshing…' : 'Refresh'}
              </button>
            </div>
          </div>
          {!modelMetrics ? (
            <div style={{ padding: 12, color: '#718096' }}>Model metrics unavailable or loading.</div>
          ) : (
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                  {Object.entries(modelMetrics).map(([k, v]) => (
                    <div key={k} style={{ border: '1px solid #edf2f7', padding: 10, borderRadius: 8 }}>
                      <div style={{ fontSize: '0.9rem', color: '#4a5568', marginBottom: 6 }}>{k.replace(/_/g, ' ')}</div>
                      <div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{v.accuracy !== undefined ? `${Math.round(v.accuracy * 100)}%` : 'n/a'}</div>
                      <div style={{ height: 40, marginTop: 8 }}>
                        <ResponsiveContainer width="100%" height={40}>
                          <BarChart data={[{ name: k, value: v.accuracy || 0 }]}> 
                            <XAxis dataKey="name" hide />
                            <YAxis hide domain={[0, 1]} />
                            <Tooltip formatter={(val) => `${Math.round(val * 100)}%`} />
                            <Bar dataKey="value" fill="#4299e1" radius={[4,4,4,4]} isAnimationActive={false} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      {/* show macro avg precision/recall/f1 when available */}
                      {v.classification && v.classification['macro avg'] && (
                        <div style={{ marginTop: 8, fontSize: '0.85rem', color: '#4a5568' }}>
                          <div><strong>Macro Avg</strong></div>
                          <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                            <div style={{ flex: 1 }}>Precision: {Math.round((v.classification['macro avg'].precision || 0) * 100)}%</div>
                            <div style={{ flex: 1 }}>Recall: {Math.round((v.classification['macro avg'].recall || 0) * 100)}%</div>
                            <div style={{ flex: 1 }}>F1: {Math.round((v.classification['macro avg']['f1-score'] || 0) * 100)}%</div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ width: 220 }}>
                <div style={{ fontSize: '0.95rem', color: '#4a5568', marginBottom: 6 }}>Notes</div>
                <div style={{ fontSize: '0.85rem', color: '#718096' }}>
                  Accuracy is computed on the current dataset and may differ from live performance. Click a complaint to see per-record model outputs.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Charts Row 1 ────────────────────────────────────────────────────── */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
        {/* Category Distribution — Pie */}
        <div className="card">
          <div className="card-title">Category Distribution</div>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={categoryChartData} dataKey="value" nameKey="name"
                cx="50%" cy="50%" outerRadius={90} label={({ name, percent }) =>
                  `${name} ${(percent * 100).toFixed(0)}%`}>
                {categoryChartData.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Priority Distribution — Bar */}
        <div className="card">
          <div className="card-title">Priority Distribution</div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={priorityChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f4f8" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                {priorityChartData.map((entry, i) => (
                  <Cell key={i}
                    fill={entry.name === "High" ? "#fc8181" : entry.name === "Medium" ? "#f6e05e" : "#68d391"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Charts Row 2 ────────────────────────────────────────────────────── */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1.5rem" }}>
        {/* Avg Resolution Days by Category */}
        <div className="card">
          <div className="card-title">Avg Resolution Days by Category</div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={resolutionChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f4f8" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip formatter={(v) => [`${v} days`, "Avg Days"]} />
              <Bar dataKey="days" fill="#4299e1" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Monthly Volume — Line */}
        <div className="card">
          <div className="card-title">Monthly Complaint Volume</div>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={monthlyChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f4f8" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="count" stroke="#4299e1"
                strokeWidth={2} dot={{ r: 4 }} name="Complaints" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Complaint Management Table ───────────────────────────────────────── */}
      <div className="card">
        <div className="card-title">🗂️ Manage Complaints</div>
        {complaints.length === 0 ? (
          <div className="alert alert-info">No complaints yet. Submit one from the portal!</div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Name</th>
                  <th>Location</th>
                  <th>Complaint</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Est. Days</th>
                  <th>Duplicate</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {complaints.map((c) => (
                  <tr key={c._id}>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>
                    <td>{c.name}</td>
                    <td>{c.location}</td>
                    <td style={{ maxWidth: 200 }}>
                      <span title={c.complaint_text}>
                        {c.complaint_text.length > 55
                          ? c.complaint_text.slice(0, 55) + "…"
                          : c.complaint_text}
                      </span>
                    </td>
                    <td><span className={`badge badge-${c.category}`}>{c.category}</span></td>
                    <td><span className={`badge badge-${c.priority}`}>{c.priority}</span></td>
                    <td>{c.resolution_days}d</td>
                    <td style={{ color: c.is_duplicate ? "#c53030" : "#276749", fontWeight: 700 }}>
                      {c.is_duplicate ? "⚠ Yes" : "✓ No"}
                    </td>
                    <td>
                      <select
                        value={c.status}
                        onChange={(e) => handleStatusChange(c._id, e.target.value)}
                        style={{
                          padding: "0.3rem 0.5rem", borderRadius: "6px",
                          border: "1.5px solid #e2e8f0", fontSize: "0.82rem",
                          background: "#fafafa", cursor: "pointer",
                        }}
                      >
                        <option>Pending</option>
                        <option>In Progress</option>
                        <option>Resolved</option>
                      </select>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button className="btn btn-sm" onClick={async () => {
                        try {
                          const res = await getComplaintById(c._id);
                          setSelectedComplaint(res.complaint);
                        } catch (err) { /* ignore */ }
                      }}>View</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Modal: Selected Complaint ML outputs ───────────────────────────────── */}
      {selectedComplaint && (
        <div className="modal-overlay" onClick={() => setSelectedComplaint(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>Complaint Details</h3>
              <button onClick={() => setSelectedComplaint(null)}>Close</button>
            </div>
            <div style={{ marginTop: 8 }}>
              <div><strong>Name:</strong> {selectedComplaint.name}</div>
              <div><strong>Location:</strong> {selectedComplaint.location}</div>
              <div style={{ marginTop: 8 }}><strong>Text:</strong> {selectedComplaint.complaint_text}</div>

              <div style={{ marginTop: 12 }} className="card">
                <div className="card-title">ML Predictions</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div><strong>Category (model):</strong> {selectedComplaint.category} <em>({selectedComplaint.category_model || 'n/a'})</em></div>
                      <div style={{ fontSize: '0.85rem', color: '#2d3748' }}>
                        Best trained model: <strong>{bestTrainedCategoryModelKey ? bestTrainedCategoryModelKey.replace('category_', '').toUpperCase() : '—'}</strong>
                      </div>
                    </div>

                    <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      {/* Show four model cards: decision_tree, mlp, svm, priority_nb (as fourth) */}
                      {['category_decision_tree','category_mlp','category_svm','priority_nb'].map((mkey) => {
                        const modelName = mkey.replace('category_', '').replace('priority_', '').toUpperCase();
                        // extract model scores from selectedComplaint.category_confidence
                        const modelScores = (selectedComplaint.category_confidence && selectedComplaint.category_confidence[modelName.toLowerCase()]) || selectedComplaint.category_confidence && selectedComplaint.category_confidence[mkey] || {};
                        // normalize shape: if modelScores maps classes->probs, get top label
                        let topLabel = '';
                        let topProb = 0;
                        if (modelScores && typeof modelScores === 'object') {
                          Object.entries(modelScores).forEach(([cls, p]) => {
                            const num = typeof p === 'number' ? p : parseFloat(p) || 0;
                            if (num > topProb) { topProb = num; topLabel = cls; }
                          });
                        }
                        const isBestTrained = bestTrainedCategoryModelKey === mkey;
                        return (
                          <div key={mkey} style={{ border: '1px solid #edf2f7', padding: 8, borderRadius: 8, background: isBestTrained ? '#f0fff4' : '#fff' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <div style={{ fontSize: '0.9rem', color: '#4a5568' }}>{modelName}</div>
                              {isBestTrained && <div style={{ fontSize: '0.75rem', color: '#276749', fontWeight: 700 }}>Best trained</div>}
                            </div>
                            <div style={{ marginTop: 8, fontSize: '0.95rem' }}>{topLabel || '—'}</div>
                            <div style={{ marginTop: 8 }}>
                              <div style={{ height: 12, background: '#e2e8f0', borderRadius: 6 }}>
                                <div style={{ width: `${Math.round((topProb || 0) * 100)}%`, height: '100%', background: isBestTrained ? '#48bb78' : '#4299e1', borderRadius: 6 }} />
                              </div>
                              <div style={{ marginTop: 6, fontSize: '0.85rem', color: '#4a5568' }}>{Math.round((topProb || 0) * 100)}%</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                  </div>

                  <div>
                    <div><strong>Priority:</strong> {selectedComplaint.priority} <em>({selectedComplaint.priority_source || 'model'})</em></div>
                    <div style={{ marginTop: 8 }}>
                      {Object.entries(selectedComplaint.priority_confidence || {}).map(([k, v]) => (
                        <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ width: 120 }}>{k}</div>
                          <div style={{ height: 10, background: '#e2e8f0', flex: 1, borderRadius: 4 }}>
                            <div style={{ width: `${Math.round((typeof v === 'number' ? v : 0) * 100)}%`, height: '100%', background: '#f6ad55', borderRadius: 4 }} />
                          </div>
                          <div style={{ width: 40, textAlign: 'right' }}>{typeof v === 'number' ? Math.round(v * 100) + '%' : ''}</div>
                        </div>
                      ))}
                    </div>
                    <div style={{ marginTop: 12 }}><strong>Department:</strong> {selectedComplaint.department}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
