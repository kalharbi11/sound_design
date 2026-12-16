# Puts "Wirescape Gallery" on the Desktop and in the Start Menu. Run it from the main checkout, not a worktree.
foreach ($place in 'Desktop', 'Programs') {
  $lnk = Join-Path ([Environment]::GetFolderPath($place)) 'Wirescape Gallery.lnk'
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
  $s.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
  $s.Arguments = '"' + (Join-Path $PSScriptRoot 'play.vbs') + '"'
  $s.WorkingDirectory = Split-Path $PSScriptRoot -Parent
  $s.Description = 'Walk around the Wirescape gallery'
  $s.IconLocation = (Join-Path $env:WINDIR 'System32\imageres.dll') + ',67' # a picture
  $s.Save()
  Write-Output "Created $lnk"
}
