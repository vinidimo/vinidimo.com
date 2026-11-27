@echo off
setlocal
cd /d "%~dp0" || exit /b 1

echo Iniciando o site em http://127.0.0.1:8000/
echo Pressione Ctrl+C para encerrar o servidor.
python -u -c "import http.server, threading, webbrowser; server = http.server.ThreadingHTTPServer(('127.0.0.1', 8000), http.server.SimpleHTTPRequestHandler); threading.Thread(target=webbrowser.open, args=('http://127.0.0.1:8000/',), daemon=True).start(); server.serve_forever()"
if errorlevel 1 pause
