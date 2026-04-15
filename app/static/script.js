const API = window.location.origin + "/api/todos";

let todos = [];
let editingId = null;
let filter = "all";

/* LOAD */
async function loadTodos() {
  const res = await fetch(API);
  todos = await res.json();
  render();
}

/* ADD / UPDATE */
document.getElementById("todoForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const data = {
    title: titleInput.value,
    description: descriptionInput.value,
    priority: priorityInput.value,
    due_at: dueAtInput.value || null,
    reminder_at: reminderAtInput.value || null,
    repeat_rule: repeatRuleInput.value
  };

  if (editingId) {
    await fetch(`${API}/${editingId}`, {
      method: "PUT",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(data)
    });
  } else {
    await fetch(API, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(data)
    });
  }

  e.target.reset();
  editingId = null;
  loadTodos();
});

/* RENDER */
function render() {
  const list = document.getElementById("todoList");
  list.innerHTML = "";

  let filtered = todos;

  if (filter === "active") filtered = todos.filter(t => !t.completed);
  if (filter === "completed") filtered = todos.filter(t => t.completed);

  filtered.forEach(t => {
    const li = document.createElement("li");
    li.className = `todo-item ${t.completed ? "completed" : ""}`;

    li.innerHTML = `
      <b>${t.title}</b>
      <p>${t.description || ""}</p>
      <small>${t.priority}</small><br/>
      <button onclick="toggle('${t.id}')">✔</button>
      <button onclick="del('${t.id}')">🗑</button>
      <button onclick="edit('${t.id}')">✏</button>
    `;

    list.appendChild(li);
  });

  document.getElementById("stats").innerText =
    `${todos.length} total`;
}

/* TOGGLE */
async function toggle(id) {
  await fetch(`${API}/${id}/toggle`, { method: "PATCH" });
  loadTodos();
}

/* DELETE */
async function del(id) {
  await fetch(`${API}/${id}`, { method: "DELETE" });
  loadTodos();
}

/* EDIT */
function edit(id) {
  const t = todos.find(x => x.id === id);
  editingId = id;

  titleInput.value = t.title;
  descriptionInput.value = t.description;
  priorityInput.value = t.priority;
}

/* FILTER */
document.querySelectorAll(".filter-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    filter = btn.dataset.filter;
    document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    render();
  });
});

/* INIT */
loadTodos();