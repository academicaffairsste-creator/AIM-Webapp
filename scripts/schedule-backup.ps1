# Đăng ký sao lưu tự động 10:00 hằng ngày trong Windows Task Scheduler (tài khoản hiện tại, không cần quyền admin).
#   powershell -ExecutionPolicy Bypass -File scripts\schedule-backup.ps1          (đăng ký / cập nhật)
#   powershell -ExecutionPolicy Bypass -File scripts\schedule-backup.ps1 -Remove  (gỡ lịch)
# Máy tắt lúc 10:00 → Windows chạy bù ngay khi máy bật lại (StartWhenAvailable).
param([switch]$Remove)

$TaskName = 'StockWise - Sao luu du lieu 10h'
$Root = Split-Path -Parent $PSScriptRoot

if ($Remove) {
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
  Write-Host "Da go lich '$TaskName'."
  exit 0
}

$node = (Get-Command node -ErrorAction Stop).Source
$action = New-ScheduledTaskAction -Execute $node -Argument '"scripts\backup-data.mjs"' -WorkingDirectory $Root
$trigger = New-ScheduledTaskTrigger -Daily -At '10:00'
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 10)

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings `
  -Description 'Sao luu data/raw -> data/backup (chi giu ban moi nhat). Du an StockWise.' -Force | Out-Null

$t = Get-ScheduledTask -TaskName $TaskName
$info = $t | Get-ScheduledTaskInfo
Write-Host "Da dang ky: '$TaskName' - chay hang ngay luc 10:00. Lan chay ke tiep: $($info.NextRunTime)"
