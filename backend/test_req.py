import requests
import json

# 1. Login
res = requests.post("http://127.0.0.1:8000/auth/login", json={"username":"admin", "password":"admin123"})
print("Login:", res.status_code, res.text)
if res.status_code != 200: exit()
token = res.json()["token"]

# 2. Predict Image
# We need an image file. We can create a dummy 1x1 image.
from PIL import Image
import io
img = Image.new('RGB', (224, 224), color = 'white')
buf = io.BytesIO()
img.save(buf, format='JPEG')
buf.seek(0)

headers = {"Authorization": f"Bearer {token}"}
res = requests.post("http://127.0.0.1:8000/predict/image", headers=headers, files={"file": ("test.jpg", buf, "image/jpeg")})
print("Predict:", res.status_code, res.text)
