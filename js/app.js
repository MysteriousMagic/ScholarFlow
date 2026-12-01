/*************************************************************************
 * 1. STORAGE KEYS & APPLICATION STATE
 *************************************************************************/
const STORAGE_KEYS = {
  TASKS: 'scholarflow_tasks_v1',
  SUBJECTS: 'scholarflow_subjects_v1',
  SETTINGS: 'scholarflow_settings_v1',
  PINNED_TASK: 'scholarflow_pinned_task_v1',
  INITIALIZED: 'scholarflow_initialized_v1'
};

const SUBJECT_COLORS = [
  '#4f46e5', // Indigo
  '#7c3aed', // Violet
  '#0284c7', // Sky Blue
  '#059669', // Emerald
  '#d97706', // Amber
  '#e11d48', // Rose
  '#db2777', // Pink
  '#475569'  // Slate
];

const PRIORITY_WEIGHTS = {
  'Urgent': 4,
  'High': 3,
  'Medium': 2,
  'Low': 1
};

let state = {
  tasks: [],
  subjects: [],
  settings: {
    studentName: 'College Student',
    semester: 'Academic Year 2026',
    theme: document.documentElement.dataset.theme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
    notifOverdue: true,
    notifDueToday: true,
    notifUpcoming: true,
    notifHighPriority: true
  },
  pinnedTaskId: null,
  activePage: 'dashboard',
  sidebarCollapsed: false,
  calendarMode: 'month',
  calendarCursor: new Date(),
  calendarSelectedDate: toLocalDateString(new Date())
};

let chartInstances = {};
let pendingConfirmCallback = null;

/*************************************************************************
 * 2. DATE & HELPER UTILITIES
 *************************************************************************/
