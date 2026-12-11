@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0checagens-aula1.ps1" %*
if errorlevel 1 pause
