@echo off
echo ============================================
echo  Ensemble Approach for Automated Municipal Complaint - Setup
echo ============================================

echo.
echo [1/4] Installing Python ML dependencies...
pip install -r requirements.txt
if %errorlevel% neq 0 ( echo ERROR: pip install failed & pause & exit /b 1 )

echo.
echo [2/4] Generating dataset and training ML models...
cd ml
python -c "from dataset import generate_dataset; df=generate_dataset(500); df.to_csv('complaints.csv',index=False); print('Dataset ready: 500 rows')"
python train_models.py
if %errorlevel% neq 0 ( echo ERROR: Model training failed & pause & exit /b 1 )
cd ..

echo.
echo [3/4] Installing Node.js backend dependencies...
cd backend
npm install
if %errorlevel% neq 0 ( echo ERROR: npm install failed & pause & exit /b 1 )
cd ..

echo.
echo [4/4] Installing React frontend dependencies...
cd frontend
npm install
cd ..

echo.
echo ============================================
echo  Setup Complete!
echo ============================================
echo.
echo  To start the project, run: start_all.bat
echo.
pause
