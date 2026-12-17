import { readFile } from 'node:fs/promises';
import { createBm25 } from './bm25.mjs';
import { generateQuestions } from './llm.mjs';

export const TOP_K = 5;
const corpus = (await readFile(new URL('../data/corpus.jsonl', import.meta.url), 'utf8'))
  .trim().split(/\r?\n/).map(line => JSON.parse(line));
const companies = [
  { key: 'yandex', label: 'Яндекс', aliases: /(?:^|[^\p{L}])(?:яндекс(?:е|а)?|yandex)(?!\p{L})/iu },
  { key: 'tbank', label: 'Т-Банк', aliases: /(?:^|[^\p{L}])(?:т[\s\-‐‑–]*банк(?:е|а)?|тинькофф|t[\s-]*bank)(?!\p{L})/iu }
];
const generalIndex = createBm25(corpus.filter(card => card.company === null));
const companyIndexes = new Map(companies.map(({ key, label }) => [
  key, createBm25(corpus.filter(card => card.company === key)
    .map(card => ({ ...card, topic: `${card.topic} · ${label}` })))
]));

function unsupportedRequest(query) {
  const outsideTrack = /(?<!\p{L})(?:senior|middle|lead|frontend|фронтенд\p{L}*|ios|android|flutter|product\s+manager|продакт\p{L}*)(?!\p{L})/iu;
  const privateQuestions = /(?<!\p{L})(?:закрыт\p{L}*|внутренн\p{L}*|гарантированн\p{L}*)\s+(?:вопрос\p{L}*|интервью|собеседовани\p{L}*|задач\p{L}*)(?!\p{L})/iu;
  return outsideTrack.test(query) || privateQuestions.test(query);
}

function namedCompany(query) {
  const explicit = query.match(/(?:компания\s*:\s*|(?:компани[яию]|(?<!\p{L})в)\s+)[«"“]([^»"”]{1,60})[»"”]/iu)
    ?? query.match(/(?:компания\s*:\s*|компании\s+)([^,;.?!\n]{1,60}?)(?=\s+(?:на|по|для)\s|[,;.?!\n]|$)/iu);
  if (explicit) return explicit[1].trim();

  const careerRequest = /(?<!\p{L})(?:стажировк|стаж[её]р|собеседовани|интервью|пригласил|позвал)\p{L}*/iu;
  const name = query.match(/(?<!\p{L})[вВ]\s+(\p{Lu}[\p{L}\p{N}-]*(?:\s+\p{Lu}[\p{L}\p{N}-]*){0,2})(?=\s*(?:$|[,!?;.]|\s+(?:на|по|для)\s))/u)?.[1];
  const technicalContext = /^(?:python|sql|postgresql|http|https|java|golang|go|javascript|kotlin|linux|api|ide)$/i;
  return name && careerRequest.test(query) && !technicalContext.test(name) ? name : null;
}

export function retrieve(query) {
  const name = namedCompany(query);
  const company = companies.find(item => item.aliases.test(name ?? query));
  if (name && !company) return { scope: 'missing', company: name, hits: [] };
  if (company) {
    // The company name is indexed here so a company-only request still ranks its guides.
    const hits = companyIndexes.get(company.key).search(`${query} ${company.label}`, TOP_K);
    return { scope: 'company', company: company.label, hits };
  }
  const hits = generalIndex.search(query, TOP_K);
  return { scope: 'general', company: null, hits };
}

function source(card) {
  return { id: card.id, title: card.title, topic: card.topic, source: card.source };
}

export async function searchQuestions(query, { generate = generateQuestions, requireModel = false } = {}) {
  const { scope, company, hits } = retrieve(query);
  if (scope === 'missing' || !hits.length || unsupportedRequest(query)) {
    return { status: 'no_sources', scope, company, mode: 'retrieval', questions: [] };
  }
  const ranked = hits.map(hit => hit.document);
  const dominantTopic = ranked.filter(card => card.topic === ranked[0].topic);
  const documents = dominantTopic.length >= 3 ? dominantTopic : ranked;
  const modelResult = await generate(query, { scope, company, documents });
  if (modelResult) {
    const questions = modelResult.supported ? documents.map(card => ({ ...source(card), question: card.question })) : [];
    return { status: questions.length ? 'ok' : 'no_sources', scope, company, mode: 'llm', focus: modelResult.focus, questions };
  }
  if (requireModel) throw new Error('Для прогона генерации настройте RAG_LLM_URL и RAG_LLM_MODEL.');
  return {
    status: 'ok', scope, company, mode: 'retrieval',
    questions: documents.map(card => ({ ...source(card), question: card.question }))
  };
}
