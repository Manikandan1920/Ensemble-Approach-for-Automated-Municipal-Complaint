// models/Complaint.js
// MongoDB schema for a complaint document

const mongoose = require("mongoose");

const complaintSchema = new mongoose.Schema(
  {
    // User-submitted fields
    name:            { type: String, required: true, trim: true },
    email:           { type: String, required: true, trim: true },
    phone:           { type: String, trim: true },
    location:        { type: String, required: true, trim: true },
    complaint_text:  { type: String, required: true, trim: true },

    // ML-predicted fields (filled by backend after calling ML API)
    category:        { type: String, default: "General" },
    priority:        { type: String, enum: ["High", "Medium", "Low"], default: "Medium" },
    resolution_days: { type: Number, default: 7 },
    is_duplicate:    { type: Boolean, default: false },
    similar_complaint_id: { type: String, default: null },
    similarity_score:     { type: Number, default: 0 },

    // If the user manually selected a priority at submission time
    user_set_priority: { type: Boolean, default: false },

    // Confidence scores from ML models (stored as JSON strings)
    category_confidence: { type: Object, default: {} },
    priority_confidence: { type: Object, default: {} },
    // Department assigned (from ML rule or inferred)
    department: { type: String, default: "Municipal / Corporation Department" },
    department_confidence: { type: Object, default: {} },

    // Optional uploaded media attachments (URLs served from /uploads)
    audio_url: { type: String, default: null },
    video_url: { type: String, default: null },

    // Status tracking
    status: {
      type: String,
      enum: ["Pending", "In Progress", "Resolved"],
      default: "Pending",
    },
  },
  { timestamps: true }  // adds createdAt and updatedAt automatically
);

module.exports = mongoose.model("Complaint", complaintSchema);
