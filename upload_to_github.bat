@echo off
chcp 65001 > nul

REM 配置GitHub仓库信息
set GITHUB_REPO_URL=https://github.com/biog1234/chatweb.git
set BRANCH_NAME=main

REM 检查是否已初始化Git仓库
if not exist ".git" (
    echo 正在初始化Git仓库...
    git init
    if errorlevel 1 (
        echo 初始化Git仓库失败，请确保已安装Git并添加到环境变量
        pause
        exit /b 1
    )
)

REM 设置远程仓库
echo 正在设置远程仓库...
git remote remove origin 2> nul
set REMOTE_URL="https://github.com/biog1234/chatweb.git"
git remote add origin %REMOTE_URL%
if errorlevel 1 (
    echo 设置远程仓库失败
    pause
    exit /b 1
)

REM 重命名默认分支为主分支
echo 正在设置分支...
git branch -M %BRANCH_NAME%

REM 检查是否有未跟踪的文件
git add .
if errorlevel 1 (
    echo 添加文件失败
    pause
    exit /b 1
)

REM 提交更改
set COMMIT_MESSAGE="Initial commit"
echo 正在提交更改...
git commit -m %COMMIT_MESSAGE%
if errorlevel 1 (
    echo 提交失败，可能没有任何更改
    echo 尝试使用强制提交...
    git commit -am %COMMIT_MESSAGE%
    if errorlevel 1 (
        echo 强制提交也失败，请手动检查
        pause
        exit /b 1
    )
)

REM 推送到GitHub
echo 正在推送到GitHub...
git push -u origin %BRANCH_NAME%
if errorlevel 1 (
    echo 推送失败！可能的原因：
    echo 1. GitHub仓库不存在 - 请先在GitHub上创建一个空仓库
    echo 2. 权限问题 - 请确保您有权限推送到该仓库
    echo 3. 网络问题 - 请检查您的网络连接
    echo 4. 仓库已有内容 - 尝试使用强制推送：
    echo    git push -u origin %BRANCH_NAME% --force
    pause
    exit /b 1
)

echo 成功推送到GitHub仓库！
echo 项目地址：%GITHUB_REPO_URL%
pause