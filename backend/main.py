import glob
from flask import Flask, request, jsonify, send_from_directory
from agent import Text_Agent,GPT_image_agent,Flux, keywords
import json
import re
import base64
import os
import requests
from flask_cors import CORS
import datetime

app = Flask(__name__, static_url_path='/static', static_folder='static')
CORS(app)
UPLOAD_FOLDER = os.path.join(app.static_folder, 'uploads')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# 日志文件路径
LOG_FILE = 'api_requests.log'

def log_request(request_type):
    """
    记录API请求的日志
    
    Args:
        request_type (str): 请求类型/API端点名称
    """
    try:
        timestamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        log_entry = f"[{timestamp}] API Request: {request_type}\n"
        
        with open(LOG_FILE, 'a', encoding='utf-8') as f:
            f.write(log_entry)
        
        print(f"Request logged: {log_entry.strip()}")
    except Exception as e:
        print(f"Error logging request: {e}")


global Figures
Figures = {}
global Memory
Memory = {}  
global Object_list
Object_list = set() 
global global_style
global_style=""
global global_theme
global_theme=""

def initialize():
    with open("./prompts.json", "r", encoding="utf-8") as file:
        prompts = json.load(file)
    return prompts

def exchange_text(user_choice, text):
    def replace_match(match):
        key = match.group(1)
        return str(user_choice.get(key, f"{{{key}}}")) 
    
    result = re.sub(r"\{(\w+)\}", replace_match, text)
    return result

def url_to_base64(image_url, base_url="http://localhost:5001"):
  
    full_url = f"{base_url}{image_url}"
    response = requests.get(full_url)
    response.raise_for_status()
    
    image_data = response.content
    base64_data = base64.b64encode(image_data).decode('utf-8')
    return base64_data

def save_screenshot_base64(screenshot_base64, filename=None):

    # 如果base64数据包含前缀，需要去掉
    if screenshot_base64.startswith('data:image'):
        print("Removing data:image prefix from base64 data")
        # 去掉 data:image/png;base64, 这样的前缀
        screenshot_base64 = screenshot_base64.split(',')[1]
        print(f"After removing prefix, length: {len(screenshot_base64)}")
    
    try:
        # 解码base64数据
        image_data = base64.b64decode(screenshot_base64)
        
        # 生成文件名
        if filename is None:
            timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
            filename = f"screenshot_{timestamp}.png"
        
        # 确保文件名有正确的扩展名
        if not filename.lower().endswith(('.png', '.jpg', '.jpeg')):
            filename += '.png'
        
        # 创建保存路径
        save_path = os.path.join(UPLOAD_FOLDER, filename)  
        # 保存文件

        with open(save_path, 'wb') as f:
            f.write(image_data)
        
        return save_path
        
    except Exception as e:

        import traceback
        return None


# def _extract_keywords(figure):
#     prompts = initialize()
#     text_generator = Text_Agent()
#     prompt = prompts["extract_keywords"]["base"]
#     keywords = text_generator.extract_text_with_image(figure, prompt)
#     return keywords["keyword"]

def _extract_keywords2(info):
    prompts = initialize()
    text_generator = Text_Agent()
    prompt = exchange_text(info,prompts["extract_keywords"]["base"])
    keywords = text_generator.generate_text(prompt)
    print(keywords)
    return keywords["keyword"]

def _extract_object(story, object_list):
    prompts = initialize()
    agent = Text_Agent()
    
    info = {"story": story, "object_list": object_list}

    if len(object_list) == 0:
        prompt = exchange_text(info, prompts["extract_object"]["base"])
        object_result = agent.generate_text(prompt)
        object_str = object_result.get("object", "")
    else:
        info["object"] = object_list[-1]
        prompt = exchange_text(info, prompts["extract_object"]["judge"])
        object_result = agent.generate_text(prompt)
        object_str = object_result.get("object", "")
    
    # 统一处理对象字符串
    if isinstance(object_str, list):
        objects = [str(obj).strip() for obj in object_str if str(obj).strip()]
    elif "," in object_str:
        objects = [obj.strip() for obj in object_str.split(",") if obj.strip()]
    else:
        objects = [object_str.strip()] if object_str.strip() else []
    
    # 更新全局对象列表
    for obj in objects:
        if obj not in Object_list:
            Object_list.add(obj)
    
    return ", ".join(objects) 

