# CS 1.6 Поиск — Автономный мониторинг серверов

Полностью бесплатный и автономный поисковик серверов Counter-Strike 1.6 для **GitHub Pages** без собственного сервера.

## Структура проекта
- `scrape_servers.py` — мульти-источник парсер (`GameTracker`, `TSARVAR`, `GS4u`, `Monitoring-CS`) с белым списком из 7 стран (`RU`, `BY`, `KZ`, `UA`, `UZ`, `KG`, `TJ`), строгой дедупликацией по `IP:PORT`, опциональной проверкой по UDP (`python-a2s`) и автоматическим тегированием `auto_tags`.
- `.github/workflows/update_servers.yml` — GitHub Actions workflow (`cron: '*/15 * * * *'` и `workflow_dispatch`), обновляющий `servers.json` в ветке `main`.
- `servers.json` — дедуплицированная база серверов.
- `index.html` — самодостаточный фронтенд (Dark Lime Bento, стартовый экран в стиле Яндекс/Google, FLIP-анимация, адаптация под Steam Overlay `800×600`, временные отзывы на 48 часов).
- `MasterServers.vdf` — шаблон чистого поиска для клиента CS 1.6.

---

## 1. Настройка GitHub Actions и GitHub Pages

1. **Выдайте права для GitHub Actions:**
   - Откройте `Settings` → `Actions` → `General`.
   - В разделе **Workflow permissions** выберите **Read and write permissions** и нажмите **Save**.
2. **Включите GitHub Pages:**
   - Откройте `Settings` → `Pages`.
   - В разделе **Build and deployment** выберите `Source: Deploy from a branch`, `Branch: main`, папка `/ (root)` и нажмите **Save**.
3. **Первый запуск обновления:**
   - Откройте вкладку `Actions` → `Update CS 1.6 Servers` → нажмите **Run workflow**.

---

