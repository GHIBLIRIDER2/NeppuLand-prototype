$ErrorActionPreference='Stop'
$python=(Get-Command python).Source
$script=Join-Path $PSScriptRoot 'server.py'
$action=New-ScheduledTaskAction -Execute $python -Argument ('"'+$script+'" --cleanup') -WorkingDirectory $PSScriptRoot
$trigger=New-ScheduledTaskTrigger -Daily -At '03:00'
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable
Register-ScheduledTask -TaskName 'NeppuLand-Photo-Test-Cleanup' -Action $action -Trigger $trigger -Settings $settings -Description 'Delete only expired kiosk test photos after seven days' -Force
