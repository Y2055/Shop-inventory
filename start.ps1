$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot

function Test-BackendReady {
  try {
    $health = Invoke-RestMethod -Uri 'http://localhost:5000/api/health' -TimeoutSec 2
    return $health.status -eq 'ok' -and $health.database -eq 'connected'
  } catch {
    return $false
  }
}

function Test-FrontendReady {
  try {
    $page = Invoke-WebRequest -Uri 'http://localhost:5173' -UseBasicParsing -TimeoutSec 2
    return $page.StatusCode -eq 200
  } catch {
    return $false
  }
}

function Test-PortListening {
  param([int]$Port)
  return [bool](Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue)
}

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  throw 'Node.js/npm is not installed or npm is not on PATH.'
}
if (-not (Test-Path (Join-Path $projectRoot 'backend\.env'))) {
  throw 'backend\.env is missing. Copy backend\.env.example to backend\.env and set DB_PASSWORD.'
}
if (-not (Test-Path (Join-Path $projectRoot 'backend\node_modules\mysql2'))) {
  throw 'Backend dependencies are missing. Run: cd backend; npm install'
}
if (-not (Test-Path (Join-Path $projectRoot 'frontend\node_modules\.bin\vite.cmd'))) {
  throw 'Frontend dependencies are missing. Run: cd frontend; npm install'
}

$backendReady = Test-BackendReady
$frontendReady = Test-FrontendReady

if ((Test-PortListening -Port 5000) -and -not $backendReady) {
  throw 'Port 5000 is in use, but the Shop Inventory backend health check failed. Stop the conflicting process, then run start.ps1 again.'
}
if ((Test-PortListening -Port 5173) -and -not $frontendReady) {
  throw 'Port 5173 is in use, but the Shop Inventory frontend did not respond. Stop the conflicting process, then run start.ps1 again.'
}

$dbReady = $backendReady -or (Test-NetConnection -ComputerName 127.0.0.1 -Port 3306 -WarningAction SilentlyContinue).TcpTestSucceeded
if (-not $dbReady) {
  $mysqlService = Get-Service |
    Where-Object { $_.Name -match 'mysql|maria' -or $_.DisplayName -match 'mysql|maria' } |
    Select-Object -First 1

  if ($mysqlService -and $mysqlService.Status -ne 'Running') {
    try {
      Start-Service -Name $mysqlService.Name -ErrorAction Stop
    } catch {
      throw "Could not start MySQL service '$($mysqlService.Name)'. Run an elevated PowerShell and start it with: Start-Service -Name '$($mysqlService.Name)'"
    }

    for ($attempt = 0; $attempt -lt 30; $attempt++) {
      Start-Sleep -Seconds 1
      $dbReady = (Test-NetConnection -ComputerName 127.0.0.1 -Port 3306 -WarningAction SilentlyContinue).TcpTestSucceeded
      if ($dbReady) { break }
    }
  }
}

if (-not $dbReady) {
  throw 'MySQL is not responding on port 3306. Start MySQL in WampServer/XAMPP or start its Windows service, then retry.'
}

if (-not $backendReady) {
  Write-Host 'Starting backend; waiting for its database health check...'
  Start-Process -FilePath 'cmd.exe' -ArgumentList '/k', 'npm start' -WorkingDirectory (Join-Path $projectRoot 'backend')

  for ($attempt = 0; $attempt -lt 30; $attempt++) {
    Start-Sleep -Seconds 1
    if (Test-BackendReady) {
      $backendReady = $true
      break
    }
  }

  if (-not $backendReady) {
    throw 'Backend did not become healthy within 30 seconds. Check the backend terminal for its database error.'
  }
} else {
  Write-Host 'Backend and database are already healthy.'
}

if (-not $frontendReady) {
  Write-Host 'Backend and MySQL are ready. Starting frontend...'
  Start-Process -FilePath 'cmd.exe' -ArgumentList '/k', 'npm run dev' -WorkingDirectory (Join-Path $projectRoot 'frontend')

  for ($attempt = 0; $attempt -lt 30; $attempt++) {
    Start-Sleep -Seconds 1
    if (Test-FrontendReady) {
      $frontendReady = $true
      break
    }
  }

  if (-not $frontendReady) {
    throw 'Frontend did not become ready within 30 seconds. Check the frontend terminal for its startup error.'
  }
} else {
  Write-Host 'Frontend is already responding.'
}

Write-Host 'Both servers are ready. Open http://localhost:5173'
