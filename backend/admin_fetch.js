// admin_fetch.js
// Log in as admin (default admin/password) and fetch complaints via API
require('dotenv').config();
const axios = require('axios');

const BASE = process.env.BACKEND_URL || 'http://localhost:5000';

async function main(){
  try{
    const login = await axios.post(`${BASE}/api/admin/login`, { username: 'admin', password: 'password' });
    const token = login.data.token;
    console.log('Token:', token.slice(0,20) + '...');
    const res = await axios.get(`${BASE}/api/complaints`, { headers: { Authorization: `Bearer ${token}` } });
    console.log('Complaints (count):', res.data.total || res.data.complaints.length);
    console.log(res.data.complaints.map(c=>({ id: c._id, text: c.complaint_text, priority: c.priority })));
  }catch(e){
    console.error('Error:', e.response ? e.response.data : e.message);
  }
}

main();
