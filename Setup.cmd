@echo off
setlocal
cd /d "%~dp0"
echo Proxmox Reborn 1.0.1 - Control Center - 10.10.10.194
echo Hostschluessel vor der ersten Anmeldung an der Serverkonsole vergleichen:
echo ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
choice /c IERA /m "Installieren, Entfernen, Rollback auf 0.3 oder Abbrechen"
set "answer=%errorlevel%"
set "mode="
if "%answer%"=="1" set "mode=install"
if "%answer%"=="2" set "mode=remove"
if "%answer%"=="3" set "mode=rollback"
if not defined mode exit /b
tar -cf - reborn.sh reborn.js control.js control.css dashboard.css login.css Reborn.css t420.svg sigil.svg agent | ssh -o HostKeyAlgorithms=ssh-ed25519 root@10.10.10.194 "set -e; d=$(mktemp -d); trap 'rm -rf -- $d' EXIT; cd $d; tar -xf -; sed -i 's/\r$//' reborn.sh agent/install.sh; bash reborn.sh %mode%"
if errorlevel 1 echo Installation oder SSH-Verbindung fehlgeschlagen.
pause
