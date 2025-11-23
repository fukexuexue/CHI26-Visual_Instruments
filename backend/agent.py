from httpx._transports.default import T
import requests
import http.client
import ssl
import os
import json
import re
import urllib.parse
from openai import OpenAI
import base64
from PIL import Image
import io
import uuid
from datetime import datetime
from io import BytesIO
import time
import ast
from pydantic import BaseModel

def format(json_str):
    json_str = json_str.replace("'", '"')
    json_str = json_str.replace("\\n", " ")
    json_str = json_str.replace("\n", " ")
    json_str = json_str.replace("prompts ", "prompts")
    json_str = json_str.replace(" prompts", "prompts")
    json_str = json_str.replace("story ", "story")
    json_str = json_str.replace(" story", "story")

    pattern2 = r'"story":\s*"((?:.|\n)*?)"\s*(?=}[^"]*$)'
    match2 = re.search(pattern2, json_str, re.DOTALL)
    if match2:
        original_value = match2.group(1)
        fixed_value = original_value.replace('"', "'")
        json_str = json_str.replace(
            f'"{original_value}"',
            f'"{fixed_value}"'
        )

    return json_str.replace("\\", "")

def format_json(s):
    # 检查输入是否为空或无效
    if not s or not isinstance(s, str) or s.strip() == "":
        return {"story": "", "error": "Empty or invalid input"}
    
    # 先尝试当作标准 JSON 解析；失败再用 Python 字面量解析（支持单引号）
    try:
        data = json.loads(s)
    except json.JSONDecodeError:
        try:
            # 安全地把 Python 风格的字面量（单引号、True/False/None 等）解析为对象
            data = ast.literal_eval(s)
        except (ValueError, SyntaxError) as e:
            # 如果解析失败，返回原始字符串作为story
            print(f"Failed to parse JSON or literal: {e}")
            return {"story": s, "error": f"Parsing failed: {str(e)}"}

    # 递归地把所有字符串值里的双引号换成单引号
    def walk(x):
        if isinstance(x, dict):
            return {k: walk(v) for k, v in x.items()}
        if isinstance(x, list):
            return [walk(i) for i in x]
        if isinstance(x, str):
            return x.replace('"', "'")
        return x

    data = walk(data)
    return data

def extract(text):
    if not text or not isinstance(text, str):
        return ""
    
    matches = list(re.finditer(r'\{.*\}', text, re.DOTALL)) 
    if not matches:
        return ""
    
    first_left = matches[0].start()
    last_right = matches[-1].end()
    extracted = text[first_left:last_right]
    
    # 验证提取的内容是否包含有效的JSON结构
    if not extracted.strip() or extracted.strip() == "{}":
        return ""
    
    return extracted

def clean_base64_string(base64_str):
    if not base64_str:
        return ""
    
    # 处理data URL格式
    if isinstance(base64_str, str) and base64_str.startswith('data:'):
        if ',' in base64_str:
            base64_str = base64_str.split(',', 1)[1]
    
    # 清理空白字符
    base64_str = re.sub(r'\s+', '', base64_str)
    
    # 添加base64填充
    missing_padding = len(base64_str) % 4
    if missing_padding:
        base64_str += '=' * (4 - missing_padding)
    
    return base64_str

def detect_image_format_from_base64(base64_string):
    try:
        # 先清理base64字符串
        cleaned_base64 = clean_base64_string(base64_string)
        
        # 先解码base64字符串获取字节数据
        image_data = base64.b64decode(cleaned_base64)
        header = image_data[:20]
        
        # 检测常见的图片格式文件头
        if header.startswith(b'\xff\xd8\xff'):
            return 'jpeg'
        elif header.startswith(b'\x89PNG\r\n\x1a\n'):
            return 'png'
        elif header.startswith(b'RIFF') and b'WEBP' in header:
            return 'webp'
        elif header.startswith(b'GIF87a') or header.startswith(b'GIF89a'):
            return 'gif'
        elif header.startswith(b'BM'):
            return 'bmp'
        else:
            return 'png'  # 默认返回png而不是jpeg
    except Exception as e:
        print(f"Image format detection error: {e}")
        return 'png'

