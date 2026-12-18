# CS 1.6 Monitor — Автономный поиск и мониторинг серверов

Полностью бесплатный, автономный сайт-поисковик и мониторинг серверов Counter-Strike 1.6 для хостинга на **GitHub Pages** без собственного бэкенда.

- **Сбор данных:** `scrape_gt.py` каждые 15 минут парсит живые серверы с GameTracker и сохраняет их в `servers.json`.
- **Фронтенд:** самодостаточный `index.html` (HTML + CSS + JS в одном файле) в стиле **Dark Lime Bento**, адаптированный под десктоп и узкое окно **Steam Overlay (800×600)**.
- **Умный поиск:** поиск по названию (с нормализацией кириллицы/латиницы), карте, IP и автоматически извлечённым тегам (`auto_tags`) с плавной **FLIP-анимацией** всплытия совпадений.

---

## Быстрое развёртывание на GitHub Pages

1. **Создайте репозиторий на GitHub** и загрузите в ветку `main` все файлы проекта (`index.html`, `scrape_gt.py`, `servers.json`, `MasterServers.vdf`, `README.md`, `.github/workflows/update_servers.yml`).
2. **Выдайте права для GitHub Actions** (чтобы бот мог коммитить обновлённый `servers.json`):
   - Откройте `Settings` → `Actions` → `General`.
   - Прокрутите до раздела **Workflow permissions**.
   - Выберите **Read and write permissions** и нажмите **Save**.
3. **Включите GitHub Pages**:
   - Откройте `Settings` → `Pages`.
   - В разделе **Build and deployment** выберите `Source: Deploy from a branch`.
   - Укажите `Branch: main` и папку `/ (root)`, затем нажмите **Save**.
4. **Первый запуск обновления базы**:
   - Перейдите во вкладку `Actions` → `Update CS 1.6 Servers`.
   - Нажмите `Run workflow` (при желании можно указать фильтр стран, например `RU,UA,KZ` или `EU`, и количество страниц).
   - Через ~30 секунд в ветке `main` обновится `servers.json`, а сайт станет доступен по адресу `https://<ваш-логин>.github.io/<имя-репозитория>/`.

---

## Локальный запуск парсера

```bash
pip install requests beautifulsoup4
python scrape_gt.py --pages 4 --countries RU,UA,KZ
```

Параметры (можно передавать через CLI-флаги или переменные окружения `GT_PAGES`, `GT_COUNTRIES`, `GT_OUTPUT`):
- `--pages` — количество страниц поиска GameTracker (по 50 серверов на страницу, по умолчанию `4`).
- `--countries` — фильтр стран через запятую (`RU,UA,KZ`, `EU` или пусто для всего мира).
- `--output` — путь к выходному файлу (по умолчанию `servers.json`).

При ошибке сети, пустом ответе или капче скрипт сохраняет существующий `servers.json` без перезаписи.
