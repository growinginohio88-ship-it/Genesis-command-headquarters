@echo off
setlocal
cd /d "%~dp0"
title Genesis Compute Link
echo Genesis Compute Link - Windows setup
if not exist "compute_link.py" (
  echo Missing compute_link.py. Keep both files in the same folder.
  goto fail
)
call :findpython
if defined PYEXE goto launch
echo Python 3.10 or newer is required and was not detected.
where winget.exe >nul 2>&1
if errorlevel 1 goto manual
choice /C YN /N /M "Install Python 3.13 using Windows Package Manager? [Y/N] "
if errorlevel 2 goto cancelled
winget install --id Python.Python.3.13 --exact --source winget --scope user
if errorlevel 1 goto manual
call :findpython
if not defined PYEXE goto manual
:launch
echo Starting Genesis Compute Link...
"%PYEXE%" compute_link.py --open-browser
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" goto fail
exit /b 0
:findpython
set "PYEXE="
rem Search standard per-user and machine install locations, then PATH.
for /d %%D in ("%LocalAppData%\Programs\Python\Python3*" "%ProgramFiles%\Python3*" "%ProgramFiles(x86)%\Python3*") do if exist "%%~fD\python.exe" call :check "%%~fD\python.exe"
for /f "delims=" %%P in ('where python.exe 2^>nul') do call :check "%%P"
rem The legacy launcher lists registered installs without starting Python.
for /f "tokens=1,*" %%A in ('py -0p 2^>nul') do call :registered "%%B"
exit /b 0
:registered
set "CANDIDATE=%~1"
if "%CANDIDATE:~0,1%"=="*" set "CANDIDATE=%CANDIDATE:~1%"
for /f "tokens=*" %%P in ("%CANDIDATE%") do if exist "%%~P" call :check "%%~P"
exit /b 0
:check
if defined PYEXE exit /b 0
echo "%~1"| findstr /i /l /c:"\WindowsApps\" >nul
if not errorlevel 1 exit /b 0
if not exist "%~1" exit /b 0
"%~1" -I -c "import sys; sys.exit(0 if sys.version_info >= (3,10) and sys.version_info.major == 3 else 1)" >nul 2>&1
if not errorlevel 1 set "PYEXE=%~1"
exit /b 0
:manual
echo Automatic installation could not be completed or Python was not found.
echo Install Python from https://www.python.org/downloads/windows/ and run this launcher again.
goto fail
:cancelled
echo Setup cancelled. No Python installation was requested.
pause
exit /b 1
:fail
echo Compute Link did not start successfully.
pause
exit /b 1
