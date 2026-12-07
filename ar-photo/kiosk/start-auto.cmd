@echo off
title Photo Kiosk - Depth First Auto Mode
python "%~dp0bridge\server.py" --camera auto
if errorlevel 1 pause
