// list_complaints.js
// Prints recent complaints from MongoDB
require('dotenv').config();
const mongoose = require('mongoose');
const Complaint = require('./models/Complaint');

const MONGO = process.env.MONGO_URI || 'mongodb://localhost:27017/complaint_portal';

async function main(){
  await mongoose.connect(MONGO);
  const docs = await Complaint.find().sort({ createdAt: -1 }).limit(10).lean();
  console.log('Recent complaints:', docs.length);
  docs.forEach(d=>{
    console.log('---');
    console.log(d._id, d.name, d.priority, d.category, d.createdAt);
    console.log(d.complaint_text);
  });
  await mongoose.disconnect();
}

main().catch(e=>{ console.error(e); process.exit(1); });
