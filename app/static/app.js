const todoForm = document.getElementById("todoForm");
const submitBtn = document.getElementById("submitBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");

const titleInput = document.getElementById("titleInput");
const descriptionInput = document.getElementById("descriptionInput");
const priorityInput = document.getElementById("priorityInput");
const dueAtInput = document.getElementById("dueAtInput");
const reminderAtInput = document.getElementById("reminderAtInput");
const repeatRuleInput = document.getElementById("repeatRuleInput");

const searchInput = document.getElementById("searchInput");
const sortByInput = document.getElementById("sortByInput");
const sortOrderInput = document.getElementById("sortOrderInput");

const todoList = document.getElementById("todoList");
const emptyState = document.getElementById("emptyState");
const stats = document.getElementById("stats");
const clearCompletedBtn = document.getElementById("clearCompletedBtn");
const filterButtons = Array.from(document.querySelectorAll(".filter-btn"));

let todos = [];
let filterBy = "all";
let searchQuery = "";
let sortBy = "created_at";
let sortOrder = "desc";
let editingTodoId = null;
let searchTimer = null;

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

function escapeHtml(raw) {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function toIsoOrNull(localDateValue) {
  if (!localDateValue) return null;
  const date = new Date(localDateValue);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function toLocalInputValue(isoDate) {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

function formatDateTime(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function isOverdue(todo) {
  if (todo.completed || !todo.due_at) return false;
  return new Date(todo.due_at).getTime() < Date.now();
}

function isReminderToday(todo) {
  if (!todo.reminder_at || todo.completed) return false;
  const reminder = new Date(todo.reminder_at);
  const now = new Date();

  return (
    reminder.getFullYear() === now.getFullYear() &&
    reminder.getMonth() === now.getMonth() &&
    reminder.getDate() === now.getDate()
  );
}

function updateStats() {
  const total = todos.length;
  const completed = todos.filter((todo) => todo.completed).length;
  const active = total - completed;
  const remindersToday = todos.filter((todo) => isReminderToday(todo)).length;

  stats.textContent = `${total} total • ${active} active • ${completed} completed • ${remindersToday} reminders today`;
}

function getPriorityClass(priority) {
  if (priority === "high") return "priority-high";
  if (priority === "low") return "priority-low";
  return "priority-medium";
}

function renderTodos() {
  todoList.innerHTML = "";

  if (todos.length === 0) {
    emptyState.classList.remove("hidden");
  } else {
    emptyState.classList.add("hidden");
  }

  todos.forEach((todo) => {
    const overdue = isOverdue(todo);

    const item = document.createElement("li");
    item.className = `todo-item ${todo.completed ? "completed" : ""} ${overdue ? "overdue" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = todo.completed;
    checkbox.ariaLabel = `Toggle ${todo.title}`;
    checkbox.addEventListener("change", () => toggleTodo(todo.id));

    const dueText = formatDateTime(todo.due_at);
    const reminderText = formatDateTime(todo.reminder_at);
    const completedText = formatDateTime(todo.last_completed_at);

    const chips = [];
    chips.push(`<span class="chip ${getPriorityClass(todo.priority)}">Priority: ${escapeHtml(todo.priority)}</span>`);
    if (dueText) {
      chips.push(`<span class="chip ${overdue ? "overdue" : ""}">Due: ${escapeHtml(dueText)}</span>`);
    }
    if (reminderText) {
      chips.push(`<span class="chip reminder">Reminder: ${escapeHtml(reminderText)}</span>`);
    }
    if (todo.repeat_rule !== "none") {
      chips.push(`<span class="chip">Repeats: ${escapeHtml(todo.repeat_rule)}</span>`);
    }

    const body = document.createElement("div");
    body.className = "todo-main";
    body.innerHTML = `
      <h3 class="todo-title">${escapeHtml(todo.title)}</h3>
      ${todo.description ? `<p class="todo-desc">${escapeHtml(todo.description)}</p>` : ""}
      <div class="chips">${chips.join("")}</div>
      <p class="todo-meta">
        Created ${escapeHtml(formatDateTime(todo.created_at) || "-")} •
        Updated ${escapeHtml(formatDateTime(todo.updated_at) || "-")}
        ${completedText ? ` • Last done ${escapeHtml(completedText)}` : ""}
      </p>
    `;

    const actions = document.createElement("div");
    actions.className = "todo-actions";

    const editBtn = document.createElement("button");
    editBtn.className = "action-btn";
    editBtn.textContent = "Edit";
    editBtn.type = "button";
    editBtn.addEventListener("click", () => startEditing(todo));

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "action-btn delete";
    deleteBtn.textContent = "Delete";
    deleteBtn.type = "button";
    deleteBtn.addEventListener("click", () => deleteTodo(todo.id));

    actions.append(editBtn, deleteBtn);
    item.append(checkbox, body, actions);
    todoList.append(item);
  });

  updateStats();
}

function resetForm() {
  editingTodoId = null;
  todoForm.reset();
  priorityInput.value = "medium";
  repeatRuleInput.value = "none";
  submitBtn.textContent = "Add Task";
  cancelEditBtn.classList.add("hidden");
}

function startEditing(todo) {
  editingTodoId = todo.id;
  titleInput.value = todo.title;
  descriptionInput.value = todo.description || "";
  priorityInput.value = todo.priority || "medium";
  dueAtInput.value = toLocalInputValue(todo.due_at);
  reminderAtInput.value = toLocalInputValue(todo.reminder_at);
  repeatRuleInput.value = todo.repeat_rule || "none";

  submitBtn.textContent = "Update Task";
  cancelEditBtn.classList.remove("hidden");
  titleInput.focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function buildPayload() {
  return {
    title: titleInput.value.trim(),
    description: descriptionInput.value.trim(),
    priority: priorityInput.value,
    due_at: toIsoOrNull(dueAtInput.value),
    reminder_at: toIsoOrNull(reminderAtInput.value),
    repeat_rule: repeatRuleInput.value,
  };
}

async function fetchTodos() {
  const params = new URLSearchParams({
    filter_by: filterBy,
    sort_by: sortBy,
    sort_order: sortOrder,
  });

  if (searchQuery.trim()) {
    params.set("q", searchQuery.trim());
  }

  todos = await api(`/api/todos?${params.toString()}`);
  renderTodos();
}

async function addOrUpdateTodo(event) {
  event.preventDefault();

  const payload = buildPayload();
  if (!payload.title) {
    alert("Title is required.");
    return;
  }

  if (payload.due_at && payload.reminder_at && payload.reminder_at > payload.due_at) {
    alert("Reminder should be before or equal to due time.");
    return;
  }

  if (editingTodoId) {
    await api(`/api/todos/${editingTodoId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  } else {
    await api("/api/todos", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  resetForm();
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

filterButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    filterBy = button.dataset.filter;
    filterButtons.forEach((btn) => btn.classList.remove("active"));
    button.classList.add("active");
    await fetchTodos();
  });
});

sortByInput.addEventListener("change", async (event) => {
  sortBy = event.target.value;
  await fetchTodos();
});

sortOrderInput.addEventListener("change", async (event) => {
  sortOrder = event.target.value;
  await fetchTodos();
});

searchInput.addEventListener("input", (event) => {
  searchQuery = event.target.value;

  if (searchTimer) {
    clearTimeout(searchTimer);
  }

  searchTimer = setTimeout(() => {
    fetchTodos().catch((error) => alert(error.message));
  }, 220);
});

todoForm.addEventListener("submit", async (event) => {
  try {
    await addOrUpdateTodo(event);
  } catch (error) {
    alert(error.message);
  }
});

cancelEditBtn.addEventListener("click", () => resetForm());

clearCompletedBtn.addEventListener("click", async () => {
  try {
    await api("/api/todos/completed", { method: "DELETE" });
    await fetchTodos();
  } catch (error) {
    alert(error.message);
  }
});

resetForm();
fetchTodos().catch((error) => {
  alert(`Failed to load tasks: ${error.message}`);
});
