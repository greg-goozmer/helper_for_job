import { strict as assert } from 'node:assert';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { gradeAnswer, searchCatalog } from '../backend/catalog.mjs';
import { roleLanguages } from '../frontend/src/catalog-options.js';
import { deadlineInfo, goalsView, historyView } from '../frontend/src/workspace-views.js';
import { exercises } from '../data/exercise-bank.mjs';
import { createWorkspaceApi } from '../backend/workspace-api.mjs';

test('поиск строго фильтрует язык и роль, при неизвестной компании явно возвращает общие карточки', async () => {
  const result = await searchCatalog({ query: 'Backend Python', language: 'Python' }, async () => ({
    grades: { P05: 'middle' }, focus: 'Повторите структуры данных.'
  }));
  assert.ok(result.cards.length);
  assert.ok(result.cards.every(card => card.language === 'Python' && card.role === 'backend' && card.answer));
  assert.equal(result.cards.find(card => card.id === 'P05').grade, 'middle');
  const alternative = await searchCatalog({ query: 'В компании «Северный Кварц»', role: 'frontend' }, async () => null);
  assert.equal(alternative.fallback, true);
  assert.ok(alternative.cards.every(card => card.role === 'frontend'));
  const empty = await searchCatalog({ query: 'Устройство термоядерного реактора' }, async () => null);
  assert.deepEqual(empty.cards, []);
});

