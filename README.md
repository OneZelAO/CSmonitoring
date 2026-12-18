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

## 2. Подключение временных отзывов (48 часов) через Firebase Firestore

Сайт полностью работает и без базы данных (кнопки отзывов покажут подсказку). Чтобы включить временные отзывы без регистрации:

1. Создайте бесплатный проект в [Firebase Console](https://console.firebase.google.com/) (тариф Spark) и включите **Firestore Database**.
2. Откройте **Project settings** и скопируйте **Project ID**.
3. В файле `index.html` найдите блок `FIREBASE_CONFIG` в начале `<script>` и вставьте ваш `projectId`:
   ```js
   const FIREBASE_CONFIG = {
     projectId: "ваш-project-id",
     collection: "server_reviews"
   };
   ```
4. *(Рекомендуется)* В **Firestore → TTL policies** создайте политику автоудаления для коллекции `server_reviews` по полю `expireAt`.
5. В **Firestore → Rules** задайте правила валидации (чтобы нельзя было записывать длинный спам или невалидные поля):
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /server_reviews/{docId} {
         allow read: if true;
         allow create: if request.resource.data.keys().hasAll(['serverId', 'nick', 'vote', 'text', 'createdAt', 'expireAt'])
           && request.resource.data.nick is string && request.resource.data.nick.size() <= 20
           && request.resource.data.text is string && request.resource.data.text.size() > 0 && request.resource.data.text.size() <= 120
           && request.resource.data.vote in [1, -1];
       }
     }
   }
   ```
