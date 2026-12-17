# Interview Assistant

Тренажёр технических собеседований для Backend и Frontend. Выберите стек и грейд, найдите вопросы, сохраните их в цель и пройдите пробное интервью. В [истории](http://localhost:5173/#history) доступны завершённые попытки, ответы и разбор.

[Сценарии и проверки](docs/Product/06-workspace.md) · [Что изменилось](CHANGE_HISTORY.md) · [Демонстрация](docs/Service/demo.md)

## Команда

| Участник | Зона ответственности | Результат на КТ1 / следующий этап |
| --- | --- | --- |
| Алексей Жеребенков | Продукт и фронтенд: сценарии, документация Product, макеты и интерфейс | Интерфейс и продуктовая спецификация / проверка удобства |
| Ясевичусь Артур | Интеграция: связь интерфейса, поиска и вызова LLM | Контракт API и архитектура / сервис сессий и оценивания |
| Солижонов Умиджон | RAG: корпус, индекс, поиск и benchmark | План корпуса и метрик / загрузка источников и retrieval |

## Быстрый запуск

Нужны **Node.js 22.13+** и npm. Локальный поиск работает без сторонних пакетов.

```bash
git clone --branch final/interview-workspace https://github.com/greg-goozmer/helper_for_job.git
cd helper_for_job/code/frontend
npm ci
npm run dev
```

Откройте [приложение](http://localhost:5173/). Для проверки ответов подключите модель. Прототип КТ1 доступен на [/legacy](http://localhost:5173/legacy). Остановка — Ctrl+C.

Для генерации настройте OpenAI-совместимый endpoint. Скопируйте `.env.example` в `.env` в корне, укажите `RAG_LLM_URL`, `RAG_LLM_MODEL` и при необходимости `RAG_LLM_KEY`. Из `code/frontend` запустите `node --env-file=../../.env ../scripts/serve.mjs`. Без настроек доступны каталог, эталоны, цели и черновики. Для оценки свободного ответа требуется модель.

Для локального запуска с Qwen можно использовать [llama.cpp](https://github.com/ggml-org/llama.cpp/releases) и [веса Qwen2.5‑1.5B‑Instruct в GGUF](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF). Запустите модель командой ниже. В `.env` оставьте адрес и имя из примера.

```text
llama-server -m qwen2.5-1.5b-instruct-q4_k_m.gguf --alias local --host 127.0.0.1 --port 8080 -c 4096 -ngl 0
```

Для повтора benchmark выполните из корня `node code/benchmark/run.mjs`. Команды записи и оценки ответов приведены в [описании benchmark](code/benchmark/README.md). [Готовый отчёт](code/benchmark/results/report.md).

```bash
npm run check
npm test
npm run check:docs
```

[Подробная инструкция, включая PowerShell](docs/Tech/02-running.md).

## Интерфейс

В банке 304 уникальных вопроса с ответами. Для Backend доступны Python, JavaScript и TypeScript, для Frontend — JavaScript и TypeScript. Каждый стек разделён на четыре уровня от стажёра до Senior. После выбора позиции без узкой темы доступно минимум 25 заданий. Материалы компаний и общие задания показаны отдельно.

![Подборка вопросов](docs/assets/workspace-search.png)

[Поиск КТ2](docs/Tech/06-rag.md) сохранил отдельные 30 карточек и 15 проверочных запросов. Прогон расширенного банка из корня запускает команда `node code/benchmark/catalog.mjs`. [Результаты диагностики каталога](code/benchmark/results/catalog.md).

## Структура репозитория

```text
helper_for_job/
├── README.md
├── AGENTS.md
├── STATUS.md
├── CHANGE_HISTORY.md
├── docs/
│   ├── Product/        контекст, сценарии, требования, интерфейс, правила
│   ├── Tech/           архитектура, запуск, данные, API, проверки
│   ├── Service/        решения, источники и протокол проверок
│   ├── assets/         исходные материалы и скриншоты
│   └── document-manifest.json
└── code/
    ├── frontend/       HTML, CSS, JavaScript; без внешних библиотек
    ├── scripts/        локальный HTTP-сервер
    ├── data/           учебный корпус КТ2 и банк подготовки
    ├── backend/        индекс BM25, поиск и сборка подборки через LLM
    ├── tests/          проверки логики приложения
    └── benchmark/      эталоны, прогон и результаты
```

[Карта документации](docs/README.md) · [Источники](docs/Service/sources.md).

## Данные и оценка

Сервер создаёт локальную базу `code/data/local/workspace.sqlite` с аккаунтами, целями, черновиками и результатами. Она исключена из Git. Внешний провайдер модели получает текст проверяемого ответа, вопрос и эталон. Для локального режима укажите адрес локальной модели. Оценки могут быть ошибочны, сверяйте разбор с эталоном. Приложение предназначено для локального запуска.
