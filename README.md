# Ensemble Approach for Automated Municipal Complaint

This project implements an ensemble of four models (Decision Tree, MLP, SVM, and Naive Bayes) to classify, prioritize, and estimate resolution time for municipal complaints. It includes:

- Data augmentation and training scripts (`ml/`)
- A Flask ML API (`ml/app.py`) that exposes prediction and model metrics
- A Node/Express backend (`backend/`) that persists complaints to MongoDB Atlas
- A React frontend (`frontend/`) with an admin dashboard showing per-complaint model outputs
- CI workflow for basic checks (`.github/workflows/ci.yml`)

For the report, use this title and the included code and metrics to describe dataset preparation, model design, weighted voting ensemble, deterministic overrides for critical phrases, and API integration.