function toLocalDateString(dateObj) {
  const d = new Date(dateObj);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toDateTimeLocalInput(dateObj) {
  const d = new Date(dateObj);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${mins}`;
}

function getRelativeDateTime(daysOffset, hour = 23, minute = 59) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hour, minute, 0, 0);
  return toDateTimeLocalInput(d);
}

function isTaskOverdue(task) {
  if (task.status === 'Completed') return false;
  return new Date(task.dueDate).getTime() < Date.now();
}

function isTaskDueToday(task) {
  if (task.status === 'Completed') return false;
  return toLocalDateString(task.dueDate) === toLocalDateString(new Date());
}

function formatFriendlyDueDate(dueDateStr) {
  const due = new Date(dueDateStr);
  const now = new Date();
  const todayStr = toLocalDateString(now);
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const tomorrowStr = toLocalDateString(tomorrow);
  const dueDayStr = toLocalDateString(due);

  const timeStr = due.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (dueDayStr === todayStr) return `Today, ${timeStr}`;
  if (dueDayStr === tomorrowStr) return `Tomorrow, ${timeStr}`;
  return `${due.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${timeStr}`;
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[m]);
}

function generateId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
}

/*************************************************************************
 * 3. SAMPLE DEMONSTRATION DATASET
 *************************************************************************/
function getSampleSubjects() {
  return [
    { id: 'subj_cs', code: 'CS 102', name: 'Computer Programming', color: '#4f46e5' },
    { id: 'subj_db', code: 'IT 204', name: 'Database Management', color: '#7c3aed' },
    { id: 'subj_math', code: 'MATH 105', name: 'Discrete Mathematics', color: '#0284c7' },
    { id: 'subj_eth', code: 'HUM 101', name: 'Ethics', color: '#d97706' },
    { id: 'subj_comm', code: 'ENG 103', name: 'Purposive Communication', color: '#059669' }
  ];
}

function getSampleTasks() {
  const now = Date.now();
  return [
    {
      id: 'task_sample_1',
      title: 'Programming Activity',
      subjectId: 'subj_cs',
      description: 'Implement recursive sorting algorithms and submit source code with time complexity analysis.',
      dueDate: getRelativeDateTime(0, 23, 59), // Due Today
      estimatedHours: 2,
      priority: 'Urgent',
      category: 'Assignments',
      status: 'Pending',
      createdAt: now - 500000
    },
    {
      id: 'task_sample_2',
      title: 'Database Design Project',
      subjectId: 'subj_db',
      description: 'Complete Entity-Relationship Diagram (ERD) up to 3NF normalization for campus library system.',
      dueDate: getRelativeDateTime(2, 17, 0), // In 2 days
      estimatedHours: 4,
      priority: 'High',
      category: 'Projects',
      status: 'In Progress',
      createdAt: now - 400000
    },
    {
      id: 'task_sample_3',
      title: 'Mathematics Reviewer',
      subjectId: 'subj_math',
      description: 'Practice truth tables, propositional logic proofs, and set theory exercises for midterm quiz.',
      dueDate: getRelativeDateTime(4, 14, 0), // In 4 days
      estimatedHours: 2.5,
      priority: 'Medium',
      category: 'Quizzes',
      status: 'Pending',
      createdAt: now - 300000
    },
    {
      id: 'task_sample_4',
      title: 'Ethics Reflection Paper',
      subjectId: 'subj_eth',
      description: 'Write an 800-word critical reflection on utilitarianism vs. deontological frameworks in modern technology.',
      dueDate: getRelativeDateTime(1, 18, 0), // Tomorrow
      estimatedHours: 1.5,
      priority: 'High',
      category: 'Reports',
      status: 'Pending',
      createdAt: now - 200000
    },
    {
      id: 'task_sample_5',
      title: 'Group Presentation',
      subjectId: 'subj_comm',
      description: 'Finalize slide deck and speaking cues for intercultural workplace communication seminar.',
      dueDate: getRelativeDateTime(-1, 15, 0), // Completed yesterday
      estimatedHours: 2,
      priority: 'Low',
      category: 'Group activities',
      status: 'Completed',
      createdAt: now - 100000
    }
  ];
}

/*************************************************************************
 * 4. PERSISTENCE (LocalStorage) & INITIALIZATION
 *************************************************************************/
function saveStateToStorage() {
  try {
    localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(state.tasks));
    localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(state.subjects));
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(state.settings));
    localStorage.setItem(STORAGE_KEYS.PINNED_TASK, JSON.stringify(state.pinnedTaskId));
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  } catch (err) {
    console.error('LocalStorage save failed:', err);
    showToast('Unable to save changes to browser storage.', 'error');
  }
}

function loadStateFromStorage() {
  try {
    const isInitialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED);
    if (!isInitialized) {
      state.subjects = getSampleSubjects();
      state.tasks = getSampleTasks();
      saveStateToStorage();
    } else {
      state.tasks = JSON.parse(localStorage.getItem(STORAGE_KEYS.TASKS)) || [];
      state.subjects = JSON.parse(localStorage.getItem(STORAGE_KEYS.SUBJECTS)) || [];
      const savedSettings = JSON.parse(localStorage.getItem(STORAGE_KEYS.SETTINGS));
      if (savedSettings) {
        state.settings = { ...state.settings, ...savedSettings };
      }
      state.pinnedTaskId = JSON.parse(localStorage.getItem(STORAGE_KEYS.PINNED_TASK)) || null;
    }
  } catch (err) {
    console.error('Error loading state:', err);
    state.subjects = getSampleSubjects();
    state.tasks = getSampleTasks();
  }
}

function applyTheme() {
  const htmlEl = document.documentElement;
  if (state.settings.theme === 'dark') {
    htmlEl.classList.add('dark');
  } else {
    htmlEl.classList.remove('dark');
  }
  htmlEl.style.colorScheme = state.settings.theme;
  if (state.activePage === 'analytics') {
    renderAnalyticsCharts();
  }
}

function toggleTheme() {
  state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
  applyTheme();
  saveStateToStorage();
}

/*************************************************************************
 * 5. NAVIGATION & LAYOUT CONTROLS
 *************************************************************************/
function enterWorkspace(targetPage = 'dashboard') {
  document.getElementById('landing-view').classList.add('hidden');
  document.getElementById('app-workspace').classList.remove('hidden');
  navigateTo(targetPage);
}

const HASHES = { dashboard: 'dashboard', tasks: 'tasks', calendar: 'calendar', subjects: 'subjects', analytics: 'analytics', settings: 'preferences' };

function setHash(name) {
  if (location.hash.slice(1) === name) return;
  try { location.hash = name; } catch (e) {}
}

function applyRoute() {
  const name = location.hash.slice(1);
  const page = Object.keys(HASHES).find(k => HASHES[k] === name);
  if (page) {
    if (state.activePage !== page || document.getElementById('app-workspace').classList.contains('hidden')) enterWorkspace(page);
  } else if (!document.getElementById('app-workspace').classList.contains('hidden')) {
    showLandingPage();
  }
}

function showLandingPage() {
  document.getElementById('app-workspace').classList.add('hidden');
  document.getElementById('landing-view').classList.remove('hidden');
  setHash('home');
  renderLandingPreview();
  lucide.createIcons();
  window.scrollTo(0, 0);
}

function navigateTo(pageName) {
  const changed = state.activePage !== pageName;
  state.activePage = pageName;
  if (!document.getElementById('app-workspace').classList.contains('hidden')) setHash(HASHES[pageName]);
  if (changed) window.scrollTo(0, 0);

  const pages = ['dashboard', 'tasks', 'calendar', 'subjects', 'analytics', 'settings'];
  const titles = {
    dashboard: 'Dashboard',
    tasks: 'My Tasks',
    calendar: 'Calendar',
    subjects: 'Subjects',
    analytics: 'Analytics',
    settings: 'Settings'
  };

  pages.forEach(p => {
    const el = document.getElementById(`view-${p}`);
    if (el) {
      if (p === pageName) {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    }
  });

  document.getElementById('topbar-page-title').textContent = titles[pageName] || 'Dashboard';

  // Update Desktop Sidebar Active Styles
  document.querySelectorAll('.nav-btn').forEach(btn => {
    const isActive = btn.dataset.nav === pageName;
    btn.className = isActive
      ? 'nav-btn w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold bg-brand-50 dark:bg-brand-950/70 text-brand-700 dark:text-brand-300 transition'
      : 'nav-btn w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition';
  });

  // Update Mobile Floating Nav Active Styles
  document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
    const isActive = btn.dataset.nav === pageName;
    btn.className = isActive
      ? 'mobile-nav-btn flex flex-col items-center justify-center py-1.5 px-2.5 rounded-xl text-[11px] font-semibold text-brand-600 dark:text-brand-400 bg-brand-50/80 dark:bg-brand-950/60 transition'
      : 'mobile-nav-btn flex flex-col items-center justify-center py-1.5 px-2.5 rounded-xl text-[11px] font-medium text-slate-500 dark:text-slate-400 transition';
  });

  refreshAllViews();
}

function toggleSidebarCollapse() {
  state.sidebarCollapsed = !state.sidebarCollapsed;
  const sidebar = document.getElementById('desktop-sidebar');
  const icon = document.getElementById('sidebar-collapse-icon');
  const labels = document.querySelectorAll('.sidebar-label');

  if (state.sidebarCollapsed) {
    sidebar.classList.remove('w-64');
    sidebar.classList.add('w-20');
    labels.forEach(l => l.classList.add('hidden'));
    icon.setAttribute('data-lucide', 'panel-left-open');
  } else {
    sidebar.classList.remove('w-20');
    sidebar.classList.add('w-64');
    labels.forEach(l => l.classList.remove('hidden'));
    icon.setAttribute('data-lucide', 'panel-left-close');
  }
  sidebar.querySelector('div').classList.toggle('flex-col', state.sidebarCollapsed);
  sidebar.querySelector('div').classList.toggle('justify-center', state.sidebarCollapsed);
  ['h-16', 'h-auto', 'py-3', 'gap-2'].forEach((c, i) => sidebar.querySelector('div').classList.toggle(c, i ? state.sidebarCollapsed : !state.sidebarCollapsed));
  icon.parentElement.setAttribute('aria-label', state.sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar');
  lucide.createIcons();
}

function updateLiveDateTime() {
  const now = new Date();
  const formatted = now.toLocaleDateString([], {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }) + ' • ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const dtEl = document.getElementById('live-datetime');
  if (dtEl) dtEl.textContent = formatted;
}

/*************************************************************************
 * 6. SMART TASK RECOMMENDATION ENGINE ("What should I do first?")
 *************************************************************************/
function getSmartRecommendations(limit = 3) {
  const incomplete = state.tasks.filter(t => t.status !== 'Completed');
  if (incomplete.length === 0) return [];

  const now = Date.now();

  const scored = incomplete.map(task => {
    let score = 0;
    const reasons = [];
    const dueMs = new Date(task.dueDate).getTime();
    const hoursUntilDue = (dueMs - now) / (1000 * 60 * 60);

    // 1. Deadline proximity factor
    if (hoursUntilDue < 0) {
      score += 120;
      reasons.push('it is already overdue');
    } else if (hoursUntilDue <= 24) {
      score += 90;
      reasons.push('it is due within 24 hours');
    } else if (hoursUntilDue <= 48) {
      score += 65;
      reasons.push('it is due within 2 days');
    } else if (hoursUntilDue <= 120) {
      score += 35;
      reasons.push('its deadline is this week');
    } else {
      score += 10;
    }

    // 2. Priority level factor
    const pWeight = PRIORITY_WEIGHTS[task.priority] || 1;
    score += pWeight * 22;
    if (task.priority === 'Urgent' || task.priority === 'High') {
      reasons.push(`it is marked ${task.priority} priority`);
    }

    // 3. Current status momentum
    if (task.status === 'In Progress') {
      score += 18;
      reasons.push('it is already in progress');
    }

    // 4. Quick win / estimated effort balance
    const est = parseFloat(task.estimatedHours) || 1;
    if (est <= 2 && hoursUntilDue <= 48) {
      score += 14;
      reasons.push(`it takes only ${est}h`);
    } else if (est >= 4) {
      score += 10;
      reasons.push(`it needs ${est}h of focused work`);
    }

    // 5. User Manual Override (Pinned task gets top spot)
    const isPinned = state.pinnedTaskId === task.id;
    if (isPinned) {
      score += 1000;
    }

    let explanation = '';
    if (isPinned) {
      explanation = 'Manually pinned by you as your #1 priority.';
    } else if (reasons.length > 0) {
      const topReasons = reasons.slice(0, 2).join(' and ');
      explanation = `Prioritized because ${topReasons}.`;
    } else {
      explanation = 'Scheduled next in your academic queue.';
    }

    return { task, score, explanation, isPinned };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

function pinRecommendedTask(taskId) {
  state.pinnedTaskId = taskId;
  saveStateToStorage();
  renderDashboardView();
  showToast('Task pinned as your #1 recommendation.', 'success');
}

function clearPinnedRecommendation() {
  state.pinnedTaskId = null;
  saveStateToStorage();
  renderDashboardView();
  showToast('Returned to automatic smart prioritization.', 'info');
}

/*************************************************************************
 * 7. DASHBOARD RENDERING & REAL-TIME SYNC
 *************************************************************************/
function renderLandingPreview() {
  const set = (id, v) => { document.getElementById(id).textContent = v; };
  const top = getSmartRecommendations(1)[0];
  const total = state.tasks.length;
  const done = state.tasks.filter(t => t.status === 'Completed').length;
  set('lp-courses', state.subjects.length);
  set('lp-soon', state.tasks.filter(t => t.status !== 'Completed' && new Date(t.dueDate) - Date.now() <= 48 * 3600000).length);
  set('lp-pct', `${total ? Math.round(done / total * 100) : 0}%`);
  const subj = top && getSubjectById(top.task.subjectId);
  set('lp-course', top ? `${subj.code} • ${subj.name}` : '');
  set('lp-est', top ? `Est. ${top.task.estimatedHours} hrs` : '');
  set('lp-title', top ? top.task.title : 'All caught up');
  set('lp-why', top ? top.explanation : 'Add a task and it will show up here.');
  document.getElementById('lp-priority').innerHTML = top ? getPriorityBadgeHTML(top.task.priority) : '';
}

function refreshAllViews() {
  renderLandingPreview();
  const pendingCount = state.tasks.filter(t => t.status !== 'Completed').length;
  const badge = document.getElementById('sidebar-pending-badge');
  if (badge) badge.textContent = pendingCount;

  populateSubjectDropdowns();
  renderNotifications();

  if (state.activePage === 'dashboard') renderDashboardView();
  if (state.activePage === 'tasks') renderTasksView();
  if (state.activePage === 'calendar') renderCalendarView();
  if (state.activePage === 'subjects') renderSubjectsView();
  if (state.activePage === 'analytics') renderAnalyticsCharts();
  if (state.activePage === 'settings') renderSettingsView();

  lucide.createIcons();
}

function renderDashboardView() {
  const total = state.tasks.length;
  const completed = state.tasks.filter(t => t.status === 'Completed').length;
  const pending = total - completed;
  const overdue = state.tasks.filter(isTaskOverdue).length;
  const dueToday = state.tasks.filter(isTaskDueToday).length;
  const pct = total === 0 ? 0 : Math.round((completed / total) * 100);

  // Greeting
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  document.getElementById('welcome-greeting').textContent = `${timeGreeting}, ${state.settings.studentName} • ${state.settings.semester}`;

  const summaryEl = document.getElementById('welcome-summary-text');
  if (total === 0) {
    summaryEl.textContent = 'Your task list is currently clear. Add your upcoming assignments or exams to get started.';
  } else if (overdue > 0) {
    summaryEl.textContent = `You have ${overdue} overdue task${overdue > 1 ? 's' : ''} and ${dueToday} due today. Let's tackle them step by step.`;
  } else if (dueToday > 0) {
    summaryEl.textContent = `You have ${dueToday} task${dueToday > 1 ? 's' : ''} due today and ${pending} pending overall. You're in control!`;
  } else {
    summaryEl.textContent = `No overdue tasks! You have ${pending} upcoming task${pending !== 1 ? 's' : ''} across ${state.subjects.length} subjects.`;
  }

  // Completion Progress
  document.getElementById('dash-completion-pct').textContent = `${pct}%`;
  document.getElementById('dash-completion-bar').style.width = `${pct}%`;
  document.getElementById('dash-completion-sub').textContent = `${completed} of ${total} tasks completed`;

  // Stat Counters
  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-pending').textContent = pending;
  document.getElementById('stat-due-today').textContent = dueToday;
  document.getElementById('stat-overdue').textContent = overdue;
  document.getElementById('stat-completed').textContent = completed;

  // Smart Recommendations ("What Should I Do First?")
  const recs = getSmartRecommendations(3);
  const recContainer = document.getElementById('smart-recommendations-list');
  const resetOverrideBtn = document.getElementById('reset-override-btn');

  if (state.pinnedTaskId && state.tasks.some(t => t.id === state.pinnedTaskId && t.status !== 'Completed')) {
    resetOverrideBtn.classList.remove('hidden');
  } else {
    resetOverrideBtn.classList.add('hidden');
  }

  if (recs.length === 0) {
    recContainer.innerHTML = `
      <div class="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-2">
        <p class="text-sm font-semibold text-slate-800 dark:text-slate-200">All caught up!</p>
        <p class="text-xs text-slate-500 dark:text-slate-400">You have zero pending tasks right now. Enjoy your well-earned break or add a new goal.</p>
      </div>
    `;
  } else {
    recContainer.innerHTML = recs.map((item, idx) => {
      const { task, explanation, isPinned } = item;
      const subj = getSubjectById(task.subjectId);
      const pBadge = getPriorityBadgeHTML(task.priority);
      const overdueFlag = isTaskOverdue(task);

      return `
        <div class="p-4 rounded-xl border ${idx === 0 ? 'bg-brand-50/40 dark:bg-brand-950/25 border-brand-200 dark:border-brand-800/80' : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800'} transition">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-start gap-3 min-w-0">
              <button onclick="toggleTaskComplete('${task.id}')" aria-label="Mark task complete" class="mt-0.5 w-5 h-5 rounded-md border-2 border-brand-500 hover:bg-brand-500/20 flex items-center justify-center shrink-0 transition"></button>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2 mb-1">
                  <span class="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                    <span class="w-2 h-2 rounded-full" style="background:${subj.color}"></span>
                    ${escapeHTML(subj.code)}
                  </span>
                  ${pBadge}
                  ${isPinned ? '<span class="text-[11px] font-semibold text-brand-600 dark:text-brand-400">📌 Pinned #1</span>' : ''}
                </div>
                <h4 class="font-semibold text-sm text-slate-900 dark:text-white truncate">${escapeHTML(task.title)}</h4>
                <p class="text-xs text-slate-600 dark:text-slate-300 mt-1">${explanation}</p>
                <div class="flex flex-wrap items-center gap-3 mt-2 text-[11px] ${overdueFlag ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-500 dark:text-slate-400'}">
                  <span>Due: ${formatFriendlyDueDate(task.dueDate)}</span>
                  <span>•</span>
                  <span>Est. ${task.estimatedHours} hrs</span>
                </div>
              </div>
            </div>

            ${idx !== 0 ? `
              <button onclick="pinRecommendedTask('${task.id}')" title="Prioritize this task first" class="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-brand-400 hover:text-brand-600 transition shrink-0">
                Do First
              </button>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  // Upcoming Deadlines (Next 4 pending tasks sorted by nearest due date)
  const upcomingTasks = state.tasks
    .filter(t => t.status !== 'Completed')
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 4);

  const upcomingContainer = document.getElementById('dash-upcoming-list');
  if (upcomingTasks.length === 0) {
    upcomingContainer.innerHTML = `<p class="text-xs text-slate-500 dark:text-slate-400 py-3 text-center">No upcoming deadlines.</p>`;
  } else {
    upcomingContainer.innerHTML = upcomingTasks.map(task => {
      const subj = getSubjectById(task.subjectId);
      const overdueFlag = isTaskOverdue(task);
      return `
        <div role="button" tabindex="0" onclick="openTaskModal('${task.id}')" class="cursor-pointer p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-800 flex items-center justify-between gap-3 transition">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-2.5 h-8 rounded-full shrink-0" style="background:${subj.color}"></span>
            <div class="min-w-0">
              <p class="text-xs font-semibold text-slate-900 dark:text-white truncate">${escapeHTML(task.title)}</p>
              <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate">${escapeHTML(subj.code)} • ${escapeHTML(task.category)}</p>
            </div>
          </div>
          <span class="text-[11px] font-semibold shrink-0 ${overdueFlag ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'}">
            ${formatFriendlyDueDate(task.dueDate)}
          </span>
        </div>
      `;
    }).join('');
  }

  // Subject Snapshot
  const dashSubjContainer = document.getElementById('dash-subjects-list');
  if (state.subjects.length === 0) {
    dashSubjContainer.innerHTML = `<p class="text-xs text-slate-500 dark:text-slate-400 py-2 text-center">No subjects added yet.</p>`;
  } else {
    dashSubjContainer.innerHTML = state.subjects.slice(0, 4).map(subj => {
      const sTasks = state.tasks.filter(t => t.subjectId === subj.id);
      const sDone = sTasks.filter(t => t.status === 'Completed').length;
      const sPct = sTasks.length === 0 ? 0 : Math.round((sDone / sTasks.length) * 100);
      return `
        <div>
          <div class="flex items-center justify-between text-xs mb-1">
            <span class="font-semibold text-slate-800 dark:text-slate-200 truncate">${escapeHTML(subj.code)} — ${escapeHTML(subj.name)}</span>
            <span class="text-slate-500 dark:text-slate-400 shrink-0 ml-2">${sDone}/${sTasks.length}</span>
          </div>
          <div class="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div class="h-full rounded-full transition-all duration-300" style="width:${sPct}%; background:${subj.color}"></div>
          </div>
        </div>
      `;
    }).join('');
  }
}

function filterTasksFromDashboard(preset) {
  navigateTo('tasks');
  resetTaskFilters(false);
  const statusEl = document.getElementById('filter-status');
  if (preset === 'pending') statusEl.value = 'open';
  if (preset === 'completed') statusEl.value = 'Completed';
  if (preset === 'overdue') statusEl.value = 'overdue';
  if (preset === 'dueToday') statusEl.value = 'dueToday';
  renderTasksView();
}

/*************************************************************************
 * 8. MY TASKS VIEW: CRUD, FILTERING & SORTING
 *************************************************************************/
function getPriorityBadgeHTML(priority) {
  const styles = {
    'Urgent': 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800/70',
    'High': 'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300 border-orange-200 dark:border-orange-800/70',
    'Medium': 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800/70',
    'Low': 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70'
  };
  return `<span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${styles[priority] || styles['Medium']}">${escapeHTML(priority)}</span>`;
}

function renderTasksView() {
  const query = (document.getElementById('task-search-input').value || '').toLowerCase().trim();
  const statusFilter = document.getElementById('filter-status').value;
  const subjectFilter = document.getElementById('filter-subject').value;
  const categoryFilter = document.getElementById('filter-category').value;
  const priorityFilter = document.getElementById('filter-priority').value;
  const sortOption = document.getElementById('sort-tasks').value;

  let filtered = state.tasks.filter(task => {
    const subj = getSubjectById(task.subjectId);
    const matchesSearch =
      !query ||
      task.title.toLowerCase().includes(query) ||
      (task.description && task.description.toLowerCase().includes(query)) ||
      subj.name.toLowerCase().includes(query) ||
      subj.code.toLowerCase().includes(query);

    let matchesStatus = true;
    if (statusFilter === 'open') {
      matchesStatus = task.status !== 'Completed';
    } else if (statusFilter === 'overdue') {
      matchesStatus = isTaskOverdue(task);
    } else if (statusFilter === 'dueToday') {
      matchesStatus = isTaskDueToday(task);
    } else if (statusFilter !== 'all') {
      matchesStatus = task.status === statusFilter;
    }

    const matchesSubject = subjectFilter === 'all' || task.subjectId === subjectFilter;
    const matchesCategory = categoryFilter === 'all' || task.category === categoryFilter;
    const matchesPriority = priorityFilter === 'all' || task.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesSubject && matchesCategory && matchesPriority;
  });

  // Apply Sorting
  filtered.sort((a, b) => {
    if (sortOption === 'nearest') return new Date(a.dueDate) - new Date(b.dueDate);
    if (sortOption === 'farthest') return new Date(b.dueDate) - new Date(a.dueDate);
    if (sortOption === 'highestPriority') return (PRIORITY_WEIGHTS[b.priority] || 0) - (PRIORITY_WEIGHTS[a.priority] || 0);
    if (sortOption === 'lowestPriority') return (PRIORITY_WEIGHTS[a.priority] || 0) - (PRIORITY_WEIGHTS[b.priority] || 0);
    if (sortOption === 'recent') return (b.createdAt || 0) - (a.createdAt || 0);
    if (sortOption === 'subject') return getSubjectById(a.subjectId).name.localeCompare(getSubjectById(b.subjectId).name);
    if (sortOption === 'category') return a.category.localeCompare(b.category);
    if (sortOption === 'status') return a.status.localeCompare(b.status);
    if (sortOption === 'alpha') return a.title.localeCompare(b.title);
    return 0;
  });

  document.getElementById('tasks-count-label').textContent = `Showing ${filtered.length} of ${state.tasks.length} tasks`;

  const container = document.getElementById('tasks-list-container');
  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
        <div class="w-12 h-12 rounded-2xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center mx-auto">
          <i data-lucide="clipboard-list" class="w-6 h-6"></i>
        </div>
        <h3 class="font-display font-bold text-base text-slate-900 dark:text-white">No matching tasks found</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">Try adjusting your search or filter criteria, or create a new academic task to track your deadlines.</p>
        <button onclick="openTaskModal()" class="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition">Create New Task</button>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  container.innerHTML = filtered.map(task => {
    const subj = getSubjectById(task.subjectId);
    const isDone = task.status === 'Completed';
    const overdue = isTaskOverdue(task);
    const dueToday = isTaskDueToday(task);

    return `
      <div class="group bg-white dark:bg-slate-900 rounded-2xl border ${overdue ? 'border-rose-300 dark:border-rose-900/80' : 'border-slate-200/80 dark:border-slate-800'} shadow-soft p-4 sm:p-5 transition hover:border-brand-300 dark:hover:border-brand-700">
        <div class="flex items-start justify-between gap-3.5">
          <div class="flex items-start gap-3.5 min-w-0 flex-1">
            <!-- Completion Checkbox -->
            <button onclick="toggleTaskComplete('${task.id}')" aria-label="${isDone ? 'Mark incomplete' : 'Mark complete'}" class="mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition ${isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-slate-600 hover:border-brand-500'}">
              ${isDone ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>' : ''}
            </button>

            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2 mb-1.5">
                <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                  <span class="w-2 h-2 rounded-full" style="background:${subj.color}"></span>
                  ${escapeHTML(subj.code)} • ${escapeHTML(subj.name)}
                </span>
                ${getPriorityBadgeHTML(task.priority)}
                <span class="px-2 py-0.5 rounded-md text-[11px] font-medium bg-lavender-50 dark:bg-slate-800 text-brand-700 dark:text-brand-300">${escapeHTML(task.category)}</span>
                ${overdue ? '<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-600 text-white">OVERDUE</span>' : ''}
                ${dueToday && !overdue ? '<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500 text-white">DUE TODAY</span>' : ''}
              </div>

              <h3 class="font-semibold text-base ${isDone ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-white'}">
                ${escapeHTML(task.title)}
              </h3>

              ${task.description ? `<p class="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">${escapeHTML(task.description)}</p>` : ''}

              <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 text-xs text-slate-500 dark:text-slate-400">
                <span class="inline-flex items-center gap-1 ${overdue ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}">
                  <i data-lucide="calendar" class="w-3.5 h-3.5"></i>
                  ${formatFriendlyDueDate(task.dueDate)}
                </span>
                <span class="inline-flex items-center gap-1">
                  <i data-lucide="clock" class="w-3.5 h-3.5"></i>
                  Est. ${task.estimatedHours} hrs
                </span>
                <span class="inline-flex items-center gap-1">
                  <i data-lucide="activity" class="w-3.5 h-3.5"></i>
                  Status: <strong class="font-medium text-slate-700 dark:text-slate-300">${escapeHTML(task.status)}</strong>
                </span>
              </div>
            </div>
          </div>

          <!-- Action Buttons -->
          <div class="flex items-center gap-1.5 shrink-0">
            <button onclick="openTaskModal('${task.id}')" aria-label="Edit task" class="p-2 rounded-xl text-slate-500 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-slate-800 transition">
              <i data-lucide="pencil" class="w-4 h-4"></i>
            </button>
            <button onclick="deleteTaskWithConfirmation('${task.id}')" aria-label="Delete task" class="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  lucide.createIcons();
}

function resetTaskFilters(shouldRender = true) {
  document.getElementById('task-search-input').value = '';
  document.getElementById('filter-status').value = 'all';
  document.getElementById('filter-subject').value = 'all';
  document.getElementById('filter-category').value = 'all';
  document.getElementById('filter-priority').value = 'all';
  document.getElementById('sort-tasks').value = 'nearest';
  if (shouldRender) renderTasksView();
}

function openTaskModal(taskId = null, prefillDate = null) {
  if (state.subjects.length === 0) {
    showToast('Please create at least one subject before adding a task.', 'error');
    navigateTo('subjects');
    openSubjectModal();
    return;
  }

  populateSubjectDropdowns();
  const modal = document.getElementById('task-modal');
  const titleEl = document.getElementById('task-modal-title');
  const form = document.getElementById('task-form');
  form.reset();

  if (taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    titleEl.textContent = 'Edit Academic Task';
    document.getElementById('task-id-input').value = task.id;
    document.getElementById('task-title-input').value = task.title;
    document.getElementById('task-subject-input').value = task.subjectId;
    document.getElementById('task-category-input').value = task.category;
    document.getElementById('task-due-input').value = task.dueDate;
    document.getElementById('task-est-input').value = task.estimatedHours;
    document.getElementById('task-priority-input').value = task.priority;
    document.getElementById('task-status-input').value = task.status;
    document.getElementById('task-desc-input').value = task.description || '';
  } else {
    titleEl.textContent = 'Create New Academic Task';
    document.getElementById('task-id-input').value = '';
    if (prefillDate) {
      document.getElementById('task-due-input').value = `${prefillDate}T23:59`;
    } else {
      document.getElementById('task-due-input').value = getRelativeDateTime(1, 23, 59);
    }
  }

  modal.classList.remove('hidden');
  lucide.createIcons();
}

function closeTaskModal() {
  document.getElementById('task-modal').classList.add('hidden');
}

function handleTaskFormSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('task-id-input').value;
  const title = document.getElementById('task-title-input').value.trim();
  const subjectId = document.getElementById('task-subject-input').value;
  const category = document.getElementById('task-category-input').value;
  const dueDate = document.getElementById('task-due-input').value;
  const estimatedHours = parseFloat(document.getElementById('task-est-input').value) || 1;
  const priority = document.getElementById('task-priority-input').value;
  const status = document.getElementById('task-status-input').value;
  const description = document.getElementById('task-desc-input').value.trim();

  if (!title || !subjectId || !dueDate) {
    showToast('Please fill in all required fields.', 'error');
    return;
  }

  if (id) {
    const idx = state.tasks.findIndex(t => t.id === id);
    if (idx !== -1) {
      state.tasks[idx] = {
        ...state.tasks[idx],
        title,
        subjectId,
        category,
        dueDate,
        estimatedHours,
        priority,
        status,
        description
      };
      showToast('Task updated successfully.', 'success');
    }
  } else {
    state.tasks.unshift({
      id: generateId('task'),
      title,
      subjectId,
      category,
      dueDate,
      estimatedHours,
      priority,
      status,
      description,
      createdAt: Date.now()
    });
    showToast('New academic task added!', 'success');
  }

  saveStateToStorage();
  closeTaskModal();
  refreshAllViews();
}

function toggleTaskComplete(taskId) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;

  if (task.status === 'Completed') {
    task.status = 'Pending';
    showToast(`Reopened "${task.title}"`, 'info');
  } else {
    task.status = 'Completed';
    if (state.pinnedTaskId === task.id) {
      state.pinnedTaskId = null;
    }
    showToast(`Completed "${task.title}"! Great progress.`, 'success');
  }

  saveStateToStorage();
  refreshAllViews();
}

function deleteTaskWithConfirmation(taskId) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;

  confirmAction(
    'Delete Task?',
    `Are you sure you want to permanently delete "${task.title}"?`,
    () => {
      state.tasks = state.tasks.filter(t => t.id !== taskId);
      if (state.pinnedTaskId === taskId) state.pinnedTaskId = null;
      saveStateToStorage();
      refreshAllViews();
      showToast('Task deleted.', 'info');
    }
  );
}

/*************************************************************************
 * 9. ACADEMIC CALENDAR VIEW (Monthly & Weekly)
 *************************************************************************/
function setCalendarMode(mode) {
  state.calendarMode = mode;
  renderCalendarView();
}

function changeCalendarPeriod(delta) {
  const d = new Date(state.calendarCursor);
  if (state.calendarMode === 'month') {
    d.setDate(1);
    d.setMonth(d.getMonth() + delta);
  } else {
    d.setDate(d.getDate() + delta * 7);
  }
  state.calendarCursor = d;
  const now = new Date();
  const holdsToday = state.calendarMode === 'month' && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  state.calendarSelectedDate = toLocalDateString(holdsToday ? now : d);
  renderCalendarView();
}

function goToTodayCalendar() {
  state.calendarCursor = new Date();
  state.calendarSelectedDate = toLocalDateString(new Date());
  renderCalendarView();
}

function selectCalendarDate(dateStr) {
  state.calendarSelectedDate = dateStr;
  renderCalendarView();
  document.querySelector(`[data-date="${dateStr}"]`)?.focus({ preventScroll: true });
}

function renderCalendarView() {
  const monthBtn = document.getElementById('cal-mode-month');
  const weekBtn = document.getElementById('cal-mode-week');
  monthBtn.className = state.calendarMode === 'month'
    ? 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-xs transition'
    : 'px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 transition';
  weekBtn.className = state.calendarMode === 'week'
    ? 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-xs transition'
    : 'px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 transition';

  const cursor = new Date(state.calendarCursor);
  const todayStr = toLocalDateString(new Date());
  const wrapper = document.getElementById('calendar-grid-wrapper');
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  let cells = [];

  if (state.calendarMode === 'month') {
    document.getElementById('calendar-period-label').textContent = cursor.toLocaleDateString([], { month: 'long', year: 'numeric' });
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(new Date(year, month, d));
    }
  } else {
    // Weekly view (Sunday to Saturday of cursor's week)
    const startOfWeek = new Date(cursor);
    startOfWeek.setDate(cursor.getDate() - cursor.getDay());
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    document.getElementById('calendar-period-label').textContent =
      `${startOfWeek.toLocaleDateString([], { month: 'short', day: 'numeric' })} – ${endOfWeek.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`;

    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      cells.push(d);
    }
  }

  const priorityDotColor = {
    'Urgent': 'bg-rose-500',
    'High': 'bg-orange-500',
    'Medium': 'bg-amber-400',
    'Low': 'bg-emerald-500'
  };

  let html = `
    <div class="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
      ${weekdays.map(w => `<div class="py-1">${w}</div>`).join('')}
    </div>
    <div class="grid grid-cols-7 gap-1 sm:gap-1.5">
  `;

  cells.forEach(dateObj => {
    if (!dateObj) {
      html += `<div class="min-h-[76px] sm:min-h-[96px] rounded-xl bg-slate-50/50 dark:bg-slate-800/20"></div>`;
      return;
    }

    const dateStr = toLocalDateString(dateObj);
    const dayTasks = state.tasks.filter(t => toLocalDateString(t.dueDate) === dateStr);
    const isToday = dateStr === todayStr;
    const isSelected = dateStr === state.calendarSelectedDate;

    html += `
      <div data-date="${dateStr}" role="button" tabindex="0" aria-pressed="${isSelected}" aria-label="${dateObj.toDateString()}, ${dayTasks.length} tasks" onclick="selectCalendarDate('${dateStr}')" class="min-w-0 cursor-pointer min-h-[76px] sm:min-h-[96px] p-1 sm:p-2 rounded-lg sm:rounded-xl border transition flex flex-col justify-between ${
        isSelected
          ? 'border-brand-500 bg-brand-50/40 dark:bg-brand-950/30 ring-1 ring-brand-500'
          : 'border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-brand-300 dark:hover:border-brand-700'
      }">
        <div class="flex items-center justify-between">
          <span class="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-semibold ${
            isToday ? 'bg-brand-600 text-white' : 'text-slate-700 dark:text-slate-300'
          }">${dateObj.getDate()}</span>
          ${dayTasks.length > 1 ? `<span class="px-1.5 py-0.5 rounded-md bg-brand-100 dark:bg-brand-900/70 text-brand-700 dark:text-brand-300 text-[10px] font-bold">${dayTasks.length}</span>` : ''}
        </div>

        <div class="flex sm:hidden justify-center gap-0.5 pb-1">
          ${dayTasks.slice(0, 3).map(t => `<span class="w-1.5 h-1.5 rounded-full ${priorityDotColor[t.priority] || 'bg-brand-500'}"></span>`).join('')}
        </div>
        <div class="hidden sm:block space-y-1 mt-1 overflow-hidden">
          ${dayTasks.slice(0, 2).map(t => {
            const subj = getSubjectById(t.subjectId);
            return `
              <div class="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium truncate ${t.status === 'Completed' ? 'opacity-50 line-through' : ''}" style="background:${subj.color}18; color:${subj.color}">
                <span class="w-1.5 h-1.5 rounded-full shrink-0 ${priorityDotColor[t.priority] || 'bg-brand-500'}"></span>
                <span class="truncate">${escapeHTML(t.title)}</span>
              </div>
            `;
          }).join('')}
          ${dayTasks.length > 2 ? `<p class="text-[10px] text-slate-400 pl-1">+${dayTasks.length - 2} more</p>` : ''}
        </div>
      </div>
    `;
  });

  html += `</div>`;
  wrapper.innerHTML = html;

  // Render Selected Date Agenda
  const selectedDateObj = new Date(state.calendarSelectedDate + 'T00:00:00');
  document.getElementById('calendar-selected-date-title').textContent =
    `Deadlines for ${selectedDateObj.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}`;

  const addOnDateBtn = document.getElementById('calendar-add-on-date-btn');
  addOnDateBtn.onclick = () => openTaskModal(null, state.calendarSelectedDate);

  const selectedTasks = state.tasks.filter(t => toLocalDateString(t.dueDate) === state.calendarSelectedDate);
  const agendaContainer = document.getElementById('calendar-selected-date-tasks');

  if (selectedTasks.length === 0) {
    agendaContainer.innerHTML = `<p class="text-xs text-slate-500 dark:text-slate-400 py-2">No academic tasks scheduled on this date.</p>`;
  } else {
    agendaContainer.innerHTML = selectedTasks.map(task => {
      const subj = getSubjectById(task.subjectId);
      return `
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button onclick="toggleTaskComplete('${task.id}')" aria-label="Toggle complete" class="w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 ${task.status === 'Completed' ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-400'}">
              ${task.status === 'Completed' ? '<i data-lucide="check" class="w-3 h-3"></i>' : ''}
            </button>
            <div class="min-w-0">
              <p class="text-xs font-semibold text-slate-900 dark:text-white truncate ${task.status === 'Completed' ? 'line-through opacity-60' : ''}">${escapeHTML(task.title)}</p>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">${escapeHTML(subj.code)} • ${new Date(task.dueDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            ${getPriorityBadgeHTML(task.priority)}
            <button onclick="openTaskModal('${task.id}')" aria-label="Edit task" class="p-1.5 rounded-lg text-slate-500 hover:text-brand-600">
              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  lucide.createIcons();
}

/*************************************************************************
 * 10. SUBJECTS MANAGEMENT VIEW
 *************************************************************************/
function getSubjectById(subjectId) {
  return state.subjects.find(s => s.id === subjectId) || {
    id: 'unknown',
    code: 'GEN',
    name: 'General Course',
    color: '#64748b'
  };
}

function populateSubjectDropdowns() {
  const filterSelect = document.getElementById('filter-subject');
  const taskFormSelect = document.getElementById('task-subject-input');
  const currentFilter = filterSelect ? filterSelect.value : 'all';

  if (filterSelect) {
    filterSelect.innerHTML = `<option value="all">Subject: All Courses</option>` +
      state.subjects.map(s => `<option value="${s.id}">${escapeHTML(s.code)} — ${escapeHTML(s.name)}</option>`).join('');
    filterSelect.value = state.subjects.some(s => s.id === currentFilter) ? currentFilter : 'all';
  }

  if (taskFormSelect) {
    taskFormSelect.innerHTML = state.subjects
      .map(s => `<option value="${s.id}">${escapeHTML(s.code)} — ${escapeHTML(s.name)}</option>`)
      .join('');
  }
}

function renderSubjectsView() {
  const grid = document.getElementById('subjects-grid');

  if (state.subjects.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
        <h3 class="font-display font-bold text-base text-slate-900 dark:text-white">No Subjects Added Yet</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400">Create your enrolled subjects to organize assignments and track course progress.</p>
        <button onclick="openSubjectModal()" class="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold">Add First Subject</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = state.subjects.map(subj => {
    const sTasks = state.tasks.filter(t => t.subjectId === subj.id);
    const completedCount = sTasks.filter(t => t.status === 'Completed').length;
    const pendingCount = sTasks.length - completedCount;
    const pct = sTasks.length === 0 ? 0 : Math.round((completedCount / sTasks.length) * 100);

    return `
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-soft p-5 flex flex-col justify-between space-y-4">
        <div>
          <div class="flex items-start justify-between gap-2">
            <span class="px-2.5 py-1 rounded-lg text-xs font-bold text-white" style="background:${subj.color}">
              ${escapeHTML(subj.code)}
            </span>
            <div class="flex items-center gap-1">
              <button onclick="openSubjectModal('${subj.id}')" aria-label="Edit subject" class="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                <i data-lucide="pencil" class="w-4 h-4"></i>
              </button>
              <button onclick="deleteSubjectWithConfirmation('${subj.id}')" aria-label="Delete subject" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                <i data-lucide="trash-2" class="w-4 h-4"></i>
              </button>
            </div>
          </div>

          <h3 class="font-display font-bold text-base text-slate-900 dark:text-white mt-3">${escapeHTML(subj.name)}</h3>

          <div class="grid grid-cols-2 gap-2.5 mt-4">
            <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Pending</p>
              <p class="font-display font-bold text-lg text-slate-900 dark:text-white">${pendingCount}</p>
            </div>
            <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Completed</p>
              <p class="font-display font-bold text-lg text-emerald-600 dark:text-emerald-400">${completedCount}</p>
            </div>
          </div>
        </div>

        <div class="space-y-3 pt-1">
          <div>
            <div class="flex items-center justify-between text-xs mb-1">
              <span class="text-slate-500 dark:text-slate-400">Course Completion</span>
              <span class="font-semibold text-slate-800 dark:text-slate-200">${pct}%</span>
            </div>
            <div class="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div class="h-full rounded-full transition-all duration-300" style="width:${pct}%; background:${subj.color}"></div>
            </div>
          </div>

          <button onclick="filterTasksBySubject('${subj.id}')" class="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-950/60 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-brand-600 dark:hover:text-brand-400 transition">
            View Subject Tasks (${sTasks.length}) →
          </button>
        </div>
      </div>
    `;
  }).join('');

  lucide.createIcons();
}

function filterTasksBySubject(subjectId) {
  navigateTo('tasks');
  resetTaskFilters(false);
  document.getElementById('filter-subject').value = subjectId;
  renderTasksView();
}

function renderColorSwatches(selectedColor) {
  const container = document.getElementById('subject-color-picker');
  container.innerHTML = SUBJECT_COLORS.map(hex => `
    <button type="button" aria-label="Color ${hex}" aria-pressed="${selectedColor === hex}" onclick="selectSubjectColor('${hex}')" class="w-8 h-8 rounded-full border-2 transition flex items-center justify-center ${
      selectedColor === hex ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
    }" style="background:${hex}">
      ${selectedColor === hex ? '<i data-lucide="check" class="w-4 h-4 text-white"></i>' : ''}
    </button>
  `).join('');
  lucide.createIcons();
}

function selectSubjectColor(hex) {
  document.getElementById('subject-color-input').value = hex;
  renderColorSwatches(hex);
}

function openSubjectModal(subjectId = null) {
  const modal = document.getElementById('subject-modal');
  const titleEl = document.getElementById('subject-modal-title');
  document.getElementById('subject-form').reset();

  if (subjectId) {
    const subj = getSubjectById(subjectId);
    titleEl.textContent = 'Edit Academic Subject';
    document.getElementById('subject-id-input').value = subj.id;
    document.getElementById('subject-code-input').value = subj.code;
    document.getElementById('subject-name-input').value = subj.name;
    selectSubjectColor(subj.color);
  } else {
    titleEl.textContent = 'Add Academic Subject';
    document.getElementById('subject-id-input').value = '';
    selectSubjectColor(SUBJECT_COLORS[0]);
  }

  modal.classList.remove('hidden');
}

function closeSubjectModal() {
  document.getElementById('subject-modal').classList.add('hidden');
}

function handleSubjectFormSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('subject-id-input').value;
  const code = document.getElementById('subject-code-input').value.trim();
  const name = document.getElementById('subject-name-input').value.trim();
  const color = document.getElementById('subject-color-input').value;

  if (!code || !name) {
    showToast('Course code and subject name are required.', 'error');
    return;
  }

  // Check for duplicate course code
  const duplicate = state.subjects.find(s => s.code.toLowerCase() === code.toLowerCase() && s.id !== id);
  if (duplicate) {
    showToast(`Subject code "${code}" already exists.`, 'error');
    return;
  }

  if (id) {
    const idx = state.subjects.findIndex(s => s.id === id);
    if (idx !== -1) {
      state.subjects[idx] = { ...state.subjects[idx], code, name, color };
      showToast('Subject updated.', 'success');
    }
  } else {
    state.subjects.push({
      id: generateId('subj'),
      code,
      name,
      color
    });
    showToast(`Added ${code} — ${name}`, 'success');
  }

  saveStateToStorage();
  closeSubjectModal();
  refreshAllViews();
}

function deleteSubjectWithConfirmation(subjectId) {
  const subj = getSubjectById(subjectId);
  const linkedTasksCount = state.tasks.filter(t => t.subjectId === subjectId).length;

  confirmAction(
    `Delete ${subj.code}?`,
    linkedTasksCount > 0
      ? `This subject has ${linkedTasksCount} linked task(s). Deleting it will also remove those tasks.`
      : `Are you sure you want to remove "${subj.name}"?`,
    () => {
      state.subjects = state.subjects.filter(s => s.id !== subjectId);
      state.tasks = state.tasks.filter(t => t.subjectId !== subjectId);
      saveStateToStorage();
      refreshAllViews();
      showToast('Subject removed.', 'info');
    }
  );
}

/*************************************************************************
 * 11. IN-APP REMINDERS & NOTIFICATIONS
 *************************************************************************/
function toggleNotificationDrawer() {
  const dropdown = document.getElementById('notif-dropdown');
  dropdown.classList.toggle('hidden');
  if (!dropdown.classList.contains('hidden')) {
    renderNotifications();
  }
}

function renderNotifications() {
  const alerts = [];
  const now = Date.now();

  state.tasks.forEach(task => {
    if (task.status === 'Completed') return;
    const dueMs = new Date(task.dueDate).getTime();
    const hoursLeft = (dueMs - now) / (1000 * 60 * 60);
    const subj = getSubjectById(task.subjectId);

    if (hoursLeft < 0 && state.settings.notifOverdue) {
      alerts.push({
        type: 'overdue',
        title: `Overdue: ${task.title}`,
        desc: `${subj.code} • Was due ${formatFriendlyDueDate(task.dueDate)}`,
        color: 'text-rose-600 dark:text-rose-400',
        icon: 'alert-circle',
        taskId: task.id
      });
    } else if (isTaskDueToday(task) && state.settings.notifDueToday) {
      alerts.push({
        type: 'today',
        title: `Due Today: ${task.title}`,
        desc: `${subj.code} • Due at ${new Date(task.dueDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        color: 'text-amber-600 dark:text-amber-400',
        icon: 'calendar-clock',
        taskId: task.id
      });
    } else if (hoursLeft > 0 && hoursLeft <= 48 && state.settings.notifUpcoming) {
      alerts.push({
        type: 'upcoming',
        title: `Upcoming: ${task.title}`,
        desc: `${subj.code} • Due ${formatFriendlyDueDate(task.dueDate)}`,
        color: 'text-brand-600 dark:text-brand-400',
        icon: 'clock',
        taskId: task.id
      });
    } else if ((task.priority === 'Urgent' || task.priority === 'High') && state.settings.notifHighPriority) {
      alerts.push({
        type: 'priority',
        title: `${task.priority} Priority: ${task.title}`,
        desc: `${subj.code} • Due ${formatFriendlyDueDate(task.dueDate)}`,
        color: 'text-orange-600 dark:text-orange-400',
        icon: 'flame',
        taskId: task.id
      });
    }
  });

  const badge = document.getElementById('notif-badge');
  if (alerts.length > 0) {
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }

  const listEl = document.getElementById('notif-list');
  if (alerts.length === 0) {
    listEl.innerHTML = `<div class="p-6 text-center text-xs text-slate-500 dark:text-slate-400">No active reminders right now. You're all caught up!</div>`;
  } else {
    listEl.innerHTML = alerts.slice(0, 8).map(a => `
      <div role="button" tabindex="0" onclick="openTaskModal('${a.taskId}'); toggleNotificationDrawer();" class="cursor-pointer p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-start gap-3 transition">
        <i data-lucide="${a.icon}" class="w-4 h-4 mt-0.5 shrink-0 ${a.color}"></i>
        <div class="min-w-0">
          <p class="text-xs font-semibold text-slate-900 dark:text-white truncate">${escapeHTML(a.title)}</p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">${escapeHTML(a.desc)}</p>
        </div>
      </div>
    `).join('');
  }
  lucide.createIcons();
}

/*************************************************************************
 * 12. PRODUCTIVITY ANALYTICS (Chart.js)
 *************************************************************************/
function renderAnalyticsCharts() {
  const isDark = state.settings.theme === 'dark';
  const textColor = isDark ? '#cbd5e1' : '#475569';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(148, 163, 184, 0.2)';

  const total = state.tasks.length;
  const completed = state.tasks.filter(t => t.status === 'Completed').length;
  const inProgress = state.tasks.filter(t => t.status === 'In Progress').length;
  const pending = state.tasks.filter(t => t.status === 'Pending').length;
  const rate = total === 0 ? 0 : Math.round((completed / total) * 100);

  document.getElementById('analytics-rate-badge').textContent = `${rate}%`;
  const encEl = document.getElementById('analytics-encouragement');
  if (rate >= 75) {
    encEl.textContent = `Fantastic consistency! You've completed ${rate}% of your academic tasks. Keep maintaining this balanced pace.`;
  } else if (rate >= 40) {
    encEl.textContent = `You're making solid progress at ${rate}% completion. Focus on one small task session at a time.`;
  } else {
    encEl.textContent = `Every completed task builds momentum. Start with your top recommended task to boost your ${rate}% completion rate.`;
  }

  // Destroy previous chart instances cleanly
  Object.values(chartInstances).forEach(chart => chart && chart.destroy());

  // 1. Status Doughnut Chart
  const ctxStatus = document.getElementById('chart-status');
  if (ctxStatus) {
    chartInstances.status = new Chart(ctxStatus, {
      type: 'doughnut',
      data: {
        labels: ['Completed', 'In Progress', 'Pending'],
        datasets: [{
          data: [completed, inProgress, pending],
          backgroundColor: ['#10b981', '#6366f1', '#f59e0b'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: textColor, font: { family: 'Inter', size: 12 } } }
        },
        cutout: '65%'
      }
    });
  }

  // 2. Subject Bar Chart
  const ctxSubj = document.getElementById('chart-subjects');
  if (ctxSubj) {
    const subjLabels = state.subjects.map(s => s.code);
    const subjDone = state.subjects.map(s => state.tasks.filter(t => t.subjectId === s.id && t.status === 'Completed').length);
    const subjRem = state.subjects.map(s => state.tasks.filter(t => t.subjectId === s.id && t.status !== 'Completed').length);

    chartInstances.subjects = new Chart(ctxSubj, {
      type: 'bar',
      data: {
        labels: subjLabels,
        datasets: [
          { label: 'Completed', data: subjDone, backgroundColor: '#10b981', borderRadius: 6 },
          { label: 'Remaining', data: subjRem, backgroundColor: '#6366f1', borderRadius: 6 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { stacked: true, ticks: { color: textColor }, grid: { display: false } },
          y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1, color: textColor }, grid: { color: gridColor } }
        },
        plugins: {
          legend: { position: 'bottom', labels: { color: textColor, font: { family: 'Inter', size: 12 } } }
        }
      }
    });
  }

  // 3. Upcoming 7-Day Workload Line/Bar Chart
  const ctxUpcoming = document.getElementById('chart-upcoming');
  if (ctxUpcoming) {
    const dayLabels = [];
    const dayCounts = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const dStr = toLocalDateString(d);
      dayLabels.push(i === 0 ? 'Today' : d.toLocaleDateString([], { weekday: 'short', day: 'numeric' }));
      dayCounts.push(state.tasks.filter(t => t.status !== 'Completed' && toLocalDateString(t.dueDate) === dStr).length);
    }

    chartInstances.upcoming = new Chart(ctxUpcoming, {
      type: 'bar',
      data: {
        labels: dayLabels,
        datasets: [{
          label: 'Tasks Due',
          data: dayCounts,
          backgroundColor: '#818cf8',
          borderRadius: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { ticks: { color: textColor }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { stepSize: 1, color: textColor }, grid: { color: gridColor } }
        },
        plugins: {
          legend: { display: false }
        }
      }
    });
  }

  // 4. Category Distribution Polar/Bar Chart
  const ctxCat = document.getElementById('chart-categories');
  if (ctxCat) {
    const categories = ['Assignments', 'Quizzes', 'Examinations', 'Projects', 'Reports', 'Group activities', 'Personal tasks', 'Others'];
    const activeCats = categories.filter(c => state.tasks.some(t => t.category === c));
    const displayCats = activeCats.length > 0 ? activeCats : ['Assignments', 'Projects', 'Quizzes'];
    const catCounts = displayCats.map(c => state.tasks.filter(t => t.category === c).length);

    chartInstances.categories = new Chart(ctxCat, {
      type: 'bar',
      data: {
        labels: displayCats,
        datasets: [{
          label: 'Tasks',
          data: catCounts,
          backgroundColor: ['#4f46e5', '#7c3aed', '#0284c7', '#059669', '#d97706', '#e11d48', '#db2777', '#64748b'],
          borderRadius: 6
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { beginAtZero: true, ticks: { stepSize: 1, color: textColor }, grid: { color: gridColor } },
          y: { ticks: { color: textColor }, grid: { display: false } }
        },
        plugins: {
          legend: { display: false }
        }
      }
    });
  }
}

/*************************************************************************
 * 13. SETTINGS, CONFIRMATION MODAL & TOAST NOTIFICATIONS
 *************************************************************************/
function renderSettingsView() {
  document.getElementById('setting-student-name').value = state.settings.studentName;
  document.getElementById('setting-semester').value = state.settings.semester;
  document.getElementById('pref-overdue').checked = state.settings.notifOverdue;
  document.getElementById('pref-due-today').checked = state.settings.notifDueToday;
  document.getElementById('pref-upcoming').checked = state.settings.notifUpcoming;
  document.getElementById('pref-high-priority').checked = state.settings.notifHighPriority;
}

function saveProfileSettings() {
  const name = document.getElementById('setting-student-name').value.trim();
  const sem = document.getElementById('setting-semester').value.trim();
  state.settings.studentName = name || 'College Student';
  state.settings.semester = sem || 'Academic Year 2026';
  saveStateToStorage();
  showToast('Profile settings saved.', 'success');
}

function saveNotificationPrefs() {
  state.settings.notifOverdue = document.getElementById('pref-overdue').checked;
  state.settings.notifDueToday = document.getElementById('pref-due-today').checked;
  state.settings.notifUpcoming = document.getElementById('pref-upcoming').checked;
  state.settings.notifHighPriority = document.getElementById('pref-high-priority').checked;
  saveStateToStorage();
  renderNotifications();
  showToast('Notification preferences updated.', 'info');
}

function resetToSampleData() {
  state.subjects = getSampleSubjects();
  state.tasks = getSampleTasks();
  state.pinnedTaskId = null;
  saveStateToStorage();
  refreshAllViews();
  showToast('Demonstration dataset restored.', 'success');
}

function clearAllTasksOnly() {
  state.tasks = [];
  state.pinnedTaskId = null;
  saveStateToStorage();
  refreshAllViews();
  showToast('All tasks cleared.', 'info');
}

function confirmAction(title, message, onAccept) {
  document.getElementById('confirm-modal-title').textContent = title;
  document.getElementById('confirm-modal-message').textContent = message;
  pendingConfirmCallback = onAccept;
  document.getElementById('confirm-modal').classList.remove('hidden');
  lucide.createIcons();
}

function closeConfirmModal() {
  document.getElementById('confirm-modal').classList.add('hidden');
  pendingConfirmCallback = null;
}

document.getElementById('confirm-modal-accept-btn').addEventListener('click', () => {
  if (typeof pendingConfirmCallback === 'function') {
    pendingConfirmCallback();
  }
  closeConfirmModal();
});

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');

  const palette = {
    success: 'bg-emerald-600 text-white',
    error: 'bg-rose-600 text-white',
    info: 'bg-slate-900 dark:bg-slate-800 text-white border border-slate-700'
  };

  toast.className = `pointer-events-auto px-4 py-3 rounded-xl shadow-lg text-xs font-semibold flex items-center justify-between gap-3 transition-all duration-300 ${palette[type] || palette.info}`;
  toast.innerHTML = `<span>${escapeHTML(message)}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-6px)';
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

// Close notification dropdown when clicking outside
document.addEventListener('click', (e) => {
  const dropdown = document.getElementById('notif-dropdown');
  const bellBtn = document.getElementById('notif-bell-btn');
  if (dropdown && !dropdown.classList.contains('hidden')) {
    if (!dropdown.contains(e.target) && !bellBtn.contains(e.target)) {
      dropdown.classList.add('hidden');
    }
  }
});

const DIALOGS = [['confirm-modal', closeConfirmModal], ['task-modal', closeTaskModal], ['subject-modal', closeSubjectModal]];
DIALOGS.forEach(([id, close]) => {
  const el = document.getElementById(id);
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', `${id}-title`);
  let opener = null;
  let wasOpen = false;
  new MutationObserver(() => {
    const open = !el.classList.contains('hidden');
    if (open === wasOpen) return;
    wasOpen = open;
    if (open) {
      opener = document.activeElement;
      el.querySelector('input:not([type=hidden]), select, button')?.focus();
    } else if (opener?.isConnected) {
      opener.focus();
    }
  }).observe(el, { attributes: true, attributeFilter: ['class'] });
  el.addEventListener('mousedown', e => { if (e.target === el) close(); });
});

document.addEventListener('keydown', e => {
  const open = DIALOGS.find(([id]) => !document.getElementById(id).classList.contains('hidden'));
  if (e.key === 'Escape') {
    if (open) open[1]();
    else document.getElementById('notif-dropdown').classList.add('hidden');
  } else if (e.key === 'Tab' && open) {
    const items = [...document.getElementById(open[0]).querySelectorAll('button, input:not([type=hidden]), select, textarea')];
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  } else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('div[role="button"]')) {
    e.preventDefault();
    e.target.click();
  }
});

window.addEventListener('storage', () => {
  loadStateFromStorage();
  applyTheme();
  refreshAllViews();
});

/*************************************************************************
 * 14. APPLICATION BOOTSTRAP
 *************************************************************************/
window.addEventListener('DOMContentLoaded', () => {
  loadStateFromStorage();
  applyTheme();
  updateLiveDateTime();
  refreshAllViews();
  lucide.createIcons();
  setInterval(() => {
    updateLiveDateTime();
    // Deadlines pass while the tab stays open. Settings is skipped so typing is not overwritten.
    const dialogOpen = DIALOGS.some(([id]) => !document.getElementById(id).classList.contains('hidden'));
    if (!dialogOpen && !['settings', 'analytics'].includes(state.activePage)) refreshAllViews();
  }, 60000);
  window.addEventListener('hashchange', applyRoute);
  applyRoute();
});
