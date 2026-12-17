const icons = {
  plus: '<path d="M5 12h14M12 5v14"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  report: '<rect x="5" y="4" width="14" height="17" rx="3"/><rect x="9" y="2" width="6" height="4" rx="1" fill="white"/><path d="M9 11h6m-6 5h4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-14 5h3"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3m-10 0 1 13q0 2 2 2h8q2 0 2-2l1-13M10 10v7m4-7v7"/>',
  account: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21v-2a6 6 0 0 1 6-6h3a6 6 0 0 1 6 6v2"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  edit: '<path d="m4 15 11-11a3 3 0 0 1 4 4L8 19l-5 1Z M13 6l4 4 M14 20h7"/>',
  search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  logout: '<path d="M10 4H4v16h6M9 12h12m-5-5 5 5-5 5"/>',
  tick: '<path d="m5 12 4 4 10-10"/>',
  code: '<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>'
};

export const icon = key => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">${icons[key]}</svg>`;

export function avatar(user, escape) {
  const name = user.name || user.email.split('@')[0];
  const initials = name.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase();
  return `<span class="avatar" aria-hidden="true">${escape(initials || 'Я')}</span>`;
}

export function profileDialog(user, { escape, select, roles, languages, grades }) {
  return `<header class="dialog-head"><h2 id="dialog-title">Редактирование профиля</h2>
    <button class="outline small" data-action="close" type="button" aria-label="Закрыть">×</button></header>
    <form id="profile-form">
      <label>Имя<input name="name" autocomplete="name" maxlength="60" placeholder="Как вас называть?" value="${escape(user.name)}"></label>
      <div class="filters compact">
        ${select('role', 'Направление', [['', 'Любое'], ...roles], user.role)}
        ${select('language', 'Язык', [['', 'Любой'], ...languages], user.language)}
        ${select('grade', 'Грейд', [['', 'Любой'], ...grades], user.grade)}
      </div>
      <p class="status" role="status"></p>
      <div class="actions"><button type="submit" class="primary">Сохранить</button>
      <button type="button" class="outline" data-action="close">Отмена</button></div>
    </form>`;
}

export function profileView(user, goals, history, { escape, labels }) {
  const position = [labels[user.role], user.language, labels[user.grade]].filter(Boolean).join(' · ');
  const done = goals.reduce((sum, goal) => sum + goal.passed, 0);
  const total = goals.reduce((sum, goal) => sum + goal.taskCount, 0);
  const rows = goals.slice(0, 3).map(goal =>
    `<a class="profile-row" href="#goal/${goal.id}">
      <span><strong>${escape(goal.title)}</strong><small>${goal.passed} из ${goal.taskCount} зачтено</small>
        ${goal.deadline ? `<small class="deadline" data-date="${escape(goal.deadline)}" data-remaining="${goal.taskCount - goal.passed}">${deadlineInfo(goal.deadline, goal.taskCount - goal.passed)}</small>` : ''}</span>${icon('arrow')}
    </a>`).join('');
  const latest = history[0];
  return `<header class="section-bar page-heading"><h1>Мой профиль</h1>
      <button type="button" class="text-button" data-action="logout">${icon('logout')} Выйти</button></header>
    <div class="profile-layout">
      <section class="identity surface">
        ${avatar(user, escape)}
        <h2>${escape(user.name || user.email.split('@')[0])}</h2><p>${escape(user.email)}</p>
        <button type="button" class="outline" data-action="edit-profile">${icon('edit')} Редактировать</button>
        <div class="specialty"><h3>Моя специализация</h3>
        ${position ? `<p>${escape(position)}</p>
          <button type="button" class="primary" data-action="profile-search">Подобрать вопросы</button>` :
          `<p>Укажите стек и грейд для быстрой подборки вопросов.</p>
          <button type="button" class="primary" data-action="edit-profile">Выбрать специализацию</button>`}
        </div>
      </section>
      <div class="profile-details">
        <section class="profile-summary"><div><strong>${goals.length}</strong>Цели</div>
          <div><strong>${done} <small>из ${total}</small></strong>Зачтено</div>
          <div><strong>${history.length}</strong>Интервью</div></section>
        <section class="surface">
          <div class="section-bar"><h2>Мои цели</h2><a href="#goals">Все цели →</a></div>
          ${rows || '<p>Соберите вопросы для своего первого собеседования.</p><button class="outline" data-action="new-goal">Создать цель</button>'}
        </section>
        <section class="surface">
          <div class="section-bar"><h2>Последнее собеседование</h2><a href="#progress">Прогресс →</a></div>
          ${latest ? `<a class="profile-row" href="#interview/${latest.id}">
            <span><strong>${escape(latest.title)}</strong><small>${date(latest.finished)} · ${latest.passed} из ${latest.total} зачтено</small></span>
            ${icon('arrow')}</a>` : '<p>Здесь появится разбор после первого интервью.</p>'}
        </section>
      </div>
    </div><p class="status" role="status"></p>`;
}

