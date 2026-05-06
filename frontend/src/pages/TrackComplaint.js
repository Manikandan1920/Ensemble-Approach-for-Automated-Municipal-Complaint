// src/pages/TrackComplaint.js
// Public view to track complaint status with filters

import { useState, useEffect, useCallback } from "react";
import { getPublicComplaints } from "../services/api";

const STATUS_COLORS = { Pending: "badge-Pending", "In Progress": "badge-Medium", Resolved: "badge-Resolved" };

const DEPT_CONTACTS = {
  Water:       { dept: "Water Department",                  phone: "1916",        email: "water@mkcorp.gov.in" },
  Electricity: { dept: "Electricity Department",            phone: "1912",        email: "electricity@mkcorp.gov.in" },
  Road:        { dept: "Road / Public Works Department",    phone: "1800-180-3333", email: "roads@mkcorp.gov.in" },
  Garbage:     { dept: "Sanitation / Garbage Department",   phone: "1969",        email: "sanitation@mkcorp.gov.in" },
  General:     { dept: "Municipal / Corporation Department",phone: "1800-200-0000", email: "helpdesk@mkcorp.gov.in" },
};

export default function TrackComplaint() {
  const [complaints, setComplaints] = useState([]);
  const [total, setTotal]           = useState(0);
  const [loading, setLoading]       = useState(false);
  const [filters, setFilters]       = useState({ category: "", priority: "", status: "" });

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    try {
      // Remove empty filter keys
      const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
      const res = await getPublicComplaints(params);
      setComplaints(res.complaints || []);
      setTotal(res.total || 0);
    } catch {
      setComplaints([]);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchComplaints(); }, [fetchComplaints]);

  const handleFilter = (e) =>
    setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  return (
    <div className="container">
      <div className="card">
        <div className="card-title">🔍 Track Complaints ({total} total)</div>

        {/* Filters */}
        <div className="form-row" style={{ marginBottom: "1rem" }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Category</label>
            <select name="category" value={filters.category} onChange={handleFilter}>
              <option value="">All Categories</option>
              {["Water", "Electricity", "Road", "Garbage", "General"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Priority</label>
            <select name="priority" value={filters.priority} onChange={handleFilter}>
              <option value="">All Priorities</option>
              {["High", "Medium", "Low"].map((p) => <option key={p}>{p}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Status</label>
            <select name="status" value={filters.status} onChange={handleFilter}>
              <option value="">All Statuses</option>
              {["Pending", "In Progress", "Resolved"].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: "2rem", color: "#718096" }}>
            <span className="spinner" style={{ borderTopColor: "#4299e1", borderColor: "#e2e8f0" }} />
            Loading complaints...
          </div>
        ) : complaints.length === 0 ? (
          <div className="alert alert-info">No complaints found. Submit one first!</div>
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
                  <th>Status</th>
                  <th>Dept. Contact</th>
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
                    <td style={{ maxWidth: 220 }}>
                      <span title={c.complaint_text}>
                        {c.complaint_text.length > 60
                          ? c.complaint_text.slice(0, 60) + "…"
                          : c.complaint_text}
                      </span>
                    </td>
                    <td><span className={`badge badge-${c.category}`}>{c.category}</span></td>
                    <td><span className={`badge badge-${c.priority}`}>{c.priority}</span></td>
                    <td>{c.resolution_days}d</td>
                    <td>
                      <span className={`badge ${STATUS_COLORS[c.status] || ""}`}>{c.status}</span>
                    </td>
                    <td style={{ whiteSpace: "nowrap", fontSize: "0.82rem" }}>
                      {(() => {
                        const info = DEPT_CONTACTS[c.category] || DEPT_CONTACTS.General;
                        return (
                          <div>
                            <div style={{ fontWeight: 600, color: "#2b6cb0", marginBottom: 2 }}>{info.dept}</div>
                            <div>📞 <a href={`tel:${info.phone}`} style={{ color: "#2d3748", textDecoration: "none" }}>{info.phone}</a></div>
                            <div>✉️ <a href={`mailto:${info.email}`} style={{ color: "#4299e1", fontSize: "0.78rem" }}>{info.email}</a></div>
                          </div>
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
