param(
    [string]$Region = 'us-east-1',
    [string]$Prefix = 'screensavvy-lab'
)
. "$PSScriptRoot/LabCommon.ps1"
Set-Location (Split-Path $PSScriptRoot -Parent)
# This creates billable-rate resources covered only while credits last.
Write-Host 'Deploying a temporary lab. Confirm Free plan eligibility and parameter setup first.'
Invoke-LabAws sts get-caller-identity --output json
foreach ($name in @('/screensavvy/lab/mongo-uri', '/screensavvy/lab/tmdb-key')) {
    $found = Invoke-LabAws ssm describe-parameters --parameter-filters "Key=Name,Option=Equals,Values=$name" --query 'length(Parameters)' --output text
    if ($found.Trim() -ne '1') { throw "Create SecureString parameter $name before deploying." }
}
Invoke-LabAws cloudformation deploy --stack-name "$Prefix-registry" --template-file infrastructure/registry.yaml
$repos = Get-LabOutputs "$Prefix-registry"
$registry = $repos.FrontendRepositoryUri.Split('/')[0]
Invoke-LabAws ecr get-login-password | docker login --username AWS --password-stdin $registry
if ($LASTEXITCODE -ne 0) { throw 'Docker login failed' }
$tag = (Get-Date).ToUniversalTime().ToString('yyyyMMddHHmmss')
$frontend = "$($repos.FrontendRepositoryUri):$tag"
$backend = "$($repos.BackendRepositoryUri):$tag"
docker build --platform linux/amd64 -f Dockerfile.frontend -t $frontend .
if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed' }
docker build --platform linux/amd64 -t $backend services/user-service
if ($LASTEXITCODE -ne 0) { throw 'Backend build failed' }
foreach ($image in @($frontend, $backend)) {
    docker push $image
    if ($LASTEXITCODE -ne 0) { throw "Push failed: $image" }
}
Write-Host 'While CloudFormation runs, use Get-LabTaskIp.ps1 in a second terminal to obtain the Atlas allowlist IP.'
Invoke-LabAws cloudformation deploy --stack-name $Prefix --template-file infrastructure/lab.yaml --capabilities CAPABILITY_IAM --parameter-overrides "FrontendImage=$frontend" "BackendImage=$backend" --no-fail-on-empty-changeset
$outputs = Get-LabOutputs $Prefix
Write-Host "HTTPS endpoint: $($outputs.Url)"
