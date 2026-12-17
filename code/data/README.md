# Корпус Junior Backend

[corpus.jsonl](corpus.jsonl) содержит 30 карточек. У каждой есть ID, тема, название, краткое изложение материала, авторский тренировочный вопрос, ссылка и дата проверки источника.

`company` отмечает связь с публичными материалами Яндекса или Т‑Банка. Значение `null` обозначает общую техническую карточку. Junior Backend — целевая аудитория подборки. Карточка компании описывает опубликованные секции или темы и может содержать вопрос для самостоятельной практики.

[Техническая спецификация](../../docs/Tech/06-rag.md) · [Набор проверки](../benchmark/questions.json)

## Каталог

| ID | Карточка | Источник |
| --- | --- | --- |
| D01 | Задачи на бэкенд-стажировку | [Яндекс — стажировка по бэкенду](https://yandex.ru/yaintern/backend/interview) |
| D02 | Практическое задание по бэкенду | [Яндекс — найм бэкенд-разработчиков](https://yandex.ru/jobs/interview/backend) |
| D03 | Подготовка к алгоритмической секции | [Яндекс — алгоритмическое интервью](https://yandex.ru/jobs/interview/algorithms/) |
| D04 | Язык и платформа на интервью | [Т-Банк — бэкенд-интервью](https://www.tbank.ru/career/it/interview/backend/) |
| D05 | Алгоритмы и структуры данных на интервью | [Т-Банк — бэкенд-интервью](https://www.tbank.ru/career/it/interview/backend/) |
| D06 | Обсуждение решения на интервью | [Т-Банк — бэкенд-интервью](https://www.tbank.ru/career/it/interview/backend/) |
| D07 | Словарь и подсчёт по ключу | [Python — структуры данных](https://docs.python.org/3/tutorial/datastructures.html) |
| D08 | Множество и проверка наличия | [Python — структуры данных](https://docs.python.org/3/tutorial/datastructures.html) |
| D09 | Список и порядок элементов | [Python — структуры данных](https://docs.python.org/3/tutorial/datastructures.html) |
| D10 | Перехват ожидаемой ошибки | [Python — исключения](https://docs.python.org/3/tutorial/errors.html) |
| D11 | Очистка ресурсов в finally | [Python — исключения](https://docs.python.org/3/tutorial/errors.html) |
| D12 | Успешная ветка try и else | [Python — исключения](https://docs.python.org/3/tutorial/errors.html) |
| D13 | Сопоставление строк через ON | [PostgreSQL — соединения](https://www.postgresql.org/docs/current/tutorial-join.html) |
| D14 | LEFT JOIN и отсутствующее совпадение | [PostgreSQL — соединения](https://www.postgresql.org/docs/current/tutorial-join.html) |
| D15 | Фильтр WHERE после LEFT JOIN | [PostgreSQL — табличные выражения](https://www.postgresql.org/docs/current/queries-table-expressions.html#QUERIES-WHERE) |
| D16 | Группировка строк через GROUP BY | [PostgreSQL — агрегатные функции](https://www.postgresql.org/docs/current/tutorial-agg.html) |
| D17 | WHERE перед вычислением агрегатов | [PostgreSQL — агрегатные функции](https://www.postgresql.org/docs/current/tutorial-agg.html) |
| D18 | HAVING после вычисления агрегатов | [PostgreSQL — агрегатные функции](https://www.postgresql.org/docs/current/tutorial-agg.html) |
| D19 | Атомарность нескольких операций | [PostgreSQL — транзакции](https://www.postgresql.org/docs/current/tutorial-transactions.html) |
| D20 | BEGIN, COMMIT и ROLLBACK | [PostgreSQL — транзакции](https://www.postgresql.org/docs/current/tutorial-transactions.html) |
| D21 | SAVEPOINT и частичный откат | [PostgreSQL — транзакции](https://www.postgresql.org/docs/current/tutorial-transactions.html) |
| D22 | GET и POST | [MDN — методы HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods) |
| D23 | PUT и идемпотентность | [MDN — методы HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods) |
| D24 | DELETE и повтор запроса | [MDN — методы HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods) |
| D25 | HTTP 400 и некорректный запрос | [MDN — статусы HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status) |
| D26 | HTTP 401 и учётные данные | [MDN — статусы HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status) |
| D27 | HTTP 403 и права доступа | [MDN — статусы HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status) |
| D28 | Очередь FIFO на deque | [Python — collections.deque](https://docs.python.org/3/library/collections.html#collections.deque) |
| D29 | Стек LIFO на list | [Python — структуры данных](https://docs.python.org/3/tutorial/datastructures.html) |
| D30 | Сложность операций на концах очереди | [Python — collections.deque](https://docs.python.org/3/library/collections.html#collections.deque) |
