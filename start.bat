@echo off
echo.
echo  ===================================
echo   FL Medical Diagnosis System
echo  ===================================
echo.

echo [0/5] Clearing any previous instances on ports 8000 and 3000...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8000 " 2^>nul') do (
    taskkill /F /PID %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000 " 2^>nul') do (
    taskkill /F /PID %%a >nul 2>&1
)
echo      Done. Ports cleared.

echo [1/5] Installing Python packages...
cd backend
pip install -r requirements.txt -q
echo      Done.

echo [2/5] Starting FastAPI backend on port 8000...
start "FL Backend" cmd /k "uvicorn main:app --reload --port 8000"
echo      Waiting for backend to be ready...
timeout /t 5 /nobreak >nul
echo      Backend started in new window.

cd ..\frontend

echo [3/5] Installing Node packages (first run: 2-3 mins)...
call npm install --silent
echo      Done.

echo [4/5] Starting React frontend on port 3000...
echo.
echo  ============================================
echo    Frontend:  http://localhost:3000
echo    Backend:   http://localhost:8000
echo    API Docs:  http://localhost:8000/docs
echo.
echo    Login:  admin / admin123
echo  ============================================
echo.
call npm start
