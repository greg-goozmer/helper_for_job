import { companyLabels, languageNames, roleLanguages } from './catalog-options.js';
import { deadlineDialog, deadlineInfo, feedbackText, historyView, goalView, interviewView, practiceDialog, saveDialog, authDialog, icon, avatar, profileDialog, profileView } from './workspace-views.js';

const main = document.querySelector('main');
const dialog = document.querySelector('#dialog');
const dialogContent = document.querySelector('#dialog-content');
const account = document.querySelector('#account');
const state = {
  user: null, visible: 30, route: '', data: null, selected: new Set(), search: null, query: '', sourceGoal: '',
  goalFilters: {}, draft: null, index: 0, afterLogin: null
};
let routeVersion = 0;
let searchVersion = 0;
const labels = {
  intern: 'Стажёр', junior: 'Junior', middle: 'Middle', senior: 'Senior',
  backend: 'Backend', frontend: 'Frontend', ...companyLabels
};
const gradeOrder = ['intern', 'junior', 'middle', 'senior'];
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
const select = (name, title, values, active = '') => '<label>' + title + '<select name="' + name + '">' +
  values.map(([value, text]) => '<option value="' + escape(value) + '"' +
    (active === value ? ' selected' : '') + '>' + escape(text) + '</option>').join('') + '</select></label>';
const grades = gradeOrder.map(id => [id, labels[id]]);
const roles = [['backend', 'Backend'], ['frontend', 'Frontend']];
const languages = languageNames.map(language => [language, language]);
const companies = Object.entries(companyLabels);
const view = { escape, labels, select, grades, roles, languages, companies };

async function api(url, method = 'GET', data) {
  const request = { method };
  if (data !== undefined) {
    request.headers = { 'Content-Type': 'application/json' };
    request.body = JSON.stringify(data);
  }
  const response = await fetch('/api/workspace' + url, request);
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status });
  return result;
}

function status(element, message = '') {
  if (element) element.textContent = message;
}
function openDialog(markup) {
  dialogContent.innerHTML = markup;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('#auth-form [name=email], #profile-form [name=name]')?.focus();
}
function updateAccount() {
  account.innerHTML = state.user
    ? `<a href="#profile" aria-label="Мой профиль" class="profile-link">${avatar(state.user, escape)}
      <span>${escape(state.user.name || 'Мой профиль')}</span></a>`
    : `<button type="button" class="primary" data-action="login">${icon('account')}Войти</button>`;
}

function tags(item) {
  return [labels[item.grade], labels[item.role], item.language, item.topic, labels[item.company]]
    .filter(Boolean).map(tag => '<span class="topic">' + escape(tag) + '</span>').join('');
}
view.tags = tags;

