## LLM Eval-as-a-Service Platform

Production-style project to evaluate LLM outputs for **relevance, faithfulness, hallucination, safety, and toxicity**, compare multiple model responses, and track evaluation history.

### High-level architecture

- **Backend**: `FastAPI` (Python)
- **Frontend**: `Next.js` (React)
- **Judge LLM**: GPT-4 / Claude (via API, configurable)
- **Database**: PostgreSQL (evaluation history, golden datasets, rubrics)
- **Cache**: Redis (LLM judgements, recent evals)
- **Deploy targets**: Vercel (frontend) + Railway (backend + Postgres + Redis)

This first version includes a clean, extensible skeleton you can iterate on quickly.

### Structure

- `backend/`
  - `app/main.py` – FastAPI app entrypoint
  - `app/config.py` – settings via environment variables
  - `app/schemas.py` – Pydantic models for requests/responses
  - `app/judge.py` – abstraction for GPT-4/Claude judge calls
  - `app/storage.py` – DB and Redis wiring (stubs)
- `frontend/`
  - `next.config.mjs`, `package.json` – Next.js app config
  - `app/` – minimal App Router UI for running evals and viewing history

### Backend setup (local)

From the project root:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # On macOS/Linux
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Environment variables (create `.env` in `backend/`):

```bash
cp .env.example .env
```

Then edit:

- `OPENAI_API_KEY` and/or `ANTHROPIC_API_KEY`
- `DATABASE_URL` (PostgreSQL)
- `REDIS_URL`

### Frontend setup (local)

```bash
cd frontend
npm install
npm run dev
```

By default, the frontend assumes the backend is at `http://localhost:8000`. Adjust in `frontend/app/config.ts` if needed.

### Deployment notes (Vercel + Railway)

- **Backend (Railway)**
  - Deploy the `backend/` directory as a Python service.
  - Add environment variables from `.env.example`.
  - Provision PostgreSQL + Redis add-ons and wire their URLs into `DATABASE_URL` / `REDIS_URL`.
  - Expose FastAPI via `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.

- **Frontend (Vercel)**
  - Deploy the `frontend/` directory as a Next.js app.
  - Set `NEXT_PUBLIC_API_BASE_URL` to your Railway backend URL.

### Next steps / extensions

- Golden dataset CRUD UI
- Custom rubric builder per project
- CI/CD eval API endpoint for regression checks
- Cost tracking per evaluation + analytics dashboard


