#define AppName "Genesis Command"
#define AppVersion "0.5.0"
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
Name: "desktopicon"; Description: "Create a Genesis Watch desktop shortcut"; Flags: checkedonce
[Files]
Source: "dist\GenesisCommand.exe"; DestDir: "{app}"; Flags: ignoreversion
[Icons]
Name: "{group}\Genesis Command"; Filename: "{app}\GenesisCommand.exe"
Name: "{group}\Genesis Watch"; Filename: "{app}\GenesisCommand.exe"; Parameters: "--widget"
Name: "{autodesktop}\Genesis Watch"; Filename: "{app}\GenesisCommand.exe"; Parameters: "--widget"; Tasks: desktopicon
[Run]
Filename: "{app}\GenesisCommand.exe"; Parameters: "--widget"; Description: "Launch Genesis Watch"; Flags: nowait postinstall skipifsilent
