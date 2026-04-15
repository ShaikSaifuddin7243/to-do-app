# FocusFlow Planner (FastAPI + MongoDB)

End-to-end to-do planner with:
- Beautiful responsive UI
- Python backend with FastAPI
- MongoDB database
- Scheduling, priority, reminders, repeat cycles

## Features

- Add, edit, complete, and delete tasks
- Schedule tasks with due date/time
- Priority levels: `high`, `medium`, `low`
- Sort tasks by `created_at`, `due_at`, or `priority`
- Reminder datetime per task
- Repeat rules: `none`, `daily`, `weekly`, `monthly`
- Search + filter (`all`, `active`, `completed`)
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

3. Configure env:

```powershell
$env:MONGO_URI="mongodb+srv://<user>:<password>@<cluster>/<db>?retryWrites=true&w=majority"
$env:MONGO_DB_NAME="todo_app"
```

4. Run app:

```powershell
uvicorn app.main:app --reload
```

5. Open:

- `http://127.0.0.1:8000`

## API Endpoints

- `GET /api/todos?filter_by=all|active|completed&q=term&sort_by=created_at|due_at|priority&sort_order=asc|desc`
- `GET /api/todos/reminders/upcoming?hours=24`
- `POST /api/todos`
- `PUT /api/todos/{todo_id}`
- `PATCH /api/todos/{todo_id}/toggle`
- `DELETE /api/todos/{todo_id}`
- `DELETE /api/todos/completed`

## Render Deploy

- `Build Command`: `pip install -r requirements.txt`
- `Start Command`: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Environment variables:
  - `MONGO_URI` (MongoDB Atlas URI)
  - `MONGO_DB_NAME` (`todo_app` by default)

`render.yaml` is included at repo root and ready for Render.