def get_generate_prompt(screenshot,prompts,info,mode):


    
    describer = Text_Agent()
    if mode=="creative":

        the_prompt = prompts["describer"]["generate_prompt_creative"] 
        exception = exchange_text(info, the_prompt)
        print(exception)
        story=describer.generate_text_with_image2(screenshot,exception)
    else:
        the_prompt = prompts["describer"]["generate_prompt_precise"]
        exception = exchange_text(info, the_prompt)
        print(exception)
        story = describer.generate_text_with_image(screenshot, exception)

    return story

def update_figures(new_data):
    filename = 'figures.json'
    
    # 先读旧数据
    if os.path.exists(filename):
        with open(filename, 'r', encoding='utf-8') as f:
            try:
                figures = json.load(f)
            except json.JSONDecodeError:
                figures = {}
    else:
        figures = {}

    # 确保是 dict 并合并
    if isinstance(figures, dict):
        figures.update(new_data)
    else:
        figures = new_data

    # 写回文件
    with open(filename, 'w', encoding='utf-8') as f:
        json.dump(figures, f, ensure_ascii=False, indent=4)
        
def load_figures():
    filename = 'figures.json'
    global Figures
    
    if os.path.exists(filename):
        with open(filename, 'r', encoding='utf-8') as f:
            try:
                stored_figures = json.load(f)
                if isinstance(stored_figures, dict):
                    Figures.update(stored_figures)  # 合并到当前 Figures
            except json.JSONDecodeError:
                pass  

@app.route('/api/generate', methods=['POST'])
def Generate():
    global Figures,global_style,global_theme
    
    load_figures()
    frontend_input = request.json
    info={}
    info["previous_text"]=""
    info["global_style"] = global_style 

    screenshot = frontend_input.get('screenshot')

    
    # 保存screenshot
    if screenshot:
        print("=== Generate API - Saving screenshot ===")
        saved_path = save_screenshot_base64(screenshot)
        if saved_path:
            print(f"Screenshot saved to: {saved_path}")
        else:
            print("Failed to save screenshot")
    else:
        print("=== Generate API - No screenshot provided ===")
    figure_name = frontend_input.get('figure_name')
    object_list = frontend_input.get('object_list')
    # text = frontend_input.get('text')
    figures=[]
    if len(figure_name)==0:
        have_figure = False
    else:
        have_figure = True
        for the_figure in figure_name:
            if the_figure in Figures:
                figures.append(url_to_base64(Figures[the_figure]["image_url"]))
                info["previous_text"] += Figures[the_figure]["story"]+ " "
            else:
                figures.append(the_figure)
           
    info["full_text"] = frontend_input.get('full_text') 
    info["mode"] = frontend_input.get('mode')
    info["sketch_node"] = frontend_input.get('sketch_node')
    info["text_node"] = frontend_input.get('text_node')
    info["global_theme"] = global_theme
    info["global_style"] = global_style
    print(info["global_style"])
    print(info["global_theme"])
    all_text=""
    
    for the_node in info["text_node"]:
        all_text+=the_node["data"]["text"]
    print("All text:", all_text)
    info["text"] = all_text
    
    prompts = initialize()
    editor=Flux()
    editor.upload_folder = UPLOAD_FOLDER
    results ={}
    story = get_generate_prompt(screenshot,prompts,info,info["mode"])
    print(story)
    
    if info["mode"]=="creative":
        print("=== Creative Mode - Starting image generation ===")
        for i in range(1,4):
            print(f"=== Generating image {i}/3 ===")
            try:
                if len(info["sketch_node"])!=0:
                    prompt=story["story"+str(i)]+prompts["describer"]["with_sketch"]+prompts["describer"]["without_text"]+story["intention"]+"The style of the image should be"+info["global_style"]
                    print("creativ_mode_with_sketch")
                    image_name,image_data,image_url = editor.generate_image(figure=[screenshot],prompt=prompt)
                else:
                    if have_figure:
                        prompt=story["story"+str(i)]+prompts["describer"]["with_figure"]+prompts["describer"]["without_text"]+story["intention"]
                        print("creativ_mode_with_figure")  
                        image_name,image_data,image_url = editor.generate_image(figure=figures,prompt=prompt)
                         
                    else:
                        prompt=story["story"+str(i)]+story["intention"]+"The style of the image should be"+info["global_style"]
                        print("creativ_mode_without_figure")
            
                        image_name,image_data,image_url = editor.generate_image(figure=None,prompt=prompt)
                
                print(f"Image {i} generated successfully: {image_name}")
                object = _extract_object(story["story"+str(i)],object_list)
                info["story"]=story["story"+str(i)]
                keywords = _extract_keywords2(info)
                results[image_name] = {
                    "image_url": image_url,
                    "story": story["story"+str(i)],
                    "object":object,
                    "keywords":keywords
                }
                Figures.update(results)
                
            except Exception as e:
                print(f"Error generating image {i}: {e}")
                import traceback
                print(f"Traceback: {traceback.format_exc()}")
                # Continue with next image instead of failing completely
                continue 
    elif info["mode"]=="precise":
        log_request("begin_generate")
        if len(info["sketch_node"])!=0:
            editor.upload_folder = UPLOAD_FOLDER
            print("there is sketch")
            prompt=story["story"]+prompts["describer"]["with_sketch"]+prompts["describer"]["without_text"]+story["sketch_information"]+story["intention"]+"The style of the image should be"+info["global_style"]
            print("precise_mode_with_sketch")           
            image_name,image_data,image_url = editor.generate_image(figure=[screenshot],prompt=prompt)
        else:
            if have_figure:
                prompt = story["story"]+prompts["describer"]["with_figure"]+prompts["describer"]["without_text"]+story["intention"]+"The style of the image should be"+info["global_style"]
                print("precise_mode_with_figure")
                image_name,image_data,image_url = editor.generate_image(figure=figures,prompt=prompt)
            else:
                prompt = story["story"]+prompts["describer"]["without_text"]+story["intention"]+"The style of the image should be"+info["global_style"]
                print("precise_mode_with_sketch")
                image_name,image_data,image_url = editor.generate_image(figure=None,prompt=prompt)
        object = _extract_object(story["story"],object_list)
        log_request("extract_keywords")
        info["story"]=story["story"]
        keywords = _extract_keywords2(info)
        log_request("end")
        results[image_name]={
            "image_url": image_url,
            "story": story["story"],
            "object":object,
            "keywords":keywords
        }
        Figures.update(results)  
    update_figures(Figures)
    log_request("Generate"+"url: "+image_url+"screenshot: "+ saved_path)    
    return results

