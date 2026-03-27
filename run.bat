@echo off
title CrimeShield Pune — AI Crime Predictor
color 0B
echo.
echo  ██████╗██████╗ ██╗███╗   ███╗███████╗███████╗██╗  ██╗██╗███████╗██╗     ██████╗
echo ██╔════╝██╔══██╗██║████╗ ████║██╔════╝██╔════╝██║  ██║██║██╔════╝██║     ██╔══██╗
echo ██║     ██████╔╝██║██╔████╔██║█████╗  ███████╗███████║██║█████╗  ██║     ██║  ██║
echo ██║     ██╔══██╗██║██║╚██╔╝██║██╔══╝  ╚════██║██╔══██║██║██╔══╝  ██║     ██║  ██║
echo ╚██████╗██║  ██║██║██║ ╚═╝ ██║███████╗███████║██║  ██║██║███████╗███████╗██████╔╝
echo  ╚═════╝╚═╝  ╚═╝╚═╝╚═╝     ╚═╝╚══════╝╚══════╝╚═╝  ╚═╝╚═╝╚══════╝╚══════╝╚═════╝
echo.
echo  Pune AI Safety System ^| Powered by XGBoost + FastAPI
echo  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
echo.

cd /d "%~dp0"

REM ── Check Python ──────────────────────────────────────────────────────────────
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python not found. Install from https://python.org
    pause
    exit /b 1
)

REM ── Install dependencies ──────────────────────────────────────────────────────
echo [1/4] Installing Python dependencies...
pip install -r backend\requirements.txt --quiet --no-warn-script-location
echo       Done!

REM ── Generate dataset ──────────────────────────────────────────────────────────
if not exist "data\pune_crime_data.csv" (
    echo [2/4] Generating Pune crime dataset...
    python data\generate_dataset.py
    echo       Dataset created!
) else (
    echo [2/4] Dataset already exists. Skipping...
)

REM ── Train model ───────────────────────────────────────────────────────────────
if not exist "ml\model.pkl" (
    echo [3/4] Training ML models (LR + RandomForest + XGBoost)...
    python ml\train_models.py
    echo       Model trained and saved!
) else (
    echo [3/4] Model already trained. Skipping...
)

REM ── Start backend ─────────────────────────────────────────────────────────────
echo [4/4] Starting FastAPI backend on http://localhost:8000 ...
echo.
echo  API Docs  : http://localhost:8000/docs
echo  Frontend  : http://localhost:8000
echo  Health    : http://localhost:8000/
echo.
echo  Press Ctrl+C to stop the server.
echo  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
echo.

REM Open browser after 3 seconds
start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:8000"

REM Start server
cd backend
python -m uvicorn app:app --host 0.0.0.0 --port 8000 --reload

pause