export function authDialog(register) {
  return `<header class="dialog-head"><h2 id="dialog-title">${register ? 'Создать аккаунт' : 'Войти в аккаунт'}</h2>
    <button class="outline small" data-action="close" type="button" aria-label="Закрыть">×</button></header>
    <form id="auth-form" data-mode="${register ? '/register' : '/login'}">
      <p>Сохраняйте вопросы, планируйте подготовку и отслеживайте прогресс.</p>
      <label>Электронная почта<input type="email" name="email" required maxlength="254" autocomplete="email" placeholder="name@example.com"></label>
      <label>Пароль<input type="password" name="password" required minlength="8" maxlength="128" placeholder="Минимум 8 символов"
        autocomplete="${register ? 'new-password' : 'current-password'}"></label>
      <p class="status" role="status"></p>
      <button class="primary" type="submit">${register ? 'Создать аккаунт' : 'Войти'}</button>
      <button class="text-button" type="button" data-action="${register ? 'login' : 'register'}">${register ? 'У меня есть аккаунт' : 'Создать аккаунт'}</button>
    </form>`;
}


export function goalFields({ select, roles, languages, grades }) {
  return '<label>Название цели или должность<input name="title" maxlength="120" required placeholder="Например, стажировка в Т-Банке"></label>' +
    '<div class="goal-field-row"><label>Компания<input name="company" maxlength="80" placeholder="Например, Т-Банк"></label>' +
    '<label>Дата собеседования <small>(по желанию)</small><input type="date" name="deadline"></label></div>' +
    '<div class="filters compact">' + select('role', 'Направление', [['', 'Любое'], ...roles]) +
    select('language', 'Язык', [['', 'Любой'], ...languages]) + select('grade', 'Грейд цели', [['', 'Любой'], ...grades]) + '</div>';
}

export function saveDialog(items, goals, view) {
  const { escape } = view;
  const choosing = items.length > 0;
  const create = !choosing || !goals.length;
  return '<header class="dialog-head"><h2 id="dialog-title">' + (choosing ? 'Добавить в цели' : 'Новая цель') +
    '</h2><button class="outline small" data-action="close" type="button" aria-label="Закрыть">×</button></header>' +
    '<form id="save-form" data-items="' + escape(JSON.stringify(items)) + '">' +
    (choosing && goals.length ? '<fieldset><legend>Мои цели</legend><div class="check-list goal-picker">' +
      goals.map(goal => '<label class="check"><input type="checkbox" name="target" value="' + goal.id +
        '"> <span>' + escape(goal.title) + '</span></label>').join('') + '</div></fieldset>' : '') +
    (choosing && goals.length ? '<button class="outline" type="button" data-action="toggle-goal" aria-expanded="false" aria-controls="goal-fields">＋ Новая цель</button>' : '') +
    '<fieldset id="goal-fields"' + (create ? '' : ' hidden disabled') + '>' + goalFields(view) + '</fieldset>' +
    '<p class="status" role="status"></p><button class="primary save-goals" type="submit">' +
    (choosing ? 'Сохранить вопросы · ' + items.length : 'Создать цель') + '</button></form>';
}

const plural = new Intl.PluralRules('ru');