function listing() {
  if (!state.search) {
    const tracks = [
      ['tbank', 'Т-Банк', 'Backend · Python', 'Стажёр', 'Т', 'Стажировка Backend Python в Т-Банке'],
      ['ozon', 'Ozon', 'Backend · Go', 'Стажёр', 'OZON', 'Стажировка Backend Go в Ozon'],
      ['yandex', 'Яндекс', 'Frontend · TypeScript', 'Junior', 'Я', 'Junior Frontend TypeScript в Яндексе'],
      ['sber', 'Сбер', 'Backend · Java', 'Стажёр', icon('tick'), 'Стажировка Backend Java в Сбере']
    ];
    return `<h2>Быстрый старт</h2>
      <div class="tracks">${tracks.map(([key, title, stack, grade, mark, query]) =>
        `<button data-action="track" data-query="${query}" aria-label="${title} ${stack} · ${grade}">
          <span class="track-head"><b class="tile ${key}" aria-hidden="true">${mark}</b>${title}${icon('arrow')}</span>
          <span class="stack">${stack}</span><small>${grade}</small>
        </button>`).join('')}</div>`;
  }
  const { cards, fallback, companyName, focus } = state.search;
  const explanation = fallback ? 'Для компании «' + escape(companyName) +
    '» пока нет материалов по этому запросу. Ниже — общая подборка.' : '';
  if (!cards.length) return '<div class="empty"><h2>Нет подходящих вопросов</h2><p>' +
    (fallback ? 'Для компании «' + escape(companyName) + '» пока нет материалов. ' : '') +
    'Уточните название, стек или грейд в строке поиска.</p></div>';
  const allSelected = state.selected.size === cards.length;
  const blocks = companyName ?
    [['Подборка для «' + escape(companyName) + '»', cards.filter(card => card.company)],
      ['Общие вопросы по позиции', cards.filter(card => !card.company)]] : [['', cards]];
  let left = state.visible;
  const groups = blocks.map(([title, group]) => {
    if (!group.length || !left) return '';
    const visible = group.slice(0, left);
    left -= visible.length;
    return '<section class="grade-group">' + (title ? '<h3>' + title + ' <span class="count">' + group.length + '</span></h3>' : '') +
      '<div class="question-grid">' + visible.map(card =>
        `<article class="question result"><input type="checkbox" class="pick" name="question" value="${card.id}"
          aria-label="Выбрать вопрос: ${escape(card.question)}"${state.selected.has(card.id) ? ' checked' : ''}>
          <div><div class="tags">${tags(card)}</div><h4>${escape(card.question)}</h4>
          <details><summary>Посмотреть ответ</summary><p>${escape(card.answer)}</p></details></div>
          <button class="outline small" type="button" data-action="save-one" data-id="${card.id}">Взять в работу</button></article>`
      ).join('') + '</div></section>';
  }).join('');
  return (explanation ? '<p class="notice">' + explanation + '</p>' : '') +
    (focus ? '<details class="fold tip"><summary>Совет по подготовке</summary><p>' + escape(focus) + '</p></details>' : '') +
    `<header class="section-bar batch"><h2>Вопросы <span class="count">${cards.length}</span></h2><div class="actions">
      <label class="check"><input type="checkbox" id="pick-all"${allSelected ? ' checked' : ''}> Выбрать все (${cards.length})</label>
      <button class="primary" type="button" data-action="save-selected"${state.selected.size ? '' : ' disabled'}>Взять в работу${state.selected.size ? ' · ' + state.selected.size : ''}</button>
    </div></header>` + groups + (state.visible < cards.length ?
      '<button class="outline more" type="button" data-action="more">Показать ещё · осталось ' + (cards.length - state.visible) + '</button>' : '');
}

function searchView() {
  main.innerHTML = `<section class="search-panel" aria-labelledby="headline">
    <div class="art" aria-hidden="true">
      <div class="sheet"><b></b><i>${icon('tick')}</i><i>${icon('tick')}</i><i></i></div>
      <span class="code-badge">${icon('code')}</span><span class="done-badge">${icon('tick')}</span>
    </div>
    <h1 id="headline">Вопросы к вашему<br><span>собеседованию</span></h1>
    <p>Укажите компанию, позицию или тему. Подберём вопросы с ответами для тренировки.</p>
    <form id="search-form" role="search"><div class="search-row">
      ${icon('search')}<input aria-label="Тема или вакансия" id="query" name="query" type="search" required maxlength="500"
        value="${escape(state.query)}" placeholder="Например, стажёр Python в Т-Банке">
      <button type="submit" class="primary">Найти вопросы</button>
    </div></form>
    </section><p id="page-status" class="status" role="status"></p><section id="results" aria-label="Результаты">${listing()}</section>`;
}

function syncLanguages(form) {
  const allowed = roleLanguages[form.elements.role.value] ?? languageNames;
  for (const option of form.elements.language.options) {
    option.disabled = Boolean(option.value && !allowed.includes(option.value));
    if (option.disabled && option.selected) form.elements.language.value = '';
  }
}

function authView() {
  main.innerHTML = '<section class="empty"><h1>' + (state.route === 'profile' ? 'Мой профиль' : state.route === 'progress' ? 'Прогресс' : 'Мои цели') + '</h1><p>Войдите, чтобы сохранять задания и видеть историю собеседований.</p>' +
    '<button class="primary" type="button" data-action="login">Войти или создать аккаунт</button></section>';
}