@app.route('/api/change_text', methods=['POST'])
def change_text():
    
    load_figures()
    global Figures
    frontend_input = request.json
    new_text = frontend_input.get('new_text')
    object_list=frontend_input.get('object_list')
    info = {}
    info["global_style"] = global_style

    editor=Flux()
    editor.upload_folder = UPLOAD_FOLDER
    prompt=new_text+info["global_style"]
    image_name,image_data,image_url = editor.generate_image(figure=None, prompt=prompt)
    object = _extract_object(new_text,object_list)
    info["story"]=new_text
    keywords = _extract_keywords2(info)
    result = {}
    result[image_name] = {
            "image_url": image_url,
            "story": new_text, 
            "object":object,
            "keywords":keywords
    }
    Figures.update(result)
    update_figures(Figures)
    log_request("change_text"+"url: "+image_url)
    return result

@app.route('/api/extract', methods=['POST'])
def extract():
    
    load_figures()
    frontend_input = request.json
    screenshot = frontend_input.get('screenshot')
    
    figure_name = frontend_input.get('figure_name')
    object_list = frontend_input.get('object_list', [])
    figure = url_to_base64(Figures[figure_name]["image_url"])

    # 保存screenshot
    print("=== Extract API - Saving screenshot ===")
    saved_path = save_screenshot_base64(screenshot)
    if saved_path:
        # 生成相对URL路径
        relative_path = os.path.relpath(saved_path, UPLOAD_FOLDER)
        screenshot_url = f"/static/uploads/{relative_path}"
    else:
        screenshot_url = None
     
    info={}
    info["previous_text"] = Figures[figure_name]["story"]
    info["full_text"] = frontend_input.get('full_text', '') 
    prompts = initialize()

    describer = Text_Agent()
    prompt= exchange_text(info,prompts["extract_word"]["base"])
    new_story = describer.generate_text_with_two_images(screenshot, figure, prompt)
    print(new_story.get("story"))
    objects = _extract_object(new_story.get("story"), object_list)
    info["story"]=new_story.get("story", ""),
    keywords = _extract_keywords2(info)
    
    result = {}
    result[figure_name] = {
        "image_url": screenshot_url,  # 返回保存后的screenshot URL
        "story": new_story.get("story", ""),
        "object": objects,
        "keywords": keywords
    }
    Figures.update(result)
    log_request("extract"+"url: "+screenshot_url)
    return result
    
