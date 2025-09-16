# AI聊天Web服务器 - 本地模型集成版

## 🎯 更新内容

已成功将您的聊天Web服务器升级为支持本地大模型的版本！主要改进包括：

### ✨ 新增功能

1. **本地模型支持**
   - 自动扫描 `models/` 目录下的大模型
   - 当前检测到：MobileLLM-R1-950M 模型
   - 支持多种模型格式（safetensors, pytorch等）

2. **模型选择器**
   - 界面顶部新增模型选择按钮
   - 支持实时切换不同模型
   - 显示模型架构和描述信息

3. **Python集成**
   - 使用Python脚本处理模型推理（符合您的数据处理偏好）
   - 基于transformers库的高效推理
   - 支持CPU和GPU加速

### 🛠️ 技术架构

```
前端 (React + Vite)
    ↓ HTTP API
后端 (Node.js + Express)
    ↓ spawn
Python推理脚本 (transformers + torch)
    ↓ 直接调用
本地模型文件 (models/*)
```

### 📂 项目结构

```
f:\chatweb\
├── backend\
│   ├── server.js              # 主服务器（已更新）
│   ├── model_inference.py     # Python推理脚本
│   ├── test_env.py           # 环境测试脚本
│   ├── requirements.txt      # Python依赖
│   └── install_deps.bat      # 依赖安装脚本
├── frontend\
│   └── src\components\
│       ├── ChatWindow.jsx    # 聊天界面（已更新）
│       └── ChatWindow.css    # 样式（已更新）
└── models\
    └── MobileLLM-R1-950M\    # 您的本地模型
```

### 🚀 使用方法

1. **安装Python依赖**（如果还未安装）
   ```bash
   cd backend
   pip install torch transformers accelerate safetensors
   ```

2. **启动服务器**
   - 后端已在运行: `http://localhost:3001`
   - 前端已在运行: `http://localhost:5173`

3. **使用聊天功能**
   - 点击顶部的模型选择按钮切换模型
   - 输入消息开始与本地模型对话
   - 如果Python环境未就绪，会自动使用模拟模式

### 🔧 配置选项

#### 支持的模型格式
- Hugging Face transformers格式
- 包含config.json的模型目录
- 支持.safetensors和.bin权重文件

#### 推理参数
可在`model_inference.py`中调整：
- `max_new_tokens`: 最大生成长度
- `temperature`: 创造性参数
- `do_sample`: 是否启用采样

### 📊 API接口

新增的API端点：

- `GET /api/models` - 获取可用模型列表
- `POST /api/models/switch` - 切换当前模型
- `POST /api/chat` - 聊天接口（支持model参数）

### ⚡ 性能优化

- 模型懒加载：仅在首次使用时加载
- 内存管理：自动释放未使用模型
- 设备检测：自动选择CPU/GPU

### 🔍 故障排除

如果遇到问题：

1. **Python依赖缺失**
   ```bash
   cd backend
   python test_env.py --action test
   ```

2. **模型未检测到**
   ```bash
   python test_env.py --action list
   ```

3. **查看服务器日志**
   - 后端控制台会显示模型扫描结果
   - 浏览器开发者工具查看前端错误

### 🎉 测试体验

现在您可以：
1. 点击工具面板中的预览按钮打开聊天界面
2. 尝试点击顶部的模型选择器
3. 与本地MobileLLM模型进行对话
4. 观察模型切换和推理过程

恭喜！您的AI聊天Web服务器现在已经完全支持本地大模型，并且可以轻松扩展支持更多模型！🎊