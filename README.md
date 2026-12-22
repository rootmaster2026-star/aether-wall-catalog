# Aether Wall — Облачный каталог живых обоев

Этот репозиторий автоматически синхронизируется с приложением **Aether Wall v3.0** на Samsung Galaxy S25 Ultra без переустановки APK.

## Первая публикация на GitHub (один раз)
1. Создай публичный репозиторий `aether-wall-catalog` на GitHub под аккаунтом `rootmaster2026-star`.
2. Выполни в этой папке:
```bash
git init
git add .
git commit -m "Initial Aether Wall cloud catalog (3 scenes)"
git branch -M main
git remote add origin https://github.com/rootmaster2026-star/aether-wall-catalog.git
git push -u origin main
```
3. В приложении **Aether Wall** открой вкладку **«Облако»** и нажми **«Обновить каталог»** — сразу появятся 3 новые сцены (**Кибер-трасса**, **Буря и маяк**, **Цифровой дождь**).

## Как добавлять новые обои в будущем
1. Добавь папку `scenes/<id>/shader.frag` (и при желании картинку `bg.jpg` или видео `loop.mp4`).
2. Пропиши новую сцену (или увеличь `version` у существующей) в `catalog.json`.
3. Сделай `git push` — и на телефоне просто нажми **«Обновить каталог»**!