export function deadlineInfo(deadline, remaining, now = new Date()) {
  if (!deadline) return '';
  const millisPerDay = 86400000;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((Date.parse(deadline) - today) / millisPerDay);
  if (days < 0) return 'Дата цели прошла';
  const countdown = days === 0 ? 'Собеседование сегодня' : 'До даты цели — ' + days + ' дн.';
  const pace = Math.ceil(remaining / (days + 1));
  const noun = { one: 'задание', few: 'задания', many: 'заданий', other: 'задания' }[plural.select(pace)];
  return remaining ? countdown + ' · ' + pace + ' ' + noun + ' в день' : countdown;
}

export function deadlineDialog(goal, { escape }) {
  return '<header class="dialog-head"><h2 id="dialog-title">Дата цели</h2>' +
    '<button class="outline small" data-action="close" aria-label="Закрыть">×</button></header>' +
    '<form id="deadline-form"><label>Дата собеседования<input type="date" name="deadline" value="' + escape(goal.deadline) + '"></label>' +
    '<p class="status" role="status"></p><button class="primary save-goals" type="submit">Сохранить дату</button></form>';
}

export function goalView({ goal, tasks, history }, filter, view) {
  const { escape, labels, tags, select, grades, roles, languages, companies } = view;
  const gradeOrder = grades.map(([id]) => id);
  const items = tasks.filter(task => (!filter.grade || task.grade === filter.grade)
    && (!filter.role || task.role === filter.role) && (!filter.language || task.language === filter.language || task.languages?.includes(filter.language))
    && (!filter.company || (task.company ?? 'general') === filter.company)
    && (!filter.progress || Number(task.passed) === Number(filter.progress)));
  if (filter.sort === 'grade') items.sort((a, b) => gradeOrder.indexOf(a.grade) - gradeOrder.indexOf(b.grade));
  if (filter.sort === 'topic') items.sort((a, b) => a.topic.localeCompare(b.topic, 'ru'));
  const completed = tasks.filter(task => task.passed).length;
  const active = history.find(attempt => !attempt.finished);
  const percent = tasks.length ? Math.round(completed / tasks.length * 100) : 0;
  const filtersOn = Object.values(filter).some(Boolean);
  return `<a class="back" href="#goals">← Все цели</a>
    <header class="section-bar page-heading"><div><h1>${escape(goal.title)}</h1>
    <p>${[goal.company, labels[goal.role], goal.language, labels[goal.grade]].filter(Boolean).map(escape).join(' · ')}</p></div>
    <a class="outline" href="#progress/${goal.id}">Прогресс →</a></header>
    <section class="progress-panel">
      <div class="ring" style="--pct:${percent}%"><b>${percent}%</b></div>
      <div><h2>${completed} из ${tasks.length} зачтено</h2>
      <p>${active ? 'Есть незавершённое интервью' : !tasks.length ? 'Сначала добавьте вопросы' : completed === tasks.length ? 'Все вопросы пройдены. Можно повторить интервью.' : 'Осталось проработать · ' + (tasks.length - completed)}</p>
      <p class="deadline" data-date="${escape(goal.deadline)}" data-remaining="${tasks.length - completed}">${deadlineInfo(goal.deadline, tasks.length - completed)}</p>
      <button class="text-button deadline-button" type="button" data-action="edit-deadline">${goal.deadline ? 'Изменить дату' : 'Указать дату'}</button></div>
      ${active ? '<a class="primary" href="#interview/' + active.id + '">Продолжить собеседование</a>' : tasks.length ? '<button type="button" class="primary" data-action="start-interview">Пройти собеседование</button>' : ''}
    </section>
    <p class="status" role="status"></p><section class="workspace-section">
    <div class="section-bar"><h2>Задания <span class="count">${items.length}</span></h2>
    <button class="outline" type="button" data-action="goal-search">＋ Добавить вопросы</button></div>
    <details class="fold"${filtersOn ? ' open' : ''}><summary>Фильтры и сортировка${filtersOn ? ' · применены' : ''}</summary>
    <form id="goal-filter" class="filters">` + select('company', 'Компания', [['', 'Все'], ...companies, ['general', 'Общие']], filter.company || '') +
    select('role', 'Направление', [['', 'Все'], ...roles], filter.role || '') +
    select('language', 'Язык', [['', 'Все'], ...languages], filter.language || '') +
    select('grade', 'Грейд', [['', 'Все'], ...grades], filter.grade || '') +
    select('progress', 'Статус', [['', 'Все'], ['0', 'В работе'], ['1', 'Зачтено']], filter.progress || '') +
    select('sort', 'Сортировка', [['', 'Сначала новые'], ['grade', 'По грейду'], ['topic', 'По теме']], filter.sort || '') +
    '</form></details><div class="question-grid tasks">' + (items.length ? items.map(item =>
      '<article class="question"><div><div class="tags">' + tags(item) +
      (item.passed ? '<span class="topic success">Зачтено</span>' : '') + '</div><h3>' + escape(item.question) +
      '</h3></div><div class="actions"><button type="button" class="outline small" data-action="practice" data-id="' + item.id +
      '">Тренироваться</button><button type="button" class="text-button" data-action="remove-task" data-id="' + item.id +
      '">Убрать из цели</button></div></article>'
    ).join('') : '<p class="empty">' + (tasks.length ? 'По выбранным фильтрам заданий нет.' : 'Добавьте вопросы из поиска.') + '</p>') +
    `</div></section>
    <footer class="goal-footer"><button type="button" class="text-button" data-action="delete-goal">
      ${icon('trash')}Удалить цель</button></footer>`;
}

