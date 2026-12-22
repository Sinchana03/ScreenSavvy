param(
    [string]$Region = 'us-east-1',
    [string]$Prefix = 'screensavvy-lab'
)
. "$PSScriptRoot/LabCommon.ps1"
$cluster = Invoke-LabAws cloudformation describe-stack-resource --stack-name $Prefix --logical-resource-id Cluster --query 'StackResourceDetail.PhysicalResourceId' --output text
$service = Invoke-LabAws cloudformation describe-stack-resource --stack-name $Prefix --logical-resource-id Service --query 'StackResourceDetail.PhysicalResourceId' --output text
$tasks = (Invoke-LabAws ecs list-tasks --cluster $cluster --service-name ($service.Split('/')[-1]) --desired-status RUNNING --output json | ConvertFrom-Json).taskArns
if (-not $tasks.Count) { throw 'No running task yet. Retry after ECS starts the task.' }
$details = Invoke-LabAws ecs describe-tasks --cluster $cluster --tasks @tasks --output json | ConvertFrom-Json
foreach ($task in $details.tasks) {
    $eni = ($task.attachments.details | Where-Object name -eq 'networkInterfaceId').value
    if ($eni) {
        $ip = Invoke-LabAws ec2 describe-network-interfaces --network-interface-ids $eni --query 'NetworkInterfaces[0].Association.PublicIp' --output text
        if ($ip -and $ip -ne 'None') { Write-Output "$ip/32" }
    }
}
