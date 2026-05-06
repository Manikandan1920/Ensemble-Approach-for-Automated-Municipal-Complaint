"""
app.py  –  Flask ML API Server
Endpoints:
  POST /api/predict          → Run all 4 ML models on complaint text
  GET  /api/analytics        → Return chart data for admin dashboard
  GET  /api/health           → Health check
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import pandas as pd
import os
from sklearn.metrics import accuracy_score, classification_report
import joblib

app = Flask(__name__)
CORS(app)  # Allow React frontend to call this API

DATA_PATH = os.path.join(os.path.dirname(__file__), "complaints.csv")


# ── Lazy import predict (models load on first request) ────────────────────────
def get_predictor():
    from predict import analyze_complaint
    return analyze_complaint


def get_best_predictor():
    from predict import best_single_model_output
    return best_single_model_output
# ── POST /api/predict ─────────────────────────────────────────────────────────
@app.route("/api/predict", methods=["POST"])
def predict():
    data = request.get_json()
    text = (data or {}).get("complaint_text", "").strip()

    if not text:
        return jsonify({"error": "complaint_text is required"}), 400

    try:
        analyze = get_predictor()
        result  = analyze(text)
        return jsonify({"success": True, "result": result})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/predict/best", methods=["POST"])
def predict_best():
    data = request.get_json()
    text = (data or {}).get("complaint_text", "").strip()

    if not text:
        return jsonify({"error": "complaint_text is required"}), 400

    try:
        best = get_best_predictor()
        result = best(text)
        return jsonify({"success": True, "result": result})
    except Exception as e:
        return jsonify({"error": str(e)}), 500
# ── GET /api/analytics ────────────────────────────────────────────────────────
@app.route("/api/analytics", methods=["GET"])
def analytics():
    """Returns aggregated stats from the dataset for dashboard charts."""
    try:
        df = pd.read_csv(DATA_PATH)

        # Category distribution
        category_counts = df["category"].value_counts().to_dict()

        # Priority distribution
        priority_counts = df["priority"].value_counts().to_dict()

        # Status distribution
        status_counts = df["status"].value_counts().to_dict()

        # Avg resolution days per category
        avg_resolution = (
            df.groupby("category")["resolution_days"].mean().round(1).to_dict()
        )

        # Monthly complaint volume
        df["month"] = pd.to_datetime(df["date"]).dt.strftime("%Y-%m")
        monthly = df.groupby("month").size().to_dict()

        # Avg resolution days per priority
        priority_resolution = (
            df.groupby("priority")["resolution_days"].mean().round(1).to_dict()
        )

        return jsonify({
            "success": True,
            "analytics": {
                "category_distribution": category_counts,
                "priority_distribution": priority_counts,
                "status_distribution": status_counts,
                "avg_resolution_by_category": avg_resolution,
                "monthly_volume": monthly,
                "avg_resolution_by_priority": priority_resolution,
                "total_complaints": len(df),
            },
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ── GET /api/model_metrics ──────────────────────────────────────────────────
@app.route("/api/model_metrics", methods=["GET"])
def model_metrics():
    """Compute and return simple accuracy metrics for saved models using the dataset."""
    try:
        df = pd.read_csv(DATA_PATH)

        results = {}

        # Category Decision Tree
        try:
            cat_tfidf = joblib.load(os.path.join(os.path.dirname(__file__), "saved_models", "category_tfidf.pkl"))
            cat_model = joblib.load(os.path.join(os.path.dirname(__file__), "saved_models", "category_model.pkl"))
            X_cat = cat_tfidf.transform(df["complaint_text"]).astype("object")
            y_cat = df["category"]
            preds = cat_model.predict(cat_tfidf.transform(df["complaint_text"]))
            acc = float(accuracy_score(y_cat, preds))
            # classification report as dict
            try:
                crep = classification_report(y_cat, preds, output_dict=True)
                # round numeric values
                crep_rounded = {}
                for k, v in crep.items():
                    if isinstance(v, dict):
                        crep_rounded[k] = {kk: (round(float(vv), 3) if isinstance(vv, (int, float)) else vv) for kk, vv in v.items()}
                    else:
                        crep_rounded[k] = v
            except Exception:
                crep_rounded = None
            results["category_decision_tree"] = {"accuracy": round(acc, 3), "classification": crep_rounded}
        except Exception as e:
            results["category_decision_tree"] = {"error": str(e)}

        # Category MLP
        try:
            mlp_tfidf = joblib.load(os.path.join(os.path.dirname(__file__), "saved_models", "mlp_tfidf.pkl"))
            mlp_model = joblib.load(os.path.join(os.path.dirname(__file__), "saved_models", "mlp_model.pkl"))
            X_mlp = mlp_tfidf.transform(df["complaint_text"]).toarray()
            y_cat = df["category"]
            preds = mlp_model.predict(X_mlp)
            acc = float(accuracy_score(y_cat, preds))
            try:
                crep = classification_report(y_cat, preds, output_dict=True)
                crep_rounded = {}
                for k, v in crep.items():
                    if isinstance(v, dict):
                        crep_rounded[k] = {kk: (round(float(vv), 3) if isinstance(vv, (int, float)) else vv) for kk, vv in v.items()}
                    else:
                        crep_rounded[k] = v
            except Exception:
                crep_rounded = None
            results["category_mlp"] = {"accuracy": round(acc, 3), "classification": crep_rounded}
        except Exception as e:
            results["category_mlp"] = {"error": str(e)}

        # Priority model (best of NB/LR/RF/ensemble)
        try:
            prio_tfidf = joblib.load(os.path.join(os.path.dirname(__file__), "saved_models", "priority_tfidf.pkl"))
            prio_model = joblib.load(os.path.join(os.path.dirname(__file__), "saved_models", "priority_model.pkl"))
            le_prio    = joblib.load(os.path.join(os.path.dirname(__file__), "saved_models", "priority_label_encoder.pkl"))
            X_prio = prio_tfidf.transform(df["complaint_text"])
            y_prio_enc = le_prio.transform(df["priority"])
            preds_enc  = prio_model.predict(X_prio)
            acc = float(accuracy_score(y_prio_enc, preds_enc))
            preds_labels = le_prio.inverse_transform(preds_enc)
            crep = classification_report(df["priority"], preds_labels, output_dict=True)
            crep_rounded = {k: ({kk: round(float(vv), 3) if isinstance(vv, (int, float)) else vv for kk, vv in v.items()} if isinstance(v, dict) else v) for k, v in crep.items()}
            results["priority_nb"] = {"accuracy": round(acc, 3), "classification": crep_rounded}
        except Exception as e:
            results["priority_nb"] = {"error": str(e)}

        # Category SVM
        try:
            svm_tfidf = joblib.load(os.path.join(os.path.dirname(__file__), "saved_models", "svm_tfidf.pkl"))
            svm_model = joblib.load(os.path.join(os.path.dirname(__file__), "saved_models", "svm_model.pkl"))
            X_svm = svm_tfidf.transform(df["complaint_text"])
            y_cat = df["category"]
            preds = svm_model.predict(X_svm)
            acc = float(accuracy_score(y_cat, preds))
            crep = classification_report(y_cat, preds, output_dict=True)
            crep_rounded = {k: ({kk: round(float(vv), 3) if isinstance(vv, (int, float)) else vv for kk, vv in v.items()} if isinstance(v, dict) else v) for k, v in crep.items()}
            results["category_svm"] = {"accuracy": round(acc, 3), "classification": crep_rounded}
        except Exception as e:
            results["category_svm"] = {"error": str(e)}

        return jsonify({"success": True, "metrics": results})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ── GET /api/health ───────────────────────────────────────────────────────────
@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "ML API"})


if __name__ == "__main__":
    # Auto-train models if not present
    model_path = os.path.join(os.path.dirname(__file__), "saved_models", "category_model.pkl")
    if not os.path.exists(model_path):
        print("Models not found. Training now...")
        os.chdir(os.path.dirname(__file__))
        from dataset import generate_dataset
        df = generate_dataset(500)
        df.to_csv(DATA_PATH, index=False)
        from train_models import (
            train_category_classifier,
            train_priority_classifier,
            train_resolution_predictor,
            train_duplicate_detector,
        )
        train_category_classifier(df)
        train_priority_classifier(df)
        train_resolution_predictor(df)
        train_duplicate_detector(df)
        print("✅ Models trained and ready.")

    app.run(port=5001, debug=True)
