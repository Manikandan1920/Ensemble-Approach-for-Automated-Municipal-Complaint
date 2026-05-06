// src/pages/Home.js
import { Link } from "react-router-dom";

const features = [
  { icon: "🏷️", title: "Auto Category Detection",   desc: "Logistic Regression classifies your complaint into Water, Road, Electricity, Garbage, or General." },
  { icon: "🚨", title: "Priority Assignment",        desc: "Random Forest model assigns High / Medium / Low priority based on complaint keywords." },
  { icon: "📅", title: "Resolution Time Prediction", desc: "Linear Regression predicts how many days it will take to resolve your complaint." },
  { icon: "🔍", title: "Duplicate Detection",        desc: "TF-IDF + Cosine Similarity checks if a similar complaint has already been filed." },
];

export default function Home() {
  return (
    <>
      <div className="hero">
        <h1>🏛️ AI-Based Community Complaint Portal</h1>
        <p>Submit your civic complaints and let AI automatically categorize, prioritize, and predict resolution time.</p>
        <div style={{ marginTop: "1.5rem", display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap" }}>
          <Link to="/submit" className="btn btn-primary" style={{ width: "auto", background: "white", color: "#2b6cb0" }}>
            📝 Submit a Complaint
          </Link>
          <Link to="/admin" className="btn btn-primary" style={{ width: "auto", background: "rgba(255,255,255,0.15)", color: "white", border: "1.5px solid rgba(255,255,255,0.4)" }}>
            📊 Admin Dashboard
          </Link>
        </div>
      </div>

      <div className="container">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "1rem" }}>
          {features.map((f) => (
            <div className="card" key={f.title} style={{ textAlign: "center" }}>
              <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>{f.icon}</div>
              <div style={{ fontWeight: 700, fontSize: "1rem", color: "#1a365d", marginBottom: "0.5rem" }}>{f.title}</div>
              <div style={{ fontSize: "0.88rem", color: "#718096", lineHeight: 1.6 }}>{f.desc}</div>
            </div>
          ))}
        </div>

        <div className="card" style={{ marginTop: "1.5rem", background: "linear-gradient(135deg,#ebf8ff,#e6fffa)" }}>
          <div className="card-title">🛠️ Tech Stack</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
            {["React.js", "Node.js + Express", "Flask (ML API)", "MongoDB", "Scikit-learn", "Pandas", "TF-IDF", "Random Forest", "Logistic Regression", "Linear Regression", "Recharts"].map((t) => (
              <span key={t} style={{ background: "white", border: "1px solid #bee3f8", borderRadius: "20px", padding: "0.3rem 0.8rem", fontSize: "0.82rem", fontWeight: 600, color: "#2b6cb0" }}>
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
