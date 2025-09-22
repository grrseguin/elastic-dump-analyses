Project setup

This repository contains:
- Backend: FastAPI (Python) REST API
- Frontend: ReactJS app
- Data: data/yanport-study-dump.json (NDJSON: one JSON document per line)

Requirements
- Python 3.10+
- Node.js 18+

Backend
1. Create virtual environment and install deps
   python3 -m venv .venv
   source .venv/bin/activate  # Windows: .venv\\Scripts\\activate
   pip install -r backend/requirements.txt

2. Run the API
   cd backend
   uvicorn main:app --reload
   # Or from the root directory:
   # uvicorn backend.main:app --reload

The API runs at http://localhost:8000
Endpoints:
- GET /columns -> ["field1", "field2", ...]

Frontend
1. Install deps
   cd frontend
   npm install

2. Start dev server
   npm run dev

The app runs at http://localhost:5173
It expects the backend at http://localhost:8000

CLI
1. Create virtual environment and install deps
   python3 -m venv .venv
   source .venv/bin/activate  # Windows: .venv\\Scripts\\activate
   pip install -r cli/requirements.txt

Configuration
- Adjust BACKEND_URL in frontend/.env if needed.
