# SkillsFuture Role Pivot

A web app that takes a job role and shows adjacent roles you can pivot to, based on shared skills from the SkillsFuture dataset.

Every recommendation explains why it was suggested by showing shared skills and missing skills.

## Stack

- FastAPI backend
- React + TypeScript frontend
- Vite

## Setup

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
.venv/bin/python backend/scripts/build_dataset.py

cd frontend
npm install
```

## Run

In one terminal:

```bash
.venv/bin/uvicorn app.main:app --app-dir backend --reload --port 8002
```

In another terminal:

```bash
cd frontend
npm run dev
```

Open the Vite URL and search for a role.
