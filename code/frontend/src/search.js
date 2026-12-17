import { feedbackText, historyView, goalView, interviewView, practiceDialog, saveDialog, authDialog } from './workspace-views.js';

const main = document.querySelector('main');
const dialog = document.querySelector('#dialog');
const dialogContent = document.querySelector('#dialog-content');
const account = document.querySelector('#account');
const state = {
  user: null, visible: 30, route: '', data: null, selected: new Set(), search: null, filters: {},
  goalFilters: {}, draft: null, index: 0, afterLogin: null
};
let routeVersion = 0;
const labels = {
  intern: 'Стажёр', junior: 'Junior', middle: 'Middle', senior: 'Senior',
  backend: 'Backend', frontend: 'Frontend', yandex: 'Яндекс', tbank: 'Т-Банк'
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
const languages = ['Python', 'JavaScript', 'TypeScript'].map(language => [language, language]);
const companies = [['yandex', 'Яндекс'], ['tbank', 'Т-Банк'], ['ozon', 'Ozon'], ['vk', 'VK'], ['sber', 'Сбер'], ['avito', 'Авито'], ['wb', 'Wildberries'], ['alfa', 'Альфа-Банк'], ['mts', 'МТС']];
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
}
function updateAccount() {
  account.innerHTML = state.user
    ? '<span class="email" title="' + escape(state.user.email) + '">' + escape(state.user.email) +
      '</span><button class="outline" type="button" data-action="logout">Выйти</button>'
    : '<button type="button" class="outline" data-action="login">Войти</button>';
}

function tags(item) {
  return [labels[item.grade], labels[item.role], item.language, item.topic, labels[item.company]]
    .filter(Boolean).map(tag => '<span class="topic">' + escape(tag) + '</span>').join('');
}
view.tags = tags;

function listing() {
  if (!state.search) {
    return `<header class="section-bar"><h2>Быстрый старт</h2></header>
      <div class="tracks">${[['Backend', 'Python', 'PY'], ['Backend', 'JavaScript', 'JS'], ['Backend', 'TypeScript', 'TS'],
        ['Frontend', 'JavaScript', 'JS'], ['Frontend', 'TypeScript', 'TS']].map(([role, lang, icon]) =>
        `<button data-action="track" data-lang="${lang}" data-role="${role.toLowerCase()}">
        <b class="tile ${icon}">${icon}</b><span>${lang}<small>${role}</small></span><i>↗</i></button>`).join('')}</div>`;
  }
  const { cards, fallback, companyName, focus } = state.search;
  const explanation = fallback ? 'Для компании «' + escape(companyName) +
    '» пока нет материалов по выбранной позиции. Ниже — общие вопросы по вашим фильтрам.' : '';
  if (!cards.length) return '<div class="empty"><h2>Нет подходящих вопросов</h2><p>' +
    (fallback ? 'Для компании «' + escape(companyName) + '» пока нет материалов. ' : '') +
    'Снимите часть фильтров или попробуйте запрос по теме, например «SQL JOIN».</p></div>';
  const allSelected = state.selected.size === cards.length;
  const blocks = companyName ?
    [['По материалам компании «' + escape(companyName) + '»', cards.filter(card => card.company)],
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
  const filter = state.filters;
  main.innerHTML = '<header class="page-heading"><h1 id="headline">Поиск вопросов</h1>' +
    '<p>Подберите вопросы к собеседованию и сохраните их в одну или несколько целей.</p></header>' +
    '<section class="search-panel" aria-labelledby="headline"><form id="search-form" role="search"><div class="search-row">' +
    '<input aria-label="Тема или вакансия" id="query" name="query" type="search" maxlength="500" value="' + escape(filter.query) +
    '" placeholder="Например, Junior Python в Яндексе"><button type="submit" class="primary">Найти вопросы</button></div>' +
    '<div class="filters">' + select('role', 'Направление', [['', 'Все направления'], ...roles], filter.role || '') +
    select('language', 'Язык', [['', 'Любой язык'], ...languages], filter.language || '') +
    select('company', 'Компания', [['', 'Любая компания'], ...companies], filter.company || '') +
    select('grade', 'Грейд', [['', 'Все грейды'], ...grades], filter.grade || '') + '</div>' +
    '<div class="examples"><button type="button" data-action="example" data-query="SQL JOIN">SQL JOIN</button>' +
    '<button type="button" data-action="example" data-query="DOM">DOM</button>' +
    '<button type="button" data-action="example" data-query="HTTP">HTTP</button>' +
    '<button class="text-button" type="button" data-action="clear">Сбросить всё</button></div></form>' +
    '</section><p id="page-status" class="status" role="status"></p><section id="results" aria-label="Результаты">' +
    listing() + '</section>';
  syncLanguages(document.getElementById('search-form'));
}

function syncLanguages(form) {
  const option = form.elements.language.querySelector('[value="Python"]');
  option.disabled = form.elements.role.value === 'frontend';
  if (option.disabled && option.selected) form.elements.language.value = '';
}

function authView() {
  main.innerHTML = '<section class="empty"><h1>' + (state.route === 'history' ? 'История собеседований' : 'Мои цели') + '</h1><p>Войдите, чтобы сохранять задания и видеть историю собеседований.</p>' +
    '<button class="primary" type="button" data-action="login">Войти или создать аккаунт</button></section>';
}

async function renderRoute() {
  const parts = (location.hash.slice(1) || 'search').split('/');
  const [route, id] = parts;
  const ticket = ++routeVersion;
  state.route = route;
  state.data = null;
  for (const [tab, active] of [['#search-tab', route === 'search'], ['#goals-tab', ['goal', 'goals', 'interview'].includes(route)], ['#history-tab', route === 'history']]) {
    const element = document.querySelector(tab);
    if (active) element.setAttribute('aria-current', 'page');
    else element.removeAttribute('aria-current');
  }
  if (route === 'search' || !['goals', 'goal', 'interview', 'history'].includes(route)) {
    if (route !== 'search') { location.hash = 'search'; return; }
    searchView();
    return;
  }
  if (!state.user) { authView(); return; }
  main.innerHTML = '<div class="status" role="status">Загружаем…</div>';
  try {
    if (route === 'history') {
      const [{ history }, { goals }] = await Promise.all([api('/history'), api('/goals')]);
      if (ticket === routeVersion) main.innerHTML = historyView({ history, goals }, id, view);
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
          '<progress max="' + Math.max(goal.taskCount, 1) + '" value="' + goal.passed + '"></progress></a>'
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
      syncLanguages(form);
    }
  });
}
function selectedItems() {
  return state.search.cards.filter(card => state.selected.has(card.id)).map(({ id, grade }) => ({ id, grade }));
}

