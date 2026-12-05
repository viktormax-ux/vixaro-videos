# vixaro-videos

Временно хранилище за видеа на Vixaro (Reels, TikTok, Shorts, YouTube). Файловете се махат след публикуване.

## Готови видеа (`out/`)

| файл | формат | дълж. | какво показва |
|---|---|---|---|
| `01-teaser-10-kruga.mp4` | 9:16 | 15 с | Кинетична типография. 10-те кръга от корицата като главен герой, камера, която се отдалечава и разкрива книгата |
| `02-obiasnenie-s-glas.mp4` | 9:16 | 41,6 с | Български глас (ElevenLabs), субтитри дума по дума, 3D книга, която се отваря, Excel тракер |
| `03-shablonat-v-deistvie.mp4` | 9:16 | 18 с | Пресъздаден чат в телефон: шаблон → попълване → изпращане → отговори → 10 от 10 |
| `04-30-dnevnia-plan-16x9.mp4` | 16:9 | 16,5 с | Графика, която „следва“ 30-те дни и се сгъва в цял месец. За YouTube, Facebook или сайт |
| `05-kolko-struva.mp4` | 9:16 | 14 с | По 14-дневния план: „Колко струва?“ Грешният отговор (само число → тишина) срещу въпрос, който отваря разговор. Призив: КЛИЕНТИ |
| `3-shablona-KLIENTI.pdf` | A4, 7 стр. | | Безплатният подарък: 3 шаблона от Глава 6 + 4-те правила + лист за 5 съобщения. Източник: `lead-magnet/index.html` |
| `06-how-much-is-it-EN.mp4` | 9:16 | 16,3 с | Английската версия на видео 5. Глас: ElevenLabs Donovan (eleven_v4), картината следва времената на думите. Призив: CLIENTS |
| `3-templates-CLIENTS-EN.pdf` | A4, 7 стр. | | Английският PDF. Източник: `lead-magnet/index-en.html` |

## Как работи

Всичко е собствен код, без външни шаблони и без лицензирана музика.

- `lib/engine.js`: криви, пружини и камера. Всяка стойност е функция на времето `t`, затова всеки кадър е повторим.
- `lib/cover.js` + `lib/brand.css`: корицата, пресъздадена в HTML по оригинала (разлика 1–2 px). Цветове, Montserrat и Lora с българските форми на буквите.
- `lib/render.js`: Chromium снима всеки кадър (4 подкадъра за размазване при движение), а ffmpeg го сглобява в H.264.
- `lib/audio.py`: синтезирана музика и звукови ефекти (kick, пад, маримба, whoosh…), микс и нормализация до -14 LUFS.
- `films/NN-*/timeline.js`: всички времена на едно място. Картината и звукът четат едни и същи числа.

## Промяна и нов рендер

```bash
# контролни кадри (бързо)
node lib/render.js films/01-teaser/comp.html --stills 1,5,9,12 --out stills.png
# звук
python3 films/01-teaser/score.py
# видео (9:16)
node lib/render.js films/01-teaser/comp.html out/01.mp4 --audio films/01-teaser/mix.wav
# видео (16:9)
node lib/render.js films/04-tracker/comp.html out/04.mp4 --w 1920 --h 1080 --audio films/04-tracker/mix.wav
```

Текстовете са в `comp.html` на всяко видео, а времената са в `timeline.js`.
Преглед в браузър: отвори `comp.html?play` (върти се на живо) или `comp.html?t=5.2` (стои на 5,2 с).

Изисквания: node с playwright (Chromium), python3 с numpy и scipy, ffmpeg.
Шрифтове: Montserrat и Lora (SIL Open Font License, `assets/fonts/OFL.txt`).
Гласът във видео 2 е от ElevenLabs. На безплатния план ElevenLabs изисква посочване на източника и не разрешава комерсиална употреба. За реклама е нужен поне планът Starter.