function dashboardHeader(title, artwork, content) {
  return `<header class="dashboard-head">
    <img alt="" src="/public/${artwork}.svg">
    <h1>${title}</h1>${content}
  </header>`;
}

function score(passed, total) {
  if (!total) return '<span class="no-tasks">Пока нет заданий</span>';
  const percent = Math.round(passed / total * 100);
  return `<div class="score${passed === total ? ' complete' : ''}">
    <span class="dial" style="--pct:${percent}%"><b>${percent}%</b></span>
    <div><strong>${passed} из ${total}</strong><small>Зачтено</small></div>
  </div>`;
}

function companyBadge(company) {
  const key = (company || '').toLowerCase().replace(/[-‑–\s]/g, '');
  const badge = {
    тбанк: ['tbank', 'Т'], tbank: ['tbank', 'Т'], тинькофф: ['tbank', 'Т'],
    ozon: ['ozon', 'OZON'], озон: ['ozon', 'OZON'],
    яндекс: ['yandex', 'Я'], yandex: ['yandex', 'Я'],
    сбер: ['sber', icon('tick')], сбербанк: ['sber', icon('tick')], sber: ['sber', icon('tick')]
  };
  const [style, mark] = Object.hasOwn(badge, key) ? badge[key] : ['neutral', icon('target')];
  return `<span aria-hidden="true" class="tile ${style}">${mark}</span>`;
}

export function goalsView(goals, { escape, labels }) {
  const header = dashboardHeader('Мои цели', 'goal-target', `<p>Соберите вопросы для каждой позиции и следите за подготовкой.</p>
    <button class="primary" type="button" data-action="new-goal">${icon('plus')}Новая цель</button>`);
  if (!goals.length) return header + `<section class="empty dashboard-empty"><h2>Пока нет целей</h2>
    <p>Начните с поиска вопросов. При сохранении подборки можно создать первую цель.</p>
    <a class="outline" href="#search">${icon('search')}Найти вопросы</a></section>`;

  const cards = goals.map(goal => {
    const stack = [goal.company, labels[goal.role], goal.language, labels[goal.grade]].filter(Boolean).map(escape);
    const remaining = goal.taskCount - goal.passed;
    return `<a class="dashboard-card goal-card" href="#goal/${goal.id}">
      ${companyBadge(goal.company)}
      <div class="card-copy"><h3>${escape(goal.title)}</h3>
        ${stack.length ? `<p>${stack.join(' · ')}</p>` : ''}
        ${goal.deadline ? `<div class="goal-date">${icon('calendar')}
          <span class="deadline" data-date="${escape(goal.deadline)}" data-remaining="${remaining}">${deadlineInfo(goal.deadline, remaining)}</span></div>` : ''}
      </div>
      ${score(goal.passed, goal.taskCount)}
      <span class="card-open">${goal.taskCount ? 'К заданиям' : 'Открыть цель'}${icon('arrow')}</span>
    </a>`;
  }).join('');
  return header + `<h2 class="dashboard-title">Планы подготовки <span class="count">${goals.length}</span></h2>
    <div class="goals-grid">${cards}</div>`;
}