test('аккаунт, сохранение в несколько целей, тренировка и история полного интервью', async () => {
  const handler = createWorkspaceApi({
    filename: ':memory:',
    evaluate: async (_card, answer) => ({ passed: answer.includes('верный'), feedback: 'Проверено.' })
  });
  let cookie = '';
  async function send(path, method = 'GET', payload, expected = 200) {
    const req = Readable.from(payload === undefined ? [] : [Buffer.from(JSON.stringify(payload))]);
    Object.assign(req, { method, headers: { cookie, 'content-type': 'application/json' } });
    const res = {
      setHeader(name, value) { if (name === 'Set-Cookie') cookie = value.split(';')[0]; }
    };
    return handler(req, res, '/api/workspace' + path, (_out, code, data) => {
      assert.equal(code, expected, JSON.stringify(data));
      return data;
    });
  }
  const alice = { email: 'alice@example.test', password: 'study-session-2026' };
  const profile = { name: 'Алиса', role: 'backend', language: 'Go', grade: 'junior' };
  await send('/profile', 'PUT', profile, 401);
  await send('/register', 'POST', alice);
  await send('/profile', 'PUT', { ...profile, role: 'frontend' }, 400);
  const updated = (await send('/profile', 'PUT', profile)).user;
  assert.equal(updated.name, profile.name);
  assert.equal((await send('/session')).user.language, 'Go');
  const first = (await send('/save', 'POST', { newGoal: { title: 'Яндекс', role: 'backend', deadline: '2027-01-15', language: 'Go' } })).ids[0];
  const selection = { goals: [first], newGoal: { title: 'Общая подготовка' }, items: [
    { id: 'P01', grade: 'intern' }, { id: 'P02', grade: 'middle' }
  ] };
  const saved = await send('/save', 'POST', selection);
  assert.equal(saved.ids.length, 2);
  await send('/save', 'POST', { ...selection, newGoal: null });
  const before = await send('/goals/' + first);
  assert.equal(before.tasks.length, 2);
  assert.equal(before.goal.deadline, '2027-01-15');
  assert.equal(before.goal.language, 'Go');
  await send('/goals/' + first, 'PATCH', {deadline:'2027-02-31'}, 400);
  await send('/goals/' + first, 'PATCH', {deadline:'2027-02-05'});
  assert.equal((await send('/goals/' + first)).goal.deadline, '2027-02-05');
  assert.equal(before.tasks.find(task => task.id === 'P02').grade, 'middle');
  const second = saved.ids[1];
  assert.equal((await send('/goals/' + second)).tasks.length, 2);
  assert.ok((await send('/goals/' + first + '/practice/P01')).answer);
  assert.equal((await send('/goals/' + first + '/practice/P01', 'POST', { answer: 'верный ответ' })).passed, true);
  const interview = (await send('/goals/' + first + '/interviews', 'POST', {})).id;
  assert.equal((await send('/goals/' + first + '/interviews', 'POST', {})).id, interview);
  const answers = { P01: 'верный ответ' };
  await send('/interviews/' + interview, 'PUT', { answers });
  const draft = await send('/interviews/' + interview);
  assert.deepEqual(draft.answers, { P01: 'верный ответ', P02: '' });
  assert.ok(draft.items.every(item => !Object.hasOwn(item, 'answer')));
  const finished = await send('/interviews/' + interview + '/finish', 'POST', { answers });
  assert.equal(finished.results.length, 2);
  assert.equal(finished.results.filter(item => item.passed).length, 1);
  assert.ok(finished.items.every(item => item.answer));
  assert.equal((await send('/interviews/' + interview + '/finish', 'POST', { answers: {} })).finished, finished.finished);
  const history = (await send('/history')).history;
  assert.equal(history.length, 1);
  assert.equal(history[0].goal_id, first);
  assert.equal(history[0].passed, 1);
  assert.equal(history[0].total, 2);
  const emptyAttempt = (await send('/goals/' + first + '/interviews', 'POST', {})).id;
  await send('/interviews/' + emptyAttempt, 'DELETE', undefined, 409);
  const zero = await send('/interviews/' + emptyAttempt + '/finish', 'POST', { answers: {} });
  assert.equal(zero.results.length, 2);
  assert.ok(zero.results.every(item => !item.passed && item.feedback === 'Ответ пропущен.'));
  assert.equal((await send('/history')).history.length, 2);
  await send('/session', 'DELETE');
  await send('/history', 'GET', undefined, 401);
  await send('/goals/' + first, 'GET', undefined, 401);
  await send('/goals/' + first, 'DELETE', undefined, 401);
  await send('/register', 'POST', { email: 'other@example.test', password: 'a-different-passphrase' });
  await send('/goals/' + first, 'GET', undefined, 404);
  await send('/goals/' + first, 'DELETE', undefined, 404);
  await send('/interviews/' + interview, 'GET', undefined, 404);
  assert.deepEqual((await send('/history')).history, []);
  await send('/interviews/' + emptyAttempt, 'DELETE', undefined, 404);
  assert.equal((await send('/session')).user.name, '');
  assert.deepEqual((await send('/login', 'POST', alice)).user, updated);
  await send('/interviews/' + emptyAttempt, 'DELETE');
  await send('/interviews/' + emptyAttempt, 'GET', undefined, 404);
  assert.equal((await send('/goals/' + first)).history[0].passed, 1);
  assert.equal((await send('/goals/' + first)).tasks.find(task => task.id === 'P01').passed, true);
  const unfinished = (await send('/goals/' + first + '/interviews', 'POST', {})).id;
  await send('/goals/' + first, 'DELETE');
  await send('/goals/' + first, 'GET', undefined, 404);
  await send('/goals/' + first, 'DELETE', undefined, 404);
  await send('/interviews/' + interview, 'GET', undefined, 404);
  await send('/interviews/' + unfinished, 'GET', undefined, 404);
  assert.deepEqual((await send('/history')).history, []);
  assert.deepEqual((await send('/goals')).goals.map(goal => goal.id), [second]);
  assert.equal((await send('/goals/' + second)).tasks.length, 2);
});

test('банк практики и все поддерживаемые роли, языки и грейды доступны для поиска', async () => {
  const mock = async () => null;
  assert.ok(exercises.length >= 1700);
  assert.equal(new Set(exercises.map(row => row.question)).size, exercises.length);
  assert.equal(new Set(exercises.map(row => row.id)).size, exercises.length);
  for (const [role, languages] of Object.entries(roleLanguages)) {
    for (const language of languages) {
      for (const grade of ['intern', 'junior', 'middle', 'senior']) {
        const { cards, total } = await searchCatalog({ query: '', role, language, grade }, mock);
        assert.ok(total >= 2000);
        const context = [role, language, grade].join('/');
        assert.ok(new Set(cards.map(row => row.question)).size >= 20, context);
        assert.ok(cards.every(row => row.language === language && row.role === role
          && row.grade === grade && row.answer.trim().length > 20), context);
      }
    }
  }
});

