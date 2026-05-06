"""
train_models.py
Trains all ML models with tuned hyperparameters for best accuracy.
Uses exact priority keywords from specification.
"""

import os
import joblib
import pandas as pd
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.tree import DecisionTreeClassifier
from sklearn.neural_network import MLPClassifier
from sklearn.svm import SVC
from sklearn.naive_bayes import MultinomialNB
from sklearn.ensemble import RandomForestClassifier, VotingClassifier, GradientBoostingClassifier
from sklearn.linear_model import LogisticRegression, LinearRegression, Ridge
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.metrics import classification_report, accuracy_score, mean_absolute_error
from sklearn.preprocessing import LabelEncoder
from sklearn.pipeline import Pipeline
from scipy.sparse import hstack, csr_matrix

DATA_PATH = "complaints.csv"
MODEL_DIR = "saved_models"
os.makedirs(MODEL_DIR, exist_ok=True)

# ── Exact priority keywords from specification ────────────────────────────────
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


def load_data():
    if not os.path.exists(DATA_PATH):
        print("Dataset not found. Generating...")
        from dataset import generate_dataset
        df = generate_dataset(500)
        df.to_csv(DATA_PATH, index=False)
    return pd.read_csv(DATA_PATH)


# ── 1. Category Classifier — Decision Tree ────────────────────────────────────
def train_category_classifier(df):
    tfidf = TfidfVectorizer(
        max_features=5000,
        ngram_range=(1, 3),       # unigrams + bigrams + trigrams
        stop_words="english",
        sublinear_tf=True,        # log(tf) scaling reduces impact of very frequent words
        min_df=1,
    )
    X = tfidf.fit_transform(df["complaint_text"])
    y = df["category"]
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    model = DecisionTreeClassifier(
        max_depth=None,
        min_samples_split=2,
        min_samples_leaf=1,
        random_state=42,
    )
    model.fit(X_train, y_train)
    preds = model.predict(X_test)
    print("\nCategory Classifier (Decision Tree)")
    print(f"Accuracy: {accuracy_score(y_test, preds):.4f}")
    print(classification_report(y_test, preds))
    joblib.dump(tfidf, os.path.join(MODEL_DIR, "category_tfidf.pkl"))
    joblib.dump(model, os.path.join(MODEL_DIR, "category_model.pkl"))
    return tfidf, model


# ── 2. Priority Classifier — Best model selected automatically ────────────────
def train_priority_classifier(df):
    tfidf = TfidfVectorizer(
        max_features=5000,
        ngram_range=(1, 3),
        stop_words="english",
        sublinear_tf=True,
        min_df=1,
    )
    X = tfidf.fit_transform(df["complaint_text"].fillna(""))
    le = LabelEncoder()
    y = le.fit_transform(df["priority"].fillna("Medium"))

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    candidates = {
        "nb":  MultinomialNB(alpha=0.1),                                          # lower alpha = less smoothing = sharper predictions
        "lr":  LogisticRegression(C=10, max_iter=1000, random_state=42),          # C=10 = less regularization
        "rf":  RandomForestClassifier(n_estimators=300, max_depth=None,
                                      min_samples_leaf=1, random_state=42),
        "svm": SVC(kernel="linear", C=1.0, probability=True, random_state=42),
    }

    best_model, best_acc, best_name = None, -1, ""
    for name, m in candidates.items():
        m.fit(X_train, y_train)
        preds = m.predict(X_test)
        acc   = accuracy_score(y_test, preds)
        cv    = cross_val_score(m, X, y, cv=5, scoring="accuracy").mean()
        print(f"\nPriority ({name}) — test acc: {acc:.4f}  |  5-fold CV: {cv:.4f}")
        print(classification_report(y_test, preds, target_names=le.classes_))
        if acc > best_acc:
            best_acc, best_model, best_name = acc, m, name

    # Voting ensemble of all 4
    ensemble = VotingClassifier(
        estimators=[(n, m) for n, m in candidates.items()],
        voting="soft",            # soft voting uses probabilities — more accurate than hard
    )
    ensemble.fit(X_train, y_train)
    ens_preds = ensemble.predict(X_test)
    ens_acc   = accuracy_score(y_test, ens_preds)
    print(f"\nPriority (soft voting ensemble) — test acc: {ens_acc:.4f}")
    print(classification_report(y_test, ens_preds, target_names=le.classes_))
    if ens_acc > best_acc:
        best_acc, best_model, best_name = ens_acc, ensemble, "ensemble"

    print(f"\nSelected priority model: {best_name} (accuracy: {best_acc:.4f})")

    joblib.dump(tfidf,      os.path.join(MODEL_DIR, "priority_tfidf.pkl"))
    joblib.dump(le,         os.path.join(MODEL_DIR, "priority_label_encoder.pkl"))
    joblib.dump(best_model, os.path.join(MODEL_DIR, "priority_model.pkl"))
    return tfidf, best_model, le