class result(BaseModel):
    description:str 
    setting:str 
    plot:str 
    name:str

class summary_text(BaseModel): 
    result:list[result]

class keywords(BaseModel):
    keyword:str

class story(BaseModel):
    story1: str
    story2: str
    story3: str
    intention:str
    sketch_information:str

class story1(BaseModel):
    story: str
    intention:str
    sketch_information:str
class Text_Agent:
    def __init__(self):
        self.model = "o4-mini"
        self.api_key = "your-api-key-here"
        self.client = OpenAI(api_key=self.api_key)


    def _create_image_block(self, image):

        image_format = detect_image_format_from_base64(image)
        
        print(f"Detected image format: {image_format}")
        return {
            "type": "image_url",
            "image_url": {
                "url": f"data:image/{image_format};base64,{image}"
            }
        }

    def _make_request(self, messages):

        response = self.client.chat.completions.create(
            model=self.model,
            messages=[{"role": "user", "content": messages}]
        )
        result = response.choices[0].message.content
        
        extracted = extract(result)
        
        try:
            formatted = format_json(format(extracted))
            return formatted
        except json.JSONDecodeError as e:
            print(f"JSON parsing error: {e}")
            print(f"Raw extracted text: {extracted}")
            # 返回一个默认的响应格式
            return {"story": result, "error": "JSON parsing failed"}
        except Exception as e:
            print(f"Unexpected error in _make_request: {e}")
            print(f"Raw result: {result}")
            print(f"Extracted text: {extracted}")
            # 返回原始结果作为story，避免完全失败
            return {"story": result, "error": str(e)}
    
    def summary_text(self, messages):
        # 如果messages是字符串，转换为正确的消息格式
        if isinstance(messages, str):
            content = [{"type": "input_text", "text": messages}]
        else:
            content = messages
            
        response = self.client.responses.parse(
            model="gpt-4o-2024-08-06",
            input=[{"role": "user", "content":  content}],
            text_format= summary_text
        )
        result = response.output_parsed
        print(result)
        # 将 Pydantic 模型转换为字典
        if hasattr(result, 'model_dump'):
            return result.model_dump()
        elif hasattr(result, 'dict'):
            return result.dict()
        else:
            return {"results": []}

    def generate_text_with_two_images(self, base64_image1, base64_image2, prompt):
        if isinstance(base64_image1, bytes):
            base64_image1 = base64.b64encode(base64_image1).decode('utf-8')
        if isinstance(base64_image2, bytes):
            base64_image2 = base64.b64encode(base64_image2).decode('utf-8')
            
        base64_image1 = clean_base64_string(base64_image1)
        base64_image2 = clean_base64_string(base64_image2)
        messages = [
            {"type": "text", "text": prompt},
            self._create_image_block(base64_image1),
            self._create_image_block(base64_image2),
        ]
        return self._make_request(messages)

    def extract_text_with_image(self, image, prompt):
        if isinstance(image, bytes):
            image_base64 = base64.b64encode(image).decode('utf-8')
        else:
            image_base64 = image
        
        image_base64 = clean_base64_string(image_base64)
            
        messages = [
            {"type": "input_text", "text": prompt},
            {"type":"input_image","image_url":f"data:image/png;base64,{image_base64}"},
        ]
        response = self.client.responses.parse(
            model=self.model,
            input=[{"role": "user", "content":  messages}],
            text_format= keywords
        )
        result = response.output_parsed
        if hasattr(result, 'model_dump'):
            return result.model_dump()
        elif hasattr(result, 'dict'):
            return result.dict()
        else:
            return {"results": []} 

    def generate_text_with_image(self, image, prompt):
        if isinstance(image, bytes):
            image_base64 = base64.b64encode(image).decode('utf-8')
        else:
            image_base64 = image
        
        image_base64 = clean_base64_string(image_base64)
            
        messages = [
            {"type": "input_text", "text": prompt},
            {"type":"input_image","image_url":f"data:image/png;base64,{image_base64}"},
        ]
        response = self.client.responses.parse(
            model=self.model,
            input=[{"role": "user", "content":  messages}],
            text_format= story1
        )
        result = response.output_parsed
        if hasattr(result, 'model_dump'):
            return result.model_dump()
        elif hasattr(result, 'dict'):
            return result.dict()
        else:
            return {"results": []} 

    def generate_text_with_image2(self, image, prompt):
        if isinstance(image, bytes):
            image_base64 = base64.b64encode(image).decode('utf-8')
        else:
            image_base64 = image
        
        image_base64 = clean_base64_string(image_base64)
            
        messages = [
            {"type": "input_text", "text": prompt},
            {"type":"input_image","image_url":f"data:image/png;base64,{image_base64}"},
        ]
        response = self.client.responses.parse(
            model=self.model,
            input=[{"role": "user", "content":  messages}],
            text_format= story
        )
        result = response.output_parsed
        if hasattr(result, 'model_dump'):
            return result.model_dump()
        elif hasattr(result, 'dict'):
            return result.dict()
        else:
            return {"results": []} 

    def generate_text(self, prompt):
        messages =[{"type": "text", "text": prompt}]
        
        return self._make_request(messages)
    
