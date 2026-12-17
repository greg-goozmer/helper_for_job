import { fileURLToPath } from 'node:url';
import { gradeAnswer, grades, publicCard, question, searchCatalog } from './catalog.mjs';
import { languageNames, roleLanguages } from '../frontend/src/catalog-options.js';
import { createWorkspaceStore, invalid } from './workspace-store.mjs';

const sessionName = 'interview_session';
const sessionToken = req => (req.headers.cookie ?? '').match(/(?:^|;\s*)interview_session=([\w-]{43})(?:;|$)/)?.[1];
const sessionCookie = (token, age) => `${sessionName}=${token}; Max-Age=${age}; Path=/; HttpOnly; SameSite=Strict${process.env.COOKIE_SECURE === '1' ? '; Secure' : ''}`;
const val = (value, size) => typeof value === 'string' ? value.trim().slice(0, size) : '';
const oneOf = (value, options) => options.includes(value) ? value : '';
const strings = value => Array.isArray(value) ? [...new Set(value.filter(item => typeof item === 'string'))] : [];

async function body(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) {
    throw invalid('Ожидается запрос в формате JSON.', 415);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 8 * 1024 * 1024) throw invalid('Запрос слишком длинный.', 413);
    chunks.push(chunk);
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    return parsed;
  } catch { throw invalid('Не удалось прочитать запрос.'); }
}

function goalDeadline(value) {
  if (value === undefined || value === null || value === '') return '';
  const iso = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
  const time = Date.parse(iso);
  if (!iso || !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== iso) {
    throw invalid('Укажите корректную дату цели.');
  }
  return iso;
}

function details(data) {
  const title = val(data?.title, 120);
  if (!title) throw invalid('Введите название цели.');
  return {
    title, company: val(data.company, 80), role: oneOf(data.role, ['backend', 'frontend']),
    grade: oneOf(data.grade, grades), language: oneOf(data.language, languageNames), deadline: goalDeadline(data.deadline)
  };
}

function displayAttempt(attempt) {
  return {
    ...attempt,
    items: attempt.items.map(item => ({
      ...publicCard(item), ...(attempt.finished ? { answer: item.answer } : {})
    }))
  };
}

