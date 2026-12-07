@echo off
title Depth Photo Kiosk - Femto Bolt Experimental
python "%~dp0bridge\server.py" --camera femto-bolt
if errorlevel 1 pause
