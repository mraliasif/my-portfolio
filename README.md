# Muhammad Ali Raza — Portfolio

Single-page portfolio plus a static CFA Level I study companion.

## Stack

- Vite + React 19 + TypeScript
- Tailwind CSS v4 (theme tokens live in `src/index.css`)
- Framer Motion for scroll reveals
- Lucide icons

## Where things live

- `src/data/content.ts` — every piece of copy, link and number on the page
- `src/components/` — one file per section (Nav, Hero, Stats, About, Projects, Experience, Skills, Contact)
- `public/cfa/` — the CFA companion (static HTML); `public/cfa/theme.css` skins it to match the portfolio
- `public/resume.pdf` — the résumé the download buttons serve

## Commands

```
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check, then build to dist/
```
