// routes/complaints.js
// All complaint-related API routes

const express  = require("express");
const axios    = require("axios");
const path     = require("path");
const fs       = require("fs");
const multer   = require("multer");
const Complaint = require("../models/Complaint");

const router = express.Router();
const ML_API = process.env.ML_API_URL || "http://localhost:5001";

// Admin auth middleware — lazy require to avoid circular deps
const adminRoutes = require('./admin');
const requireAdmin = adminRoutes.requireAdmin;

// ── POST /api/complaints  →  Submit a new complaint (supports optional audio/video uploads)
// Use multer to accept optional 'audio' and 'video' file fields
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, UPLOAD_DIR); },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const name = `${Date.now()}-${Math.round(Math.random()*1e6)}${ext}`;
    cb(null, name);
  }
});
const upload = multer({ storage });

router.post("/", upload.fields([{ name: 'audio', maxCount: 1 }, { name: 'video', maxCount: 1 }]), async (req, res) => {
  try {
    // form fields are in req.body; files are in req.files
    const { name, email, phone, location, complaint_text, priority: userPriority } = req.body;

    if (!name || !email || !location || !complaint_text) {
      return res.status(400).json({ error: "name, email, location, complaint_text are required" });
    }

    // Call ML API to get predictions (non-blocking; we'll allow user override)
    let mlResult = {};
    try {
      const mlResponse = await axios.post(`${ML_API}/api/predict`, { complaint_text });
      mlResult = mlResponse.data.result || {};
    } catch (mlErr) {
      console.warn("ML API unavailable, saving without predictions:", mlErr.message);
    }

    // If user provided a priority (Low/Medium/High), respect it as an override
    const allowed = ["High", "Medium", "Low"];
    const finalPriority = allowed.includes(userPriority) ? userPriority : (mlResult.priority || "Medium");
    const user_set_priority = allowed.includes(userPriority);
    if (user_set_priority) {
      mlResult.priority_confidence = { user_selected: 1.0 };
      mlResult.priority = userPriority;
    }

    // Attach uploaded file URLs if present
    const attachmentBase = '/uploads';
    const audioFile = req.files && req.files.audio && req.files.audio[0];
    const videoFile = req.files && req.files.video && req.files.video[0];

    const complaintData = {
      name, email, phone, location, complaint_text,
      category:             mlResult.category             || "General",
      priority:             finalPriority,
      resolution_days:      mlResult.resolution_days      || 7,
      is_duplicate:         mlResult.is_duplicate         || false,
      similar_complaint_id: mlResult.similar_complaint_id || null,
      similarity_score:     mlResult.similarity_score     || 0,
      category_confidence:  mlResult.category_confidence  || {},
      priority_confidence:  mlResult.priority_confidence  || {},
      department:           mlResult.department           || "Municipal / Corporation Department",
      department_confidence:mlResult.department_confidence|| {},
      user_set_priority:    user_set_priority,
    };

    if (audioFile) complaintData.audio_url = `${attachmentBase}/${audioFile.filename}`;
    if (videoFile) complaintData.video_url = `${attachmentBase}/${videoFile.filename}`;

    const complaint = await Complaint.create(complaintData);

    res.status(201).json({ success: true, complaint, ml_predictions: mlResult });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Public listing for tracking complaints (no auth)
router.get("/public", async (req, res) => {
  try {
    const { category, priority, status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (priority) filter.priority = priority;
    if (status)   filter.status   = status;

    const total      = await Complaint.countDocuments(filter);
    const complaints = await Complaint.find(filter)
      .select("createdAt name location complaint_text category priority resolution_days status")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({ success: true, total, page: Number(page), complaints });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/complaints  →  List all complaints (admin) ───────────────────────
router.get("/", requireAdmin, async (req, res) => {
  try {
    const { category, priority, status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (priority) filter.priority = priority;
    if (status)   filter.status   = status;

    const total      = await Complaint.countDocuments(filter);
    const complaints = await Complaint.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({ success: true, total, page: Number(page), complaints });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/complaints/:id  →  Single complaint ──────────────────────────────
router.get("/:id", requireAdmin, async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ error: "Not found" });
    res.json({ success: true, complaint });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── PATCH /api/complaints/:id/status  →  Update status (admin) ───────────────
router.patch("/:id/status", requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!["Pending", "In Progress", "Resolved"].includes(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }
    const complaint = await Complaint.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!complaint) return res.status(404).json({ error: "Not found" });
    res.json({ success: true, complaint });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/complaints/stats/summary  →  Dashboard stats ────────────────────
router.get("/stats/summary", requireAdmin, async (req, res) => {
  try {
    const [categoryStats, priorityStats, statusStats] = await Promise.all([
      Complaint.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]),
      Complaint.aggregate([{ $group: { _id: "$priority", count: { $sum: 1 } } }]),
      Complaint.aggregate([{ $group: { _id: "$status",   count: { $sum: 1 } } }]),
    ]);

    const total = await Complaint.countDocuments();

    res.json({
      success: true,
      total,
      by_category: Object.fromEntries(categoryStats.map(s => [s._id, s.count])),
      by_priority: Object.fromEntries(priorityStats.map(s => [s._id, s.count])),
      by_status:   Object.fromEntries(statusStats.map(s => [s._id, s.count])),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
