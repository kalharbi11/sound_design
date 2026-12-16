' Runs play.ps1 without a console window.
Set sh = CreateObject("WScript.Shell")
dir = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
rc = sh.Run("powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & dir & "\play.ps1""", 0, True)
If rc <> 0 Then MsgBox "The gallery did not start. See %LOCALAPPDATA%\wirescape-gallery, or run launcher\play.ps1 in a terminal.", 48, "Wirescape Gallery"
