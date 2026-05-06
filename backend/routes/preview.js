const express = require('express');
const axios = require('axios');

const router = express.Router();

const ML_API = process.env.ML_API_URL || 'http://localhost:5001';

// POST /api/preview/priority
router.post('/priority', async (req, res) => {
  const { text, complaint_text } = req.body || {};
  const payloadText = (text || complaint_text || '').trim();
  if (!payloadText) return res.status(400).json({ error: 'text (or complaint_text) is required' });

  try {
    // Call ML API analyze endpoint which applies rule-based override as needed
    const resp = await axios.post(`${ML_API}/api/predict`, { complaint_text: payloadText }, { timeout: 5000 });
    if (resp && resp.data && resp.data.success && resp.data.result) {
      const r = resp.data.result;
      const source = (r && (r.priority_source || r.prioritySource)) ? (r.priority_source || r.prioritySource) : 'model';
      return res.json({ success: true, priority: r.priority, priority_confidence: r.priority_confidence, priority_source: source, detail: r });
    }
    return res.status(502).json({ error: 'ML API did not return a valid result', raw: resp.data });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
