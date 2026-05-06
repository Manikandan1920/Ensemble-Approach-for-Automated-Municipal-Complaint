"""
predict.py
Loads saved models and exposes prediction functions used by the Flask API.
"""

import os
import joblib
import numpy as np
import pandas as pd
from sklearn.metrics.pairwise import cosine_similarity
from scipy.sparse import hstack, csr_matrix

MODEL_DIR = os.path.join(os.path.dirname(__file__), "saved_models")

# Weights for models when choosing the best category prediction in ensemble.
# Increase SVM slightly to prefer its prediction when confidences are similar.
MODEL_WEIGHTS = {
    "decision_tree": 1.0,
    "mlp": 1.25,   # prefer MLP slightly more
    "svm": 1.05,
}

# ── Lazy-load models once ─────────────────────────────────────────────────────
_cache = {}

def _load(name):
    if name not in _cache:
        _cache[name] = joblib.load(os.path.join(MODEL_DIR, name))
    return _cache[name]


# ── Exact priority keywords from specification ────────────────────────────────
# HIGH > MEDIUM > LOW precedence — checked in order
HIGH_KEYWORDS = [
    "fire", "spark", "sparking", "electric shock", "exposed wire",
    "gas leak", "gas leakage", "explosion", "short circuit",
    "danger", "dangerous", "accident", "flooding", "burst pipe",
    "sewage overflow", "open manhole", "collapsed road", "severe damage",
    "emergency", "live wire", "toxic smell",
]

MEDIUM_KEYWORDS = [
    "not working", "no water", "low pressure", "power cut", "streetlight off",
    "pothole", "garbage not collected", "drainage issue", "leakage",
    "delay", "broken", "repair needed", "maintenance required",
    "slow service", "issue", "problem",
]

LOW_KEYWORDS = [
    "request", "suggestion", "improvement", "new connection", "install",
    "upgrade", "cleaning request", "complaint about noise", "minor damage",
    "inquiry", "feedback", "information", "replace", "repaint",
]


def rule_based_priority(text: str):
    """Return priority string and list of matched keywords if any rule matches.
    Rules are applied with HIGH > MEDIUM > LOW precedence.
    """
    t = text.lower()
    matched = []
    for kw in HIGH_KEYWORDS:
        if kw in t:
            matched.append(kw)
    if matched:
        return "High", matched

    matched = []
    for kw in MEDIUM_KEYWORDS:
        if kw in t:
            matched.append(kw)
    if matched:
        return "Medium", matched

    matched = []
    for kw in LOW_KEYWORDS:
        if kw in t:
            matched.append(kw)
    if matched:
        return "Low", matched

    return None, []


# Department keyword rules (user-provided mapping)
DEPARTMENT_KEYWORDS = {
    "Water Department": [
        "no water", "no water supply", "water supply not", "water leakage", "low water pressure", "dirty water", "contaminated water", "broken water", "water overflow",
    ],
    "Electricity Department": [
        "power cut", "no electricity", "electric pole", "street light", "exposed electric", "exposed wires", "transformer", "voltage fluctuation", "power outage",
    ],
    "Road / Public Works Department": [
        "pothole", "potholes", "road damage", "road collapsed", "road not constructed", "water stagnation on road", "broken footpath", "traffic signal not working",
    ],
    "Sanitation / Garbage Department": [
        "garbage not collected", "overflowing dustbins", "street not cleaned", "dead animals", "waste dumping", "garbage", "dustbin",
    ],
    "Drainage / Sewer Department": [
        "drainage blockage", "sewage overflow", "bad smell from drains", "open drainage", "open drainage issue", "drainage",
    ],
    "Gas Department": [
        "gas leak", "gas leakage", "pipeline damage", "gas supply",
    ],
    "Police Department": [
        "noise complaint", "noise complaints", "illegal activities", "public disturbance", "traffic violation",
    ],
    "Municipal / Corporation Department": [
        "park", "park maintenance", "tree fallen", "stray animals", "encroachment",
    ],
    "Health Department": [
        "mosquito", "waterborne", "unhygienic", "public toilet", "disease", "unhygienic conditions",
    ],
    "Transport Department": [
        "bus delay", "poor bus", "overcrowding", "driver misconduct", "bus",
    ],
}