async function doSearch(form) {
  const filter = Object.fromEntries(new FormData(form));
  state.filters = filter;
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
    if (state.filters !== filter) return;
    state.search = result;
    for (const key of ['role', 'grade', 'language', 'company']) {
      if (result.target[key]) form.elements[key].value = filter[key] = result.target[key];
    }
    syncLanguages(form);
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

function filteredSearch(filters) {
  state.filters = filters;
  state.search = null;
  state.selected.clear();
  if (state.route !== 'search') history.pushState(null, '', '#search');
  renderRoute();
  document.querySelector('#search-form').requestSubmit();
  window.scrollTo(0, 0);
}

const actions = {
  clear() {
    state.search = null;
    state.selected.clear();
    state.filters = {};
    searchView();
  },
  track(button) { filteredSearch({ role: button.dataset.role, language: button.dataset.lang }); },
  'goal-search'() {
    const { company, role, language, grade } = state.data.goal;
    const match = companies.find(([, name]) => name.toLowerCase() === company.toLowerCase());
    filteredSearch({ role, language, grade, company: match?.[0] ?? '', query: !match && company ? 'В компании «' + company + '»' : '' });
  },
  more() {
    state.visible += 30;
    document.querySelector('#results').innerHTML = listing();
  },
  example(button) {
    const form = document.querySelector('#search-form');
    form.elements.query.value = button.dataset.query;
    form.requestSubmit();
  },
  login() { openDialog(authDialog(false)); },
  register() { openDialog(authDialog(true)); },
  close() { dialog.close(); },
  async logout() {
    await api('/session', 'DELETE');
    state.user = null;
    state.afterLogin = null;
    updateAccount();
    await renderRoute();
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
  if (control.name === 'historyGoal') location.hash = 'history' + (control.value ? '/' + control.value : '');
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
  if (control.id === 'add-new-goal') {
    const fields = document.querySelector('#goal-fields');
    fields.hidden = !control.checked;
    fields.disabled = !control.checked;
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
  if (event.target.id === 'interview-answer') {
    state.draft[state.data.items[state.index].id] = event.target.value;
  }
});

const forms = {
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
    const newGoal = document.querySelector('#add-new-goal').checked
      ? Object.fromEntries(['title', 'company', 'role', 'language', 'grade'].map(name => [name, data.get(name)])) : null;
    const items = JSON.parse(form.dataset.items);
    const result = await api('/save', 'POST', { goals: data.getAll('target'), newGoal, items });
    dialog.close();
    if (state.route === 'goals') {
      location.hash = 'goal/' + result.ids.at(-1);
    } else {
      state.selected.clear();
      document.querySelector('#results').innerHTML = listing();
      document.querySelector('#page-status').innerHTML = 'Задания сохранены. <a href="#goal/' + result.ids.at(-1) + '">Открыть цель →</a>';
    }
  },
  async 'practice-form'(form, data) {
    const result = await api('/goals/' + form.dataset.goal + '/practice/' + form.dataset.id, 'POST', { answer: data.answer });
    status(form.querySelector('[role=status]'), (result.passed ? 'Зачтено. ' : 'Доработать. ') + feedbackText(result, data.answer));
    if (result.passed && state.data?.goal.id === form.dataset.goal) {
      const task = state.data.tasks.find(item => item.id === form.dataset.id);
      if (task) task.passed = true;
      main.innerHTML = goalView(state.data, state.goalFilters[form.dataset.goal] ?? {}, view);
    }
  },
  async 'interview-form'(form) {
    const skipped = state.data.items.filter(item => !state.draft[item.id]?.trim()).length;
    if (skipped && !window.confirm('Вопросов без ответа — ' + skipped + '. Они не будут зачтены. Завершить интервью?')) return;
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