class GPT_image_agent:
    def __init__(self):
        self.api_key="your-api-key-here"
        self.client = OpenAI(api_key=self.api_key)
        self.upload_folder = None  # 将在使用时设置 

    def _save_image(self, image):
        if self.upload_folder is None:
            raise ValueError("upload_folder is not set. Please set it before calling _save_image")
            
        if isinstance(image, str):
            # 如果是base64字符串，需要解码为字节
            import base64
            try:
                image_bytes = base64.b64decode(image)
            except Exception as e:
                raise ValueError(f"Invalid base64 string: {e}")
        elif isinstance(image, bytes):
            # 如果已经是字节数据，直接使用
            image_bytes = image
        else:
            raise ValueError(f"Unsupported image type: {type(image)}")
            
        today = datetime.now().strftime("%Y/%m/%d")
        save_dir = os.path.join(self.upload_folder, today)
        os.makedirs(save_dir, exist_ok=True)

        filename = f"{uuid.uuid4()}.png"
        save_path = os.path.join(save_dir, filename)

        with open(save_path, 'wb') as f:
            f.write(image_bytes)

        return filename,f"/static/uploads/{today}/{filename}"

    def generate_image(self, image, prompt):
        if isinstance(image, str):
            try:
                # 使用统一的base64清理函数
                cleaned_image = clean_base64_string(image)
                image_bytes = base64.b64decode(cleaned_image)
                image_file = io.BytesIO(image_bytes)
                image_file.name = "image.png" 
            except Exception as e:
                print(f"Base64 decode error: {e}")
                print(f"Image string length: {len(image) if image else 0}")
                print(f"Image string preview: {image[:100] if image else 'None'}...")
                raise ValueError(f"Invalid base64 string: {e}")
        elif isinstance(image, bytes):
            # 如果已经是字节数据，转换为BytesIO
            image_file = io.BytesIO(image)
            image_file.name = "image.png"
        else:
            # 如果是文件路径或已经是文件对象，直接使用
            image_file = image
        
        result = self.client.images.edit(
            model="gpt-image-1",
            prompt=prompt,
            image=image_file,    
            size="1024x1024"
        )
        image_b64 = result.data[0].b64_json
        image_name,image_url = self._save_image(image_b64)
        return image_name,image_b64,image_url

    def combine(self,images):
        image_content = []
        for image in images:
            # Handle different types of image input
            if hasattr(image, 'read'):  # File object
                # Read the file and convert to base64
                image_data = image.read()
                image_base64 = base64.b64encode(image_data).decode("utf-8")
                image_url = f"data:image/png;base64,{image_base64}"
            elif isinstance(image, str):
                if image.startswith('data:'):
                    image_url = image
                else:
                    image_url = f"data:image/png;base64,{image}"
            else:
                # Assume it's already base64 encoded bytes or other format
                if isinstance(image, bytes):
                    image_base64 = base64.b64encode(image).decode("utf-8")
                else:
                    image_base64 = str(image)
                image_url = f"data:image/png;base64,{image_base64}"
            
            image_content.append({
                "type": "input_image",
                "image_url": image_url
            })
        return image_content
    
    def generate_image_4o(self, images, prompt):
        image_content = [{"type": "input_text", "text": prompt}] + self.combine(images)
        response = self.client.responses.create(
            model="gpt-4o",
            input=[
                {
                "role": "user",
                "content": image_content
                }
            ],
            text={
                "format": {
                "type": "text"
                }
            },
            reasoning={},
            tools=[
                {
               "type": "image_generation",
                "size": "1024x1024",
                "quality": "medium",
                "output_format": "png",
                "background": "auto",
                "moderation": "auto"
                }
            ],
            temperature=1,
            max_output_tokens=2048,
            top_p=1,
            store=True
            )
        image_data = response.output[0].result
        image_name, image_url = self._save_image(image_data)
        return image_name, image_data, image_url

