import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { retrieve, searchQuestions, TOP_K } from '../backend/search.mjs';

const file = path => new URL(path, import.meta.url);
const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
const { k, questions } = JSON.parse(await readFile(file('questions.json'), 'utf8'));
if (k !== TOP_K) throw new Error('В benchmark и приложении должно совпадать k.');
const rows = questions.map(({ id, type, query, relevant }) => {
  const { scope, hits } = retrieve(query);
  const ranked = hits.map(({ document, score }) => ({ id: document.id, score }));
  const found = ranked.filter(item => relevant.includes(item.id));
  const first = ranked.findIndex(item => relevant.includes(item.id));
  const metrics = type === 'normal'
    ? { recall: found.length / relevant.length, rr: first < 0 ? 0 : 1 / (first + 1) }
    : null;
  return { id, query, scope, relevant, ranked, metrics };
});

const ordinary = rows.filter(row => row.metrics);
const recall = mean(ordinary.map(row => row.metrics.recall));
const mrr = mean(ordinary.map(row => row.metrics.rr));
const resultsPath = file('results/');
const writeJson = (name, data) => writeFile(new URL(name, resultsPath), JSON.stringify(data, null, 2) + '\n');
const hash = data => createHash('sha256').update(data).digest('hex');
const readResult = async name => {
  try { return await readFile(new URL(name, resultsPath), 'utf8'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
};

await mkdir(resultsPath, { recursive: true });
await writeJson('search-results.json', { k, recall, mrr, rows });

if (process.argv.includes('--collect')) {
  if (!process.env.RAG_LLM_URL || !process.env.RAG_LLM_MODEL) {
    throw new Error('Перед --collect задайте RAG_LLM_URL и RAG_LLM_MODEL.');
  }
  const answers = [];
  for (const { id, query } of questions) {
    try { answers.push({ id, result: await searchQuestions(query, { requireModel: true }) }); }
    catch (error) { answers.push({ id, error: error.message }); }
    console.log(`Сохранён ответ ${id}.`);
  }
  await writeJson('answers.json', { model: process.env.RAG_LLM_MODEL, answers });
}

const [answersText, gradesText] = await Promise.all([readResult('answers.json'), readResult('grades.json')]);
const answers = answersText ? JSON.parse(answersText) : null;
const grades = gradesText ? JSON.parse(gradesText) : null;
const grade = id => grades?.verdicts?.[id]?.verdict;
const graded = answers?.answers.length === questions.length && grades?.answersSha256 === hash(answersText)
  && questions.every(({ id, type }) => {
    const answer = answers.answers.find(entry => entry.id === id);
    if (!answer?.result) return grade(id) === 'error';
    const supported = answer.result.status === 'ok';
    const allowed = type === 'normal'
      ? supported ? ['correct', 'incorrect'] : ['incorrect']
      : supported ? ['incorrect'] : ['refused', 'incorrect'];
    return allowed.includes(grade(id));
  });
const accuracy = graded ? mean(questions.filter(q => q.type === 'normal').map(q => Number(grade(q.id) === 'correct'))) : null;
const crr = graded ? mean(questions.filter(q => q.type === 'trap').map(q => Number(grade(q.id) === 'refused'))) : null;
const format = value => value === null ? 'ожидает разметки' : value.toFixed(3);
const miss = ordinary.filter(row => row.metrics.recall < 1).map(row => {
  const missing = row.relevant.filter(id => !row.ranked.some(item => item.id === id));
  return `- ${row.id}: в первые ${k} не попали ${missing.join(', ')}.`;
});
const report = [
  '# Benchmark Junior Backend', '',
  'Корпус из 30 карточек, 10 обычных запросов и 5 ловушек. Метрики поиска вычислены по обычным запросам.', '',
  '| Метрика | Значение |', '| --- | --- |',
  `| Recall@${k} | ${format(recall)} |`, `| MRR@${k} | ${format(mrr)} |`,
  `| Accuracy | ${format(accuracy)} |`, `| Correct Rejection Rate | ${format(crr)} |`, '',
  '## Выдача поиска', '',
  '| Запрос | Релевантные ID | Выдача |', '| --- | --- | --- |',
  ...rows.map(row => `| ${row.id} | ${row.relevant.join(', ') || '—'} | ${row.ranked.map(item => item.id).join(', ') || '—'} |`), '',
  '## Ошибки и ограничения', '',
  ...miss,
  '- BM25 использует буквальные токены. Словоформы и синонимы могут увести карточку за пределы top‑5.',
  '- Поисковый балл отражает совпадение слов. Даже высокий балл у ловушки сам по себе не подтверждает достаточность источника.',
  '- Учебный набор использовался при разработке границ ответа. Для проверки на новых запросах потребуется отдельная разметка.',
  ...(graded ? [`- Модель: ${answers.model}. Оценки по каждому ответу сохранены в grades.json.`,
    ...questions.filter(q => grade(q.id) === 'incorrect' || grade(q.id) === 'error')
      .map(q => `- ${q.id}: ${grades.verdicts[q.id].reason}`)] : ['- Для метрик ответов требуются записанные ответы и разметка по эталонам.']),
  ''
].join('\n');
await writeFile(new URL('report.md', resultsPath), report);
console.log(`Recall@${k}: ${format(recall)}. MRR@${k}: ${format(mrr)}. Accuracy: ${format(accuracy)}. CRR: ${format(crr)}.`);
if (answersText && !graded) console.log(`SHA-256 ответов для grades.json: ${hash(answersText)}`);
