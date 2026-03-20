# AI Academic Platform — Production SaaS

## Architecture
```
Frontend:  Next.js 14 (App Router) + Tailwind CSS
Backend:   FastAPI (Python 3.11+) — async throughout
Database:  Supabase (PostgreSQL + Auth + Storage)
AI Layer:  Multi-model routing (OpenRouter → Gemini → Claude)
RAG:       FAISS vector store + sentence-transformers embeddings
```

## Quick Start (Local Development)

### 1. Supabase Setup
1. Create a project at https://supabase.com
2. Go to **SQL Editor** and run the entire contents of `backend/supabase_schema.sql`
3. In **Authentication → Providers**, ensure **Email** is enabled
4. Go to **Settings → API** and copy your URL, anon key, and service_role key

### 2. Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate    # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # Then fill in your keys
uvicorn app.main:app --reload --port 8000
```
Verify: http://localhost:8000/docs

### 3. Frontend
```bash
cd frontend
npm install
cp .env.example .env.local  # Set NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev
```
Open: http://localhost:3000

## Deploy
- **Backend** → Render.com (Docker) or Railway
- **Frontend** → Vercel (`npx vercel`)
- **Database** → Supabase (managed)

## API Docs
After starting the backend: http://localhost:8000/docs
