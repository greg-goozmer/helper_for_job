import { writeFile } from 'node:fs/promises';
import { question, searchCatalog } from '../backend/catalog.mjs';

const probes = [
  ['backend', 'Python', 'словарь ключ список dict значения', ['BP-01-1', 'SBP-5', 'SBP-12']],
  ['backend', 'Python', 'asyncio задачи очередь отмена', ['SBP-26', 'SBP-31', 'SBP-33']],
  ['backend', 'JavaScript', 'Node.js потоки память Buffer', ['SBJ-11', 'P13', 'SBJ-20']],
  ['backend', 'JavaScript', 'замедление Node.js цикл событий таймер', ['P12', 'SBJ-10', 'SBJ-12']],
  ['backend', 'TypeScript', 'типы API контракт JSON', ['P14', 'SBT-8', 'P16']],
  ['backend', 'TypeScript', 'ключи типы поля модели', ['SBT-6', 'SBT-15', 'SBT-11']],
  ['frontend', 'JavaScript', 'события DOM обработчик', ['FJ-02-2', 'FJ-01-3', 'SFJ-10']],
  ['frontend', 'JavaScript', 'как ускорить обновления интерфейса и памяти DOM', ['SFJ-14', 'FJ-01-4', 'SFJ-20']],
  ['frontend', 'TypeScript', 'как типизировать поля формы', ['SFT-14', 'SFT-7', 'FJ-08-1']],
  ['frontend', 'TypeScript', 'компонент свойства кнопки тип', ['SFT-3', 'SFT-11', 'SFT-5']]
];

const lines = [];
let recall = 0;
let mrr = 0;
for (const [role, language, query, relevant] of probes) {
  if (relevant.some(id => !question(id))) throw new Error(query);
  const { cards } = await searchCatalog({ query, role, language, preview: true });
  const top = cards.slice(0, 5).map(card => card.id);
  const rank = top.findIndex(id => relevant.includes(id)) + 1;
  recall += top.filter(id => relevant.includes(id)).length / relevant.length;
  mrr += rank ? 1 / rank : 0;
  lines.push('| ' + [role, language, query, relevant.join(', '), top.join(', ')].join(' | ') + ' |');
}

const summary = 'Recall@5 = ' + (recall / probes.length).toFixed(3) + ', MRR@5 = ' + (mrr / probes.length).toFixed(3);
console.log(summary);
await writeFile(new URL('results/catalog.md', import.meta.url), [
  '# Поиск в банке подготовки', '',
  'По два тематических запроса на каждый стек. Роль и язык заданы фильтрами. Для каждого запроса вручную выделены три целевых вопроса. Замер оценивает ранжирование до вызова модели. Старые целевые ID сохранены для сопоставления версий. В текущей выдаче общие запросы исключают карточки компаний. Часть старых целей поэтому отсутствует по правилам отбора.', '',
  summary, '', '| Роль | Язык | Запрос | Целевые ID | Первые пять ID |', '| --- | --- | --- | --- | --- |',
  ...lines, '',
  'В русском тексте формы одного слова дают разные токены. Широкие темы вроде DOM приводят в выдачу смежные вопросы. Часть подходящих карточек поэтому остаётся за пределами первой пятёрки. Разметка мала и не исчерпывает все релевантные вопросы. Это диагностический прогон на знакомых примерах, отдельный от benchmark КТ2.', ''
].join('\n'));