async function renderRoute() {
  const parts = (location.hash.slice(1) || 'search').split('/');
  const [name, id] = parts;
  const route = name === 'history' ? 'progress' : name;
  const ticket = ++routeVersion;
  state.route = route;
  document.body.dataset.route = route;
  state.data = null;
  for (const [tab, active] of [['#search-tab', route === 'search'], ['#goals-tab', ['goal', 'goals', 'interview'].includes(route)], ['#history-tab', route === 'progress']]) {
    const element = document.querySelector(tab);
    if (active) element.setAttribute('aria-current', 'page');
    else element.removeAttribute('aria-current');
  }
  if (route === 'search' || !['goals', 'goal', 'interview', 'progress', 'profile'].includes(route)) {
    if (route !== 'search') { location.hash = 'search'; return; }
    searchView();
    return;
  }
  if (!state.user) { authView(); return; }
  main.innerHTML = '<div class="status" role="status">Загружаем…</div>';
  try {
    if (route === 'progress' || route === 'profile') {
      const [{ history }, { goals }] = await Promise.all([api('/history'), api('/goals')]);
      if (ticket === routeVersion) main.innerHTML = route === 'profile'
        ? profileView(state.user, goals, history, view) : historyView({ history, goals }, id, view);
      return;
    }
    const result = await api(route === 'goals' ? '/goals' : route === 'goal' ? '/goals/' + encodeURIComponent(id) : '/interviews/' + encodeURIComponent(id));
    if (ticket !== routeVersion) return;
    state.data = result;
    if (route === 'goals') {
      main.innerHTML = '<header class="section-bar page-heading"><div><h1>Мои цели</h1><p>Выберите, к какому интервью готовитесь.</p></div>' +
        '<button class="primary" type="button" data-action="new-goal">Новая цель</button></header>' +
        (result.goals.length ? '<div class="goals-grid">' + result.goals.map(goal =>
          '<a class="goal-card" href="#goal/' + goal.id + '"><div class="tags">' +
          tags(goal) + '</div><h2>' + escape(goal.title) + '</h2><p>' +
          (goal.company ? escape(goal.company) + ' · ' : '') + goal.passed + ' из ' + goal.taskCount + ' зачтено</p>' +
          '<progress max="' + Math.max(goal.taskCount, 1) + '" value="' + goal.passed + '"></progress>' +
          (goal.deadline ? '<p class="deadline" data-date="' + escape(goal.deadline) + '" data-remaining="' +
            (goal.taskCount - goal.passed) + '">' + deadlineInfo(goal.deadline, goal.taskCount - goal.passed) + '</p>' : '') + '</a>'
        ).join('') + '</div>' : '<div class="empty"><h2>Пока нет целей</h2><p>Создайте цель здесь или добавьте вопросы прямо из поиска.</p>' +
        '<a class="outline" href="#search">Найти вопросы</a></div>');
    } else if (route === 'goal') {
      main.innerHTML = goalView(result, state.goalFilters[id] ?? {}, view);
    } else {
      state.draft = { ...result.answers };
      state.index = 0;
      renderInterview();
    }
  } catch (error) {
    if (ticket === routeVersion) main.innerHTML = '<div class="empty" role="alert">' + escape(error.message) + '</div>';
  }
}

function renderInterview() {
  main.innerHTML = interviewView(state.data, state.draft, state.index, view);
}
function whenSignedIn(next) {
  if (state.user) return next();
  state.afterLogin = next;
  openDialog(authDialog(false));
}
async function chooseGoals(items) {
  return whenSignedIn(async () => {
    const { goals } = await api('/goals');
    openDialog(saveDialog(items, goals, view));
    if (items.length) {
      const form = document.querySelector('#save-form');
      const target = state.search.target;
      for (const key of ['role', 'grade', 'language']) form.elements[key].value = target[key] || '';
      form.elements.company.value = state.search.companyName || '';
      for (const checkbox of form.querySelectorAll('[name=target]')) checkbox.checked = checkbox.value === state.sourceGoal;
      syncLanguages(form);
    }
  });
}
function selectedItems() {
  return state.search.cards.filter(card => state.selected.has(card.id)).map(({ id, grade }) => ({ id, grade }));
}

