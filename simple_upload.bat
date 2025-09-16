@echo off
chcp 65001 > nul

REM GitHub repository configuration
set GITHUB_REPO_URL=https://github.com/biog1234/chatweb.git
set BRANCH_NAME=main

REM Check if Git is installed
where git > nul
if %errorlevel% neq 0 (
    echo Git is not installed or not in PATH.
    echo Please download and install Git from https://git-scm.com/downloads
    pause
    exit /b 1
)

REM Initialize Git repository if not exists
if not exist ".git" (
    echo Initializing Git repository...
    git init
    if %errorlevel% neq 0 (
        echo Failed to initialize Git repository
        pause
        exit /b 1
    )
)

REM Set up remote repository
set REMOTE_URL=https://github.com/biog1234/chatweb.git
git remote remove origin > nul 2>&1
git remote add origin %REMOTE_URL%
if %errorlevel% neq 0 (
    echo Failed to set up remote repository
    pause
    exit /b 1
)

REM Set branch name
git branch -M %BRANCH_NAME%

REM Add all files
git add .
if %errorlevel% neq 0 (
    echo Failed to add files
    pause
    exit /b 1
)

REM Commit changes
set COMMIT_MESSAGE=Initial commit
git commit -m "%COMMIT_MESSAGE%"
if %errorlevel% neq 0 (
    echo Commit failed, maybe no changes to commit
    git commit -am "%COMMIT_MESSAGE%"
    if %errorlevel% neq 0 (
        echo Force commit also failed, please check manually
        pause
        exit /b 1
    )
)

REM Push to GitHub
echo Pushing to GitHub...
git push -u origin %BRANCH_NAME%
if %errorlevel% neq 0 (
    echo Push failed! Possible reasons:
    echo 1. GitHub repository does not exist - please create an empty repository first
    echo 2. Permission issues - make sure you have access to push to this repository
    echo 3. Network issues - check your internet connection
    echo 4. Repository has existing content - try force push:
    echo    git push -u origin %BRANCH_NAME% --force
    pause
    exit /b 1
)

echo Successfully pushed to GitHub repository!
echo Repository URL: %GITHUB_REPO_URL%
pause