def classify_department(text: str):
    """Return department name and matched keywords if any rule matches.
    If multiple departments match, return the one with most matches.
    """
    t = text.lower()
    matches = {}
    for dept, keywords in DEPARTMENT_KEYWORDS.items():
        matched = [kw for kw in keywords if kw in t]
        if matched:
            matches[dept] = matched

    if not matches:
        return None, {}

    # choose department with most matched keywords
    best = max(matches.items(), key=lambda kv: len(kv[1]))
    dept_name, matched_list = best[0], best[1]
    return dept_name, {"matched_keywords": matched_list}


# ── 1. Category Prediction ────────────────────────────────────────────────────
def predict_category(text: str) -> dict:
    """Returns predicted category and confidence scores."""
    # Single-model wrapper kept for backward-compatibility (Decision Tree)
    tfidf = _load("category_tfidf.pkl")
    model = _load("category_model.pkl")

    vec = tfidf.transform([text])
    label = model.predict(vec)[0]
    proba = model.predict_proba(vec)[0]
    scores = {cls: round(float(p), 3) for cls, p in zip(model.classes_, proba)}

    return {"category": label, "category_confidence": scores, "category_model": "decision_tree"}


def predict_category_ensemble(text: str) -> dict:
    """Run multiple category models (Decision Tree, MLP) and pick the prediction
    from the model that reports the highest confidence for its top class.
    Returns combined info: final category, per-model confidences, and chosen model.
    """
    results = {}

    # Decision Tree prediction
    try:
        dt_tfidf = _load("category_tfidf.pkl")
        dt_model = _load("category_model.pkl")
        vec_dt = dt_tfidf.transform([text])
        dt_proba = dt_model.predict_proba(vec_dt)[0]
        dt_scores = {cls: float(p) for cls, p in zip(dt_model.classes_, dt_proba)}
        dt_top_label = dt_model.classes_[int(dt_proba.argmax())]
        results["decision_tree"] = {"label": dt_top_label, "scores": dt_scores, "top_confidence": dt_proba.max()}
    except Exception:
        results["decision_tree"] = None

    # MLP prediction (if present)
    try:
        mlp_tfidf = _load("mlp_tfidf.pkl")
        mlp_model = _load("mlp_model.pkl")
        mlp_le    = _load("mlp_label_encoder.pkl")
        vec_mlp   = mlp_tfidf.transform([text]).toarray()
        mlp_pred_enc = mlp_model.predict(vec_mlp)
        mlp_proba    = mlp_model.predict_proba(vec_mlp)[0]
        mlp_classes  = mlp_le.inverse_transform(mlp_model.classes_)
        mlp_scores   = {cls: float(p) for cls, p in zip(mlp_classes, mlp_proba)}
        mlp_top_label = mlp_le.inverse_transform(mlp_pred_enc)[0]
        results["mlp"] = {"label": mlp_top_label, "scores": mlp_scores, "top_confidence": mlp_proba.max()}
    except Exception:
        results["mlp"] = None

    # SVM prediction (if present)
    try:
        svm_tfidf = _load("svm_tfidf.pkl")
        svm_model = _load("svm_model.pkl")
        vec_svm = svm_tfidf.transform([text])
        svm_proba = svm_model.predict_proba(vec_svm)[0]
        svm_scores = {cls: float(p) for cls, p in zip(svm_model.classes_, svm_proba)}
        svm_top_label = svm_model.classes_[int(svm_proba.argmax())]
        results["svm"] = {"label": svm_top_label, "scores": svm_scores, "top_confidence": svm_proba.max()}
    except Exception:
        results["svm"] = None

    # Choose the model with highest top_confidence
    best_model = None
    best_conf = -1.0
    final_label = None
    per_model_confidences = {}

    for m, r in results.items():
        if not r:
            continue
        per_model_confidences[m] = {k: round(v, 3) for k, v in r["scores"].items()}
        if r["top_confidence"] > best_conf:
            best_conf = r["top_confidence"]
            best_model = m
            final_label = r["label"]

    if best_model is None:
        # fallback: use single-model predictor
        single = predict_category(text)
        return {"category": single["category"], "category_confidence": single["category_confidence"], "category_model": single.get("category_model", "decision_tree"), "per_model_confidence": per_model_confidences}

    return {"category": final_label, "category_confidence": per_model_confidences, "category_model": best_model}


# ── 2. Priority Prediction ────────────────────────────────────────────────────
def predict_priority(text: str) -> dict:
    """Returns predicted priority (High / Medium / Low) with probabilities."""
    tfidf = _load("priority_tfidf.pkl")
    model = _load("priority_model.pkl")
    le    = _load("priority_label_encoder.pkl")

    vec        = tfidf.transform([text])
    pred_enc   = model.predict(vec)
    label      = le.inverse_transform(pred_enc)[0]
    proba      = model.predict_proba(vec)[0]
    # model.classes_ are encoded ints; decode them for readable keys
    class_labels = le.inverse_transform(model.classes_)
    scores = {cls: round(float(p), 3) for cls, p in zip(class_labels, proba)}

    return {"priority": label, "priority_confidence": scores}


