const todoForm = document.getElementById("todoForm");
const titleInput = document.getElementById("titleInput");
const descriptionInput = document.getElementById("descriptionInput");
const searchInput = document.getElementById("searchInput");
const todoList = document.getElementById("todoList");
const emptyState = document.getElementById("emptyState");
const stats = document.getElementById("stats");
const clearCompletedBtn = document.getElementById("clearCompletedBtn");
const filterButtons = Array.from(document.querySelectorAll(".filter-btn"));

let todos = [];
let filterBy = "all";
let searchQuery = "";

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.detail || "Request failed");
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

function formatDate(dateStr) {
  const date = new Date(dateStr);
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function updateStats() {
  const total = todos.length;
  const completed = todos.filter((todo) => todo.completed).length;
  const active = total - completed;
  stats.textContent = `${total} total • ${active} active • ${completed} completed`;
}

function renderTodos() {
  const filtered = todos.filter((todo) => {
    const matchesFilter =
      filterBy === "all" ||
      (filterBy === "active" && !todo.completed) ||
      (filterBy === "completed" && todo.completed);

    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      query.length === 0 ||
      todo.title.toLowerCase().includes(query) ||
      (todo.description || "").toLowerCase().includes(query);

    return matchesFilter && matchesSearch;
  });

  todoList.innerHTML = "";

  if (filtered.length === 0) {
    emptyState.classList.remove("hidden");
  } else {
    emptyState.classList.add("hidden");
  }

  filtered.forEach((todo) => {
    const item = document.createElement("li");
    item.className = `todo-item ${todo.completed ? "completed" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = todo.completed;
    checkbox.ariaLabel = `Mark ${todo.title} as complete`;
    checkbox.addEventListener("change", () => toggleTodo(todo.id));

    const body = document.createElement("div");
    body.innerHTML = `
      <h3 class="todo-title">${escapeHtml(todo.title)}</h3>
      ${todo.description ? `<p class="todo-desc">${escapeHtml(todo.description)}</p>` : ""}
      <p class="todo-meta">Updated ${formatDate(todo.updated_at)}</p>
    `;

    const actions = document.createElement("div");
    actions.className = "todo-actions";

    const editBtn = document.createElement("button");
    editBtn.className = "action-btn";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => openEditPrompt(todo));

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "action-btn delete";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => deleteTodo(todo.id));

    actions.append(editBtn, deleteBtn);
    item.append(checkbox, body, actions);
    todoList.append(item);
  });

  updateStats();
}

function escapeHtml(raw) {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function fetchTodos() {
  const params = new URLSearchParams({ filter_by: filterBy });
  if (searchQuery.trim()) {
    params.set("q", searchQuery.trim());
  }

  todos = await api(`/api/todos?${params.toString()}`);
  renderTodos();
}

async function addTodo(event) {
  event.preventDefault();

  const title = titleInput.value.trim();
  const description = descriptionInput.value.trim();
  if (!title) return;

  await api("/api/todos", {
    method: "POST",
    body: JSON.stringify({ title, description }),
  });

  titleInput.value = "";
  descriptionInput.value = "";
  await fetchTodos();
}

async function toggleTodo(todoId) {
  await api(`/api/todos/${todoId}/toggle`, { method: "PATCH" });
  await fetchTodos();
}

async function deleteTodo(todoId) {
  await api(`/api/todos/${todoId}`, { method: "DELETE" });
  await fetchTodos();
}

async function openEditPrompt(todo) {
  const newTitle = prompt("Update title", todo.title);
  if (newTitle === null) return;

  const trimmedTitle = newTitle.trim();
  if (!trimmedTitle) {
    alert("Title cannot be empty.");
    return;
  }

  const newDescription = prompt("Update description", todo.description || "");
  if (newDescription === null) return;

  await api(`/api/todos/${todo.id}`, {
    method: "PUT",
    body: JSON.stringify({ title: trimmedTitle, description: newDescription.trim() }),
  });

  await fetchTodos();
}

filterButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    filterBy = button.dataset.filter;
    filterButtons.forEach((btn) => btn.classList.remove("active"));
    button.classList.add("active");
    await fetchTodos();
  });
});

searchInput.addEventListener("input", async (event) => {
  searchQuery = event.target.value;
  await fetchTodos();
});

todoForm.addEventListener("submit", async (event) => {
  try {
    await addTodo(event);
  } catch (error) {
    alert(error.message);
  }
});

clearCompletedBtn.addEventListener("click", async () => {
  try {
    await api("/api/todos/completed", { method: "DELETE" });
    await fetchTodos();
  } catch (error) {
    alert(error.message);
  }
});

fetchTodos().catch((error) => {
  alert(`Failed to load to-dos: ${error.message}`);
});
