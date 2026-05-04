# Full-Stack To-Do Application

A competency-task submission built with FastAPI, React, Vite, React Router, and Axios.

## Overview

This project implements:

- User registration with secure password hashing
- Login with bearer-token authentication
- Protected route verification
- Authenticated to-do management
- Request and error logging to `app.log`
- CORS support for `http://localhost:3000`

## Tech Stack

- Backend: FastAPI, SQLite, python-jose
- Frontend: React, TypeScript, Vite, React Router, Axios

## Project Structure

```text
backend/
  main.py
  requirements.txt
frontend/
  src/
README.md
```

## Local Setup

### 1. Backend

```bash
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
.venv/bin/uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Optional environment variable:

```bash
export SECRET_KEY="replace-this-in-real-usage"
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:3000` and proxies `/api/*` to `http://127.0.0.1:8000`.

## API Endpoints

### Authentication

- `POST /register`
- `POST /login`
- `GET /protected`

### To-Dos

- `GET /todos`
- `POST /todos`
- `PATCH /todos/{todo_id}`
- `DELETE /todos/{todo_id}`

Protected endpoints require:

```text
Authorization: Bearer <token>
```

## Validation

The implementation was validated with:

- `npm run build`
- Python bytecode compilation for `backend/main.py`
- End-to-end HTTP checks for register, login, protected access, and to-do creation/listing
