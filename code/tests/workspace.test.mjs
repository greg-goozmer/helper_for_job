import { strict as assert } from 'node:assert';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { gradeAnswer, searchCatalog } from '../backend/catalog.mjs';
import { createWorkspaceApi } from '../backend/workspace-api.mjs';

test('поиск строго фильтрует язык и роль, при неизвестной компании явно возвращает общие карточки', async () => {
  const result = await searchCatalog({ query: 'Backend Python', language: 'Python' }, async () => ({
    grades: { P01: 'middle' }, focus: 'Повторите структуры данных.'
  }));
  assert.ok(result.cards.length);
  assert.ok(result.cards.every(card => card.language === 'Python' && card.role === 'backend' && card.answer));
  assert.equal(result.cards.find(card => card.id === 'P01').grade, 'middle');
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
  await send('/register', 'POST', alice);
  const first = (await send('/save', 'POST', { newGoal: { title: 'Яндекс', role: 'backend' } })).ids[0];
  const selection = { goals: [first], newGoal: { title: 'Общая подготовка' }, items: [
    { id: 'P01', grade: 'intern' }, { id: 'P02', grade: 'middle' }
  ] };
  const saved = await send('/save', 'POST', selection);
  assert.equal(saved.ids.length, 2);
  await send('/save', 'POST', { ...selection, newGoal: null });
  const before = await send('/goals/' + first);
  assert.equal(before.tasks.length, 2);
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
  await send('/session', 'DELETE');
  await send('/history', 'GET', undefined, 401);
  await send('/goals/' + first, 'GET', undefined, 401);
  await send('/register', 'POST', { email: 'other@example.test', password: 'a-different-passphrase' });
  await send('/goals/' + first, 'GET', undefined, 404);
  await send('/interviews/' + interview, 'GET', undefined, 404);
  assert.deepEqual((await send('/history')).history, []);
  await send('/login', 'POST', alice);
  assert.equal((await send('/goals/' + first)).history[0].passed, 1);
});

test('уникальные вопросы и эталоны для 20 позиций с любым фильтром компании', async () => {
  const mock = async () => null;
  const { cards } = await searchCatalog({query:''}, mock);
  assert.equal(new Set(cards.map(row => row.question)).size, cards.length);
  assert.equal(new Set(cards.map(row => row.id)).size, cards.length);
  for (const role of ['backend', 'frontend']) {
    for (const language of ['Python', 'JavaScript', 'TypeScript']) {
      if (language === 'Python' && role === 'frontend') continue;
      for (const grade of ['intern', 'junior', 'middle', 'senior']) {
        for (const company of ['', 'yandex', 'tbank', 'ozon', 'vk', 'sber', 'avito', 'wb', 'alfa', 'mts']) {
          const result = await searchCatalog({query:'',role, language, grade, company}, mock);
          assert.ok(new Set(result.cards.map(row => row.question)).size >= 20, [role,language,grade,company].join('/'));
          assert.ok(result.cards.every(row => row.language === language && row.role === role && row.grade === grade
            && row.answer.trim().length > 20 && (!company || !row.company || row.company === company)));
        }
      }
    }
  }
  const exact = await searchCatalog({query:'Junior Backend Python в Яндексе'},mock);
  assert.equal(exact.companyCount, 1);
  assert.ok(exact.cards.length >= 40);
  assert.equal(exact.cards.filter(row => row.id.startsWith('SBP-')).length, 20);
  assert.ok((await searchCatalog({query:'стажёр в Т-Банке'}, mock)).cards.length >= 20);
});

test('при ошибке модели ответ не оценивается случайно, пустой ответ пропущен, точный эталон засчитан', async () => {
  const card = { question: 'Пример', answer: 'Эталон для проверки' };
  const unavailable = async () => null;
  assert.equal((await gradeAnswer(card, ' ', unavailable)).passed, false);
  assert.equal((await gradeAnswer(card, card.answer, unavailable)).passed, true);
  await assert.rejects(gradeAnswer(card, 'Другой ответ', unavailable), /не вернула оценку/);
});
