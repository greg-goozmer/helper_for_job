import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const digest = value => createHash('sha256').update(value).digest('hex');
const expiresIn = 60 * 60 * 24 * 14;
const now = () => new Date().toISOString();
export const invalid = (message, status = 400) => Object.assign(new Error(message), { status });
const options = { N: 2 ** 17, maxmem: 150 * 1024 * 1024 };

export function createWorkspaceStore(filename) {
  if (filename !== ':memory:') mkdirSync(path.dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, password TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id), name TEXT NOT NULL,
      role TEXT NOT NULL, language TEXT NOT NULL, grade TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS goals (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), title TEXT NOT NULL,
      company TEXT NOT NULL, role TEXT NOT NULL, grade TEXT NOT NULL, language TEXT NOT NULL,
      created TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tasks (
      goal_id TEXT NOT NULL REFERENCES goals(id), question_id TEXT NOT NULL, grade TEXT NOT NULL,
      added TEXT NOT NULL, passed INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (goal_id, question_id)
    );
    CREATE TABLE IF NOT EXISTS interviews (
      id TEXT PRIMARY KEY, goal_id TEXT NOT NULL REFERENCES goals(id), started TEXT NOT NULL,
      finished TEXT, items TEXT NOT NULL, answers TEXT NOT NULL DEFAULT '{}', results TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_interview_draft ON interviews(goal_id) WHERE finished IS NULL;
  `);
  if (!db.prepare('PRAGMA table_info(goals)').all().some(column => column.name === 'deadline')) {
    db.exec("ALTER TABLE goals ADD COLUMN deadline TEXT NOT NULL DEFAULT ''");
  }
  const get = (statement, ...args) => db.prepare(statement).get(...args);
  const all = (statement, ...args) => db.prepare(statement).all(...args);
  const run = (statement, ...args) => db.prepare(statement).run(...args);
  function transaction(action) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = action();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  function goal(user, id) {
    const row = get('SELECT * FROM goals WHERE id = ? AND user_id = ?', id, user);
    if (!row) throw invalid('Цель не найдена.', 404);
    return row;
  }
  function createGoal(user, details) {
    const id = randomUUID();
    run('INSERT INTO goals (id, user_id, title, company, role, grade, language, created, deadline) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id, user, details.title, details.company, details.role, details.grade, details.language, now(), details.deadline);
    return id;
  }
  function interview(user, id) {
    const row = get(`SELECT interviews.* FROM interviews JOIN goals ON goals.id = interviews.goal_id
      WHERE interviews.id = ? AND goals.user_id = ?`, id, user);
    if (!row) throw invalid('Собеседование не найдено.', 404);
    return { ...row, items: JSON.parse(row.items), answers: JSON.parse(row.answers), results: row.results ? JSON.parse(row.results) : null };
  }
  function profile(user) {
    return get(`SELECT users.id, email, COALESCE(name, '') AS name,
      COALESCE(role, '') AS role, COALESCE(language, '') AS language, COALESCE(grade, '') AS grade
      FROM users LEFT JOIN profiles ON user_id = users.id WHERE users.id = ?`, user);
  }
  return {
    saveProfile(user, { name, role, language, grade }) {
      run(`INSERT INTO profiles (user_id, name, role, language, grade) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET name = excluded.name, role = excluded.role,
        language = excluded.language, grade = excluded.grade`, user, name, role, language, grade);
      return profile(user);
    },
    async authenticate(email, password, register) {
      let row = get('SELECT * FROM users WHERE email = ?', email);
      if (register && row) throw invalid('Аккаунт с таким адресом уже существует.', 409);
      const salt = register ? randomBytes(16).toString('hex') : (row?.salt ?? '0'.repeat(32));
      const derived = await derive(password, salt, 64, options);
      if (register) {
        row = { id: randomUUID(), email };
        try { run('INSERT INTO users VALUES (?, ?, ?, ?)', row.id, email, salt, derived.toString('hex')); }
        catch (error) {
          if (get('SELECT id FROM users WHERE email = ?', email)) throw invalid('Аккаунт с таким адресом уже существует.', 409);
          throw error;
        }
      } else if (!row || !timingSafeEqual(derived, Buffer.from(row.password, 'hex'))) {
        throw invalid('Проверьте почту и пароль.', 401);
      }
      const token = randomBytes(32).toString('base64url');
      const time = Math.floor(Date.now() / 1000);
      run('DELETE FROM sessions WHERE expires <= ?', time);
      run('INSERT INTO sessions VALUES (?, ?, ?)', digest(token), row.id, time + expiresIn);
      return { user: profile(row.id), token, expiresIn };
    },
    user(token) {
      if (!token) return null;
      const session = get('SELECT user_id FROM sessions WHERE token = ? AND expires > ?',
        digest(token), Math.floor(Date.now() / 1000));
      return session ? profile(session.user_id) : null;
    },
    signOut(token) { if (token) run('DELETE FROM sessions WHERE token = ?', digest(token)); },
    listGoals(user) {
      return all(`SELECT goals.*, COUNT(tasks.question_id) AS taskCount, COALESCE(SUM(tasks.passed), 0) AS passed
        FROM goals LEFT JOIN tasks ON tasks.goal_id = goals.id
        WHERE goals.user_id = ? GROUP BY goals.id ORDER BY goals.created DESC`, user);
    },
    goal,
    updateDeadline(user, id, deadline) {
      goal(user, id);
      run('UPDATE goals SET deadline = ? WHERE id = ? AND user_id = ?', deadline, id, user);
    },
    removeGoal(user, id) {
      return transaction(() => {
        goal(user, id);
        run('DELETE FROM interviews WHERE goal_id = ?', id);
        run('DELETE FROM tasks WHERE goal_id = ?', id);
        run('DELETE FROM goals WHERE id = ? AND user_id = ?', id, user);
      });
    },
    removeInterview(user, id) {
      const row = interview(user, id);
      if (!row.finished) throw invalid('Удалять можно завершённые попытки.', 409);
      run('DELETE FROM interviews WHERE id = ?', id);
    },
    taskList(user, id) {
      goal(user, id);
      return all('SELECT * FROM tasks WHERE goal_id = ? ORDER BY added DESC, question_id', id);
    },
    save(user, targets, details, items) {
      return transaction(() => {
        const ids = targets.map(id => goal(user, id).id);
        if (details) ids.push(createGoal(user, details));
        if (!ids.length) throw invalid('Выберите или создайте цель.');
        for (const id of ids) {
          for (const item of items) {
            run('INSERT OR IGNORE INTO tasks (goal_id, question_id, grade, added) VALUES (?, ?, ?, ?)',
              id, item.id, item.grade, now());
          }
        }
        return ids;
      });
    },
    removeTask(user, id, questionId) {
      goal(user, id);
      run('DELETE FROM tasks WHERE goal_id = ? AND question_id = ?', id, questionId);
    },
    markPassed(user, goalId, questionId) {
      goal(user, goalId);
      run('UPDATE tasks SET passed = 1 WHERE goal_id = ? AND question_id = ?', goalId, questionId);
    },
    history(user, goalId) {
      goal(user, goalId);
      return all('SELECT id, started, finished, items, results FROM interviews WHERE goal_id = ? ORDER BY started DESC',
        goalId).map(row => {
        const results = row.results ? JSON.parse(row.results) : [];
        return { id: row.id, started: row.started, finished: row.finished,
          total: JSON.parse(row.items).length, passed: results.filter(result => result.passed).length };
      });
    },
    allHistory(user) {
      return all(`SELECT interviews.id, interviews.started, interviews.finished, interviews.items,
        interviews.results, goals.id AS goal_id, goals.title, goals.company, goals.role, goals.grade, goals.language
        FROM interviews JOIN goals ON goals.id = interviews.goal_id
        WHERE goals.user_id = ? AND interviews.finished IS NOT NULL ORDER BY interviews.finished DESC`, user)
        .map(({ items, results, ...row }) => ({
          ...row, total: JSON.parse(items).length, passed: JSON.parse(results).filter(entry => entry.passed).length
        }));
    },
    start(user, goalId, items) {
      goal(user, goalId);
      const id = randomUUID();
      run('INSERT OR IGNORE INTO interviews (id, goal_id, started, items) VALUES (?, ?, ?, ?)',
        id, goalId, now(), JSON.stringify(items));
      return get('SELECT id FROM interviews WHERE goal_id = ? AND finished IS NULL', goalId).id;
    },
    interview,
    saveAnswers(user, id, answers) {
      const attempt = interview(user, id);
      if (attempt.finished) throw invalid('Собеседование уже завершено.', 409);
      run('UPDATE interviews SET answers = ? WHERE id = ?', JSON.stringify(answers), id);
    },
    finish(user, id, results) {
      return transaction(() => {
        const attempt = interview(user, id);
        if (attempt.finished) return attempt;
        run('UPDATE interviews SET finished = ?, results = ? WHERE id = ?', now(), JSON.stringify(results), id);
        for (const item of results.filter(result => result.passed)) {
          run('UPDATE tasks SET passed = 1 WHERE goal_id = ? AND question_id = ?', attempt.goal_id, item.id);
        }
        return interview(user, id);
      });
    }
  };
}
