@echo off
cd /d "%~dp0"
echo Compilation du noyau C...
gcc -O2 -std=c99 -shared -o core.dll noyau.c -lm
gcc -O2 -std=c99 -o moteur_cli.exe noyau.c moteur_cli.c -lm
echo Compilation terminee : core.dll et moteur_cli.exe
pause
