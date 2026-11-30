# Rippa factory tour for ekskavator-sochi.ru

krpano 1.24 tour with 24 scenes in two parts: showroom (11) and production (13). GitHub Pages serves this folder as is at https://tour.ekskavator-sochi.ru/. The landing embeds it in an iframe.

```sh
python3 -m http.server 8791 --bind 127.0.0.1    # http://127.0.0.1:8791/?lang=ru
npm test                                        # scenes, links, texts, colours, tiles
```

URL parameters: `lang=ru|en|zh` (default `ru`), `startscene=<scene name>`.

| What | Where |
|---|---|
| Contact button (hidden while empty) | `tour.xml`, `<distributor contact_url="">` |
| Parts and their first scenes | `tour.xml`, `<part>`; each scene has `part="..."` |
| Texts, scene titles, photo captions | `i18n.xml` |
| Photo popups | `photos/<name>.jpg`, `<hotspot style="photo_spot" photo="<name>">` |
| Colours, part switch, hotspot style | `skin/rippa.xml`, `skin/hs_nav.svg` |

`tour.js` is the licensed viewer. It runs only on `tour.ekskavator-sochi.ru`, `artdataviz.github.io` and localhost. Never commit an unlocked one: this repo is public. To allow another host, add a `-domain`:

```sh
/Applications/krpano-1.24/krpanotools protect -o=tour.js -domain=tour.ekskavator-sochi.ru -domain=artdataviz.github.io
```

Do not add `-noee`: it would block the landing's iframe.
