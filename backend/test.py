import base64
with open("test case/storycase1/套索-沙漏区域.png", "rb") as image_file:
    screenshot = base64.b64encode(image_file.read()).decode("utf-8")
print(screenshot)