# 将项目上传到GitHub指南

本指南将帮助您将chatweb项目上传到GitHub，同时排除models目录。

## 准备工作

1. 确保您已安装Git：https://git-scm.com/downloads
2. 确保您有GitHub账号：https://github.com/
3. 在GitHub上创建一个新的空仓库

## 步骤1：初始化Git仓库

打开命令提示符或PowerShell，导航到项目根目录，然后执行以下命令：

```bash
# 导航到项目根目录
cd f:\chatweb

# 初始化Git仓库
git init
```

## 步骤2：添加远程仓库

```bash
# 替换 <your-github-repo-url> 为您的GitHub仓库URL
git remote add origin <your-github-repo-url>
```

例如：
```bash
git remote add origin https://github.com/your-username/chatweb.git
```

## 步骤3：添加文件并提交

```bash
# 添加所有文件（除了.gitignore中排除的文件）
git add .

# 提交更改
git commit -m "Initial commit"
```

## 步骤4：推送到GitHub

```bash
# 推送到GitHub的main分支
git push -u origin main
```

## 关于.gitignore文件

我已经帮您更新了.gitignore文件，确保以下文件不会被提交到GitHub：

- 所有node_modules目录
- 所有构建输出目录（dist, build等）
- 环境变量文件（.env等）
- 模型目录（models/）
- 临时文件、缓存文件
- 编辑器配置文件
- 等等

## 注意事项

1. **models目录**：由于您要求排除models目录，我已经在.gitignore中添加了这个规则。确保所有大型模型文件都放在models目录下，这样它们就不会被上传到GitHub。

2. **敏感信息**：确保没有在代码中硬编码敏感信息（如API密钥、密码等），这些信息应该放在.env文件中。

3. **依赖**：项目的依赖（node_modules）不会被上传到GitHub，其他开发者需要运行`npm install`来安装依赖。

4. **本地启动脚本**：启动和停止服务的批处理文件（启动服务.bat, 停止服务.bat, install_deps.bat）也被排除在版本控制之外，因为它们可能包含特定于您本地环境的配置。

## 后续步骤

上传成功后，您可以：

1. 在GitHub上查看您的仓库
2. 邀请其他开发者协作
3. 设置GitHub Actions进行持续集成
4. 添加更多文档说明项目的使用方法和贡献指南

如果您在上传过程中遇到任何问题，请参考GitHub的官方文档：https://docs.github.com/zh/get-started