(() => {
  'use strict';

  const STORAGE_KEY = 'personal-tracker-v1';
  const PRIORITIES = ['low', 'medium', 'high'];
  const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

  const $ = (id) => document.getElementById(id);
  const todayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

  let tasks = loadTasks();
  let filterStatus = 'open';
  let editingId = null;
  let deferredInstallPrompt = null;
  let toastTimer = null;

  function loadTasks() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(raw) ? raw.filter(isValidTask).map(normalizeTask) : [];
    } catch {
      return [];
    }
  }

  function isValidTask(t) {
    return t && typeof t === 'object' && typeof t.title === 'string' && t.title.trim().length > 0;
  }

  function normalizeTask(t) {
    return {
      id: typeof t.id === 'string' ? t.id : uid(),
      title: t.title.trim().slice(0, 140),
      category: typeof t.category === 'string' ? t.category.trim().slice(0, 40) : '',
      due: typeof t.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.due) ? t.due : '',
      priority: PRIORITIES.includes(t.priority) ? t.priority : 'medium',
      notes: typeof t.notes === 'string' ? t.notes.trim().slice(0, 300) : '',
      done: Boolean(t.done),
      createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString(),
    };
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      toast('Could not save — storage may be full or disabled');
    }
  }

  function toast(message) {
    const el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function tag(className, text) {
    return el('span', `tag ${className}`, text);
  }

  function dueLabel(due) {
    if (!due) return null;
    const today = todayStr();
    if (due < today) return { text: `Overdue · ${due}`, cls: 'date-overdue', overdue: true };
    if (due === today) return { text: 'Due today', cls: 'date-today' };
    const days = Math.round((new Date(`${due}T00:00:00`) - new Date(`${today}T00:00:00`)) / 86400000);
    if (days === 1) return { text: 'Due tomorrow', cls: '' };
    return { text: `Due ${due}`, cls: '' };
  }

  function refreshCategoryOptions() {
    const select = $('categoryFilter');
    const current = select.value;
    const cats = [...new Set(tasks.map((t) => t.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    select.replaceChildren(el('option', '', 'All categories'));
    cats.forEach((c) => {
      const opt = el('option', '', c);
      opt.value = c;
      select.append(opt);
    });
    select.value = cats.includes(current) ? current : '';
  }

  function render() {
    const today = todayStr();
    const open = tasks.filter((t) => !t.done);
    const dueSoon = open.filter((t) => t.due && t.due <= today);
    $('statOpen').textContent = String(open.length);
    $('statDue').textContent = String(dueSoon.length);
    $('statDone').textContent = String(tasks.length - open.length);

    refreshCategoryOptions();

    const query = $('search').value.trim().toLowerCase();
    const cat = $('categoryFilter').value;
    const visible = tasks
      .filter((t) => {
        if (filterStatus === 'open' && t.done) return false;
        if (filterStatus === 'done' && !t.done) return false;
        if (cat && t.category !== cat) return false;
        if (query && !`${t.title} ${t.category} ${t.notes}`.toLowerCase().includes(query)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        const da = a.due || '9999-12-31';
        const db = b.due || '9999-12-31';
        if (da !== db) return da.localeCompare(db);
        if (PRIORITY_RANK[a.priority] !== PRIORITY_RANK[b.priority]) {
          return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        }
        return a.createdAt.localeCompare(b.createdAt);
      });

    const list = $('taskList');
    list.replaceChildren();
    visible.forEach((t) => list.append(renderTask(t, today)));
    $('emptyState').hidden = visible.length > 0;
    $('emptyState').textContent = tasks.length === 0
      ? 'Nothing here yet. Add your first task above.'
      : 'No tasks match the current filters.';
    $('clearDoneBtn').hidden = !tasks.some((t) => t.done);
  }

  function renderTask(t, today) {
    const li = el('li', `task${t.done ? ' done' : ''}${!t.done && t.due && t.due < today ? ' overdue' : ''}`);
    li.dataset.id = t.id;

    const check = el('input', 'task-check');
    check.type = 'checkbox';
    check.checked = t.done;
    check.setAttribute('aria-label', `Mark "${t.title}" as ${t.done ? 'open' : 'done'}`);
    check.addEventListener('change', () => {
      t.done = check.checked;
      save();
      render();
      toast(t.done ? 'Task completed' : 'Task reopened');
    });
    li.append(check);

    const body = el('div', 'task-body');
    body.append(el('div', 'task-title', t.title));

    const meta = el('div', 'task-meta');
    if (t.category) meta.append(tag('', t.category));
    if (t.priority !== 'medium') meta.append(tag(t.priority, t.priority[0].toUpperCase() + t.priority.slice(1)));
    const due = dueLabel(t.due);
    if (due) meta.append(tag(due.cls, due.text));
    if (meta.childNodes.length) body.append(meta);
    if (t.notes) body.append(el('p', 'task-notes', t.notes));
    li.append(body);

    const actions = el('div', 'task-actions');
    const editBtn = el('button', 'btn-link', 'Edit');
    editBtn.type = 'button';
    editBtn.setAttribute('aria-label', `Edit "${t.title}"`);
    editBtn.addEventListener('click', () => openEdit(t));
    const delBtn = el('button', 'btn-link', 'Delete');
    delBtn.type = 'button';
    delBtn.setAttribute('aria-label', `Delete "${t.title}"`);
    delBtn.addEventListener('click', () => {
      if (!confirm(`Delete "${t.title}"?`)) return;
      tasks = tasks.filter((x) => x.id !== t.id);
      save();
      render();
      toast('Task deleted');
    });
    actions.append(editBtn, delBtn);
    li.append(actions);
    return li;
  }

  function openEdit(t) {
    editingId = t.id;
    $('editTitle').value = t.title;
    $('editCategory').value = t.category;
    $('editDue').value = t.due;
    $('editPriority').value = t.priority;
    $('editNotes').value = t.notes;
    $('editDialog').showModal();
    $('editTitle').focus();
  }

  $('addForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get('title') || '').trim();
    if (!title) return;
    tasks.push(normalizeTask({
      id: uid(),
      title,
      category: String(data.get('category') || ''),
      due: String(data.get('due') || ''),
      priority: String(data.get('priority') || 'medium'),
      notes: String(data.get('notes') || ''),
      createdAt: new Date().toISOString(),
    }));
    save();
    form.reset();
    $('title').focus();
    render();
    toast('Task added');
  });

  $('search').addEventListener('input', render);
  $('categoryFilter').addEventListener('change', render);

  document.querySelectorAll('.seg').forEach((btn) => {
    btn.addEventListener('click', () => {
      filterStatus = btn.dataset.filter;
      document.querySelectorAll('.seg').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      render();
    });
  });

  $('cancelEdit').addEventListener('click', () => $('editDialog').close());
  $('editForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const t = tasks.find((x) => x.id === editingId);
    if (t) {
      Object.assign(t, {
        title: $('editTitle').value.trim(),
        category: $('editCategory').value.trim(),
        due: $('editDue').value,
        priority: $('editPriority').value,
        notes: $('editNotes').value.trim(),
      });
      if (!t.title) return;
      save();
      render();
      toast('Task updated');
    }
    editingId = null;
    $('editDialog').close();
  });

  $('clearDoneBtn').addEventListener('click', () => {
    const doneCount = tasks.filter((t) => t.done).length;
    if (!doneCount || !confirm(`Remove ${doneCount} completed task${doneCount === 1 ? '' : 's'}?`)) return;
    tasks = tasks.filter((t) => !t.done);
    save();
    render();
    toast('Completed tasks cleared');
  });

  $('exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `personal-tracker-backup-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Backup downloaded');
  });

  $('importBtn').addEventListener('click', () => $('importFile').click());
  $('importFile').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data)) throw new Error('Not a task list');
      const incoming = data.filter(isValidTask).map(normalizeTask);
      const known = new Set(tasks.map((t) => t.id));
      let added = 0;
      incoming.forEach((t) => {
        if (!known.has(t.id)) { tasks.push(t); known.add(t.id); added++; }
      });
      save();
      render();
      toast(`Imported ${added} new task${added === 1 ? '' : 's'}`);
    } catch {
      toast('Could not read that backup file');
    }
    event.target.value = '';
  });

  // PWA install button (Chrome/Edge)
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    $('installBtn').hidden = false;
  });
  $('installBtn').addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    $('installBtn').hidden = true;
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    $('installBtn').hidden = true;
    toast('App installed');
  });

  // Service worker enables offline use (requires localhost or HTTPS)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  $('todayLabel').textContent = new Date().toLocaleDateString(undefined, {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
  render();
})();