@app.route('/api/combine_image', methods=['POST'])
def combine_image():
    
    load_figures()
    frontend_input = request.json
    global Figures,global_style,global_theme
    prompts = initialize()
    editor = GPT_image_agent()
    editor.upload_folder = UPLOAD_FOLDER
    describer = Text_Agent()
    
    screenshot = frontend_input.get('screenshot')
    
    figure_names = frontend_input.get('figure_names')
    object_list = frontend_input.get('object_list', [])
    
    # 保存screenshot
    if screenshot:
        print("=== Combine Image API - Saving screenshot ===")
        saved_path = save_screenshot_base64(screenshot)
    else:
        print("=== Combine Image API - No screenshot provided ===")
    info = {}
    info["global_style"] = global_style
    info["global_theme"] = global_theme
    object_story_pairs = []

    for figure_name in figure_names:
        if figure_name in Figures:
            data = Figures[figure_name]
            object_story_pairs.append(f"{data.get('object', 'unknown')}:{data.get('story', '')}")
    info["object_story_pairs"] = " | ".join(object_story_pairs)
    
    combine_prompt = exchange_text(info, prompts["describer"]["combine_image_prompt"])
    story = describer.generate_text_with_image(screenshot, combine_prompt)
    final_prompt = story["story"]+info.get("global_style", "")+"The image should contain all the objects and stories in the scene. Different elements should be integrated within the same scene rather than separated."+story["intention"]+story["sketch_information"]
    print(final_prompt)
    image_name, image_data, image_url = editor.generate_image(image=screenshot, prompt=final_prompt)

    objects = _extract_object(story["story"], object_list)
    info["story"]=story["story"]
    keywords = _extract_keywords2(info)
    result = {}
    result[image_name] = {
        "image_url": image_url,
        "story": story["story"],
        "object": objects,
        "keywords": keywords
    }
    print("Combine result:", result)
    Figures.update(result)
    update_figures(Figures)
    log_request("combine_image"+"url: "+image_url+"screenshot url: "+saved_path)
    return result

@app.route('/api/filter', methods=['POST'])
def filter():
    
    load_figures()
    global Figures
    # Figures={
    #     "7cd01fd0-494e-4cad-9081-b89950d77e7b.png":{
    #         "image_url":"/static/uploads/2025/08/15/7cd01fd0-494e-4cad-9081-b89950d77e7b.png",
    #         "story":"In the quiet town of Willowbrook, there stood a small shop at the end of Lantern Street. It was owned by Mr. Alden, the old clockmaker, whose hands were always stained with oil and dust from gears. His clocks never ran late—not by a second—and townsfolk often joked that even the sun must have checked Mr. Alden's shop before rising.",
    #         "object":["Alden"],
    #         "keywords":"clockmaker, Willowbrook, Lantern Street, old, mechanical, precision, quiet, town"
    #     }
    # }
    frontend_input = request.json
    figure_name = frontend_input.get('figure_name')
    info={}
    info["full_text"] = frontend_input.get('full_text', '') 
    info["type"] = frontend_input.get('type')
    filter_type= info["type"]
    figure = url_to_base64(Figures[figure_name]["image_url"])
    info["previous_text"] = Figures[figure_name]["story"]
    prompts = initialize()
    describer = Text_Agent()
    editor= GPT_image_agent()
    editor.upload_folder = UPLOAD_FOLDER
    
    story = describer.generate_text(exchange_text(info,prompts["filter"][info["type"]]))
    prompt = exchange_text(info,prompts["filter"][info["type"]])
    with open(f"filter_img/{info['type']}.png", "rb") as image_file:
        figures = [figure, base64.b64encode(image_file.read()).decode("utf-8")]

    image_name,image_data,image_url = editor.generate_image_4o(figures,prompt) 

    if filter_type in prompts["new_text_generator"]["filter_text_enhanced"]:
        exchange_prompt = exchange_text(info, prompts["new_text_generator"]["filter_text_enhanced"][filter_type])
        print(f"使用 {filter_type} 滤镜的情感类别提示词")
    else:
        exchange_prompt = exchange_text(info, prompts["new_text_generator"]["filter_text"])
        print(f"使用默认提示词，未找到 {filter_type} 的情感类别配置")
    
    text_generator = Text_Agent()
    story = text_generator.generate_text_with_two_images(figure, image_data, exchange_prompt)
    print(story)
    
    # 处理 story 的格式问题 - 简化解析
    story_content = ""
    if isinstance(story, dict):
        if "story" in story:
            story_content = story["story"]
        elif "prompts" in story:
            # 如果 story 包含 prompts 字段，直接使用 prompts 内容
            story_content = story["prompts"]
        else:
            story_content = str(story)
    else:
        story_content = str(story)
    info["story"]=story_content
    keywords = _extract_keywords2(info)
    result={image_name:
            {
            "image_url": image_url,
            "story": story_content,
            "object":Figures[figure_name]["object"],
            "keywords":keywords
        }}
    Figures.update(result)
    update_figures(Figures)
    log_request("filter"+"url: "+image_url)
    return result

