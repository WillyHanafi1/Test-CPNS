@echo off
cd /d "%~dp0..\.."
"scripts\cpns_analytics\.venv\Scripts\streamlit.exe" run "scripts\cpns_analytics\app.py" --server.port 8501
