@echo off
rem Starts the backend and the web app. "start.cmd setup" only installs.
setlocal
cd /d "%~dp0"

if not exist "Backend\.venv\Scripts\python.exe" (
  python -m venv Backend\.venv || goto :failed
)
"Backend\.venv\Scripts\python.exe" -c "import flask, flask_cors, requests, numpy, rasterio" 2>nul || (
  "Backend\.venv\Scripts\python.exe" -m pip install -r Backend\requirements.txt || goto :failed
)
if not exist "Frontend\node_modules" (
  pushd Frontend
  call npm ci || goto :failed
  popd
)
if /i "%~1"=="setup" exit /b 0

echo The backend runs in its own window. Close that window to stop it.
start "ISS backend" /d "%~dp0Backend" cmd /k ".venv\Scripts\python.exe app.py"
cd Frontend
call npm run dev
exit /b %errorlevel%

:failed
echo Setup failed. Read the message above.
pause
exit /b 1
