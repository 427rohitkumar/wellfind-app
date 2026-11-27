Set WshShell = CreateObject("WScript.Shell")
appdata = WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%")
WshShell.Run """" & appdata & "\Android\Sdk\emulator\emulator.exe"" -avd Medium_Phone_API_37.0", 0, False
