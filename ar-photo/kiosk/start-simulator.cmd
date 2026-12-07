@echo off
title Depth Photo Kiosk - Simulator
python "%~dp0bridge\server.py" --camera simulator
if errorlevel 1 pause
