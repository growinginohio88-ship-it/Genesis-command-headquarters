@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (
  echo Install Python 3.12 for Windows first from python.org.
  exit /b 1
)
if not exist ".venv\Scripts\python.exe" (
  py -3.12 -m venv .venv
  if errorlevel 1 exit /b 1
)
set "PY=.venv\Scripts\python.exe"
"%PY%" -m pip install -r requirements.txt || exit /b 1
"%PY%" -m unittest discover -s tests -v || exit /b 1
set QT_QPA_PLATFORM=offscreen
"%PY%" agent_studio.py --smoke-test || exit /b 1
set QT_QPA_PLATFORM=
"%PY%" -m PyInstaller --noconfirm --onefile --windowed --clean --name GenesisCommand --hidden-import keyring.backends.Windows agent_studio.py || exit /b 1
set "ISCC=%ProgramFiles(x86)%\Inno Setup 6\ISCC.exe"
if not exist "%ISCC%" set "ISCC=%ProgramFiles%\Inno Setup 6\ISCC.exe"
if not exist "%ISCC%" (
  where ISCC.exe >nul 2>&1
  if errorlevel 1 (
    echo Install Inno Setup 6 first. The executable is available in dist.
    exit /b 1
  )
  set "ISCC=ISCC.exe"
)
"%ISCC%" installer.iss || exit /b 1
echo Setup: %CD%\installer\GenesisCommand_Setup.exe
