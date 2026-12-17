const form = document.querySelector('#search-form');
const input = document.querySelector('#query');
const submit = form.querySelector('[type=submit]');
const status = document.querySelector('#search-status');
const results = document.querySelector('#results');
const scope = document.querySelector('#result-scope');
const focus = document.querySelector('#result-focus');
const list = document.querySelector('#questions');

form.querySelectorAll('[data-query]').forEach(button => {
  button.addEventListener('click', () => {
    input.value = button.dataset.query;
    input.focus();
    form.requestSubmit();
  });
});

function renderQuestion(item) {
  const row = document.createElement('li');
  const title = document.createElement('h3');
  title.textContent = item.question;
  const topic = document.createElement('span');
  topic.className = 'topic';
  topic.textContent = item.topic;
  const link = document.createElement('a');
  link.href = item.source.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = item.source.title + ' ↗';
  row.append(topic, title);
  row.append(link);
  return row;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  results.hidden = true;
  list.replaceChildren();
  status.textContent = 'Ищем материалы для подборки…';
  submit.disabled = true;
  form.setAttribute('aria-busy', 'true');
  try {
    const response = await fetch('/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: input.value.trim() })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    if (data.status === 'no_sources') {
      status.textContent = data.scope === 'missing'
        ? `В базе нет материалов по компании «${data.company}».`
        : 'В базе не нашлось материалов для этого запроса. Попробуйте указать тему Junior Backend.';
      return;
    }
    scope.textContent = data.company ? `Материалы компании · ${data.company}` : 'Общая подборка';
    focus.textContent = data.focus ?? '';
    focus.hidden = !data.focus;
    list.replaceChildren(...data.questions.map(renderQuestion));
    results.hidden = false;
    status.textContent = data.mode === 'retrieval'
      ? 'Показаны карточки из базы. Разбор с моделью доступен при подключении LLM.'
      : 'Подборка готова.';
  } catch (error) {
    status.textContent = error.message || 'Не удалось загрузить подборку. Попробуйте ещё раз.';
  } finally {
    submit.disabled = false;
    form.removeAttribute('aria-busy');
  }
});
