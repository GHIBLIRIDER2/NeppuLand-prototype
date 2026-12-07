@echo off
title Depth Photo Kiosk - RealSense Experimental
python "%~dp0bridge\server.py" --camera realsense
if errorlevel 1 pause