async function doSearch(form) {
  const query = form.elements.query.value.trim();
  if (!query) return;
  state.query = query;
  const filter = { query };
  const request = ++searchVersion;
  state.selected.clear();
  state.search = null;
  state.visible = 30;
  const target = document.querySelector('#results');
  target.innerHTML = '';
  const message = document.querySelector('#page-status');
  const submit = form.querySelector('[type=submit]');
  submit.disabled = true;
  status(message, 'Ищем вопросы…');
  try {
    const result = await api('/catalog', 'POST', { ...filter, preview: true });
    if (request !== searchVersion) return;
    state.search = result;
    if (state.route === 'search') document.querySelector('#results').innerHTML = listing();
    status(message);
    if (result.cards.length) enrichSearch(filter, result);
  } finally { submit.disabled = false; }
}

async function enrichSearch(filters, preview) {
  try {
    const result = await api('/catalog', 'POST', filters);
    if (state.search !== preview) return;
    const updated = new Map(result.cards.map(card => [card.id, card.grade]));
    for (const card of preview.cards) {
      if (!updated.has(card.id) || state.selected.has(card.id)) continue;
      card.grade = updated.get(card.id);
      const badge = document.querySelector('.pick[value="' + card.id + '"] + div .topic');
      if (badge) badge.textContent = labels[card.grade];
    }
    preview.focus = result.focus;
    const results = document.querySelector('#results');
    if (results && preview.focus && !results.querySelector('.tip')) {
      const details = document.createElement('details');
      details.className = 'fold tip';
      details.innerHTML = '<summary>Совет по подготовке</summary><p>' + escape(preview.focus) + '</p>';
      results.querySelector('.batch')?.after(details);
    }
  } catch { /* The locally indexed selection is already available. */ }
}

function startSearch(query, sourceGoal = '') {
  state.sourceGoal = sourceGoal;
  state.query = query;
  state.search = null;
  state.selected.clear();
  if (state.route !== 'search') history.pushState(null, '', '#search');
  renderRoute();
  document.querySelector('#search-form').requestSubmit();
  window.scrollTo(0, 0);
}

const actions = {
  'edit-profile'() {
    openDialog(profileDialog(state.user, view));
    syncLanguages(document.querySelector('#profile-form'));
  },
  'profile-search'() {
    const { role, language, grade } = state.user;
    startSearch([labels[role], language, labels[grade]].filter(Boolean).join(' '));
  },
  track(button) { startSearch(button.dataset.query); },
  'goal-search'() {
    const { id, title, company, role, language, grade } = state.data.goal;
    const query = [labels[role], language, labels[grade], company && 'в компании «' + company + '»'].filter(Boolean).join(' ');
    startSearch(query || title, id);
  },
  'toggle-goal'(button) {
    const fields = document.querySelector('#goal-fields');
    fields.hidden = fields.disabled = !fields.hidden;
    button.setAttribute('aria-expanded', String(!fields.hidden));
    if (!fields.hidden) fields.querySelector('[name=title]').focus();
  },
  'edit-deadline'() { openDialog(deadlineDialog(state.data.goal, view)); },
  async 'delete-attempt'(button) {
    if (!window.confirm('Удалить эту попытку собеседования?')) return;
    await api('/interviews/' + button.dataset.id, 'DELETE');
    await renderRoute();
  },
  more() {
    state.visible += 30;
    document.querySelector('#results').innerHTML = listing();
  },
  login() { openDialog(authDialog(false)); },
  register() { openDialog(authDialog(true)); },
  close() { dialog.close(); },
  async logout() {
    await api('/session', 'DELETE');
    searchVersion++;
    Object.assign(state, { user: null, afterLogin: null, draft: null, query: '', search: null, sourceGoal: '', goalFilters: {} });
    state.selected.clear();
    updateAccount();
    location.hash = 'search';
  },
  'new-goal'() { return chooseGoals([]); },
  'save-selected'() { return chooseGoals(selectedItems()); },
  'save-one'(button) {
    const item = state.search.cards.find(card => card.id === button.dataset.id);
    return chooseGoals([{ id: item.id, grade: item.grade }]);
  },
  practice(button) {
    const item = state.data.tasks.find(task => task.id === button.dataset.id);
    openDialog(practiceDialog(state.data.goal.id, item, view));
  },
  async reveal(button) {
    const form = document.querySelector('#practice-form');
    const result = await api('/goals/' + form.dataset.goal + '/practice/' + form.dataset.id);
    const answer = document.querySelector('#reference-answer');
    answer.hidden = false;
    answer.textContent = result.answer;
    button.hidden = true;
  },
  reset(button) {
    const form = button.closest('form');
    form.reset();
    status(form.querySelector('[role=status]'));
    const answer = form.querySelector('#reference-answer');
    answer.hidden = true;
    answer.textContent = '';
    form.querySelector('[data-action=reveal]').hidden = false;
    form.elements.answer.focus();
  },
  async 'remove-task'(button) {
    if (!window.confirm('Убрать вопрос из цели? Прогресс по нему в этой цели будет сброшен. История интервью сохранится.')) return;
    await api('/goals/' + state.data.goal.id + '/tasks/' + button.dataset.id, 'DELETE');
    await renderRoute();
  },
  async 'start-interview'() {
    const result = await api('/goals/' + state.data.goal.id + '/interviews', 'POST', {});
    location.hash = 'interview/' + result.id;
  },
  async 'step-interview'(button) {
    await api('/interviews/' + state.data.id, 'PUT', { answers: state.draft });
    state.index = Number(button.dataset.index);
    renderInterview();
    document.querySelector('#attempt-question')?.focus();
  },
  async 'leave-interview'() {
    await api('/interviews/' + state.data.id, 'PUT', { answers: state.draft });
    location.hash = 'goal/' + state.data.goal_id;
  }
};

