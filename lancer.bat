@echo off
cd /d "%~dp0"
if not exist c\moteur_cli.exe (
    gcc -O2 -std=c99 -o c\moteur_cli.exe c\noyau.c c\moteur_cli.c -lm
    gcc -O2 -std=c99 -shared -o c\core.dll c\noyau.c -lm
)
start "" http://localhost:5173
python serveur.py
pause
