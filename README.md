# Teach the Passion: сайт-визитка

Одностраничный сайт [teachthepassion.com](https://www.teachthepassion.com): обучение инструкторов heels pole в Амстердаме.

**Стек:** Astro 7 (статический сайт), Tailwind CSS 4, Cloudflare Pages (хостинг, бесплатно), функция Cloudflare для формы заявки, Resend (письма, бесплатно до 3000 в месяц), Sveltia CMS (админка на `/admin`).

**Стоимость:** хостинг €0, Resend €0. Платим только за домен, около €12–15 в год.

## Запуск

```bash
npm install
npm run dev      # http://127.0.0.1:4321
npm run build    # сборка в dist/
npm run check    # проверка типов
```

Локально (`npm run dev`) форма ничего не отправляет, а сразу показывает экран после отправки: так можно проверить карточку оплаты.

## Структура

| Путь | Что там |
|---|---|
| `src/pages/index.astro` | Вся главная: фото, курс, даты и цена, воркшопы, обо мне, вопросы, заявка |
| `src/components/ApplyForm.astro` | Форма заявки (курс, воркшоп, студия) |
| `functions/api/apply.ts` | Приём формы на Cloudflare: письмо Насте и подтверждение ученице |
| `src/data/site.json` | Даты потока, цены, контакты. **Редактируется через админку** |
| `src/data/faq.json` | Вопросы FAQ по группам (они же идут в разметку FAQ для Google). **Редактируются через админку → Site → Questions (FAQ)** |
| `src/content/workshops/` | Воркшопы. Будущие сами появляются на странице, прошедшие исчезают |
| `src/content/reviews/` | Отзывы. Первый опубликованный показывается в блоке «Обо мне» |
| `src/data/photos.json` | Какие фото где стоят и подписи к ним. **Редактируется через админку → Site → Photos** |
| `src/assets/photos/` | Все фото Насти (`anastasia-…`, оригиналы в WebP из `../media`) и скриншоты отзывов. Сайт сам делает из них AVIF + WebP нужных размеров. Временных фото со Unsplash больше нет |
| `public/_redirects` | Старые адреса (`/intensive`, `/faq`, `/blank` из Wix и т.д.) ведут на нужный блок главной |
| `public/_headers` | Кэширование и заголовки безопасности |

## Публикация на Cloudflare Workers (основной вариант)

В репозитории есть `wrangler.jsonc` и `worker/index.ts`: воркер отдаёт сайт из `dist/` и принимает форму на `/api/apply`.

1. Cloudflare → Workers & Pages → Create → Import a repository → `kingoker/Teach-The-Passion`.
2. Build command: `npm run build`. Deploy command: `npx wrangler deploy`. Имя воркера должно совпадать с `name` в `wrangler.jsonc` (`teach-the-passion`), иначе поменяй его там.
3. Settings → Variables and Secrets: `RESEND_API_KEY` (secret), при желании `APPLY_FROM_EMAIL`, `APPLY_TO_EMAIL`.
4. Settings → Domains & Routes → добавить `teachthepassion.com` и `www.teachthepassion.com`.

Локально воркер можно запустить так: `npm run build && npx wrangler dev`.

## Публикация на Cloudflare Pages (запасной вариант)

1. [dash.cloudflare.com](https://dash.cloudflare.com) → Workers & Pages → Create → Pages → Connect to Git → `kingoker/Teach-The-Passion`.
2. Framework preset: **Astro**. Build command `npm run build`, output directory `dist`. Production branch `main`.
3. Settings → Variables and Secrets: `RESEND_API_KEY` (secret), `APPLY_FROM_EMAIL`, при желании `APPLY_TO_EMAIL`. Затем Retry deployment.
4. Custom domains → `www.teachthepassion.com` и `teachthepassion.com`. Проще всего перенести DNS домена в Cloudflare (бесплатно).

Каждый пуш в `main` пересобирает сайт примерно за минуту.

## Переменные окружения

| Переменная | Значение |
|---|---|
| `RESEND_API_KEY` | ключ из resend.com |
| `APPLY_TO_EMAIL` | куда приходят заявки (по умолчанию teachthepassion@gmail.com) |
| `APPLY_FROM_EMAIL` | отправитель, например `Teach the Passion <hello@teachthepassion.com>`. Домен нужно подтвердить в Resend |
| `APPLY_BCC_EMAIL` | необязательно: скрытая копия всех писем сайта (заявка Насте и подтверждение танцовщице), можно несколько через запятую |

## Админка (`/admin`)

Настя может менять даты потока, цены, контакты, **все фото на сайте** (первый экран, лента, карточки курса, воркшопы, студии, «обо мне»), воркшопы и отзывы. Новые фото загружаются прямо в админке. Каждое сохранение = коммит в GitHub, Cloudflare пересобирает сайт.

Вход: «Sign in with token» с fine-grained GitHub token (Contents: read/write только к этому репозиторию), или кнопка «Sign in with GitHub» через [sveltia-cms-auth](https://github.com/sveltia/sveltia-cms-auth) на Cloudflare Workers (бесплатно).

## Заявки (админка → Applications)

Каждая заявка с сайта (курс, воркшоп, студия) сохраняется строкой в Google Таблицу, а Настя смотрит и ведёт их в админке, раздел **Applications** вверху: список с фильтрами и поиском, места в ближайшем потоке, график по неделям, статусы New → In touch → Paid → Closed и заметки. Статус и заметки записываются обратно в таблицу. Письма приходят как раньше: если таблица недоступна, заявка всё равно уходит на почту.

Путь заявки: форма → экран «Thank you» с оплатой картой (для курса) → два письма (Насте и танцовщице, с тем же номером TTP-XXXX и ссылкой на оплату) → строка в таблице со статусом New → Настя ведёт её в админке (письмо, «Copy payment link», статус, заметки, удаление) → после оплаты Stripe сам ставит статус Paid и пишет сумму в заметки → танцовщица попадает на /paid.

Локально (`npm run dev`) всё работает как на сайте, с ключами из `.dev.vars` (он не попадает в git): форма пишет в ту же таблицу и отправляет настоящие письма, админка показывает настоящие заявки. Локальные заявки помечены: `[Test]` в теме писем и «Test from the local site» в заметках. Чтобы уведомления о тестовых заявках шли не Насте, а тебе, добавь в `.dev.vars` строку `DEV_TO_EMAIL=твой@email` (скрытая копия тогда тоже не отправляется). Без Google-ключей админка показывает демо-заявки.

Подключение (один раз, ~10 минут):
1. Создать Google Таблицу, лист назвать `Applications` (заголовки сайт допишет сам). Колонки не переставлять.
2. [console.cloud.google.com](https://console.cloud.google.com) → новый проект → APIs & Services → Library → включить **Google Sheets API**.
3. IAM & Admin → Service Accounts → Create service account (роль не нужна) → Keys → Add key → JSON. Скачается файл с ключом.
4. В таблице «Поделиться» → email сервисного аккаунта (`…@….iam.gserviceaccount.com`) → **Редактор**.
5. Cloudflare → Workers → `teach-the-passion` → Settings → Variables and Secrets:
   - `ADMIN_PASSWORD` (secret): пароль для страницы заявок;
   - `GOOGLE_SHEET_ID`: id из ссылки на таблицу (`docs.google.com/spreadsheets/d/<id>/edit`);
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL`: `client_email` из JSON;
   - `GOOGLE_PRIVATE_KEY` (secret): `private_key` из JSON целиком, вместе с `-----BEGIN PRIVATE KEY-----`.
6. Локально: те же значения в `.dev.vars`, `GOOGLE_PRIVATE_KEY` в двойных кавычках одной строкой с `\n`, как в JSON. Туда же `APPLY_FROM_EMAIL` как в Cloudflare: без него Resend доставляет письма только на адрес владельца аккаунта Resend.
7. Оплата сама ставит Paid: Stripe → Developers → Webhooks → Add endpoint `https://teachthepassion.com/api/stripe`, события `checkout.session.completed` и `checkout.session.async_payment_succeeded`. Signing secret (`whsec_…`) → Cloudflare, переменная `STRIPE_WEBHOOK_SECRET` (secret). В каждой Payment Link: After payment → redirect на `https://teachthepassion.com/paid`.
8. Отправить тестовую заявку и открыть админку → Applications.

## Google

После запуска: добавить сайт в [Google Search Console](https://search.google.com/search-console), отправить `sitemap-index.xml`, создать бесплатный профиль Google Business (Амстердам). На странице уже есть разметка организации, курса, FAQ и воркшопов.

## Что проверить перед запуском

- Тексты Privacy и Terms: места с `[CHECK: ...]`.
- Шрифт Masvol: лицензия на использование на сайте.
- Early bird: дата окончания в админке.
