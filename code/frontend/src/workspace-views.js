export function authDialog(register) {
  return '<header class="dialog-head"><h2 id="dialog-title">' + (register ? 'Создать аккаунт' : 'Войти в аккаунт') +
    '</h2><button class="outline small" data-action="close" type="button" aria-label="Закрыть">×</button></header>' +
    '<form id="auth-form" data-mode="' + (register ? '/register' : '/login') +
    '"><label>Электронная почта<input type="email" name="email" required maxlength="254" autocomplete="email"></label>' +
    '<label>Пароль<input type="password" name="password" required minlength="8" maxlength="128" autocomplete="' +
    (register ? 'new-password' : 'current-password') + '"></label><p class="status" role="status"></p><div class="actions">' +
    '<button class="primary" type="submit">' + (register ? 'Создать аккаунт' : 'Войти') +
    '</button><button class="outline" type="button" data-action="' + (register ? 'login">У меня есть аккаунт' : 'register">Создать аккаунт') +
    '</button></div></form>';
}

export function goalFields({ select, roles, languages, grades }) {
  return '<label>Название цели или должность<input name="title" maxlength="120" required placeholder="Например, стажировка в Т-Банке"></label>' +
    '<label>Компания<input name="company" maxlength="80" placeholder="Например, Т-Банк"></label>' +
    '<div class="filters compact">' + select('role', 'Направление', [['', 'Любое'], ...roles]) +
    select('language', 'Язык', [['', 'Любой'], ...languages]) + select('grade', 'Грейд цели', [['', 'Любой'], ...grades]) + '</div>';
}

export function saveDialog(items, goals, view) {
  const { escape } = view;
  const choosing = items.length > 0;
  const create = !choosing || !goals.length;
  return '<header class="dialog-head"><h2 id="dialog-title">' + (choosing ? 'Взять в работу' : 'Новая цель') +
    '</h2><button class="outline small" type="button" data-action="close" aria-label="Закрыть">×</button></header>' +
    '<form id="save-form" data-items="' + escape(JSON.stringify(items)) + '">' +
    (choosing && goals.length ? '<fieldset><legend>В какие цели добавить?</legend><div class="check-list">' +
      goals.map(goal => '<label class="check"><input type="checkbox" name="target" value="' + goal.id +
        '"> ' + escape(goal.title) + '</label>').join('') + '</div></fieldset>' : '') +
    '<label class="check"' + (!choosing ? ' hidden' : '') + '><input type="checkbox" id="add-new-goal"' +
    (create ? ' checked' : '') + '> Создать новую цель</label><fieldset id="goal-fields"' +
    (create ? '' : ' hidden disabled') + '>' + goalFields(view) + '</fieldset>' +
    '<p class="status" role="status"></p><button class="primary" type="submit">' +
    (choosing ? 'Сохранить вопросы · ' + items.length : 'Создать цель') + '</button></form>';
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
    <a class="outline" href="#history/${goal.id}">История собеседований →</a></header>
    <section class="progress-panel">
      <div class="ring" style="--pct:${percent}%"><b>${percent}%</b></div>
      <div><h2>${completed} из ${tasks.length} зачтено</h2>
      <p>${active ? 'Есть незавершённое интервью' : !tasks.length ? 'Сначала добавьте вопросы' : completed === tasks.length ? 'Все вопросы пройдены. Можно повторить интервью.' : 'Осталось проработать · ' + (tasks.length - completed)}</p></div>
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
    '</div></section>';
}

export function historyView({ history, goals }, id, { escape, select }) {
  const goal = goals.find(row => row.id === id);
  const items = id ? history.filter(row => row.goal_id === id) : history;
  const options = [['', 'Все цели'], ...goals.map(row => [row.id, row.title])];
  return (goal ? '<a class="back" href="#goal/' + goal.id + '">← ' + escape(goal.title) + '</a>' : '') +
    '<header class="section-bar page-heading"><div><h1>История собеседований</h1>' +
    '<p>Откройте попытку, чтобы сравнить свои ответы с эталонами.</p></div>' +
    '<div class="filters">' + select('historyGoal', 'Цель', options, id) + '</div></header>' +
    (items.length ? '<ul class="history-list">' + items.map(row =>
      '<li><a href="#interview/' + row.id + '"><div><h3>' + escape(row.title) +
      '</h3><p>' + [date(row.finished), row.company, row.language].filter(Boolean).map(escape).join(' · ') +
      '</p></div><div class="score"><strong>' + row.passed + ' из ' + row.total + ' зачтено</strong>' +
      '<progress max="' + row.total + '" value="' + row.passed + '"></progress></div><span aria-hidden="true">→</span></a></li>'
    ).join('') + '</ul>' : '<div class="empty"><h2>Завершённых интервью пока нет</h2>' +
    '<p>После собеседования здесь появятся результат и разбор каждого ответа.</p>' +
    '<a class="primary" href="' + (goal ? '#goal/' + goal.id : '#goals') + '">Перейти к ' + (goal ? 'цели' : 'целям') + '</a></div>');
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
    return back + '<a class="back history-back" href="#history/' + attempt.goal_id + '">История собеседований →</a><header class="page-heading"><h1>Результат собеседования</h1><p>' + date(attempt.finished) + '</p></header>' +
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
