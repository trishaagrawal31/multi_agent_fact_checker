@echo off
if not exist "%~dp0backend\.venv\Scripts\python.exe" (
  echo Error: backend\.venv is missing. Follow "Run locally" in README.md first.
  exit /b 1
)
"%~dp0backend\.venv\Scripts\python.exe" "%~dp0cli.py" %*