export function historyView({ history, goals }, id, { escape, select }) {
  const goal = goals.find(row => row.id === id);
  const items = goal ? history.filter(row => row.goal_id === id) : history;
  const options = [['', 'Все цели'], ...goals.map(row => [row.id, row.title])];
  const passed = items.reduce((sum, item) => sum + item.passed, 0);
  const total = items.reduce((sum, item) => sum + item.total, 0);
  const summary = items.length ? `<div class="progress-totals">
    <div><strong>${items.length}</strong>Интервью</div>
    <div><strong>${passed} <small>из ${total}</small></strong>Зачтено</div>
    <div><strong>${total ? Math.round(100 * passed / total) + '%' : '—'}</strong>Доля зачётов</div>
  </div>` : '<p>Здесь появятся результаты собеседований и разборы ответов.</p>';
  const rows = items.map(row => {
    const when = date(row.finished);
    const info = [when, row.company, row.language].filter(Boolean).map(escape).join(' · ');
    return `<li class="dashboard-card attempt-row">
      <a href="#interview/${row.id}">
        <span class="tile neutral">${icon('report')}</span>
        <div class="card-copy"><h3>${escape(row.title)}</h3><p>${info}</p></div>
        ${score(row.passed, row.total)}
        <span class="card-open">Разбор${icon('arrow')}</span>
      </a>
      <button type="button" class="delete-attempt" data-action="delete-attempt" data-id="${row.id}"
        aria-label="Удалить попытку от ${escape(when)}" title="Удалить попытку">${icon('trash')}</button>
    </li>`;
  }).join('');
  return (goal ? '<a class="back" href="#goal/' + goal.id + '">← ' + escape(goal.title) + '</a>' : '') +
    dashboardHeader('Прогресс', 'progress-chart', summary) +
    `<div class="section-bar dashboard-title"><h2>История собеседований</h2>
      <div class="goal-select">${icon('target')}${select('historyGoal', 'Цель', options, goal?.id)}</div>
    </div><p class="status" role="status"></p>` +
    (rows ? `<ul class="history-list">${rows}</ul>` :
      `<div class="empty dashboard-empty"><h2>Завершённых интервью пока нет</h2>
        <p>Откройте цель и пройдите первое пробное собеседование.</p>
        <a class="primary" href="${goal ? '#goal/' + goal.id : '#goals'}">Перейти к ${goal ? 'цели' : 'целям'}${icon('arrow')}</a></div>`);
}

export function deleteDialog(id, goal, { escape }) {
  const title = goal ? 'Удалить цель' : 'Удалить попытку';
  const notice = goal
    ? `Вместе с целью <strong>«${escape(goal.title)}»</strong> удалятся её задания, черновик и история собеседований. Другие цели сохранятся. Отменить удаление нельзя.`
    : 'Разбор и ответы этой попытки будут удалены. Зачтённые задания в цели сохранятся.';
  return `<form id="delete-form" data-id="${id}" data-kind="${goal ? 'goals' : 'interviews'}">
    <h2 id="dialog-title">${title}?</h2>
    <p>${notice}</p>
    <p class="status" role="status"></p>
    <div class="actions">
      <button type="button" data-action="close" class="outline" autofocus>Отмена</button>
      <button class="primary" type="submit">${title}</button>
    </div></form>`;
}

function date(value) {
  return new Date(value).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
}

