@echo off
setlocal
pushd "%~dp0"
wsl.exe -d Ubuntu --cd "%CD%" -- bash ./wsl-demo.sh
if errorlevel 1 echo Setup stopped. Check Ubuntu, Node 22 or 24 and the messages above.
popd
pause
