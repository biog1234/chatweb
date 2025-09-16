#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
本地大模型推理脚本
支持多个模型选择和直接调用
"""

import os
import sys
import json
import argparse
from pathlib import Path
from typing import Dict, List, Optional

# 强制设置UTF-8编码
os.environ['PYTHONIOENCODING'] = 'utf-8'

# Windows系统UTF-8输出修复
if sys.platform == "win32":
    import io
    import codecs
    
    # 重新包装标准输出
    if hasattr(sys.stdout, 'buffer'):
        sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
    if hasattr(sys.stderr, 'buffer'):
        sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')

try:
    from transformers import AutoTokenizer, AutoModelForCausalLM, pipeline
    import torch
except ImportError:
    print("ERROR: 缺少必要的依赖包。请运行: pip install transformers torch")
    sys.exit(1)

class LocalModelManager:
    """本地大模型管理器"""
    
    def __init__(self, models_dir: str = "../models"):
        self.models_dir = Path(models_dir).resolve()
        self.loaded_models = {}
        self.available_models = self._scan_models()
    
    def _scan_models(self) -> List[Dict]:
        """扫描models目录下的可用模型"""
        models = []
        
        if not self.models_dir.exists():
            return models
        
        for model_path in self.models_dir.iterdir():
            if model_path.is_dir():
                # 检查是否包含必要的模型文件
                config_file = model_path / "config.json"
                tokenizer_file = model_path / "tokenizer.json"
                model_files = list(model_path.glob("*.safetensors")) or list(model_path.glob("pytorch_model.bin"))
                
                if config_file.exists() and tokenizer_file.exists() and model_files:
                    # 读取模型配置
                    try:
                        with open(config_file, 'r', encoding='utf-8') as f:
                            config = json.load(f)
                        
                        model_info = {
                            "name": model_path.name,
                            "path": str(model_path),
                            "architecture": config.get("architectures", ["Unknown"])[0],
                            "vocab_size": config.get("vocab_size", 0),
                            "description": f"本地模型: {model_path.name}"
                        }
                        models.append(model_info)
                        
                    except Exception as e:
                        print(f"警告: 无法读取模型配置 {model_path}: {e}")
        
        return models
    
    def get_available_models(self) -> List[Dict]:
        """获取可用模型列表"""
        return self.available_models
    
    def load_model(self, model_name: str) -> bool:
        """Load specified model"""
        if model_name in self.loaded_models:
            print(f"Model {model_name} already loaded")
            return True
        
        model_info = None
        for model in self.available_models:
            if model["name"] == model_name:
                model_info = model
                break
        
        if not model_info:
            print(f"Error: Model {model_name} not found in available models")
            return False
        
        try:
            print(f"Loading model: {model_name} from {model_info['path']}")
            
            # Check CUDA availability
            device = "cuda" if torch.cuda.is_available() else "cpu"
            print(f"Using device: {device}")
            
            # Load tokenizer with error handling
            print("Loading tokenizer...")
            tokenizer = AutoTokenizer.from_pretrained(
                model_info["path"],
                trust_remote_code=True,
                local_files_only=True
            )
            
            # Add padding token if missing
            if tokenizer.pad_token is None:
                tokenizer.pad_token = tokenizer.eos_token
                print("Added padding token")
            
            print(f"Tokenizer loaded. Vocab size: {len(tokenizer)}")
            
            # Load model with appropriate settings
            print("Loading model...")
            model = AutoModelForCausalLM.from_pretrained(
                model_info["path"],
                trust_remote_code=True,
                local_files_only=True,
                torch_dtype=torch.float16 if device == "cuda" else torch.float32,
                # device_map="auto" if device == "cuda" else None,
                device_map="auto" ,
                # low_cpu_mem_usage=True
            )
            
            print(f"Model loaded. Parameters: ~{sum(p.numel() for p in model.parameters()) / 1e6:.1f}M")
            
            # Create pipeline
            print("Creating pipeline...")
            pipe = pipeline(
                "text-generation",
                model=model,
                tokenizer=tokenizer,
                # Remove device parameter when using accelerate
                return_full_text=False
            )
            
            self.loaded_models[model_name] = {
                "pipeline": pipe,
                "tokenizer": tokenizer,
                "model": model,
                "info": model_info
            }
            
            print(f"Model {model_name} loaded successfully")
            return True
            
        except Exception as e:
            print(f"Error loading model {model_name}: {str(e)}")
            import traceback
            traceback.print_exc()
            return False
    
    def generate_response(self, model_name: str, prompt: str, max_length: int = 512, temperature: float = 0.7) -> str:
        """Generate response using local model"""
        print(f"Starting inference with model: {model_name}")
        print(f"Prompt: {prompt[:100]}..." if len(prompt) > 100 else f"Prompt: {prompt}")
        
        if model_name not in self.loaded_models:
            print(f"Model {model_name} not loaded, loading now...")
            if not self.load_model(model_name):
                return "Error: Failed to load model"
        
        try:
            model_data = self.loaded_models[model_name]
            pipeline = model_data["pipeline"]
            
            # Format prompt for chat
            formatted_prompt = self._format_chat_prompt(prompt, model_name)
            print(f"Formatted prompt: {formatted_prompt}")
            
            # Generate response with error handling
            print("Starting model generation...")
            outputs = pipeline(
                formatted_prompt,
                max_new_tokens=max_length,
                temperature=temperature,
                do_sample=True,
                pad_token_id=pipeline.tokenizer.eos_token_id,
                eos_token_id=pipeline.tokenizer.eos_token_id,
                repetition_penalty=1.1,
                return_full_text=False
            )
            
            print(f"Model generation completed. Outputs: {len(outputs)} items")
            
            if outputs and len(outputs) > 0:
                raw_response = outputs[0]["generated_text"].strip()
                print(f"Raw response: {raw_response}")
                
                # Clean response
                cleaned_response = self._clean_response(raw_response, formatted_prompt)
                print(f"Cleaned response: {cleaned_response}")
                
                if cleaned_response:
                    return cleaned_response
                else:
                    return "I understand your message, but I'm still learning how to respond appropriately."
            else:
                return "Sorry, the model did not generate a response."
                
        except Exception as e:
            error_msg = f"Generation error: {str(e)}"
            print(error_msg)
            import traceback
            traceback.print_exc()
            return f"Error during generation: {str(e)}"
    
    def _format_chat_prompt(self, user_message: str, model_name: str) -> str:
        """Format chat prompt for different models"""
        # For MobileLLM and similar models, use a simple chat format
        if "mobile" in model_name.lower() or "llama" in model_name.lower():
            return f"User: {user_message}\nAssistant:"
        else:
            # Generic format
            return f"Human: {user_message}\nAssistant:"
    
    def _clean_response(self, response: str, prompt: str) -> str:
        """Clean model response"""
        # Remove prompt part if present
        if response.startswith(prompt):
            response = response[len(prompt):].strip()
        
        # Remove special tokens
        special_tokens = ["<|endoftext|>", "</s>", "<s>", "[INST]", "[/INST]"]
        for token in special_tokens:
            response = response.replace(token, "").strip()
        
        # Find first complete sentence or reasonable stopping point
        sentences_end = ["。", "！", "？", ".", "!", "?", "\n\n"]
        for i, char in enumerate(response):
            if char in sentences_end and i > 20:  # At least 20 characters
                return response[:i+1].strip()
        
        # If no sentence ending found, return first 200 characters
        if len(response) > 200:
            return response[:200].strip() + "..."
        
        return response.strip()

def safe_json_output(data):
    """安全的JSON输出，确保中文正常显示"""
    try:
        # 尝试使用UTF-8编码输出
        json_str = json.dumps(data, ensure_ascii=False, indent=2)
        print(json_str)
        # 刷新输出缓冲区
        sys.stdout.flush()
    except Exception as e:
        # 如果失败，尝试ASCII模式
        try:
            json_str = json.dumps(data, ensure_ascii=True, indent=2)
            print(json_str)
            sys.stdout.flush()
        except Exception as e2:
            # 最后的fallback
            print('{"success": false, "error": "JSON encoding failed"}')
            sys.stdout.flush()

def main():
    # 再次确保编码设置
    if sys.platform == "win32":
        import io
        if hasattr(sys.stdout, 'buffer'):
            sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
        if hasattr(sys.stderr, 'buffer'):
            sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')
    
    parser = argparse.ArgumentParser(description="本地大模型推理")
    parser.add_argument("--action", choices=["list", "chat"], required=True, help="操作类型")
    parser.add_argument("--model", type=str, help="模型名称")
    parser.add_argument("--prompt", type=str, help="输入prompt")
    parser.add_argument("--max_length", type=int, default=512, help="最大生成长度")
    parser.add_argument("--temperature", type=float, default=0.7, help="温度参数")
    
    args = parser.parse_args()
    
    # 初始化模型管理器
    manager = LocalModelManager()
    
    if args.action == "list":
        # List available models
        models = manager.get_available_models()
        result = {
            "success": True,
            "models": models
        }
        print("=== FINAL RESULT ===")
        safe_json_output(result)
    
    elif args.action == "chat":
        if not args.model or not args.prompt:
            result = {
                "success": False,
                "error": "Missing required parameters: model and prompt"
            }
            safe_json_output(result)
            return
        
        # 生成回复
        response = manager.generate_response(
            args.model, 
            args.prompt, 
            args.max_length, 
            args.temperature
        )
        
        result = {
            "success": True,
            "response": response,
            "model": args.model
        }
        safe_json_output(result)

if __name__ == "__main__":
    main()