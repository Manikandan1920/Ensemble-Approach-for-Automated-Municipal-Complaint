// backfill_ml.js
// Connects to MongoDB, fetches complaints, calls ML API for each complaint_text,
// and updates the complaint document with ML predictions.

require('dotenv').config();
const mongoose = require('mongoose');
const axios = require('axios');
const Complaint = require('./models/Complaint');

const MONGO = process.env.MONGO_URI || 'mongodb://localhost:27017/complaint_portal';
const ML_API = process.env.ML_API_URL || 'http://localhost:5001';

async function main() {
  await mongoose.connect(MONGO, { useNewUrlParser: true, useUnifiedTopology: true });
  console.log('Connected to MongoDB for backfill');

  const cursor = Complaint.find().cursor();
  let count = 0;
  for (let doc = await cursor.next(); doc != null; doc = await cursor.next()) {
    try {
      const text = doc.complaint_text || '';
      if (!text) continue;

      const res = await axios.post(`${ML_API}/api/predict`, { complaint_text: text }, { timeout: 10000 });
      if (res.data && res.data.result) {
        const r = res.data.result;
        // Map fields to complaint doc
        doc.category = r.category || doc.category || 'General';
        doc.priority = r.priority || doc.priority || 'Medium';
        doc.resolution_days = r.resolution_days || doc.resolution_days || 7;
        doc.is_duplicate = r.is_duplicate || false;
        doc.similar_complaint_id = r.similar_complaint_id || null;
        doc.similarity_score = r.similarity_score || 0;
        doc.category_confidence = r.category_confidence || {};
        doc.priority_confidence = r.priority_confidence || {};
        doc.department = r.department || doc.department;
        doc.department_confidence = r.department_confidence || {};

        await doc.save();
        count += 1;
      }
    } catch (err) {
      console.warn('Skipping doc', doc._id, err.message);
    }
  }

  console.log(`Backfill complete. Updated ${count} documents.`);
  await mongoose.disconnect();
}

main().catch(err => { console.error(err); process.exit(1); });
