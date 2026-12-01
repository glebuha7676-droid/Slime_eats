# Слайм: Копай глубже

Мобильная HTML5-аркада о слайме, который съедает блюдо, осваивает мутацию и спускается через разрушаемые породы к ядру планеты.

- [Играть](https://glebuha7676-droid.github.io/Slime_eats/)
- [Паспорт проекта и маршрут для нового чата](docs/project-passport.md)
- [Как выглядит интерфейс игры](docs/ui-style-guide.md)

Для локальной игры запустите `python tools/serve_preview.py` из корня и откройте [предпросмотр](http://127.0.0.1:8766/). Сохранение зависит от адреса и профиля браузера.

```text
node tools/check_project.cjs
python tools/build_yandex_release.py
node tools/check_project.cjs release
```

Сборка создаёт `dist/yandex/` и ZIP. Публикация GitHub Pages настроена через `.github/workflows/pages.yml`.
