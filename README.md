# FocusFlow To-Do (FastAPI + MongoDB)

End-to-end to-do list web app with:
- Clean frontend UI (HTML/CSS/Vanilla JS)
- Python backend with FastAPI
- MongoDB database
- FastAPI middleware (CORS + request timing + error wrapper)

## Project Structure

- `app/main.py` - FastAPI app setup, middleware, routes, static/template serving
- `app/api/todos.py` - To-do CRUD API
- `app/db/mongo.py` - MongoDB connection management
- `app/models/todo.py` - Pydantic schemas
- `app/templates/index.html` - UI shell
- `app/static/style.css` - UI styles
- `app/static/app.js` - Frontend logic

## Features

- Create, edit, toggle complete/incomplete, delete tasks
- Clear all completed tasks
- Filter: all / active / completed
- Search tasks by title and description
- Responsive clean UI
- Health endpoint: `GET /health`

## Setup

1. Create and activate virtual environment:

```powershell
cd "C:\Users\Saif\Documents\New project\todo-fastapi-mongo"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

2. Install dependencies:

```powershell
pip install -r requirements.txt
```

3. Start MongoDB locally (default URI in `.env.example`):

- `mongodb://127.0.0.1:27017`

4. Optional env vars:

```powershell
$env:MONGO_URI="mongodb://127.0.0.1:27017"
$env:MONGO_DB_NAME="todo_app"
```

5. Run app:

```powershell
uvicorn app.main:app --reload
```

6. Open:

- `http://127.0.0.1:8000`

## API Endpoints

- `GET /api/todos?filter_by=all|active|completed&q=term`
- `POST /api/todos`
- `PUT /api/todos/{todo_id}`
- `PATCH /api/todos/{todo_id}/toggle`
- `DELETE /api/todos/{todo_id}`
- `DELETE /api/todos/completed`

## Deploy To Render

This repository includes a root-level `render.yaml` blueprint configured to deploy this app from the `todo-fastapi-mongo` directory.

1. Push your code to GitHub.
2. In Render, click **New +** -> **Blueprint**.
3. Connect your GitHub repo and select this repository.
4. Render will detect `render.yaml` and create the web service.
5. In Render environment variables, set:
   - `MONGO_URI` to your MongoDB connection string (MongoDB Atlas recommended)
   - Keep `MONGO_DB_NAME` as `todo_app` (or change as needed)
6. Deploy and open your Render URL.

If you do not use Blueprint, create a regular Web Service with:
- Root Directory: `todo-fastapi-mongo`
- Build Command: `pip install -r requirements.txt`
- Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`