export function createWorkspaceApi({
  filename = process.env.WORKSPACE_DB || fileURLToPath(new URL('../data/local/workspace.sqlite', import.meta.url)),
  evaluate = gradeAnswer,
  search = searchCatalog
} = {}) {
  const store = createWorkspaceStore(filename);
  const checking = new Set();
  let authOperations = 0;

  function requireGoalQuestion(user, id, questionId) {
    const task = store.taskList(user, id).find(entry => entry.question_id === questionId);
    const card = task && question(task.question_id);
    if (!card) throw invalid('Задание не найдено в этой цели.', 404);
    return { ...card, grade: task.grade };
  }

  async function check(card, answer) {
    try { return await evaluate(card, answer); }
    catch { throw invalid('Модель не смогла проверить ответ. Попробуйте ещё раз.', 503); }
  }

  return async function handle(req, res, pathname, json) {
    try {
      if (req.method !== 'GET' && req.headers.origin) {
        const origin = new URL(req.headers.origin);
        if (origin.host !== req.headers.host) throw invalid('Запрос с другой страницы отклонён.', 403);
      }
      const token = sessionToken(req);
      const user = store.user(token);
      const method = req.method;
      if (pathname === '/api/workspace/catalog' && method === 'POST') {
        const filters = await body(req);
        return json(res, 200, await search({ ...filters, query: val(filters.query, 500) }));
      }
      if (pathname === '/api/workspace/session' && method === 'GET') {
        return json(res, 200, { user: user ?? null });
      }
      if (pathname === '/api/workspace/session' && method === 'DELETE') {
        store.signOut(token);
        res.setHeader('Set-Cookie', sessionCookie('', 0));
        return json(res, 200, { user: null });
      }
      if (['/api/workspace/login', '/api/workspace/register'].includes(pathname) && method === 'POST') {
        const data = await body(req);
        const email = val(data.email, 254).toLowerCase();
        const password = typeof data.password === 'string' ? data.password : '';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128) {
          throw invalid('Укажите почту и пароль длиной от 8 до 128 символов.');
        }
        if (authOperations >= 2) throw invalid('Слишком много попыток входа. Повторите чуть позже.', 429);
        authOperations++;
        try {
          const result = await store.authenticate(email, password, pathname.endsWith('/register'));
          store.signOut(token);
          res.setHeader('Set-Cookie', sessionCookie(result.token, result.expiresIn));
          return json(res, 200, { user: result.user });
        } finally { authOperations--; }
      }
      if (!user) throw invalid('Войдите, чтобы продолжить.', 401);
      if (pathname === '/api/workspace/profile' && method === 'PUT') {
        const { name, role, language, grade } = await body(req);
        if (typeof name !== 'string' || name.trim().length > 60 || !['', ...Object.keys(roleLanguages)].includes(role)
          || !['', ...grades].includes(grade) || !['', ...(roleLanguages[role] ?? languageNames)].includes(language)) {
          throw invalid('Проверьте имя и параметры подготовки.');
        }
        return json(res, 200, { user: store.saveProfile(user.id, { name: name.trim(), role, language, grade }) });
      }
      if (pathname === '/api/workspace/goals' && method === 'GET') {
        return json(res, 200, { goals: store.listGoals(user.id) });
      }
      if (pathname === '/api/workspace/history' && method === 'GET') {
        return json(res, 200, { history: store.allHistory(user.id) });
      }
      if (pathname === '/api/workspace/save' && method === 'POST') {
        const data = await body(req);
        const items = (Array.isArray(data.items) ? data.items : []).map(item => {
          const card = question(item?.id);
          if (!card) throw invalid('Вопрос недоступен.');
          return { id: card.id, grade: oneOf(item.grade, grades) || card.grade };
        });
        const ids = store.save(user.id, strings(data.goals), data.newGoal ? details(data.newGoal) : null, items);
        return json(res, 200, { ids, goals: store.listGoals(user.id) });
      }
      const goalPath = pathname.match(/^\/api\/workspace\/goals\/([\w-]+)(?:\/(practice|interviews|tasks)(?:\/([\w-]+))?)?$/);
      if (goalPath) {
        const [, id, view, questionId] = goalPath;
        if (!view && method === 'DELETE') {
          if (checking.size && store.history(user.id, id).some(attempt => checking.has(attempt.id))) {
            throw invalid('Дождитесь окончания проверки собеседования.', 409);
          }
          store.removeGoal(user.id, id);
          return json(res, 200, { ok: true });
        }
        if (!view && method === 'PATCH') {
          const data = await body(req);
          store.updateDeadline(user.id, id, goalDeadline(data.deadline));
          return json(res, 200, { ok: true });
        }
        if (!view && method === 'GET') {
          const goal = store.goal(user.id, id);
          const tasks = store.taskList(user.id, id).flatMap(task => {
            const card = question(task.question_id);
            return card ? [{ ...publicCard(card), grade: task.grade, added: task.added, passed: Boolean(task.passed) }] : [];
          });
          return json(res, 200, { goal, tasks, history: store.history(user.id, id) });
        }
        if (view === 'tasks' && questionId && method === 'DELETE') {
          store.removeTask(user.id, id, questionId);
          return json(res, 200, { ok: true });
        }
        if (view === 'practice' && questionId && method === 'GET') {
          const card = requireGoalQuestion(user.id, id, questionId);
          return json(res, 200, { answer: card.answer });
        }
        if (view === 'practice' && questionId && method === 'POST') {
          const card = requireGoalQuestion(user.id, id, questionId);
          const data = await body(req);
          const answer = val(data.answer, 4000);
          if (!answer) throw invalid('Сначала напишите ответ.');
          const result = await check(card, answer);
          if (result.passed) store.markPassed(user.id, id, questionId);
          return json(res, 200, result);
        }
        if (view === 'interviews' && !questionId && method === 'POST') {
          const items = store.taskList(user.id, id).flatMap(task => {
            const card = question(task.question_id);
            return card ? [{ ...publicCard(card), answer: card.answer, grade: task.grade }] : [];
          });
          if (!items.length) throw invalid('Добавьте задания в цель.');
          return json(res, 200, { id: store.start(user.id, id, items) });
        }
      }
      const attemptPath = pathname.match(/^\/api\/workspace\/interviews\/([\w-]+)(\/finish)?$/);
      if (attemptPath) {
        const [, id, finish] = attemptPath;
        const attempt = store.interview(user.id, id);
        if (!finish && method === 'DELETE') {
          store.removeInterview(user.id, id);
          return json(res, 200, { ok: true });
        }
        if (!finish && method === 'GET') return json(res, 200, displayAttempt(attempt));
        if ((!finish && method === 'PUT') || (finish && method === 'POST')) {
          const input = await body(req);
          if (finish && attempt.finished) return json(res, 200, displayAttempt(attempt));
          if (checking.has(id)) throw invalid('Собеседование уже проверяется.', 409);
          const answers = Object.fromEntries(attempt.items.map(card => [card.id, val(input.answers?.[card.id], 4000)]));
          store.saveAnswers(user.id, id, answers);
          if (!finish) return json(res, 200, { ok: true });
          checking.add(id);
          try {
            const results = [];
            for (const card of attempt.items) {
              const answer = answers[card.id];
              const result = answer ? await check(card, answer) : { passed: false, feedback: 'Ответ пропущен.' };
              results.push({ id: card.id, ...result });
            }
            return json(res, 200, displayAttempt(store.finish(user.id, id, results)));
          } finally { checking.delete(id); }
        }
      }
      throw invalid('Действие не найдено.', 404);
    } catch (error) {
      if (error.status === 413) res.setHeader('Connection', 'close');
      if (!error.status) console.error(error.message);
      return json(res, error.status ?? 500, { error: error.status ? error.message : 'Не удалось выполнить действие.' });
    }
  };
}
