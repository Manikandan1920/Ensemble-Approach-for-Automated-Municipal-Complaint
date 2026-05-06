// test_submit.js
// Submits a sample complaint to the backend POST /api/complaints to verify storage
require('dotenv').config();
const axios = require('axios');

const BACKEND = process.env.BACKEND_URL || 'http://localhost:5000';

async function submit() {
  try {
    const payload = {
      name: 'Test User',
      email: 'test@example.com',
      phone: '9999999999',
      location: 'Test Area',
      complaint_text: 'There is water leakage in pipes causing dangerous flooding',
    };
    const res = await axios.post(`${BACKEND}/api/complaints`, payload);
    console.log('Submission response:', res.data);
  } catch (err) {
    console.error('Submit failed:', err.response ? err.response.data : err.message);
  }
}

submit();
