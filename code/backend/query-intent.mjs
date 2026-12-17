import { companyLabels, languageNames, roleLanguages } from '../frontend/src/catalog-options.js';

export const grades = ['intern', 'junior', 'middle', 'senior'];
const companyNames = {
  yandex: /яндекс(?:а|е|у|ом)?|yandex/u,
  tbank: /т[ -]*банк(?:а|е|у|ом)?|t[ -]*bank|тинькофф(?:е|а)?/u,
  ozon: /ozon(?: tech| банк)?|озон(?:е|а|у)?/u,
  avito: /avito(?:tech| tech)?|авито(?:тех)?/u,
  sber: /sber|сбер(?:банк)?(?:е|а|у|ом)?/u,
  wb: /wildberries(?: & russ)?|вайлдберри[зс]|wb|rwb|вб/u,
  alfa: /альфа(?:[ -]*банк(?:е|а|у|ом)?)?|alfa(?:[ -]*bank)?/u,
  vtb: /втб|vtb/u, vk: /vk|вк|вконтакте/u, mts: /мтс|mts/u
};
const languagePatterns = {
  Python: /python|питон(?:е|а)?|пайтон(?:е|а)?/u,
  JavaScript: /java\s*script|javascript|js|node\.?js|джаваскрипт(?:е)?/u,
  TypeScript: /type\s*script|typescript|ts|тайпскрипт(?:е)?/u,
  Go: /golang|go|голанг(?:е|а)?|го/u, Java: /java|джава/u,
  Kotlin: /kotlin|котлин(?:е)?/u, 'C#': /c#|с#|c sharp|си шарп|\.net|дотнет/u,
  'C++': /c\+\+|с\+\+|си плюс плюс|cpp/u, PHP: /php|пхп/u, Rust: /rust|раст(?:е)?/u
};
const rolePatterns = {
  backend: /back[ -]?end|б[эе]к[ -]?[эе]нд[а-я]*|б[эе]к(?:а|е|у|ом)?|б[эе]кендер[а-я]*|серверн[а-я]* разработ[а-я]*/u,
  frontend: /front[ -]?end|фронт(?:[ -]?[эе]нд)?(?:а|е|у|ом)?|фронтендер[а-я]*|клиентск[а-я]* разработ[а-я]*/u
};
const gradePatterns = {
  intern: /intern(?:ship)?|стаж[её]р[а-я]*|стаж[ие]ровк[а-я]*|стажк[а-я]*/u,
  junior: /junior|джун(?:иор)?[а-я]*|дж[уью]н[а-я]*/u,
  middle: /middle|мидл[а-я]*/u, senior: /senior|сеньор[а-я]*|сениор[а-я]*/u
};
const within = (pattern, flags = 'u') => new RegExp(
  '(?<![\\p{L}\\p{N}])(?:' + pattern.source + ')(?![\\p{L}\\p{N}])', flags);
const exact = (pattern, value) => new RegExp('^(?:' + pattern.source + ')$', 'u').test(value);
const match = (patterns, value) => Object.keys(patterns).find(key => within(patterns[key]).test(value)) || '';
const normalize = value => value.toLowerCase().replace(/[\u2010-\u2015]/g, '-').replaceAll('ё', 'е').trim();
const field = (value, valid) => valid.includes(value) ? value : '';
const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function parseTarget(filters) {
  const original = (filters.query ?? '').trim();
  const query = normalize(original);
  const language = match(languagePatterns, query) || field(filters.language, languageNames);
  const role = match(rolePatterns, query) || field(filters.role, Object.keys(roleLanguages))
    || (language && !roleLanguages.frontend.includes(language) ? 'backend' : '');
  const grade = match(gradePatterns, query) || field(filters.grade, grades);

  const strip = value => {
    for (const pattern of [...Object.values(rolePatterns), ...Object.values(gradePatterns), ...Object.values(languagePatterns)]) {
      value = value.replace(within(pattern, 'gu'), ' ');
    }
    return value.replace(/(?<!\p{L})(?:разраб(?:отчик[а-я]*|отк[а-я]*|а|ом)?|developer|интервью|собеседовани[а-я]*|ваканси[а-я]*|компани[а-я]*|хочу|хотелось|меня|мне|помоги|ищу|стать|иду|позвали|пригласили|вопрос[а-я]*|подготовк[а-я]*|подготовиться|язык[а-я]*|найди|подбери|технич[а-я]*|для|по|на|как|пройти)(?!\p{L})/gu, ' ')
      .replace(/[\s.,!?;:?()]+/g, ' ').trim();
  };
  const withoutPosition = strip(query);
  const careerRequest = Boolean(grade || match(rolePatterns, query)
    || /собеседован|интервью|позвал|приглас|ваканси/u.test(query));
  const quoted = original.match(/(?:компани[яию]\s*[: ]\s*|(?:^|\s)[вВ]\s+)[«"“]([^»"”]{1,80})[»"”]/iu)?.[1];
  const declared = original.match(/компания\s*:\s*([^,;.?!]{1,80})/iu)?.[1]?.trim();
  const afterIn = careerRequest && original.match(/(?:^|\s)в\s+(.+)/iu)?.[1];
  const afterInName = afterIn ? strip(normalize(afterIn).split(/\s+(?:на|по|для|про)\s+/u)[0]).split(/(?:\s+(?:на|по|для|про|и)\s+|[,!?;])/u)[0].trim() : '';
  const positionName = (grade || match(rolePatterns, query)) && /^[\p{L}\d-]{2,36}(?:\s+[\p{L}\d-]{2,20})?$/u.test(withoutPosition)
    && !/sql|http|api|dom|css|алгоритм|очеред|сети|баз[аы]|индекс|систем|кэш|массив|задач|spring|react|словар|бинарн|строк|множест|контракт|тест|сортиров|поток|хеш|граф|docker|kafka|redis|postgres|json|grpc|async|promise|запрос|интерфейс|коллекц|микросерв|шард|пагинац|транзакц/u.test(withoutPosition)
    ? withoutPosition : '';
  const companyMention = quoted || declared || afterInName || positionName;
  let company = '';
  let unknownCompany = '';
  if (companyMention) {
    const name = normalize(companyMention).replace(/^[«"“]+|[»"”]+$/g, '').trim();
    company = Object.keys(companyNames).find(key => exact(companyNames[key], name)) || '';
    // A longer phrase may contain a known organization followed by a topic.
    if (!company && !quoted && !declared && afterInName) {
      company = Object.keys(companyNames).find(key => new RegExp(
        '^(?:' + companyNames[key].source + ')\\s+(?:sql|http|api|алгоритм|задач|по |на |про )', 'u').test(name)) || '';
    }
    if (!company) unknownCompany = companyMention.trim().replace(/^[«"“]+|[»"”]+$/g, '');
  } else {
    company = match(companyNames, query) || (!original ? field(filters.company, Object.keys(companyLabels)) : '');
  }

  let terms = withoutPosition.replace(/(?<!\p{L})в(?!\p{L})/gu, ' ');
  if (company) terms = terms.replace(within(companyNames[company], 'gu'), ' ');
  if (unknownCompany) terms = strip(query.replace(new RegExp(escapeRegExp(normalize(companyMention)), 'u'), ' '))
    .replace(/(?<!\p{L})в(?!\p{L})/gu, ' ').replace(/[«»"“”]/g, '');
  return { target: { role, language, grade, company, unknownCompany }, terms: terms.trim() };
}
