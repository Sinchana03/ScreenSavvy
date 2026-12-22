param(
    [string]$Region = 'us-east-1',
    [string]$Prefix = 'screensavvy-lab',
    [switch]$IncludeRegistry
)
. "$PSScriptRoot/LabCommon.ps1"
Write-Host "Deleting stack $Prefix in $Region. This removes the lab networking and logs."
if ((Read-Host 'Type the stack name to confirm') -ne $Prefix) { throw 'Cancelled' }
Invoke-LabAws cloudformation delete-stack --stack-name $Prefix
Invoke-LabAws cloudformation wait stack-delete-complete --stack-name $Prefix
if ($IncludeRegistry) {
    Write-Host 'Deleting registry stack also permanently removes all images in its repositories.'
    if ((Read-Host "Type $Prefix-registry to confirm") -ne "$Prefix-registry") { throw 'Registry deletion cancelled' }
    Invoke-LabAws cloudformation delete-stack --stack-name "$Prefix-registry"
    Invoke-LabAws cloudformation wait stack-delete-complete --stack-name "$Prefix-registry"
}
Write-Host 'Atlas, SSM parameters and any resources outside these stacks remain. Review them separately.'
