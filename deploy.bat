@echo off
chcp 65001 >nul
echo.
echo ╔══════════════════════════════════════════════╗
echo ║   🛡️ XRay Shield Pro - GitHub Upload        ║
echo ╚══════════════════════════════════════════════╝
echo.

REM Check if git is installed
git --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Git نصب نیست!
    echo لطفا Git را از اینجا دانلود کنید:
    echo https://git-scm.com/download/win
    echo.
    pause
    exit /b 1
)

echo [1/5] ✅ Git پیدا شد
echo.

REM Get GitHub username
set /p GITHUB_USER="نام کاربری GitHub خود را وارد کنید: "
set /p REPO_NAME="نام مخزن را وارد کنید (پیش‌فرض: xray-shield-pro): "
if "%REPO_NAME%"=="" set REPO_NAME=xray-shield-pro

echo.
echo [2/5] 📁 مقداردهی اولیه Git...
git init
git add .
git commit -m "🛡️ XRay Shield Pro - سیستم ضد DPI نسل جدید"
git branch -M main

echo.
echo [3/5] 🔗 اتصال به GitHub...
git remote remove origin >nul 2>&1
git remote add origin https://github.com/%GITHUB_USER%/%REPO_NAME%.git

echo.
echo [4/5] 📤 ارسال فایل‌ها به GitHub...
git push -u origin main --force

echo.
echo [5/5] ✅ تمام شد!
echo.
echo ╔══════════════════════════════════════════════╗
echo ║  ✅ فایل‌ها با موفقیت ارسال شدند!            ║
echo ╠══════════════════════════════════════════════╣
echo ║  📍 آدرس مخزن:                               ║
echo ║  https://github.com/%GITHUB_USER%/%REPO_NAME%
echo ║                                              ║
echo ║  🌐 بعد از فعال‌سازی GitHub Pages:           ║
echo ║  https://%GITHUB_USER%.github.io/%REPO_NAME%/
echo ╠══════════════════════════════════════════════╣
echo ║  ⚡ فعال‌سازی GitHub Pages:                  ║
echo ║  1. Settings → Pages                         ║
echo ║  2. Branch: gh-pages                         ║
echo ║  3. Folder: / (root)                         ║
echo ║  4. Save                                     ║
echo ╚══════════════════════════════════════════════╝
echo.
pause
