$ErrorActionPreference = 'Stop'
function Invoke-LabAws {
    & aws --region $Region --no-cli-pager @args
    if ($LASTEXITCODE -ne 0) { throw "AWS command failed: $($args[0]) $($args[1])" }
}
function Get-LabOutputs([string]$Stack) {
    $json = Invoke-LabAws cloudformation describe-stacks --stack-name $Stack --query 'Stacks[0].Outputs' --output json
    $values = @{}
    foreach ($item in ($json | ConvertFrom-Json)) { $values[$item.OutputKey] = $item.OutputValue }
    return $values
}
