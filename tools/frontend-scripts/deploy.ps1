# ===============================================
# 734 Floors — Vite React Build + Deploy Script
# ===============================================

# Paths
$projectPath = "C:\inetapp\MyFlooringStore\frontend"
$distPath    = "C:\inetapp\MyFlooringStore\backend\apps\sales734floors\frontend\dist"
$iisTarget   = "C:\inetapp\MyFlooringStore\backend\apps\sales734floors\frontend\dist"   # IIS site folder

Write-Host "`n=== Building Sales Portal ===`n" -ForegroundColor Cyan
Set-Location $projectPath

# Ensure devDependencies are installed even if NODE_ENV=production globally
$env:NODE_ENV = "development"
$env:NPM_CONFIG_PRODUCTION = "false"

# Clean old build
if (Test-Path $distPath) {
    Remove-Item -Recurse -Force $distPath
}

# Install deps (include dev) then build
npm ci --include=dev
$env:NODE_ENV = "production"
npm run build

# Copy web.config (rewrite rule for React Router)
if (Test-Path "$projectPath\web.config") {
    Copy-Item "$projectPath\web.config" -Destination "$distPath\web.config" -Force
}

# Double-check index.html exists
if (-Not (Test-Path "$distPath\index.html")) {
    Write-Host "❌ Build failed: index.html not found in dist folder." -ForegroundColor Red
    exit 1
}

# Restart IIS site (optional, ensures changes load)
Write-Host "`nRestarting IIS site (sales.734floors.com)...`n" -ForegroundColor Yellow
iisreset /noforce | Out-Null

Write-Host "✅ Deployment complete! Dist folder is ready and IIS restarted." -ForegroundColor Green

# Show which hashed JS file was generated
Write-Host "`nLatest JS bundle:" -ForegroundColor Cyan
Get-ChildItem "$distPath\assets\index-*.js" | Sort-Object LastWriteTime -Descending | Select-Object -First 1 | ForEach-Object {
    Write-Host "   $($_.Name)" -ForegroundColor White
}

Write-Host "`nOpen: https://sales.734floors.com/" -ForegroundColor Yellow
