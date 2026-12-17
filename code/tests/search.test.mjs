import { readFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createBm25 } from '../backend/bm25.mjs';
import { retrieve, searchQuestions } from '../backend/search.mjs';

const corpus = (await readFile(new URL('../data/corpus.jsonl', import.meta.url), 'utf8'))
  .trim().split(/\r?\n/).map(line => JSON.parse(line));
const benchmark = JSON.parse(await readFile(new URL('../benchmark/questions.json', import.meta.url), 'utf8'));

test('BM25 учитывает длину документа и исключает пустые совпадения', () => {
  const index = createBm25([
    { id: 'a', title: 'SQL', topic: '', text: 'join left', question: '' },
    { id: 'b', title: 'SQL', topic: '', text: 'join left right cross outer', question: '' }
  ]);
  assert.deepEqual(index.search('join', 5).map(hit => hit.document.id), ['a', 'b']);
  assert.deepEqual(index.search('swift', 5), []);
});

test('общий поиск использует материал роли, поиск по компании — материал компании', () => {
  assert.ok(retrieve('LEFT JOIN').hits.every(hit => hit.document.company === null));
  for (const [query, company] of [['в Яндексе', 'yandex'], ['в Т-Банке', 'tbank']]) {
    const result = retrieve(query);
    assert.equal(result.scope, 'company');
    assert.equal(result.hits.length, 3);
    assert.ok(result.hits.every(hit => hit.document.company === company));
  }
});

test('отсутствие названной компании даёт отказ до вызова модели', async () => {
  const result = await searchQuestions('Интервью в компании «Северный Кварц»', {
    generate: () => assert.fail('Модель не вызывается при пустой выборке')
  });
  assert.equal(result.status, 'no_sources');
  assert.equal(result.company, 'Северный Кварц');
  assert.deepEqual(result.questions, []);
});

test('запрос о стажировке распознаёт неизвестную компанию без кавычек, а техническая тема остаётся общим поиском', () => {
  assert.deepEqual(retrieve('Бэкенд-стажировка в Яндиго'), { scope: 'missing', company: 'Яндиго', hits: [] });
  assert.equal(retrieve('Собеседование: вопросы про JOIN в PostgreSQL').scope, 'general');
});

test('запрос за рамками выбранной роли или закрытых материалов отклоняется', async () => {
  for (const query of ['Вопросы на Senior Backend в Яндексе', 'Какие внутренние вопросы в Т-Банке?']) {
    const result = await searchQuestions(query, { generate: () => assert.fail('Запрос вне границ корпуса') });
    assert.equal(result.status, 'no_sources');
  }
});

test('режим генерации выдаёт вопросы из найденных источников и умеет вернуть отказ', async () => {
  const result = await searchQuestions('LEFT JOIN', {
    generate: async () => ({ supported: true, focus: 'Объясните обработку NULL.' })
  });
  assert.equal(result.mode, 'llm');
  assert.match(result.questions[0].source.url, /^https:\/\//);
  assert.equal(result.focus, 'Объясните обработку NULL.');
  const refusal = await searchQuestions('LEFT JOIN', { generate: async () => ({ supported: false, focus: '' }) });
  assert.equal(refusal.status, 'no_sources');
  await assert.rejects(searchQuestions('LEFT JOIN', { generate: async () => null, requireModel: true }));
});

test('набор содержит 30 связанных карточек, 10 размеченных запросов и 5 ловушек', () => {
  const ids = new Set(corpus.map(card => card.id));
  assert.equal(corpus.length, 30);
  assert.equal(ids.size, 30);
  assert.ok(corpus.every(card => card.source?.url.startsWith('https://') && card.text && card.question));
  const ordinary = benchmark.questions.filter(question => question.type === 'normal');
  const traps = benchmark.questions.filter(question => question.type === 'trap');
  assert.equal(ordinary.length, 10);
  assert.equal(traps.length, 5);
  assert.ok(ordinary.every(q => q.reference && new Set(q.relevant).size >= 3 && q.relevant.every(id => ids.has(id))));
  assert.ok(traps.every(q => q.reference && q.relevant.length === 0));
});
