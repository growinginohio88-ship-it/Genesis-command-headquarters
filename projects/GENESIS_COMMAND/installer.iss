#define AppName "Genesis Command"
#define AppVersion "0.1.0"
[Setup]
AppId={{D95A58FA-F1AC-4310-B49B-7DF7133A697C}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=Genesis Entertainment
DefaultDirName={localappdata}\Programs\GenesisCommand
DefaultGroupName={#AppName}
PrivilegesRequired=lowest
OutputDir=installer
OutputBaseFilename=GenesisCommand_Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
UninstallDisplayIcon={app}\GenesisCommand.exe
[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; Flags: checkedonce
[Files]
Source: "dist\GenesisCommand.exe"; DestDir: "{app}"; Flags: ignoreversion
[Icons]
Name: "{group}\Genesis Command"; Filename: "{app}\GenesisCommand.exe"
Name: "{autodesktop}\Genesis Command"; Filename: "{app}\GenesisCommand.exe"; Tasks: desktopicon
[Run]
Filename: "{app}\GenesisCommand.exe"; Description: "Launch Genesis Command"; Flags: nowait postinstall skipifsilent