document.querySelector('.brand').addEventListener('click', event => {
  if (state.route !== 'search' || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  const field = document.querySelector('#query');
  field.value = '';
  field.dispatchEvent(new Event('input', { bubbles: true }));
  window.scrollTo(0, 0);
});

document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  main.focus();
});

document.addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  const method = actions[button.dataset.action];
  if (!method) return;
  button.disabled = true;
  try { await method(button); }
  catch (error) { status((dialog.open ? dialog : main).querySelector('[role=status]'), error.message); }
  finally { if (button.isConnected) button.disabled = false; }
});

document.addEventListener('change', event => {
  const control = event.target;
  if (control.name === 'historyGoal') location.hash = 'progress' + (control.value ? '/' + control.value : '');
  if (control.name === 'role' && control.form.id !== 'goal-filter') syncLanguages(control.form);
  if (control.name === 'question' || control.id === 'pick-all') {
    const cards = state.search.cards;
    if (control.id === 'pick-all') {
      state.selected = new Set(control.checked ? cards.map(card => card.id) : []);
    } else if (control.checked) state.selected.add(control.value);
    else state.selected.delete(control.value);
    const results = document.querySelector('#results');
    const all = results.querySelector('#pick-all');
    all.checked = state.selected.size === cards.length;
    all.indeterminate = state.selected.size > 0 && !all.checked;
    for (const box of results.querySelectorAll('.pick')) box.checked = state.selected.has(box.value);
    const save = results.querySelector('[data-action="save-selected"]');
    save.disabled = !state.selected.size;
    save.textContent = 'Взять в работу' + (state.selected.size ? ' · ' + state.selected.size : '');
  }
  if (control.form?.id === 'goal-filter') {
    const id = state.data.goal.id;
    state.goalFilters[id] = Object.fromEntries(new FormData(control.form));
    const name = control.name;
    main.innerHTML = goalView(state.data, state.goalFilters[id], view);
    document.querySelector('#goal-filter').elements[name].focus();
  }
});

document.addEventListener('input', event => {
  if (event.target.id === 'query') {
    state.sourceGoal = '';
    if (!event.target.value) {
      searchVersion++;
      state.query = '';
      state.search = null;
      state.selected.clear();
      document.querySelector('#results').innerHTML = listing();
      status(document.querySelector('#page-status'));
    }
  }
  if (event.target.id === 'interview-answer') {
    state.draft[state.data.items[state.index].id] = event.target.value;
  }
});

