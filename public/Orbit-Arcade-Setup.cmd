@echo off
setlocal
set "OA_URL=__ORBIT_ORIGIN__/"
set "OA_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs"
set "OA_LINK=%OA_DIR%\Orbit Arcade.url"
if not exist "%OA_DIR%" mkdir "%OA_DIR%"
if errorlevel 1 goto failed
(
  echo [InternetShortcut]
  echo URL=%OA_URL%
) > "%OA_LINK%"
if errorlevel 1 goto failed
echo Orbit Arcade was added to the Windows Start menu.
set "OA_EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%OA_EDGE%" set "OA_EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if exist "%OA_EDGE%" (
  start "" "%OA_EDGE%" --app="%OA_URL%"
) else (
  start "" "%OA_URL%"
)
exit /b 0
:failed
echo Could not add the Orbit Arcade Start menu shortcut.
pause
exit /b 1
