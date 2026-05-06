// src/services/api.js
// Centralized API calls for Node backend and ML Flask API

import axios from "axios";

const NODE_API = "http://localhost:5000/api";
const ML_API   = "http://localhost:5001/api";

// ── Complaints (Node backend) ─────────────────────────────────────────────────
export const submitComplaint = (data) => {
  // If caller passed a FormData (for file uploads), send as multipart/form-data
  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    return axios.post(`${NODE_API}/complaints`, data, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
  }
  return axios.post(`${NODE_API}/complaints`, data).then((r) => r.data);
}


// ── ML Analytics (Flask API) ──────────────────────────────────────────────────
export const getMLAnalytics = () =>
  axios.get(`${ML_API}/analytics`).then((r) => r.data);

export const getModelMetrics = () =>
  axios.get(`${ML_API}/model_metrics`).then((r) => r.data);

// ── Admin authentication ───────────────────────────────────────────────────
export const adminLogin = (creds) =>
  axios.post(`${NODE_API}/admin/login`, creds).then((r) => r.data);

export const adminChangePassword = (payload) =>
  axios.post(`${NODE_API}/admin/change-password`, payload, { headers: authHeaders() }).then((r) => r.data);

function authHeaders() {
  const token = localStorage.getItem('admin_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Wrap protected Node API calls to include auth header when present
export const getComplaints = (params = {}) =>
  axios.get(`${NODE_API}/complaints`, { params, headers: authHeaders() }).then((r) => r.data);

// Public complaints (for TrackComplaint page)
export const getPublicComplaints = (params = {}) =>
  axios.get(`${NODE_API}/complaints/public`, { params }).then((r) => r.data);

export const getComplaintById = (id) =>
  axios.get(`${NODE_API}/complaints/${id}`, { headers: authHeaders() }).then((r) => r.data);

export const updateStatus = (id, status) =>
  axios.patch(`${NODE_API}/complaints/${id}/status`, { status }, { headers: authHeaders() }).then((r) => r.data);

export const getStats = () =>
  axios.get(`${NODE_API}/complaints/stats/summary`, { headers: authHeaders() }).then((r) => r.data);