# ── 3. Resolution Time Prediction ─────────────────────────────────────────────
def predict_resolution_days(text: str, priority: str) -> dict:
    """Returns predicted number of days to resolve the complaint."""
    tfidf = _load("resolution_tfidf.pkl")
    model = _load("resolution_model.pkl")
    le    = _load("priority_encoder.pkl")

    X_text     = tfidf.transform([text])
    prio_enc   = le.transform([priority]).reshape(-1, 1)
    X          = hstack([X_text, csr_matrix(prio_enc)])

    days = max(1, round(float(model.predict(X)[0])))
    return {"resolution_days": days}


# ── 4. Duplicate Detection ────────────────────────────────────────────────────
def check_duplicate(text: str, threshold: float = 0.75) -> dict:
    """
    Checks if a similar complaint already exists in the corpus.
    Returns the most similar complaint if similarity >= threshold.
    """
    tfidf         = _load("duplicate_tfidf.pkl")
    corpus_matrix = _load("corpus_matrix.pkl")
    corpus_df     = pd.read_csv(os.path.join(MODEL_DIR, "corpus_texts.csv"))

    vec        = tfidf.transform([text])
    sims       = cosine_similarity(vec, corpus_matrix).flatten()
    best_idx   = int(np.argmax(sims))
    best_score = float(sims[best_idx])

    if best_score >= threshold:
        return {
            "is_duplicate": True,
            "similarity_score": round(best_score, 3),
            "similar_complaint_id": corpus_df.iloc[best_idx]["complaint_id"],
            "similar_complaint_text": corpus_df.iloc[best_idx]["complaint_text"],
        }
    return {"is_duplicate": False, "similarity_score": round(best_score, 3)}


# ── Combined prediction (single call for API) ─────────────────────────────────
def analyze_complaint(text: str) -> dict:
    """Runs all 4 models and returns a combined result."""
    # use ensemble category predictor (chooses best model by confidence)
    try:
        category_result  = predict_category_ensemble(text)
    except Exception:
        category_result = predict_category(text)
    priority_result  = predict_priority(text)
    # allow rule-based override for safety-critical cases
    rule_prio, matched = rule_based_priority(text)

    # start with model prediction
    final_priority = priority_result.get("priority")
    priority_source = "model"
    priority_conf = priority_result.get("priority_confidence", {})

    if rule_prio:
        final_priority = rule_prio
        priority_source = "rule"
        priority_conf = {"rule_matched": matched}

    resolution_result = predict_resolution_days(text, final_priority)
    # Override resolution days based on priority mapping for deterministic SLA
    PRIORITY_TO_DAYS = {"High": 1, "Medium": 2, "Low": 7}
    if final_priority in PRIORITY_TO_DAYS:
        # enforce integer days and mark override
        resolution_result = {"resolution_days": PRIORITY_TO_DAYS[final_priority], "resolution_source": "priority_override"}
    duplicate_result = check_duplicate(text)

    # classify department from text; fallback to category->department mapping
    dept_name, dept_conf = classify_department(text)
    if not dept_name:
        # simple mapping from category to department
        cat = category_result.get("category", "General")
        CATEGORY_TO_DEPT = {
            "Water": "Water Department",
            "Electricity": "Electricity Department",
            "Road": "Road / Public Works Department",
            "Garbage": "Sanitation / Garbage Department",
            "General": "Municipal / Corporation Department",
        }
        dept_name = CATEGORY_TO_DEPT.get(cat, "Municipal / Corporation Department")
        dept_conf = {"inferred_from_category": cat}

    return {
        **category_result,
        "priority": final_priority,
        "priority_confidence": priority_conf,
        "priority_source": priority_source,
        "department": dept_name,
        "department_confidence": dept_conf,
        **resolution_result,
        **duplicate_result,
    }


