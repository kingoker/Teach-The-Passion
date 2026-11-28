# Teach the Passion: сайт

Сайт [teachthepassion.com](https://www.teachthepassion.com): обучение инструкторов heels pole в Амстердаме.

**Стек:** Astro 7, Tailwind CSS 4, Three.js (3D-сцена в hero), GSAP + Lenis (анимации на скролле), Vercel (хостинг и функция формы), Resend (письма), Sveltia CMS (админка на `/admin`).

## Запуск

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # сборка в .vercel/output
npm run check    # проверка типов
```

## Структура

| Путь | Что там |
|---|---|
| `src/pages/` | Страницы: главная, `/intensive`, `/workshops`, `/studios`, `/about`, `/faq`, `/apply`, `/privacy`, `/terms` |
| `src/pages/api/apply.ts` | Приём формы (серверная функция Vercel): письмо Насте и подтверждение ученице |
| `src/data/site.json` | Даты потока, цены, места, контакты. **Редактируется через админку** |
| `src/data/course.ts`, `faq.ts` | Модули, шаги, что входит, FAQ |
| `src/content/workshops/` | Воркшопы, по одному `.md` на каждый. Прошедшие сами уходят в «Past workshops» |
| `src/content/reviews/` | Отзывы. Блок отзывов появляется на сайте, как только есть хотя бы один с `published: true` |
| `src/scripts/pole-scene.ts` | 3D-пилон с атласной лентой (Three.js, грузится лениво) |
| `src/scripts/motion.ts` | Плавный скролл, появление блоков, горизонтальная лента модулей, таймер |
| `public/admin/` | Sveltia CMS |
| `src/assets/photos/` | **Временные** фото с Unsplash, заменить на фото Насти с теми же именами файлов |

## Переменные окружения (Vercel → Settings → Environment Variables)

| Переменная | Значение |
|---|---|
| `RESEND_API_KEY` | ключ из resend.com |
| `APPLY_TO_EMAIL` | куда приходят заявки (по умолчанию teachthepassion@gmail.com) |
| `APPLY_FROM_EMAIL` | отправитель, например `Teach the Passion <hello@teachthepassion.com>`. Домен нужно подтвердить в Resend (DNS-записи) |

Без `RESEND_API_KEY` форма показывает сообщение «напишите на почту» и ничего не теряет молча.

## Админка (`/admin`)

Настя может менять даты потока, цены, количество мест, воркшопы и отзывы. Каждое сохранение = коммит в GitHub, Vercel пересобирает сайт примерно за минуту.

Вход:
- **Сразу:** «Sign in with token» с fine-grained GitHub token (доступ Contents: read/write только к этому репозиторию).
- **Удобнее:** кнопка «Sign in with GitHub». Нужен маленький OAuth-помощник, например [sveltia-cms-auth](https://github.com/sveltia/sveltia-cms-auth) на Cloudflare Workers (бесплатно). Его адрес прописать в `public/admin/config.yml` → `backend.base_url`.

Чтобы прошедшие воркшопы и таймер не устаревали без коммитов, можно добавить в Vercel ежедневный Deploy Hook.

## Перенос с Wix

- `vercel.json` перенаправляет старые адреса: `/blank` → `/workshops`, платёжные ссылки Wix → `/intensive#pricing`.
- Домен: подключить в Vercel (Project → Domains), затем либо перенести регистрацию домена из Wix, либо сменить DNS у Wix на записи Vercel.

## Что проверить перед запуском

- Тексты Privacy и Terms: места с `[CHECK: ...]` (KvK, правила возврата, платёжный провайдер).
- Шрифт Masvol: лицензия на использование на сайте (файл `public/fonts/masvol-thin.woff2`).
- Фото: заменить плейсхолдеры в `src/assets/photos/`.
- Отзывы: перенести текстом из скриншотов старого сайта (с согласия учениц).
- Early bird: дата окончания в админке.