# ── 3. Resolution Predictor — Ridge Regression ───────────────────────────────
def train_resolution_predictor(df):
    tfidf = TfidfVectorizer(
        max_features=3000,
        ngram_range=(1, 2),
        stop_words="english",
        sublinear_tf=True,
    )
    X_text   = tfidf.fit_transform(df["complaint_text"])
    le       = LabelEncoder()
    prio_enc = le.fit_transform(df["priority"]).reshape(-1, 1)
    X        = hstack([X_text, csr_matrix(prio_enc)])
    y        = df["resolution_days"].values.astype(float)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )
    # Ridge is better than plain LinearRegression for high-dim TF-IDF features
    model = Ridge(alpha=1.0)
    model.fit(X_train, y_train)
    preds = model.predict(X_test)
    mae   = mean_absolute_error(y_test, preds)
    print(f"\nResolution Predictor (Ridge Regression) MAE: {mae:.2f} days")

    joblib.dump(tfidf, os.path.join(MODEL_DIR, "resolution_tfidf.pkl"))
    joblib.dump(model, os.path.join(MODEL_DIR, "resolution_model.pkl"))
    joblib.dump(le,    os.path.join(MODEL_DIR, "priority_encoder.pkl"))
    return tfidf, model, le


# ── 4. MLP Category Classifier ────────────────────────────────────────────────
def train_mlp_classifier(df):
    tfidf = TfidfVectorizer(
        max_features=3000,
        ngram_range=(1, 2),
        stop_words="english",
        sublinear_tf=True,
    )
    X = tfidf.fit_transform(df["complaint_text"]).toarray()
    le = LabelEncoder()
    y = le.fit_transform(df["category"])   # encode to int so early_stopping works
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    model = MLPClassifier(
        hidden_layer_sizes=(128, 64),
        activation="relu",
        solver="adam",
        alpha=0.001,
        max_iter=500,
        random_state=42,
        early_stopping=True,
        validation_fraction=0.1,
    )
    model.fit(X_train, y_train)
    preds       = model.predict(X_test)
    preds_label = le.inverse_transform(preds)
    true_label  = le.inverse_transform(y_test)
    print("\nCategory Classifier (MLP)")
    print(f"Accuracy: {accuracy_score(true_label, preds_label):.4f}")
    print(classification_report(true_label, preds_label))
    joblib.dump(tfidf, os.path.join(MODEL_DIR, "mlp_tfidf.pkl"))
    joblib.dump(model, os.path.join(MODEL_DIR, "mlp_model.pkl"))
    joblib.dump(le,    os.path.join(MODEL_DIR, "mlp_label_encoder.pkl"))
    return tfidf, model


# ── 5. SVM Category Classifier ────────────────────────────────────────────────
def train_svm_classifier(df):
    tfidf = TfidfVectorizer(
        max_features=5000,
        ngram_range=(1, 3),
        stop_words="english",
        sublinear_tf=True,
    )
    X = tfidf.fit_transform(df["complaint_text"])
    y = df["category"]
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    model = SVC(
        kernel="linear",
        C=1.0,
        probability=True,
        random_state=42,
    )
    model.fit(X_train, y_train)
    preds = model.predict(X_test)
    print("\nCategory Classifier (SVM)")
    print(f"Accuracy: {accuracy_score(y_test, preds):.4f}")
    print(classification_report(y_test, preds))
    joblib.dump(tfidf, os.path.join(MODEL_DIR, "svm_tfidf.pkl"))
    joblib.dump(model, os.path.join(MODEL_DIR, "svm_model.pkl"))
    return tfidf, model


# ── 6. Duplicate Detector ─────────────────────────────────────────────────────
def train_duplicate_detector(df):
    tfidf = TfidfVectorizer(
        max_features=5000,
        ngram_range=(1, 3),
        stop_words="english",
        sublinear_tf=True,
    )
    corpus_matrix = tfidf.fit_transform(df["complaint_text"])
    joblib.dump(tfidf,         os.path.join(MODEL_DIR, "duplicate_tfidf.pkl"))
    joblib.dump(corpus_matrix, os.path.join(MODEL_DIR, "corpus_matrix.pkl"))
    df[["complaint_id", "complaint_text"]].to_csv(
        os.path.join(MODEL_DIR, "corpus_texts.csv"), index=False
    )
    print("\nDuplicate Detector: TF-IDF corpus saved")


# ── 7. Rule-based priority (exact keywords from specification) ────────────────
def train_rule_based_priority():
    rules = {
        "High":   HIGH_KEYWORDS,
        "Medium": MEDIUM_KEYWORDS,
        "Low":    LOW_KEYWORDS,
    }
    joblib.dump(rules, os.path.join(MODEL_DIR, "rule_priority.pkl"))
    print("\nRule-based priority saved with exact specification keywords")


if __name__ == "__main__":
    df = load_data()
    print(f"Loaded {len(df)} complaints")
    print(df["priority"].value_counts())
    print(df["category"].value_counts())

    train_category_classifier(df)
    train_priority_classifier(df)
    train_resolution_predictor(df)
    train_mlp_classifier(df)
    train_svm_classifier(df)
    train_duplicate_detector(df)
    train_rule_based_priority()

    print("\nAll models trained and saved to saved_models/")
