# How to run front-end:

1. $ npm install --force
2. $ npm run dev
3. $ open website: http://localhost:5174/

# How to run back-end:
1. maybe have a python venv first
2. run main.py script

# How to connect front & back end:
1. frontend/vite.config.json: target: 'http://192.168.31.101:5001' -> target: 'backend server addr:5001',
2. frontend/src/service/useStore.jsx: baseURL:"http://192.168.31.101:5001" -> baseURL:"backend server addr:5001"
3. make sure they have the same addr. & port.