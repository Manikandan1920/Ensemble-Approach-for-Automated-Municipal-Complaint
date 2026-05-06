@echo off
echo ============================================
echo  Starting Ensemble Approach for Automated Municipal Complaint (3 servers)
echo ============================================

echo.
echo Starting Flask ML API on http://localhost:5001 ...
start "Flask ML API" cmd /k "cd /d %~dp0ml && python app.py"

timeout /t 3 /nobreak >nul

echo Starting Node.js Backend on http://localhost:5000 ...
start "Node Backend" cmd /k "cd /d %~dp0backend && npm run dev"

timeout /t 2 /nobreak >nul

echo Starting React Frontend on http://localhost:3000 ...
start "React Frontend" cmd /k "cd /d %~dp0frontend && npm start"

echo.
echo ============================================
echo  All servers started!
echo  Frontend  → http://localhost:3000
echo  Node API  → http://localhost:5000
echo  ML API    → http://localhost:5001
echo ============================================
echo.
echo  Make sure MongoDB is running on port 27017
echo  (Start MongoDB service or run: mongod)
echo.
pause
