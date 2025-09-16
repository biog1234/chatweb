const express = require('express');
const cors = require('cors');
const axios = require('axios');
const { spawn } = require('child_process');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// 中间件
app.use(cors());
app.use(express.json());

// 存储聊天历史（在实际应用中，您可能会使用数据库）
let chatHistory = [];

// 存储可用模型列表
let availableModels = [];
let currentModel = null;

// 初始化时获取可用模型
initializeModels();

// 初始化可用模型
async function initializeModels() {
  try {
    console.log('🔄 正在扫描可用模型...');
    const models = await getAvailableModels();
    availableModels = models;
    
    if (models.length > 0) {
      currentModel = models[0].name; // 默认使用第一个模型
      console.log(`🤖 找到 ${models.length} 个可用模型，默认使用: ${currentModel}`);
      models.forEach(model => {
        console.log(`  - ${model.name} (${model.architecture})`);
      });
    } else {
      console.log('⚠️  未找到可用模型，将使用模拟模式');
    }
  } catch (error) {
    console.error('❗ 初始化模型失败:', error.message);
    console.log('🔄 将使用模拟模式');
  }
}

// 检测可用的Python命令
function getPythonCommand() {
  const { execSync } = require('child_process');
  try {
    execSync('python3 --version', { stdio: 'ignore' });
    return 'python3';
  } catch (e) {
    try {
      execSync('python --version', { stdio: 'ignore' });
      return 'python';
    } catch (e) {
      console.error('❌ 未找到Python解释器。请确保Python已安装并添加到PATH环境变量中。');
      return null;
    }
  }
}

// 获取可用模型列表
async function getAvailableModels() {
  return new Promise((resolve, reject) => {
    const pythonScript = path.join(__dirname, 'model_inference.py');
    console.log(`🔍 扫描本地模型...`);
    
    const pythonCommand = getPythonCommand();
    if (!pythonCommand) {
      reject(new Error('未找到Python解释器'));
      return;
    }
    
    const pythonProcess = spawn(pythonCommand, [pythonScript, '--action', 'list'], {
      cwd: __dirname,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
    });
    
    let output = '';
    let errorOutput = '';
    
    pythonProcess.stdout.setEncoding('utf8');
    pythonProcess.stderr.setEncoding('utf8');
    
    pythonProcess.stdout.on('data', (data) => {
      output += data;
    });
    
    pythonProcess.stderr.on('data', (data) => {
      errorOutput += data;
    });
    
    pythonProcess.on('close', (code) => {
      console.log(`模型扫描完成，退出码: ${code}`);
      
      if (code === 0) {
        try {
          // 查找JSON输出
          const lines = output.split('\n');
          let jsonStart = -1;
          for (let i = 0; i < lines.length; i++) {
            if (lines[i].includes('=== FINAL RESULT ===')) {
              jsonStart = i + 1;
              break;
            }
          }
          
          if (jsonStart >= 0) {
            const jsonOutput = lines.slice(jsonStart).join('\n').trim();
            const result = JSON.parse(jsonOutput);
            
            if (result.success) {
              console.log(`✅ 成功找到 ${result.models.length} 个模型`);
              resolve(result.models);
            } else {
              console.error(`❌ 模型扫描失败: ${result.error}`);
              reject(new Error(result.error || '获取模型列表失败'));
            }
          } else {
            console.error('未找到JSON输出标记');
            reject(new Error('未找到有效的JSON输出'));
          }
        } catch (error) {
          console.error('解析JSON失败:', error);
          reject(new Error('解析模型列表响应失败: ' + error.message));
        }
      } else {
        reject(new Error(`Python脚本退出，退出码: ${code}\n错误信息: ${errorOutput}`));
      }
    });
    
    pythonProcess.on('error', (error) => {
      console.error('启动Python脚本失败:', error);
      reject(new Error('启动Python脚本失败: ' + error.message));
    });
  });
}

