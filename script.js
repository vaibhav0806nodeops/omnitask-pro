/* ═══════════════════════════════════════════════
   Taskflow — The Greatest Todo App
   Full-featured, localStorage-persisted, polished.
   ═══════════════════════════════════════════════ */

(function () {
  'use strict';

  // ── Storage Keys ──
  const STORAGE_TASKS = 'taskflow_tasks';
  const STORAGE_CATEGORIES = 'taskflow_categories';
  const STORAGE_STREAK = 'taskflow_streak';
  const STORAGE_LAST_COMPLETION_DATE = 'taskflow_last_date';

  // ── Default Categories ──
  const DEFAULT_CATEGORIES = [
    { id: 'work', name: 'Work', color: '#2D5BFF' },
    { id: 'personal', name: 'Personal', color: '#8B5CF6' },
    { id: 'health', name: 'Health', color: '#38A169' },
    { id: 'learning', name: 'Learning', color: '#D69E2E' },
  ];

  const CATEGORY_COLORS = [
    '#2D5BFF', '#8B5CF6', '#E53E3E', '#38A169',
    '#D69E2E', '#EC4899', '#06B6D4', '#F97316',
    '#6366F1', '#14B8A6',
  ];

  // ── State ──
  let tasks = loadJSON(STORAGE_TASKS, []);
  let categories = loadJSON(STORAGE_CATEGORIES, DEFAULT_CATEGORIES);
  let streak = loadJSON(STORAGE_STREAK, 0);
  let lastCompletionDate = loadJSON(STORAGE_LAST_COMPLETION_DATE, null);

  let currentView = 'all';
  let currentFilter = 'all';
  let currentCategoryFilter = null;
  let searchQuery = '';
  let editingTaskId = null;
  let deletingTaskId = null;

  // New task state
  let newTaskPriority = 'none';
  let newTaskCategory = '';
  let newTaskDueDate = '';

  // ── DOM Refs ──
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const taskListEl = $('#taskList');
  const addTaskInput = $('#addTaskInput');
  const addTaskSubmit = $('#addTaskSubmit');
  const priorityToggle = $('#priorityToggle');
  const priorityLabel = $('#priorityLabel');
  const categoryToggle = $('#categoryToggle');
  const categoryLabel = $('#categoryLabel');
  const dueDateToggle = $('#dueDateToggle');
  const dueDateLabel = $('#dueDateLabel');
  const dueDatePicker = $('#dueDatePicker');
  const searchInput = $('#searchInput');
  const viewNav = $('#viewNav');
  const categoryNav = $('#categoryNav');
  const addCategoryBtn = $('#addCategoryBtn');
  const categoryInputRow = $('#categoryInputRow');
  const categoryNameInput = $('#categoryNameInput');
  const colorPicker = $('#colorPicker');
  const categorySaveBtn = $('#categorySaveBtn');
  const progressFill = $('#progressFill');
  const progressPercent = $('#progressPercent');
  const greetingEl = $('#greeting');
  const greetingSubEl = $('#greetingSub');
  const dateDisplay = $('#dateDisplay');
  const toastContainer = $('#toastContainer');
  const editModal = $('#editModal');
  const deleteModal = $('#deleteModal');
  const mobileToggle = $('#mobileToggle');
  const sidebar = $('#sidebar');
  const sidebarOverlay = $('#sidebarOverlay');

  // ── Helpers ──
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  }

  function saveJSON(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
  }

  function saveTasks() { saveJSON(STORAGE_TASKS, tasks); }
  function saveCategories() { saveJSON(STORAGE_CATEGORIES, categories); }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
  }

  function todayStr() {
    return new Date().toISOString().split('T')[0];
  }

  function formatDate(str) {
    if (!str) return '';
    const d = new Date(str + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = (d - today) / (1000 * 60 * 60 * 24);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff === -1) return 'Yesterday';
    if (diff > 1 && diff <= 6) return d.toLocaleDateString('en-US', { weekday: 'long' });
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function isOverdue(dateStr) {
    if (!dateStr) return false;
    return dateStr < todayStr();
  }

  // ── Greeting ──
  function updateGreeting() {
    const h = new Date().getHours();
    let text = 'Good morning';
    let sub = 'Start your day with focus.';
    if (h >= 12 && h < 17) { text = 'Good afternoon'; sub = 'Keep the momentum going.'; }
    else if (h >= 17 && h < 21) { text = 'Good evening'; sub = 'Wrap up your tasks for today.'; }
    else if (h >= 21 || h < 5) { text = 'Good night'; sub = 'Review what you accomplished.'; }
    greetingEl.textContent = text;
    greetingSubEl.textContent = sub;

    const now = new Date();
    dateDisplay.textContent = now.toLocaleDateString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
    });
  }

  // ── Progress ──
  function updateProgress() {
    const todayTasks = tasks.filter((t) => !t.dueDate || t.dueDate === todayStr());
    const total = tasks.length;
    const done = tasks.filter((t) => t.completed).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    progressFill.style.width = pct + '%';
    progressPercent.textContent = pct + '%';
  }

  // ── Streak ──
  function updateStreak() {
    const today = todayStr();
    const completedToday = tasks.some((t) => t.completed && t.completedDate === today);

    if (completedToday) {
      if (lastCompletionDate === today) {
        // already counted
      } else {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];

        if (lastCompletionDate === yesterdayStr) {
          streak++;
        } else if (lastCompletionDate !== today) {
          streak = 1;
        }
        lastCompletionDate = today;
        saveJSON(STORAGE_STREAK, streak);
        saveJSON(STORAGE_LAST_COMPLETION_DATE, lastCompletionDate);
      }
    }

    $('#statDone').textContent = tasks.filter((t) => t.completed).length;
    $('#statStreak').textContent = streak;
  }

  // ── Counts ──
  function updateCounts() {
    const active = tasks.filter((t) => !t.completed);
    $('#countAll').textContent = tasks.length;
    $('#countToday').textContent = active.filter((t) => t.dueDate === todayStr()).length;
    $('#countUpcoming').textContent = active.filter((t) => t.dueDate && t.dueDate > todayStr()).length;
    $('#countCompleted').textContent = tasks.filter((t) => t.completed).length;
  }

  // ── Filtering ──
  function getFilteredTasks() {
    let list = [...tasks];

    // View filter
    if (currentView === 'today') {
      list = list.filter((t) => t.dueDate === todayStr() && !t.completed);
    } else if (currentView === 'upcoming') {
      list = list.filter((t) => t.dueDate && t.dueDate > todayStr() && !t.completed);
    } else if (currentView === 'completed') {
      list = list.filter((t) => t.completed);
    }

    // Category filter from sidebar
    if (currentCategoryFilter) {
      list = list.filter((t) => t.category === currentCategoryFilter);
    }

    // Quick filter bar
    if (currentFilter === 'active') list = list.filter((t) => !t.completed);
    else if (currentFilter === 'completed') list = list.filter((t) => t.completed);
    else if (currentFilter === 'high') list = list.filter((t) => t.priority === 'high');

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((t) => t.title.toLowerCase().includes(q));
    }

    return list;
  }

  // ── Render Tasks ──
  function renderTasks() {
    const filtered = getFilteredTasks();
    taskListEl.innerHTML = '';

    if (filtered.length === 0) {
      const emptyDiv = document.createElement('div');
      emptyDiv.className = 'empty-state';
      emptyDiv.innerHTML = `
        <div class="empty-state-icon">&#9745;</div>
        <div class="empty-state-title">${searchQuery ? 'No matches found' : currentView === 'completed' ? 'No completed tasks yet' : 'All clear'}</div>
        <div class="empty-state-text">${searchQuery ? 'Try a different search term.' : 'Add a task above to get started on your productive day.'}</div>
      `;
      taskListEl.appendChild(emptyDiv);
      return;
    }

    // Sort: incomplete first (by priority weight then creation), completed at bottom
    const priorityWeight = { high: 0, medium: 1, low: 2, none: 3 };
    filtered.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (!a.completed && !b.completed) {
        const pw = priorityWeight[a.priority] - priorityWeight[b.priority];
        if (pw !== 0) return pw;
        // overdue first
        const aOverdue = isOverdue(a.dueDate) ? 0 : 1;
        const bOverdue = isOverdue(b.dueDate) ? 0 : 1;
        if (aOverdue !== bOverdue) return aOverdue - bOverdue;
      }
      return b.createdAt - a.createdAt;
    });

    // Group: Active vs Completed
    const active = filtered.filter((t) => !t.completed);
    const completed = filtered.filter((t) => t.completed);

    if (active.length > 0 && currentView !== 'completed') {
      if (completed.length > 0) {
        const header = document.createElement('div');
        header.className = 'task-group-header';
        header.textContent = `Active (${active.length})`;
        taskListEl.appendChild(header);
      }
      active.forEach((task, i) => {
        taskListEl.appendChild(createTaskElement(task, i));
      });
    }

    if (completed.length > 0) {
      if (active.length > 0 && currentView !== 'completed') {
        const header = document.createElement('div');
        header.className = 'task-group-header';
        header.textContent = `Completed (${completed.length})`;
        taskListEl.appendChild(header);
      }
      completed.forEach((task, i) => {
        taskListEl.appendChild(createTaskElement(task, active.length + i));
      });
    }
  }

  function createTaskElement(task, index) {
    const el = document.createElement('div');
    el.className = 'task-item' + (task.completed ? ' completed' : '');
    el.setAttribute('draggable', 'true');
    el.dataset.id = task.id;
    el.style.animationDelay = Math.min(index * 0.04, 0.3) + 's';

    const cat = categories.find((c) => c.id === task.category);
    const overdue = !task.completed && isOverdue(task.dueDate);

    let metaHTML = '';
    if (task.priority && task.priority !== 'none') {
      const pLabel = task.priority.charAt(0).toUpperCase() + task.priority.slice(1);
      metaHTML += `<span class="task-tag priority-${task.priority}">${pLabel}</span>`;
    }
    if (cat) {
      metaHTML += `<span class="task-tag category"><span class="category-dot" style="background:${cat.color};width:6px;height:6px;border-radius:50%;display:inline-block;"></span> ${cat.name}</span>`;
    }
    if (task.dueDate) {
      const dateLabel = formatDate(task.dueDate);
      metaHTML += `<span class="task-date" style="${overdue ? 'color:var(--danger);font-weight:600;' : ''}">${overdue ? '&#9888; ' : ''}${dateLabel}</span>`;
    }

    el.innerHTML = `
      <div class="drag-handle" title="Drag to reorder">&#8942;&#8942;</div>
      <div class="task-checkbox ${task.completed ? 'checked' : ''}" data-id="${task.id}">
        <span class="check-icon">&#10003;</span>
      </div>
      <div class="task-body">
        <div class="task-title">${escapeHTML(task.title)}</div>
        ${metaHTML ? '<div class="task-meta">' + metaHTML + '</div>' : ''}
      </div>
      <div class="task-actions">
        <button class="task-action-btn edit" data-id="${task.id}" title="Edit">&#9998;</button>
        <button class="task-action-btn delete" data-id="${task.id}" title="Delete">&#128465;</button>
      </div>
    `;

    // Checkbox toggle
    el.querySelector('.task-checkbox').addEventListener('click', () => toggleComplete(task.id));

    // Edit
    el.querySelector('.task-action-btn.edit').addEventListener('click', () => openEditModal(task.id));

    // Delete
    el.querySelector('.task-action-btn.delete').addEventListener('click', () => openDeleteModal(task.id));

    // Drag
    el.addEventListener('dragstart', handleDragStart);
    el.addEventListener('dragover', handleDragOver);
    el.addEventListener('drop', handleDrop);
    el.addEventListener('dragend', handleDragEnd);

    return el;
  }

  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ── CRUD ──
  function addTask(title) {
    if (!title.trim()) return;

    const task = {
      id: generateId(),
      title: title.trim(),
      priority: newTaskPriority,
      category: newTaskCategory,
      dueDate: newTaskDueDate,
      completed: false,
      completedDate: null,
      createdAt: Date.now(),
    };

    tasks.unshift(task);
    saveTasks();
    resetNewTaskState();
    render();
    showToast('Task added');
  }

  function toggleComplete(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    task.completedDate = task.completed ? todayStr() : null;
    saveTasks();
    updateStreak();
    render();
    if (task.completed) {
      showToast('Task completed', () => {
        task.completed = false;
        task.completedDate = null;
        saveTasks();
        render();
      });
    }
  }

  function deleteTask(id) {
    const idx = tasks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const removed = tasks.splice(idx, 1)[0];
    saveTasks();
    render();
    showToast('Task deleted', () => {
      tasks.splice(idx, 0, removed);
      saveTasks();
      render();
    });
  }

  function updateTask(id, updates) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    Object.assign(task, updates);
    saveTasks();
    render();
    showToast('Task updated');
  }

  // ── New Task State ──
  function resetNewTaskState() {
    newTaskPriority = 'none';
    newTaskCategory = '';
    newTaskDueDate = '';
    addTaskInput.value = '';
    updateNewTaskUI();
  }

  function updateNewTaskUI() {
    // Priority
    const pDot = priorityToggle.querySelector('.dot');
    if (newTaskPriority === 'none') {
      priorityLabel.textContent = 'Priority';
      pDot.style.background = 'var(--text-muted)';
      priorityToggle.classList.remove('selected');
    } else {
      priorityLabel.textContent = newTaskPriority.charAt(0).toUpperCase() + newTaskPriority.slice(1);
      const colors = { high: 'var(--priority-high)', medium: 'var(--priority-medium)', low: 'var(--priority-low)' };
      pDot.style.background = colors[newTaskPriority];
      priorityToggle.classList.add('selected');
    }

    // Category
    if (newTaskCategory) {
      const cat = categories.find((c) => c.id === newTaskCategory);
      categoryLabel.textContent = cat ? cat.name : 'Category';
      categoryToggle.classList.add('selected');
    } else {
      categoryLabel.textContent = 'Category';
      categoryToggle.classList.remove('selected');
    }

    // Due date
    if (newTaskDueDate) {
      dueDateLabel.textContent = formatDate(newTaskDueDate);
      dueDateToggle.classList.add('selected');
    } else {
      dueDateLabel.textContent = 'Due date';
      dueDateToggle.classList.remove('selected');
    }
  }

  // ── Priority Cycling ──
  const priorityOrder = ['none', 'low', 'medium', 'high'];
  priorityToggle.addEventListener('click', () => {
    const idx = priorityOrder.indexOf(newTaskPriority);
    newTaskPriority = priorityOrder[(idx + 1) % priorityOrder.length];
    updateNewTaskUI();
  });

  // ── Category Cycling ──
  categoryToggle.addEventListener('click', () => {
    const ids = ['', ...categories.map((c) => c.id)];
    const idx = ids.indexOf(newTaskCategory);
    newTaskCategory = ids[(idx + 1) % ids.length];
    updateNewTaskUI();
  });

  // ── Due Date Picker ──
  dueDateToggle.addEventListener('click', () => {
    dueDatePicker.showPicker ? dueDatePicker.showPicker() : dueDatePicker.click();
  });

  dueDatePicker.addEventListener('change', () => {
    newTaskDueDate = dueDatePicker.value;
    updateNewTaskUI();
  });

  // ── Add Task Submit ──
  addTaskSubmit.addEventListener('click', () => addTask(addTaskInput.value));
  addTaskInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addTask(addTaskInput.value);
  });

  // ── View Nav ──
  viewNav.addEventListener('click', (e) => {
    const btn = e.target.closest('.nav-item');
    if (!btn) return;
    currentView = btn.dataset.view;
    currentCategoryFilter = null;
    $$('.nav-item').forEach((n) => n.classList.remove('active'));
    btn.classList.add('active');
    // Remove active from category nav
    $$('#categoryNav .nav-item').forEach((n) => n.classList.remove('active'));
    render();
    closeSidebar();
  });

  // ── Filter Bar ──
  $$('.filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      currentFilter = chip.dataset.filter;
      $$('.filter-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      render();
    });
  });

  // ── Search ──
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    renderTasks();
  });

  // ── Categories Sidebar ──
  function renderCategories() {
    categoryNav.innerHTML = '';
    categories.forEach((cat) => {
      const btn = document.createElement('button');
      btn.className = 'nav-item' + (currentCategoryFilter === cat.id ? ' active' : '');
      btn.dataset.categoryId = cat.id;
      const count = tasks.filter((t) => !t.completed && t.category === cat.id).length;
      btn.innerHTML = `
        <span class="category-dot" style="background:${cat.color}"></span>
        ${escapeHTML(cat.name)}
        <span class="count">${count}</span>
      `;
      btn.addEventListener('click', () => {
        currentCategoryFilter = currentCategoryFilter === cat.id ? null : cat.id;
        currentView = 'all';
        $$('#viewNav .nav-item').forEach((n) => n.classList.remove('active'));
        if (!currentCategoryFilter) {
          viewNav.querySelector('[data-view="all"]').classList.add('active');
        }
        render();
        closeSidebar();
      });

      // Right-click to delete category
      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (confirm(`Delete category "${cat.name}"?`)) {
          categories = categories.filter((c) => c.id !== cat.id);
          tasks.forEach((t) => { if (t.category === cat.id) t.category = ''; });
          if (currentCategoryFilter === cat.id) currentCategoryFilter = null;
          saveCategories();
          saveTasks();
          render();
        }
      });

      categoryNav.appendChild(btn);
    });

    // Update edit modal category select
    const editCategorySelect = $('#editCategory');
    editCategorySelect.innerHTML = '<option value="">None</option>';
    categories.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = cat.name;
      editCategorySelect.appendChild(opt);
    });
  }

  // ── Add Category ──
  let selectedCategoryColor = CATEGORY_COLORS[0];

  function renderColorPicker() {
    colorPicker.innerHTML = '';
    CATEGORY_COLORS.forEach((color) => {
      const swatch = document.createElement('div');
      swatch.className = 'color-swatch' + (color === selectedCategoryColor ? ' selected' : '');
      swatch.style.background = color;
      swatch.addEventListener('click', () => {
        selectedCategoryColor = color;
        $$('.color-swatch').forEach((s) => s.classList.remove('selected'));
        swatch.classList.add('selected');
      });
      colorPicker.appendChild(swatch);
    });
  }

  renderColorPicker();

  addCategoryBtn.addEventListener('click', () => {
    categoryInputRow.classList.toggle('visible');
    if (categoryInputRow.classList.contains('visible')) {
      categoryNameInput.focus();
    }
  });

  categorySaveBtn.addEventListener('click', saveNewCategory);
  categoryNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveNewCategory();
    if (e.key === 'Escape') categoryInputRow.classList.remove('visible');
  });

  function saveNewCategory() {
    const name = categoryNameInput.value.trim();
    if (!name) return;
    const id = name.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Date.now().toString(36);
    categories.push({ id, name, color: selectedCategoryColor });
    saveCategories();
    categoryNameInput.value = '';
    categoryInputRow.classList.remove('visible');
    render();
    showToast('Category added');
  }

  // ── Edit Modal ──
  function openEditModal(id) {
    editingTaskId = id;
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    $('#editTitle').value = task.title;
    $('#editPriority').value = task.priority || 'none';
    $('#editCategory').value = task.category || '';
    $('#editDueDate').value = task.dueDate || '';
    editModal.classList.add('open');
    setTimeout(() => $('#editTitle').focus(), 100);
  }

  $('#editSaveBtn').addEventListener('click', () => {
    if (!editingTaskId) return;
    updateTask(editingTaskId, {
      title: $('#editTitle').value.trim() || 'Untitled',
      priority: $('#editPriority').value,
      category: $('#editCategory').value,
      dueDate: $('#editDueDate').value,
    });
    editModal.classList.remove('open');
    editingTaskId = null;
  });

  $('#editCancelBtn').addEventListener('click', () => {
    editModal.classList.remove('open');
    editingTaskId = null;
  });

  $('#editDeleteBtn').addEventListener('click', () => {
    editModal.classList.remove('open');
    openDeleteModal(editingTaskId);
    editingTaskId = null;
  });

  editModal.addEventListener('click', (e) => {
    if (e.target === editModal) {
      editModal.classList.remove('open');
      editingTaskId = null;
    }
  });

  // ── Delete Modal ──
  function openDeleteModal(id) {
    deletingTaskId = id;
    deleteModal.classList.add('open');
  }

  $('#deleteConfirmBtn').addEventListener('click', () => {
    if (deletingTaskId) {
      deleteTask(deletingTaskId);
      deletingTaskId = null;
    }
    deleteModal.classList.remove('open');
  });

  $('#deleteCancelBtn').addEventListener('click', () => {
    deleteModal.classList.remove('open');
    deletingTaskId = null;
  });

  deleteModal.addEventListener('click', (e) => {
    if (e.target === deleteModal) {
      deleteModal.classList.remove('open');
      deletingTaskId = null;
    }
  });

  // ── Drag & Drop ──
  let dragSrcId = null;

  function handleDragStart(e) {
    dragSrcId = this.dataset.id;
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragSrcId);
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const item = e.target.closest('.task-item');
    if (item && item.dataset.id !== dragSrcId) {
      const rect = item.getBoundingClientRect();
      const mid = rect.top + rect.height / 2;
      if (e.clientY < mid) {
        item.style.borderTop = '2px solid var(--accent)';
        item.style.borderBottom = '';
      } else {
        item.style.borderBottom = '2px solid var(--accent)';
        item.style.borderTop = '';
      }
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    const targetEl = e.target.closest('.task-item');
    if (!targetEl || targetEl.dataset.id === dragSrcId) return;

    const srcIdx = tasks.findIndex((t) => t.id === dragSrcId);
    const targetIdx = tasks.findIndex((t) => t.id === targetEl.dataset.id);
    if (srcIdx === -1 || targetIdx === -1) return;

    const [moved] = tasks.splice(srcIdx, 1);
    const rect = targetEl.getBoundingClientRect();
    const insertBefore = e.clientY < rect.top + rect.height / 2;
    const newTargetIdx = tasks.findIndex((t) => t.id === targetEl.dataset.id);
    tasks.splice(insertBefore ? newTargetIdx : newTargetIdx + 1, 0, moved);

    saveTasks();
    render();
  }

  function handleDragEnd() {
    this.classList.remove('dragging');
    $$('.task-item').forEach((el) => {
      el.style.borderTop = '';
      el.style.borderBottom = '';
    });
    dragSrcId = null;
  }

  // ── Mobile Sidebar ──
  function closeSidebar() {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('open');
  }

  mobileToggle.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    sidebarOverlay.classList.toggle('open');
  });

  sidebarOverlay.addEventListener('click', closeSidebar);

  // ── Keyboard Shortcuts ──
  document.addEventListener('keydown', (e) => {
    // Skip if inside an input
    const tag = e.target.tagName;
    const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.key === 'Escape') {
      if (editModal.classList.contains('open')) {
        editModal.classList.remove('open');
        editingTaskId = null;
      }
      if (deleteModal.classList.contains('open')) {
        deleteModal.classList.remove('open');
        deletingTaskId = null;
      }
      closeSidebar();
      addTaskInput.blur();
      searchInput.blur();
      return;
    }

    if (isInput) return;

    if (e.key === 'n' || e.key === 'N') {
      e.preventDefault();
      addTaskInput.focus();
    }

    if (e.key === '/') {
      e.preventDefault();
      searchInput.focus();
    }
  });

  // ── Toast ──
  function showToast(message, undoFn) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = message + (undoFn ? ' <button class="undo-btn">Undo</button>' : '');
    toastContainer.appendChild(toast);

    if (undoFn) {
      toast.querySelector('.undo-btn').addEventListener('click', () => {
        undoFn();
        toast.remove();
      });
    }

    setTimeout(() => toast.remove(), 3000);
  }

  // ── Master Render ──
  function render() {
    renderTasks();
    renderCategories();
    updateProgress();
    updateCounts();
    updateStreak();
    updateNewTaskUI();
  }

  // ── Init ──
  updateGreeting();
  render();

  // Refresh greeting every minute
  setInterval(updateGreeting, 60000);
})();