export function practiceDialog(goal, item, { escape, tags }) {
  return '<header class="dialog-head"><h2 id="dialog-title">Тренировка</h2><button class="outline small" type="button" data-action="close" aria-label="Закрыть">×</button></header>' +
    '<div class="tags">' + tags(item) + '</div><h3 class="practice-question">' + escape(item.question) + '</h3>' +
    '<form id="practice-form" data-goal="' + goal + '" data-id="' + item.id +
    '"><label>Ваш ответ<textarea name="answer" rows="5" maxlength="4000" required></textarea></label>' +
    '<div class="actions"><button class="primary" type="submit">Проверить ответ</button>' +
    '<button class="outline" type="button" data-action="reveal">Посмотреть ответ</button>' +
    '<button class="text-button" type="button" data-action="reset">Начать заново</button></div>' +
    '<p class="status" role="status"></p><p id="reference-answer" class="answer" hidden></p></form>';
}

export function interviewView(attempt, answers, index, { escape, tags }) {
  const back = '<a class="back" href="#goal/' + attempt.goal_id + '">← К цели</a>';
  if (attempt.finished) {
    const score = attempt.results.filter(result => result.passed).length;
    return back + '<a class="back history-back" href="#progress/' + attempt.goal_id + '">Прогресс →</a><header class="page-heading"><h1>Результат собеседования</h1><p>' + date(attempt.finished) + '</p></header>' +
      '<div class="progress-panel"><strong>' + score + ' из ' + attempt.items.length + ' зачтено</strong></div>' +
      '<div class="question-grid">' + attempt.items.map(item => {
        const result = attempt.results.find(entry => entry.id === item.id);
        return '<article class="question"><div class="tags">' + tags(item) + '<span class="topic ' +
          (result.passed ? 'success">Зачтено' : 'warning">Доработать') + '</span></div><h3>' + escape(item.question) +
          '</h3><p>' + escape(feedbackText(result, attempt.answers[item.id])) + '</p><details><summary>Мой ответ и эталон</summary><p><strong>Ваш ответ</strong><br>' +
          escape(attempt.answers[item.id] || 'Ответ пропущен.') + '</p><p><strong>Эталон</strong><br>' + escape(item.answer) +
          '</p></details></article>';
      }).join('') + '</div>';
  }
  const item = attempt.items[index];
  return '<header class="section-bar page-heading"><div><h1>Пробное собеседование</h1><p>Вопрос ' + (index + 1) + ' из ' +
    attempt.items.length + '</p></div></header><form id="interview-form" class="interview-panel"><div class="question-nav" aria-label="Вопросы">' +
    attempt.items.map((row, i) => '<button class="outline small" type="button" data-action="step-interview" data-index="' + i +
      '"' + (i === index ? ' aria-current="step"' : '') + ' aria-label="Вопрос ' + (i + 1) + (answers[row.id]?.trim() ? ', есть ответ' : '') +
      '">' + (i + 1) + (answers[row.id]?.trim() ? ' ✓' : '') + '</button>').join('') +
    '</div><div class="tags">' + tags(item) + '</div><h2 id="attempt-question" tabindex="-1">' + escape(item.question) +
    '</h2><label for="interview-answer">Ваш ответ</label><textarea id="interview-answer" rows="6" maxlength="4000">' +
    escape(answers[item.id] || '') + '</textarea><p class="status" role="status"></p><div class="actions">' +
    (index > 0 ? '<button class="outline" type="button" data-action="step-interview" data-index="' + (index - 1) + '">Назад</button>' : '') +
    (index + 1 < attempt.items.length ? '<button class="primary" type="button" data-action="step-interview" data-index="' + (index + 1) +
      '">Следующий вопрос</button>' : '') + '<button class="' + (index + 1 === attempt.items.length ? 'primary' : 'outline') +
    '" type="submit">Завершить собеседование</button><button class="text-button" type="button" data-action="leave-interview">Сохранить и выйти</button></div></form>';
}

export function feedbackText(result, answer) {
  const comment = result.feedback.trim();
  if (!result.passed && answer && answer.toLowerCase().includes(comment.toLowerCase())) {
    return 'Проверьте ключевое утверждение в ответе и сравните его с эталоном.';
  }
  return comment;
}
