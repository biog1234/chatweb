import React, { useState, useRef, useEffect } from 'react';
import './ChatWindow.css';

const ChatWindow = () => {
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [availableModels, setAvailableModels] = useState([]);
  const [currentModel, setCurrentModel] = useState(null);
  const [showModelSelector, setShowModelSelector] = useState(false);
  const messagesEndRef = useRef(null);

  // 自动滚动到最新消息
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(scrollToBottom, [messages]);
  
  // 初始化时获取模型列表
  useEffect(() => {
    fetchModels();
    fetchChatHistory();
  }, []);
  
  // 获取可用模型列表
  const fetchModels = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/models');
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setAvailableModels(data.models);
          setCurrentModel(data.currentModel);
        }
      }
    } catch (error) {
      console.error('获取模型列表失败:', error);
    }
  };
  
  // 获取聊天历史
  const fetchChatHistory = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/chat/history');
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setMessages(data.history);
          if (data.currentModel) {
            setCurrentModel(data.currentModel);
          }
          if (data.availableModels) {
            setAvailableModels(data.availableModels);
          }
        }
      }
    } catch (error) {
      console.error('获取聊天历史失败:', error);
    }
  };

  // 发送消息
  const sendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const userMessage = {
      id: Date.now(),
      role: 'user',
      content: inputMessage,
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);

    try {
      const response = await fetch('http://localhost:3001/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          message: inputMessage,
          model: currentModel
        })
      });

      if (!response.ok) {
        throw new Error('网络请求失败');
      }

      const data = await response.json();
      
      if (data.success) {
        setMessages(prev => [...prev, data.message]);
        // 更新可用模型列表（如果有的话）
        if (data.availableModels) {
          setAvailableModels(data.availableModels);
        }
      } else {
        throw new Error(data.error || '发送消息失败');
      }
    } catch (error) {
      console.error('发送消息错误:', error);
      const errorMessage = {
        id: Date.now(),
        role: 'assistant',
        content: `抱歉，发送消息时出现错误：${error.message}`,
        timestamp: new Date().toISOString(),
        isError: true
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // 处理回车键发送
  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // 切换模型
  const switchModel = async (modelName) => {
    try {
      const response = await fetch('http://localhost:3001/api/models/switch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ modelName })
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setCurrentModel(data.currentModel);
          setShowModelSelector(false);
          
          // 添加系统消息
          const systemMessage = {
            id: Date.now(),
            role: 'system',
            content: `已切换到模型: ${modelName}`,
            timestamp: new Date().toISOString()
          };
          setMessages(prev => [...prev, systemMessage]);
        }
      }
    } catch (error) {
      console.error('切换模型失败:', error);
    }
  };

  // 清除聊天历史
  const clearChat = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/chat/history', {
        method: 'DELETE'
      });
      
      if (response.ok) {
        setMessages([]);
      }
    } catch (error) {
      console.error('清除聊天历史失败:', error);
    }
  };

  // 获取模型显示名称
  const getModelDisplayName = (modelName) => {
    if (!modelName) return '模拟模式';
    const model = availableModels.find(m => m.name === modelName);
    return model ? `${model.name} (${model.architecture})` : modelName;
  };

  // 格式化时间
  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="chat-window">
      <div className="chat-header">
        <h1>AI 聊天助手</h1>
        <div className="header-controls">
          <div className="model-selector">
            <button 
              className="model-btn"
              onClick={() => setShowModelSelector(!showModelSelector)}
              disabled={isLoading}
            >
              🤖 {getModelDisplayName(currentModel)}
            </button>
            {showModelSelector && availableModels.length > 0 && (
              <div className="model-dropdown">
                {availableModels.map((model) => (
                  <div
                    key={model.name}
                    className={`model-option ${currentModel === model.name ? 'active' : ''}`}
                    onClick={() => switchModel(model.name)}
                  >
                    <div className="model-name">{model.name}</div>
                    <div className="model-info">{model.architecture}</div>
                    <div className="model-desc">{model.description}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button onClick={clearChat} className="clear-btn">
            清除历史
          </button>
        </div>
      </div>
      
      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="welcome-message">
            <p>👋 欢迎使用AI聊天助手！</p>
            <p>请在下方输入您的问题，我会为您提供帮助。</p>
            {availableModels.length > 0 && (
              <p>当前使用模型: <strong>{getModelDisplayName(currentModel)}</strong></p>
            )}
            {availableModels.length === 0 && (
              <p className="warning">⚠️ 未检测到本地模型，将使用模拟模式</p>
            )}
          </div>
        )}
        
        {messages.map((message) => (
          <div
            key={message.id}
            className={`message ${message.role} ${message.isError ? 'error' : ''}`}
          >
            <div className="message-content">
              <div className="message-text">{message.content}</div>
              <div className="message-meta">
                <span className="message-time">
                  {formatTime(message.timestamp)}
                </span>
                {message.model && message.role === 'assistant' && (
                  <span className="message-model">
                    {getModelDisplayName(message.model)}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
        
        {isLoading && (
          <div className="message assistant loading">
            <div className="message-content">
              <div className="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>
      
      <div className="chat-input">
        <div className="input-container">
          <textarea
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="输入您的消息... (按 Enter 发送，Shift+Enter 换行)"
            rows={1}
            disabled={isLoading}
            className="message-input"
          />
          <button
            onClick={sendMessage}
            disabled={!inputMessage.trim() || isLoading}
            className="send-btn"
          >
            {isLoading ? '发送中...' : '发送'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatWindow;