# CS 1.6 Поиск — Автономный мониторинг серверов

Полностью бесплатный и автономный поисковик серверов Counter-Strike 1.6 для **GitHub Pages** без собственного сервера.

## Структура проекта
- `src/` — фронтенд на React 19 + TypeScript + Vite + Tailwind CSS v4 (собирается командой `npm run build` в `dist/`).
- `scrape_servers.py` — мульти-источник парсер (`TSARVAR`, `GS4u`, `Monitoring-CS`, `GameMonitoring`, `Servera-CS16`) с белым списком из 7 стран (`RU`, `BY`, `KZ`, `UA`, `UZ`, `KG`, `TJ`), строгой дедупликацией по `IP:PORT`, проверкой по UDP (`python-a2s`), анти-фейк проверками и автоматическим тегированием `auto_tags`.
- `.github/workflows/update_servers.yml` — GitHub Actions workflow (`cron: '*/5 * * * *'` и `workflow_dispatch`), обновляющий `servers.json` в ветке `main`.
- `.github/workflows/deploy.yml` — GitHub Actions workflow сборки Vite-приложения и деплоя на GitHub Pages.
- `servers.json` — дедуплицированная база серверов (компактный JSON).
- `MasterServers.vdf` — шаблон чистого поиска для клиента CS 1.6 (копируется в `dist/` при деплое).

---

## 1. Настройка GitHub Actions и GitHub Pages

1. **Выдайте права для GitHub Actions:**
   - Откройте `Settings` → `Actions` → `General`.
   - В разделе **Workflow permissions** выберите **Read and write permissions** и нажмите **Save**.
2. **Включите GitHub Pages:**
   - Откройте `Settings` → `Pages`.
   - В разделе **Build and deployment** выберите `Source: GitHub Actions` и нажмите **Save**.
3. **Первый запуск обновления:**
   - Откройте вкладку `Actions` → `Update CS 1.6 Servers` → нажмите **Run workflow**.

---