const forms = {
  async 'profile-form'(form, data) {
    state.user = (await api('/profile', 'PUT', data)).user;
    updateAccount();
    dialog.close();
    await renderRoute();
  },
  'search-form': doSearch,
  async 'auth-form'(form, data) {
    state.user = (await api(form.dataset.mode, 'POST', data)).user;
    const next = state.afterLogin;
    state.afterLogin = null;
    dialog.close();
    updateAccount();
    await renderRoute();
    if (next) await next();
  },
  async 'save-form'(form) {
    const data = new FormData(form);
    const newGoal = !document.querySelector('#goal-fields').disabled
      ? Object.fromEntries(['title', 'company', 'role', 'language', 'grade', 'deadline'].map(name => [name, data.get(name)])) : null;
    const items = JSON.parse(form.dataset.items);
    const result = await api('/save', 'POST', { goals: data.getAll('target'), newGoal, items });
    dialog.close();
    if (state.route === 'goals' || state.route === 'profile') {
      location.hash = 'goal/' + result.ids.at(-1);
    } else {
      state.selected.clear();
      document.querySelector('#results').innerHTML = listing();
      document.querySelector('#page-status').innerHTML = 'Задания сохранены. <a href="#goal/' + result.ids.at(-1) + '">Открыть цель →</a>';
    }
  },
  async 'deadline-form'(form, data) {
    await api('/goals/' + state.data.goal.id, 'PATCH', { deadline: data.deadline });
    dialog.close();
    await renderRoute();
  },
  async 'practice-form'(form, data) {
    const result = await api('/goals/' + form.dataset.goal + '/practice/' + form.dataset.id, 'POST', { answer: data.answer });
    status(form.querySelector('[role=status]'), (result.passed ? 'Зачтено. ' : 'Доработать. ') + feedbackText(result, data.answer));
    if (result.passed && state.data?.goal?.id === form.dataset.goal) {
      const task = state.data.tasks.find(item => item.id === form.dataset.id);
      if (task) task.passed = true;
      main.innerHTML = goalView(state.data, state.goalFilters[form.dataset.goal] ?? {}, view);
    }
  },
  async 'interview-form'(form) {
    const skipped = state.data.items.filter(item => !state.draft[item.id]?.trim()).length;
    if (skipped && skipped < state.data.items.length && !window.confirm('Вопросов без ответа — ' + skipped + '. Они не будут зачтены. Завершить интервью?')) return;
    status(form.querySelector('[role=status]'), 'Проверяем ответы. Это может занять несколько минут.');
    const controls = [...form.querySelectorAll('button, textarea')];
    controls.forEach(control => { control.disabled = true; });
    try {
      const id = state.data.id;
      const result = await api('/interviews/' + id + '/finish', 'POST', { answers: state.draft });
      if (state.data?.id === id) { state.data = result; renderInterview(); }
    } finally { controls.forEach(control => { control.disabled = false; }); }
  }
};

document.addEventListener('submit', async event => {
  const form = event.target;
  const method = forms[form.id];
  if (!method && form.id !== 'goal-filter') return;
  event.preventDefault();
  if (!method || form.dataset.busy) return;
  form.dataset.busy = 'true';
  const button = event.submitter;
  if (button) button.disabled = true;
  try { await method(form, Object.fromEntries(new FormData(form))); }
  catch (error) { status(form.querySelector('[role=status]') ?? document.querySelector('#page-status'), error.message); }
  finally {
    delete form.dataset.busy;
    if (button?.isConnected) button.disabled = false;
  }
});

dialog.addEventListener('close', () => { state.afterLogin = null; if (!dialog.open) dialogContent.replaceChildren(); });
window.addEventListener('hashchange', () => { if (dialog.open) dialog.close(); window.scrollTo(0, 0); renderRoute(); });
try { state.user = (await api('/session')).user; }
catch { state.user = null; }
updateAccount();
await renderRoute();
setInterval(() => {
  for (const element of main.querySelectorAll('.deadline[data-date]')) {
    element.textContent = deadlineInfo(element.dataset.date, Number(element.dataset.remaining));
  }
}, 60000);
