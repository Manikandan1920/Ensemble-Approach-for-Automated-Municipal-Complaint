// src/pages/SubmitComplaint.js
// Complaint form — calls Node backend which internally calls ML API

import { useState } from "react";
import { submitComplaint } from "../services/api";
import PredictionResult from "../components/PredictionResult";

const initialForm = { name: "", email: "", phone: "", location: "", complaint_text: "", priority: "" };

export default function SubmitComplaint() {
  const [form, setForm]           = useState(initialForm);
  const [loading, setLoading]     = useState(false);
  const [prediction, setPrediction] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError]         = useState("");
  const [audioFile, setAudioFile] = useState(null);
  const [videoFile, setVideoFile] = useState(null);
  const [uploadedMedia, setUploadedMedia] = useState({ audio_url: null, video_url: null });

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleFileChange = (e) => {
    const { name, files } = e.target;
    if (!files || files.length === 0) return;
    if (name === 'audio') setAudioFile(files[0]);
    if (name === 'video') setVideoFile(files[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setPrediction(null);

    try {
      let payload = form;
      // If any file present, construct FormData
      if (audioFile || videoFile) {
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => fd.append(k, v));
        if (audioFile) fd.append('audio', audioFile);
        if (videoFile) fd.append('video', videoFile);
        payload = fd;
      }

      const res = await submitComplaint(payload);
      setPrediction(res.ml_predictions);
      setSubmitted(true);
      setForm(initialForm);
      setAudioFile(null);
      setVideoFile(null);
      setUploadedMedia({ audio_url: res.complaint?.audio_url || null, video_url: res.complaint?.video_url || null });
    } catch (err) {
      setError(err.response?.data?.error || "Failed to submit. Make sure the backend is running.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 720 }}>
      <div className="card">
        <div className="card-title">📝 Submit a New Complaint</div>

        {submitted && (
          <div className="alert alert-success">
            ✅ Complaint submitted successfully! AI predictions are shown below.
          </div>
        )}
        {uploadedMedia.audio_url || uploadedMedia.video_url ? (
          <div style={{ marginBottom: '1rem' }}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Uploaded media</div>
            {uploadedMedia.audio_url && (
              <div style={{ marginBottom: 8 }}>
                <audio controls src={`http://localhost:5000${uploadedMedia.audio_url}`} />
                <div><a href={`http://localhost:5000${uploadedMedia.audio_url}`} target="_blank" rel="noreferrer">Open audio file</a></div>
              </div>
            )}
            {uploadedMedia.video_url && (
              <div style={{ marginBottom: 8 }}>
                <video controls style={{ maxWidth: '100%' }} src={`http://localhost:5000${uploadedMedia.video_url}`} />
                <div><a href={`http://localhost:5000${uploadedMedia.video_url}`} target="_blank" rel="noreferrer">Open video file</a></div>
              </div>
            )}
          </div>
        ) : null}
        {error && <div className="alert alert-error">❌ {error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label>Full Name *</label>
              <input name="name" value={form.name} onChange={handleChange}
                placeholder="Your full name" required />
            </div>
            <div className="form-group">
              <label>Email *</label>
              <input name="email" type="email" value={form.email} onChange={handleChange}
                placeholder="your@email.com" required />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Phone</label>
              <input name="phone" value={form.phone} onChange={handleChange}
                placeholder="Optional" />
            </div>
            <div className="form-group">
              <label>Location / Area *</label>
              <input name="location" value={form.location} onChange={handleChange}
                placeholder="e.g. Sector 12, MK Nagar" required />
            </div>
          </div>

          <div className="form-group">
            <label>Complaint Description *</label>
            <textarea
              name="complaint_text"
              value={form.complaint_text}
              onChange={handleChange}
              placeholder="Describe your complaint in detail. e.g. 'No water supply in Sector 12 for 3 days...'"
              required
              minLength={5}
            />
            <small style={{ color: "#a0aec0", fontSize: "0.78rem" }}>
              Minimum 20 characters. Be specific for better AI predictions.
            </small>
          </div>

          <div className="form-group">
            <label>Priority (optional)</label>
            <select name="priority" value={form.priority} onChange={handleChange}>
              <option value="">Auto (recommended)</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
            <small style={{ color: "#a0aec0", fontSize: "0.78rem" }}>
              Choose a priority to override AI prediction (optional).
            </small>
          </div>

          <div className="form-group">
            <label>Attach Audio (optional)</label>
            <input type="file" name="audio" accept="audio/*" onChange={handleFileChange} />
            <small style={{ color: "#a0aec0", fontSize: "0.78rem" }}>Attach a short audio recording (voice note).</small>
          </div>

          <div className="form-group">
            <label>Attach Video (optional)</label>
            <input type="file" name="video" accept="video/*" onChange={handleFileChange} />
            <small style={{ color: "#a0aec0", fontSize: "0.78rem" }}>Attach a short video (max 30s recommended).</small>
          </div>

          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? <><span className="spinner" />Analyzing with AI...</> : "🚀 Submit & Get AI Predictions"}
          </button>
        </form>

        {/* Show ML predictions after submission */}
        <PredictionResult result={prediction} />
      </div>
    </div>
  );
}
