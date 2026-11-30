# Rippa factory tour for ekskavator-sochi.ru

krpano 1.24 tour with 29 scenes in three parts: showroom (10), production (13) and models (6). GitHub Pages serves this folder as is at https://tour.ekskavator-sochi.ru/. The landing embeds it in an iframe.

Each model also has a separate tour for its landing page: `/r10/`, `/r13/`, `/r15/`, `/r18/`, `/r22/`, `/r32/`. They share the viewer, skin, texts and tiles with the main tour.

```sh
python3 -m http.server 8791 --bind 127.0.0.1    # http://127.0.0.1:8791/?lang=ru
npm test                                        # scenes, links, texts, colours, tiles
```

URL parameters: `lang=ru|en|zh` (default `ru`), `startscene=<scene name>` (main tour only).

| What | Where |
|---|---|
| Contact button (hidden while empty) | `tour.xml`, `<distributor contact_url="">`; its text is `contact` in `i18n.xml` |
| Parts and their first scenes | `tour.xml`, `<part>`; each scene has `part="..."` |
| Texts, scene titles, photo captions | `i18n.xml` |
| Model scenes, their landing pages and photo points | `models.xml`; photos in `photos/<scene>_<photo>.jpg` |
| What a separate model tour hides | `solo.xml` |
| Colours, part switch, hotspot style | `skin/rippa.xml`, `skin/hs_nav.svg` |

`tour.js` is the licensed viewer. It runs only on `tour.ekskavator-sochi.ru`, `artdataviz.github.io` and localhost. Never commit an unlocked one: this repo is public. To allow another host, add a `-domain`:

```sh
/Applications/krpano-1.24/krpanotools protect -o=tour.js -domain=tour.ekskavator-sochi.ru -domain=artdataviz.github.io
```

Do not add `-noee`: it would block the landing's iframe.
