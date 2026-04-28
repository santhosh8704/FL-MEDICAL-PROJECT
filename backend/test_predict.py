import requests

token_res = requests.post('http://localhost:8000/auth/login', json={"username": "admin", "password": "admin123"})
token = token_res.json()['access_token']
print("Got token:", token[:30] + "...")

img_path = r"E:\1.2.majorproject all versions\VERSION-3(admin-dashboard)\fl-medical-project\backend\data\chest_xray_merged\NORMAL\IM-0001-0001.jpeg"

with open(img_path, 'rb') as f:
    files = {'file': ('test.jpeg', f, 'image/jpeg')}
    headers = {'Authorization': f'Bearer {token}'}
    r = requests.post('http://localhost:8000/predict/image', files=files, headers=headers, timeout=60)
    print('Status:', r.status_code)
    print('Response:', r.text[:3000])
