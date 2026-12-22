param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[a-z0-9][a-z0-9_-]*$')]
    [string]$DockerHubUser,
    [ValidatePattern('^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$')]
    [string]$Tag = (Get-Date).ToUniversalTime().ToString('yyyyMMddHHmmss')
)
$ErrorActionPreference = 'Stop'
$context = Join-Path (Split-Path $PSScriptRoot -Parent) 'services/user-service'
$image = "docker.io/$DockerHubUser/screensavvy-backend"
docker build --platform linux/amd64 --tag "${image}:$Tag" --tag "${image}:latest" $context
if ($LASTEXITCODE -ne 0) { throw 'Docker build failed. Check the Docker engine.' }
foreach ($reference in @("${image}:$Tag", "${image}:latest")) {
    docker push $reference
    if ($LASTEXITCODE -ne 0) { throw "Push failed for $reference. Check docker login." }
}
Write-Host "Published ${image}:$Tag and ${image}:latest"
Write-Host 'In Render, select Manual Deploy > Deploy latest reference.'
