# Deletes previously created/duplicate server folders. Run from project root in PowerShell.

$paths = @(
  ".\server\config",
  ".\server\middleware",
  ".\server\routes",
  ".\server\utils"
)

foreach ($p in $paths) {
  if (Test-Path $p) {
    Write-Host "Removing $p" -ForegroundColor Yellow
    Remove-Item -Recurse -Force $p
  } else {
    Write-Host "Not found: $p" -ForegroundColor Gray
  }
}

Write-Host "Cleanup complete. Verify files and start server." -ForegroundColor Green