class Flux():
    def __init__(self):
        self.api_key = "e887ac95-ceb6-4b7f-9dfb-d219561398c8"
        self.api_url = "https://api.bfl.ai/v1/flux-kontext-pro"
        self.upload_folder = None  # 将在使用时设置
        print(f"Flux initialized with API key: {self.api_key[:8]}...")
        print(f"API URL: {self.api_url}")
        
    def generate_image(self, figure, prompt, max_retries=3):
        print("=== Flux.generate_image called ===")
        print(f"Prompt: {prompt[:200]}...")
        print(f"Figure type: {type(figure)}")
        print(f"Figure length: {len(figure) if figure else 'None'}")
        
        for retry_count in range(max_retries):
            try:
                print(f"=== 尝试第 {retry_count + 1} 次生成 ===")
                result = self._generate_image_single_attempt(figure, prompt)
                return result
            except Exception as e:
                print(f"第 {retry_count + 1} 次尝试失败: {e}")
                if retry_count < max_retries - 1:
                    print(f"等待 2 秒后重试...")
                    time.sleep(2)
                else:
                    print(f"所有 {max_retries} 次尝试都失败了")
                    raise e

    def _generate_image_single_attempt(self, figure, prompt):
        """单次图像生成尝试"""
        figure_base64=[]
        payload = {
            "output_format": "png",
            "prompt_upsampling": False,
            "safety_tolerance": 0,
            "prompt": prompt,
            "seed": 6,
            "width": 1024,
            "height": 1024,
            "aspect_ratio": '1:1'
        }
        
        if figure is None:
            print("No figure provided, using None")
            pre={"input_image":None}  
        else:    
            length = len(figure)
            print(f"Processing {length} figures")
            for i, the_figure in enumerate(figure):
                print(f"Processing figure {i+1}, type: {type(the_figure)}")
                if isinstance(the_figure, bytes):
                    figure_base64.append(base64.b64encode(the_figure).decode('utf-8'))
                    print(f"Figure {i+1} converted from bytes, length: {len(figure_base64[-1])}")
                else:
                    figure_base64.append(the_figure)
                    print(f"Figure {i+1} is string, length: {len(figure_base64[-1])}")
            
            pre={"input_image":figure_base64[0]}     
            if length==2:
                pre["input_image_2"]=figure_base64[1]
            elif length==3:
                pre["input_image_2"]=figure_base64[1]
                pre["input_image_3"]=figure_base64[2]
            elif length==4:
                pre["input_image_2"]=figure_base64[1]
                pre["input_image_3"]=figure_base64[2]
                pre["input_image_4"]=figure_base64[3]
        
        payload.update(pre)
        print(f"Final payload keys: {list(payload.keys())}")
        
        headers = {
            "x-key": self.api_key,
            "Content-Type": "application/json"
        }

        print("Sending request to Flux API...")
        response = requests.post(url=self.api_url, json=payload, headers=headers)
        print(f"Response status: {response.status_code}")
        
        if response.status_code != 200:
            print(f"Error response: {response.text}")
            raise Exception(f"API request failed with status {response.status_code}")
        
        response_data = response.json()
        print(f"Initial response: {response_data}")
        
        if "id" not in response_data or "polling_url" not in response_data:
            print(f"Invalid response format: {response_data}")
            raise Exception("Invalid response format from Flux API")
        
        # Polling loop
        max_attempts = 120  # 60 seconds max (increased for moderation)
        attempts = 0
        while attempts < max_attempts:
            time.sleep(0.2)  # 减少轮询间隔到0.2秒
            attempts += 1
            print(f"Polling attempt {attempts}... ({(attempts * 0.2):.1f}s elapsed)")
            
            # 使用原始的polling URL，不要修改域名
            polling_url = response_data["polling_url"]
            print(f"Using original polling URL: {polling_url}")
            
            result = requests.get(
                polling_url,
                headers={
                    'accept': 'application/json',
                    'x-key': self.api_key,
                },
                params={'id': response_data["id"]}
            )
            
            if result.status_code != 200:
                print(f"Polling error: {result.status_code} - {result.text}")
                continue
            
            result_data = result.json()
            print(f"Polling result status: {result_data.get('status', 'unknown')}")
            
            if result_data['status'] == 'Ready':
                print("Image generation completed!")
                print(f"Result: {result_data['result']}")
                
                if 'sample' not in result_data['result']:
                    print(f"No sample URL in result: {result_data['result']}")
                    raise Exception("No sample URL in result")
                
                image_url = result_data['result']['sample']
                print(f"Downloading image from: {image_url}")
                
                image_response = requests.get(image_url)
                if image_response.status_code != 200:
                    print(f"Failed to download image: {image_response.status_code}")
                    raise Exception("Failed to download generated image")
                
                print(f"Image downloaded, size: {len(image_response.content)} bytes")
                image_name, image_url = self._save_image(image_response.content)
                print(f"Image saved: {image_name}")
                
                return image_name, image_response.content, image_url
            elif result_data['status'] == 'Failed':
                print(f"Image generation failed: {result_data}")
                raise Exception(f"Image generation failed: {result_data}")
            elif result_data['status'] == 'Processing':
                print("Still processing...")
            elif result_data['status'] == 'Request Moderated':
                print("Request is being moderated, waiting...")
            elif result_data['status'] == 'Pending':
                print("Request is pending...")
                # 对于Pending状态，可以稍微增加等待时间
                time.sleep(0.5)
            else:
                print(f"Unknown status: {result_data['status']}")
        
        print(f"Timeout after {max_attempts} attempts ({(max_attempts * 0.2):.1f}s)")
        raise Exception(f"Image generation timeout after {(max_attempts * 0.2):.1f} seconds")

    def _save_image(self, image):
        if self.upload_folder is None:
            raise ValueError("upload_folder is not set. Please set it before calling _save_image")
            
        today = datetime.now().strftime("%Y/%m/%d")
        save_dir = os.path.join(self.upload_folder, today)
        os.makedirs(save_dir, exist_ok=True)

        filename = f"{uuid.uuid4()}.png"
        save_path = os.path.join(save_dir, filename)    
        with open(save_path, 'wb') as f:
            f.write(image)

        return filename,f"/static/uploads/{today}/{filename}"
    
    def fill(self,figure,mask,prompt):
        self.url = "https://api.bfl.ai/v1/flux-pro-1.0-fill"

        payload = {
            "prompt": prompt,
            "steps": 50,
            "prompt_upsampling": False,
            "guidance": 60,
            "output_format": "png",
            "safety_tolerance": 2,
            "image": figure,
            "mask": mask
        }
        headers = {
            "x-key": "13205c4b-31b5-4cbc-ada5-ca152558f5f0",
            "Content-Type": "application/json"
        }

        response = requests.post(self.url, json=payload, headers=headers).json()
        # print(response)
        while True:
            time.sleep(0.5)
            result = requests.get(
                response["polling_url"],
                headers={
                    'accept': 'application/json',
                    'x-key': os.environ.get("BFL_API_KEY"),
                },
                params={'id': response["id"]}
            ).json()
            if result['status'] == 'Ready':
                print(result['result']['sample'])
                image = requests.get(result['result']['sample'])
                # image_data = base64.b64encode(image.content).decode('utf-8')
                image_name,image_url = self._save_image(image.content)
                return image_name,image.content,image_url
    
    