test('компании из строки запроса имеют приоритет, неизвестные не получают чужих карточек', async () => {
  for (const query of ['Бэкенд стажировка в янико', 'Яникс стажер разраб бэка', 'Стажировка Backend в Индиге',
    'Стажёр бэк в компании «Индига Яндекс»']) {
    const result = await searchCatalog({ query, company: 'yandex', preview: true });
    assert.equal(result.fallback, true, query);
    assert.ok(result.target.unknownCompany, query);
    assert.equal(result.companyCount, 0, query);
    assert.ok(result.cards.length && result.cards.every(card => card.company === null && card.role === 'backend'), query);
  }
  for (const term of ['разраб бека', 'разраб бэка', 'бэк', 'бэкэнд', 'разработчик бэка']) {
    const { cards } = await searchCatalog({ query: term, preview: true });
    assert.ok(cards.length && cards.every(card => card.role === 'backend'), term);
  }
  for (const [query, company] of [['Стажёр TBank Python', 'tbank'], ['Стажировка Backend Go в Ozon', 'ozon'],
    ['Бэкенд-стажёр Go в Авито', 'avito'], ['Стажировка Backend Java в Сбере', 'sber'], ['Стажёр ВБ', 'wb'],
    ['Стажировка Backend в Альфа-Банке', 'alfa'], ['Стажировка Backend в ВТБ', 'vtb'], ['Стажировка Яндекс Python', 'yandex']]) {
    const result = await searchCatalog({ query, preview: true });
    assert.equal(result.target.company, company, query);
    assert.ok(result.companyCount >= 3, query);
    assert.ok(result.cards.every(card => !card.company || card.company === company), query);
  }
});

test('темп подготовки включает сегодняшний день и дату цели', () => {
  const today = new Date(2026, 11, 17, 15);
  assert.equal(deadlineInfo('2026-12-19', 8, today), 'До даты цели — 2 дн. · 3 задания в день');
  assert.equal(deadlineInfo('2026-12-17', 8, today), 'Собеседование сегодня · 8 заданий в день');
  assert.equal(deadlineInfo('2026-12-16', 8, today), 'Дата цели прошла');
});

test('при ошибке модели ответ не оценивается случайно, пустой ответ пропущен, точный эталон засчитан', async () => {
  const card = { question: 'Пример', answer: 'Эталон для проверки' };
  const unavailable = async () => null;
  assert.equal((await gradeAnswer(card, ' ', unavailable)).passed, false);
  assert.equal((await gradeAnswer(card, card.answer, unavailable)).passed, true);
  await assert.rejects(gradeAnswer(card, 'Другой ответ', unavailable), /не вернула оценку/);
});

test('планы подготовки и сводка результатов учитывают пустые цели и фильтр истории', () => {
  const view = { labels: {}, escape: String, select: () => '' };
  const goals = [
    { id: 'a', title: 'Стажировка', passed: 1, taskCount: 2 },
    { id: 'b', title: 'Новая позиция', passed: 0, taskCount: 0 }
  ];
  const cards = goalsView(goals, view);
  assert.match(cards, /href="#goal\/a"/);
  assert.match(cards, /50%/);
  assert.match(cards, /Пока нет заданий/);
  assert.doesNotMatch(cards, /delete-goal/);
  assert.doesNotMatch(cards, /NaN|Infinity/);
  const history = [
    { id: '1', goal_id: 'a', title: 'Стажировка', passed: 1, total: 2, finished: 1 },
    { id: '2', goal_id: 'b', title: 'Новая позиция', passed: 0, total: 3, finished: 2 }
  ];
  assert.match(historyView({ history, goals }, '', view), /<strong>20%<\/strong>/);
  const filtered = historyView({ history, goals }, 'a', view);
  assert.match(filtered, /<strong>50%<\/strong>/);
  assert.match(filtered, /href="#interview\/1"/);
  assert.doesNotMatch(filtered, /href="#interview\/2"/);
  assert.match(historyView({ history: [], goals }, 'a', view), /Завершённых интервью пока нет/);
});
