Write-Host "Menjalankan Backend PHP REST API (Ayam Cabe Ijo Semesta)..." -ForegroundColor Green
Write-Host "Server URL: http://127.0.0.1:8000" -ForegroundColor Cyan
Write-Host "API Health: http://127.0.0.1:8000/api/health" -ForegroundColor Cyan
php -S 127.0.0.1:8000 -t backend/public
