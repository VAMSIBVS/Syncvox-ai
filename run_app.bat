@echo off
echo =================================================================
echo             SYNCVOX AI - STARTUP ORCHESTRATOR
echo =================================================================
echo.
echo [1/3] Starting Python FastAPI backend on port 8080 (Conda Env)...
start cmd /k "cd backend && conda activate syncvox && python -m uvicorn main:app --host 127.0.0.1 --port 8080 --reload"

echo [2/3] Starting Vite React frontend on port 5173...
start cmd /k "npm run dev"

echo [3/3] Waiting for servers to initialize...
timeout /t 5 /nobreak > nul

echo Opening dashboard in your default browser...
start http://localhost:5173

echo.
echo Both servers are now running! 
echo - Backend: http://127.0.0.1:8080
echo - Frontend: http://localhost:5173
echo.
echo Close the terminal windows to stop the servers.
echo =================================================================
pause
