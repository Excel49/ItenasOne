param([switch] $Mhs2Only)

$ErrorActionPreference = 'Stop'

function Set-ProcessSecret([string] $Name, [string] $Prompt, [int] $MinimumLength) {
    $secureValue = Read-Host -Prompt $Prompt -AsSecureString
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureValue)
    try {
        $plainValue = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
        if ($plainValue.Length -lt $MinimumLength) { throw "$Prompt must be at least $MinimumLength characters." }
        [Environment]::SetEnvironmentVariable($Name, $plainValue, 'Process')
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
        $plainValue = $null
        $secureValue.Dispose()
    }
}

$names = @(
    'BOOTSTRAP_ADMIN_NIM_NIP', 'BOOTSTRAP_ADMIN_NAME', 'BOOTSTRAP_ADMIN_EMAIL', 'BOOTSTRAP_ADMIN_PASSWORD',
    'DEMO_MHS_NIM_NIP', 'DEMO_MHS_NAME', 'DEMO_MHS_EMAIL', 'DEMO_MHS_PASSWORD',
    'DEMO_MHS2_NIM_NIP', 'DEMO_MHS2_NAME', 'DEMO_MHS2_EMAIL', 'DEMO_MHS2_PASSWORD',
    'DEMO_DSN_NIM_NIP', 'DEMO_DSN_NAME', 'DEMO_DSN_EMAIL', 'DEMO_DSN_PASSWORD',
    'DEMO_PTG_NIM_NIP', 'DEMO_PTG_NAME', 'DEMO_PTG_EMAIL', 'DEMO_PTG_PASSWORD',
    'ITENAS_API_BASE_URL'
)

try {
    $env:DEMO_MHS2_NIM_NIP = 'DEMO-MHS-002'; $env:DEMO_MHS2_NAME = 'Demo Mahasiswa 2'; $env:DEMO_MHS2_EMAIL = 'demo-mhs2@example.invalid'
    Set-ProcessSecret 'DEMO_MHS2_PASSWORD' 'Demo MHS 2 password (12+ characters)' 12

    if ($Mhs2Only) {
        Write-Output 'This targeted seed does not require ADM credentials and does not read or edit .env.'
        $env:ITENAS_API_BASE_URL = 'http://127.0.0.1:3000/api/v1'
        & node (Join-Path $PSScriptRoot 'seed-demo.mjs') --mhs2-only
        if ($LASTEXITCODE -ne 0) { throw 'The MHS 2 demo seed command failed.' }
        return
    }

    Write-Output 'Enter the same ADM identity/password already configured for local Auth bootstrap. This helper does not read or edit .env.'
    $env:BOOTSTRAP_ADMIN_NIM_NIP = Read-Host 'Bootstrap ADM NIM/NIP'
    $env:BOOTSTRAP_ADMIN_NAME = Read-Host 'Bootstrap ADM display name'
    $env:BOOTSTRAP_ADMIN_EMAIL = Read-Host 'Bootstrap ADM email'
    Set-ProcessSecret 'BOOTSTRAP_ADMIN_PASSWORD' 'Bootstrap ADM password' 16

    $env:DEMO_MHS_NIM_NIP = 'DEMO-MHS-001'; $env:DEMO_MHS_NAME = 'Demo Mahasiswa'; $env:DEMO_MHS_EMAIL = 'demo-mhs@example.invalid'
    $env:DEMO_DSN_NIM_NIP = 'DEMO-DSN-001'; $env:DEMO_DSN_NAME = 'Demo Dosen'; $env:DEMO_DSN_EMAIL = 'demo-dsn@example.invalid'
    $env:DEMO_PTG_NIM_NIP = 'DEMO-PTG-001'; $env:DEMO_PTG_NAME = 'Demo Petugas'; $env:DEMO_PTG_EMAIL = 'demo-ptg@example.invalid'
    $env:ITENAS_API_BASE_URL = 'http://127.0.0.1:3000/api/v1'
    Set-ProcessSecret 'DEMO_MHS_PASSWORD' 'Demo MHS password (12+ characters)' 12
    Set-ProcessSecret 'DEMO_DSN_PASSWORD' 'Demo DSN password (12+ characters)' 12
    Set-ProcessSecret 'DEMO_PTG_PASSWORD' 'Demo PTG password (12+ characters)' 12

    & node (Join-Path $PSScriptRoot 'seed-demo.mjs')
    if ($LASTEXITCODE -ne 0) { throw 'The demo seed command failed.' }
} finally {
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name, $null, 'Process') }
}
