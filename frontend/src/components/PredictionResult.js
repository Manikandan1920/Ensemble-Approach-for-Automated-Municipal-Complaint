// src/components/PredictionResult.js
// Displays the 4 ML model predictions after complaint submission

export default function PredictionResult({ result }) {
  if (!result) return null;

  const priorityColor = { High: "#c53030", Medium: "#b7791f", Low: "#276749" };

  return (
    <div className="prediction-box">
      <h3>🤖 AI Prediction Results</h3>

      <div className="prediction-grid">
        {/* Category */}
        <div className="prediction-item">
          <div className="label">Category</div>
          <div className="value">
            <span className={`badge badge-${result.category}`}>{result.category}</span>
          </div>
        </div>

        {/* Priority */}
        <div className="prediction-item">
          <div className="label">Priority</div>
          <div className="value" style={{ color: priorityColor[result.priority] }}>
            {result.priority}
          </div>
        </div>

        {/* Resolution Days */}
        <div className="prediction-item">
          <div className="label">Est. Resolution</div>
          <div className="value">{result.resolution_days} days</div>
        </div>

        {/* Duplicate */}
        <div className="prediction-item">
          <div className="label">Duplicate</div>
          <div className="value" style={{ color: result.is_duplicate ? "#c53030" : "#276749" }}>
            {result.is_duplicate ? "⚠ Yes" : "✓ No"}
          </div>
        </div>
      </div>

      {/* Duplicate warning */}
      {result.is_duplicate && (
        <div className="duplicate-warning">
          ⚠️ <strong>Similar complaint detected!</strong> (Similarity:{" "}
          {(result.similarity_score * 100).toFixed(0)}%) — ID:{" "}
          <strong>{result.similar_complaint_id}</strong>
          <br />
          <small>"{result.similar_complaint_text}"</small>
        </div>
      )}

      {/* Confidence bars for category */}
      {result.confidence && (
        <div style={{ marginTop: "1rem" }}>
          <div style={{ fontSize: "0.8rem", color: "#718096", fontWeight: 600, marginBottom: "0.5rem" }}>
            CATEGORY CONFIDENCE
          </div>
          {Object.entries(result.confidence)
            .sort((a, b) => b[1] - a[1])
            .map(([cat, score]) => (
              <div key={cat} style={{ marginBottom: "0.4rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", marginBottom: "2px" }}>
                  <span>{cat}</span>
                  <span>{(score * 100).toFixed(1)}%</span>
                </div>
                <div style={{ background: "#e2e8f0", borderRadius: "4px", height: "6px" }}>
                  <div
                    style={{
                      width: `${score * 100}%`,
                      background: "linear-gradient(90deg, #4299e1, #2b6cb0)",
                      height: "100%",
                      borderRadius: "4px",
                      transition: "width 0.5s ease",
                    }}
                  />
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
