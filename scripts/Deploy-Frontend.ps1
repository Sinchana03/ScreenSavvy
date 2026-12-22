param(
    [Parameter(Mandatory = $true)]
    [string]$RenderUrl
)
$ErrorActionPreference = 'Stop'
[Uri]$uri = $null
if (-not [Uri]::TryCreate($RenderUrl, [UriKind]::Absolute, [ref]$uri) -or
    $uri.Scheme -ne 'https' -or $uri.Host -notmatch '^[a-z0-9][a-z0-9-]*\.onrender\.com$' -or
    $uri.AbsolutePath -ne '/' -or $uri.Query -or $uri.Fragment -or $uri.UserInfo -or -not $uri.IsDefaultPort) {
    throw 'Use the HTTPS root URL of your Render service, such as https://screensavvy-backend.onrender.com'
}
$root = Split-Path $PSScriptRoot -Parent
$configPath = Join-Path $root 'vercel.json'
$config = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
$config.rewrites[0].destination = "$($uri.GetLeftPart([UriPartial]::Authority))/api/:path*"
[IO.File]::WriteAllText($configPath, ($config | ConvertTo-Json -Depth 10), [Text.UTF8Encoding]::new($false))
Push-Location $root
try {
    npx --yes vercel@latest deploy --prod
    if ($LASTEXITCODE -ne 0) { throw 'Vercel deployment failed. Check CLI login and project settings.' }
} finally {
    Pop-Location
}