@app.route('/api/change_perspective', methods=['POST'])
def change_perspective():
    
    load_figures()
    global Memory
    frontend_input = request.json
    figure_name = frontend_input.get('figure_name')
    perspective_type = frontend_input.get('type')
    object_list =frontend_input.get('object_list')
    info={}
    info["full_text"] = frontend_input.get('full_text', '') 
    info["type"] = perspective_type
    

    prompts = initialize()
    editor= GPT_image_agent()
    editor.upload_folder = UPLOAD_FOLDER
    describer = Text_Agent()
    figure = url_to_base64(Figures[figure_name]["image_url"])
    info["previous_text"] = Figures[figure_name]["story"]

    if info["type"]=="1" or info["type"]=="3":
        prompt=exchange_text(info,prompts["perspective"][info["type"]])
        story = describer.generate_text(prompt)
        prompt=story["story"]+prompts["perspective_enhanced"][info["type"]]
    else:
        for key,value in Memory.items():
            if info["type"] == key:
                info["description"] = value["description"]
                print(info["description"])
                break
            else:
                info["description"] = ""
        info["object"] = info["type"]
        prompt=exchange_text(info,prompts["perspective"]["2"])
        story = describer.generate_text(prompt)
        prompt=story["story"]+exchange_text(info,prompts["perspective_enhanced"]["2"])
    image_name,image_data,image_url = editor.generate_image(figure,prompt)

    object = _extract_object(story["story"],object_list) 
    info["story"] = story["story"]
    keywords = _extract_keywords2(info) 
    result={image_name:
            {
            "image_url": image_url,
            "story": story["story"],
            "object": object,
            "keywords":keywords
        }}
    Figures.update(result)
    update_figures(Figures)
    log_request("change_perspective"+"url: "+image_url)
    return result

@app.route('/api/cluster', methods=['POST'])
def cluster():
    log_request("cluster")
    global Memory
    frontend_input = request.json
    text_pairs = frontend_input.get('text_pairs', [])
    prompts = initialize()
    agent = Text_Agent()
    
    info = {"text_pairs": text_pairs}
    
    prompt = exchange_text(info, prompts["cluster"]["prompt"])
    results = agent.summary_text(prompt)
    print(results)
    for result in results["result"]:
        Memory.update({
            result["name"]:{
            "description":result["description"],
            "plot":result["plot"],
            "setting":result["setting"]
                }
        })
    return Memory


@app.route('/api/update_global_setting', methods=['POST'])
def update_global_setting():
    log_request("update_global_setting")
    frontend_input = request.json
    global global_style
    global global_theme
    global_style = frontend_input.get('global_style', '') 
    global_theme = frontend_input.get('global_theme', '') 
    print(global_style,global_theme)
    return {'status': 'ok'}, 200


def update_figures(new_data):
    filename = 'figures.json'
    
    # 如果文件存在，先读出来
    if os.path.exists(filename):
        with open(filename, 'r', encoding='utf-8') as f:
            try:
                figures = json.load(f)
            except json.JSONDecodeError:
                figures = []  # 文件空或损坏时，用空列表
    else:
        figures = []

    # 追加数据
    if isinstance(figures, list):
        figures.append(new_data)
    elif isinstance(figures, dict):
        # 如果是字典，可以选择更新
        figures.update(new_data)
    else:
        figures = [figures, new_data]

    # 写回文件
    with open(filename, 'w', encoding='utf-8') as f:
        json.dump(figures, f, ensure_ascii=False, indent=4)

if __name__ == "__main__":
    app.run(debug=True, host='0.0.0.0', port=5001)

   