def best_single_model_output(text: str) -> dict:
    """Run the suite of predictors (category ensemble, priority, resolution, duplicate)
    and pick a single 'best' output based on each component's primary confidence.

    Returns a dict with:
      - best_model: name of the selected model/type
      - best_confidence: confidence value (0-1)
      - result: the raw result from the winning predictor
      - candidates: confidences and summary from all predictors
    """
    candidates = {}

    # Category (ensemble) — get top confidence per model and apply model weights
    try:
        cat_res = predict_category_ensemble(text)
        per_model = cat_res.get("category_confidence", {}) or {}
        best_cat_score = 0.0
        best_cat_label = None
        best_cat_model = None
        # Aggregate per-class weighted scores across models (weighted voting)
        per_model_summary = {}
        agg_scores = {}
        for m, scores in per_model.items():
            if not scores:
                continue
            weight = float(MODEL_WEIGHTS.get(m, 1.0))
            # record model top label/conf for debugging
            top_label, top_conf = max(scores.items(), key=lambda kv: kv[1])
            per_model_summary[m] = {"label": top_label, "confidence": round(float(top_conf), 3), "weight": weight}
            for cls, conf in scores.items():
                agg_scores[cls] = agg_scores.get(cls, 0.0) + float(conf) * weight

        # pick label with highest aggregated score
        if agg_scores:
            best_cat_label = max(agg_scores.items(), key=lambda kv: kv[1])[0]
            best_cat_score = float(agg_scores[best_cat_label])
            # find which model(s) proposed that label (for trace)
            proposed_by = [m for m, s in per_model_summary.items() if s.get('label') == best_cat_label]
            best_cat_model = proposed_by[0] if proposed_by else None

        candidates['category'] = {
            "model": best_cat_model,
            "label": best_cat_label,
            "confidence": round(best_cat_score, 3) if best_cat_score is not None else 0.0,
            "raw": cat_res,
            "per_model": per_model_summary,
            "aggregated_scores": {k: round(v, 3) for k, v in agg_scores.items()},
        }
    except Exception:
        single = predict_category(text)
        top_conf = max(single.get("category_confidence", {}).values()) if single.get("category_confidence") else 0.0
        candidates['category'] = {"model": single.get("category_model"), "label": single.get("category"), "confidence": round(float(top_conf), 3), "raw": single}

    # Priority
    try:
        pr = predict_priority(text)
        pr_scores = pr.get("priority_confidence", {}) or {}
        pr_top_label, pr_top_conf = max(pr_scores.items(), key=lambda kv: kv[1])
        candidates['priority'] = {"model": "priority_model", "label": pr_top_label, "confidence": round(float(pr_top_conf), 3), "raw": pr}
    except Exception:
        candidates['priority'] = {"model": "priority_model", "label": None, "confidence": 0.0, "raw": {}}

    # Duplicate similarity (use similarity score as confidence)
    try:
        dup = check_duplicate(text)
        dup_conf = float(dup.get("similarity_score", 0.0))
        candidates['duplicate'] = {"model": "duplicate_cosine", "is_duplicate": dup.get("is_duplicate", False), "confidence": round(dup_conf, 3), "raw": dup}
    except Exception:
        candidates['duplicate'] = {"model": "duplicate_cosine", "is_duplicate": False, "confidence": 0.0, "raw": {}}

    # Resolution (convert days -> confidence in [0,1] via simple transform)
    try:
        # Use the predicted or rule-priority to compute resolution
        pr_label = candidates['priority'].get('label') or 'Medium'
        # priority->SLA override mapping
        PRIORITY_TO_DAYS = {"High": 1, "Medium": 2, "Low": 7}
        override_days = PRIORITY_TO_DAYS.get(pr_label)
        if override_days is not None:
            days = float(override_days)
            # treat priority override as high-confidence SLA mapping
            res_conf = 1.0
            raw = {"resolution_days": int(days), "resolution_source": "priority_override"}
            model_name = "priority_override"
        else:
            res = predict_resolution_days(text, pr_label)
            days = float(res.get('resolution_days', 1))
            # confidence decreases as predicted days increase; map to (0,1]
            res_conf = 1.0 / (1.0 + days)
            raw = res
            model_name = "resolution_regressor"
        candidates['resolution'] = {"model": model_name, "days": int(days), "confidence": round(res_conf, 3), "raw": raw}
    except Exception:
        candidates['resolution'] = {"model": "resolution_regressor", "days": None, "confidence": 0.0, "raw": {}}

    # Choose the candidate with highest confidence
    best_name = None
    best_conf = -1.0
    best_result = None
    for name, info in candidates.items():
        conf = float(info.get('confidence', 0.0))
        if conf > best_conf:
            best_conf = conf
            best_name = name
            best_result = info.get('raw', info)

    return {
        "best_model": best_name,
        "best_confidence": round(float(best_conf), 3),
        "result": best_result,
        "candidates": candidates,
    }
