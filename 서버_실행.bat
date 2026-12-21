@echo off
chcp 65001 >nul
title STARSHIP 3D - 로컬 멀티플레이어 서버
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo [오류] Node.js가 설치되어 있지 않습니다!
    echo https://nodejs.org 에서 LTS 버전을 설치하거나,
    echo README.md 안내에 따라 Render.com 무료 서버에 배포해 주세요.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo 처음 실행합니다. 필요한 패키지를 설치하는 중...
    call npm install
)

echo.
echo 서버를 시작합니다! 브라우저에서 자동으로 열립니다...
start "" http://localhost:3000
node server/index.js
pause
