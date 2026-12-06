@echo off
rem 爆裂将棋を Vercel（本番）へ公開する。ダブルクリックで実行。
cd /d "%~dp0"
set "PATH=D:\game\.tools\node-v24.18.0-win-x64;%PATH%"
echo building... > deploy_log.txt
call npm run build >> deploy_log.txt 2>&1
call npm test >> deploy_log.txt 2>&1
if errorlevel 1 (
  echo TEST FAILED. 公開を中止しました。 >> deploy_log.txt
  type deploy_log.txt
  pause
  exit /b 1
)
echo linking... >> deploy_log.txt
if not exist ".vercel\project.json" call npx --yes vercel@59.10.0 link --yes --project bakuretsu-shogi --scope team_DEVj2yi4DRszpkMFlnwQeOHW >> deploy_log.txt 2>&1
echo deploying... >> deploy_log.txt
call npx --yes vercel@59.10.0 deploy --prod --yes --scope team_DEVj2yi4DRszpkMFlnwQeOHW >> deploy_log.txt 2>&1
echo EXIT %ERRORLEVEL% >> deploy_log.txt
type deploy_log.txt
echo.
echo Done. 上に表示された URL が公開ページです。
pause