// 使用本地模型生成回复
async function generateLocalModelResponse(prompt, modelName = null) {
  return new Promise((resolve, reject) => {
    const useModel = modelName || currentModel;
    
    if (!useModel) {
      reject(new Error('没有可用的模型'));
      return;
    }
    
    console.log(`🤖 开始使用模型 ${useModel} 生成回复...`);
    console.log(`📝 输入提示: ${prompt.substring(0, 100)}${prompt.length > 100 ? '...' : ''}`);
    
    const pythonScript = path.join(__dirname, 'model_inference.py');
    const pythonCommand = getPythonCommand();
    if (!pythonCommand) {
      reject(new Error('未找到Python解释器'));
      return;
    }
    
    const pythonProcess = spawn(pythonCommand, [
      pythonScript,
      '--action', 'chat',
      '--model', useModel,
      '--prompt', prompt,
      '--max_length', '256',
      '--temperature', '0.7'
    ], {
      cwd: __dirname,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
    });
    
    let output = '';
    let errorOutput = '';
    
    pythonProcess.stdout.setEncoding('utf8');
    pythonProcess.stderr.setEncoding('utf8');
    
    pythonProcess.stdout.on('data', (data) => {
      console.log('Python输出:', data);
      output += data;
    });
    
    pythonProcess.stderr.on('data', (data) => {
      console.log('Python错误:', data);
      errorOutput += data;
    });
    
    pythonProcess.on('close', (code) => {
      console.log(`Python推理完成，退出码: ${code}`);
      
      if (code === 0) {
        try {
          // 简化JSON查找逻辑
          const jsonMatches = output.match(/\{[^}]*"success"[^}]*"response"[^}]*\}/g);
          
          if (jsonMatches && jsonMatches.length > 0) {
            // 取最后一个JSON匹配
            const jsonOutput = jsonMatches[jsonMatches.length - 1];
            console.log('解析响应JSON:', jsonOutput);
            const result = JSON.parse(jsonOutput);
            
            if (result.success && result.response && !result.response.startsWith('Error')) {
              console.log(`✅ 生成成功: ${result.response.substring(0, 100)}${result.response.length > 100 ? '...' : ''}`);
              resolve(result.response);
            } else {
              const errorMsg = result.error || result.response || '模型生成回复失败';
              console.error(`❌ 生成失败: ${errorMsg}`);
              reject(new Error(errorMsg));
            }
          } else {
            console.error('未找到有效的JSON响应');
            console.error('输出片段:', output.substring(output.length - 200));
            reject(new Error('无法解析模型响应'));
          }
        } catch (error) {
          console.error('解析JSON失败:', error);
          console.error('输出片段:', output.substring(output.length - 200));
          reject(new Error('解析模型响应失败: ' + error.message));
        }
      } else {
        reject(new Error(`模型推理失败，退出码: ${code}\n错误信息: ${errorOutput}`));
      }
    });
    
    pythonProcess.on('error', (error) => {
      console.error('启动模型推理失败:', error);
      reject(new Error('启动模型推理失败: ' + error.message));
    });
  });
}
// 聊天API接口
app.post('/api/chat', async (req, res) => {
  try {
    const { message, model } = req.body;
    
    if (!message) {
      return res.status(400).json({ error: '消息不能为空' });
    }

    // 将用户消息添加到历史记录
    const userMessage = {
      id: Date.now(),
      role: 'user',
      content: message,
      timestamp: new Date().toISOString()
    };
    chatHistory.push(userMessage);

    // 使用本地模型或模拟响应
    let aiResponse;
    const useModel = model || currentModel;
    
    if (availableModels.length > 0 && useModel) {
      try {
        console.log(`🤖 使用模型 ${useModel} 生成回复...`);
        aiResponse = await generateLocalModelResponse(message, useModel);
      } catch (error) {
        console.error('本地模型生成失败:', error.message);
        aiResponse = `抱歉，模型生成回复时出现错误: ${error.message}`;
      }
    } else {
      // 使用模拟响应
      aiResponse = await simulateAIResponse(message);
    }
    
    const assistantMessage = {
      id: Date.now() + 1,
      role: 'assistant',
      content: aiResponse,
      model: useModel || 'simulator',
      timestamp: new Date().toISOString()
    };
    chatHistory.push(assistantMessage);

    res.json({
      success: true,
      message: assistantMessage,
      history: chatHistory,
      availableModels: availableModels
    });

  } catch (error) {
    console.error('聊天API错误:', error);
    res.status(500).json({ 
      error: '服务器内部错误',
      details: error.message 
    });
  }
});

// 获取聊天历史
app.get('/api/chat/history', (req, res) => {
  res.json({
    success: true,
    history: chatHistory,
    currentModel: currentModel,
    availableModels: availableModels
  });
});

// 获取可用模型列表
app.get('/api/models', (req, res) => {
  res.json({
    success: true,
    models: availableModels,
    currentModel: currentModel
  });
});

// 切换当前使用的模型
app.post('/api/models/switch', (req, res) => {
  const { modelName } = req.body;
  
  if (!modelName) {
    return res.status(400).json({ error: '模型名称不能为空' });
  }
  
  const model = availableModels.find(m => m.name === modelName);
  if (!model) {
    return res.status(404).json({ error: '未找到指定模型' });
  }
  
  currentModel = modelName;
  console.log(`🔄 已切换到模型: ${modelName}`);
  
  res.json({
    success: true,
    message: `已切换到模型: ${modelName}`,
    currentModel: currentModel,
    modelInfo: model
  });
});

// 清除聊天历史
app.delete('/api/chat/history', (req, res) => {
  chatHistory = [];
  res.json({
    success: true,
    message: '聊天历史已清除'
  });
});

// 模拟AI响应函数（您可以替换为实际的大模型API调用）
async function simulateAIResponse(userMessage) {
  // 这里您可以集成OpenAI、Claude、ChatGLM等大模型API
  // 示例：调用OpenAI API
  /*
  const response = await axios.post('https://api.openai.com/v1/chat/completions', {
    model: 'gpt-3.5-turbo',
    messages: [
      { role: 'system', content: '你是一个helpful assistant.' },
      { role: 'user', content: userMessage }
    ],
    max_tokens: 1000
  }, {
    headers: {
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json'
    }
  });
  
  return response.data.choices[0].message.content;
  */

  // 模拟响应
  const responses = [
    `我理解您说的"${userMessage}"。作为AI助手，我很乐意为您提供帮助！`,
    `关于"${userMessage}"这个话题，我想分享一些想法...`,
    `这是一个很有趣的问题："${userMessage}"。让我来详细分析一下。`,
    `感谢您的提问："${userMessage}"。这确实值得深入讨论。`
  ];
  
  // 模拟延迟
  await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));
  
  return responses[Math.floor(Math.random() * responses.length)];
}

// 健康检查端点
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`🚀 聊天服务器运行在端口 ${PORT}`);
  console.log(`📱 API地址: http://localhost:${PORT}/api`);
  console.log(`💬 聊天接口: http://localhost:${PORT}/api/chat`);
});