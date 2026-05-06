// server.js  –  Node.js / Express Backend
// Connects to MongoDB and serves complaint APIs

require("dotenv").config();
const express    = require("express");
const mongoose   = require("mongoose");
const cors       = require("cors");
const morgan     = require("morgan");
const path       = require("path");

const complaintRoutes = require("./routes/complaints");
const adminRoutes = require("./routes/admin");
const previewRoutes = require("./routes/preview");

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));  // request logging

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/api/complaints", complaintRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/preview", previewRoutes);

// Serve uploaded media files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check
app.get("/api/health", (req, res) => res.json({ status: "ok", service: "Node API" }));

// ── MongoDB Connection ────────────────────────────────────────────────────────
mongoose
  .connect(process.env.MONGO_URI || "mongodb://localhost:27017/complaint_portal")
  .then(() => {
    console.log("✅ MongoDB connected");
    app.listen(PORT, () => console.log(`✅ Node server running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error("❌ MongoDB connection failed:", err.message);
    process.exit(1);
  });
