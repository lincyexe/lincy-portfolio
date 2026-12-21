# lincy — portfolio

Portfolio of **lincy**, first-year student in the Grande École Programme at Epitech Mulhouse, looking for a programming internship from July to December 2027.

**Live:** https://lincy-portfolio.pages.dev

A short, black & white one-page site with a bit of macOS DNA: a Dock for navigation, Terminal and Preview (résumé) opening as real floating windows, and a Photos app with a full-screen viewer.

## Stack

- Vanilla HTML, CSS and JavaScript (ES modules). No framework, no build step, no external requests.
- Strict Content Security Policy (`site/_headers`): no inline scripts or styles.
- French / English, light and dark themes, keyboard accessible, respects `prefers-reduced-motion`.
- Hosted on Cloudflare Pages.

## Structure

```
site/            the website (deployed as is)
  index.html
  css/           tokens, base, page and one file per component
  js/            main.js, page.js, content.js (all copy, FR/EN), core/ helpers, sections/ components
  assets/        fonts, images, résumé PDFs
cv/              résumé generator (FR / EN / DE) → site/assets/cv/*.pdf
```

## Run locally

```sh
cd site
python3 -m http.server 8080
# open http://127.0.0.1:8080
```

## Résumé

```sh
node cv/build.mjs
```

Builds the public PDFs from `cv/data/*.json` and checks that each one fits on a single A4 page.

## Deploy

```sh
npx wrangler pages deploy site --project-name lincy-portfolio --branch main
```

## Credits

The app icons in `site/assets/icons/` belong to Apple Inc. They are used here only as a visual nod to macOS. The fonts are Geist and Geist Mono by Vercel on the site, and Inter in the résumé (all under the SIL Open Font License).
