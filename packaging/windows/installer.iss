; Installs for the current user only, so no administrator prompt and updates can replace files.
#ifndef Version
  #define Version "0.0.0"
#endif

[Setup]
AppId={{6E1B7C52-3B7A-4E0C-9C2B-5D0F7B1F3A11}
AppName=streamd
AppVersion={#Version}
AppPublisher=streamd
AppPublisherURL=https://github.com/humairaambreen/streamd-player
DefaultDirName={localappdata}\Programs\streamd
DisableProgramGroupPage=yes
DisableDirPage=auto
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
SetupIconFile=..\..\assets\icon.ico
UninstallDisplayIcon={app}\streamd.exe
WizardStyle=modern
Compression=lzma2
SolidCompression=yes
CloseApplications=yes
OutputDir=..\..
OutputBaseFilename=streamd-windows-x64-setup

[Files]
Source: "..\..\dist\streamd-windows-x64\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion

[Registry]
; Invite links (streamd://join/...) open the app.
Root: HKCU; Subkey: "Software\Classes\streamd"; ValueType: string; ValueData: "URL:streamd invite"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\streamd"; ValueType: string; ValueName: "URL Protocol"; ValueData: ""
Root: HKCU; Subkey: "Software\Classes\streamd\shell\open\command"; ValueType: string; ValueData: """{app}\streamd.exe"" ""%1"""
; Written by streamd itself when it starts, so it is offered for videos and folders.
Root: HKCU; Subkey: "Software\Classes\streamd.video"; Flags: dontcreatekey uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\Directory\shell\streamd"; Flags: dontcreatekey uninsdeletekey
Root: HKCU; Subkey: "Software\streamd\Capabilities"; Flags: dontcreatekey uninsdeletekey
Root: HKCU; Subkey: "Software\RegisteredApplications"; ValueType: none; ValueName: "streamd"; Flags: dontcreatekey uninsdeletevalue

[Icons]
Name: "{autoprograms}\streamd"; Filename: "{app}\streamd.exe"
Name: "{autodesktop}\streamd"; Filename: "{app}\streamd.exe"; Tasks: desktop

[Tasks]
Name: desktop; Description: "Put streamd on the desktop"; Flags: unchecked

[Run]
Filename: "{app}\streamd.exe"; Description: "Open streamd"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: filesandordirs; Name: "{app}"
