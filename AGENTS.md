# AGENTS.md

Personal site for Santiago Morera (`mulberry-dev.com`). Next.js 16 App Router, React 19, TypeScript (strict), Sass. Node `24.x`. Path alias: `@/*` → `src/*`.

## Agent chat

- Responde **siempre en español** en el chat del agente (mensajes al usuario). No aplica al copy del sitio ni a los comentarios de código: esos siguen las reglas de i18n y de código del repo.

## Commands

```bash
npm run dev     # local server
npm run build   # production build (required before every push to main)
npm run lint    # eslint (core-web-vitals)
npm test        # vitest unit suite
```

## Deploy / CI (do not skip)

GitHub Actions and Vercel both run `next build`. A green local `dev` server is **not** enough.

Before every push to `main` (or any PR that deploys):

1. Run `npm run build` and fix every error. Next typechecks the app; failures here fail CI and Vercel. GitHub Actions runs this as `npm ci` then `npm run build --if-present` in job `build (24.x)` (`.github/workflows/node.js.yml`). `npm ci` can pass while that build step exits 1. The Actions summary only shows "Process completed with exit code 1" — that line means the production build failed. Open the failed step log if you can; otherwise reproduce it with a local `npm run build`. Do not push again until that command is green.
2. Check the same workflow for the Node 20 actions warning before pushing. `actions/checkout@v4` and `actions/setup-node@v4` still target Node.js 20. Runners no longer ship Node 20 (removed 23 September 2026) and force those actions onto Node 24, which annotates every run: "Node.js 20 is deprecated. The following actions target Node.js 20 but are being forced to run on Node.js 24: actions/checkout@v4, actions/setup-node@v4." That warning does not by itself fail the job, but it must be gone before a push to `main`. Use a Node 24 major of both actions (`@v5` or newer). Keep the app on Node `24.x` via `node-version` in the matrix; this check is the actions' runtime, not `engines.node`.
3. Run `npm test` when you touch logic under `src/lib`, `src/test`, hooks, or API routes.
4. Keep Vitest-only files out of the Next typecheck graph: `tsconfig.json` must exclude `**/*.test.ts(x)`, `src/test`, and `vitest.config.mts`. Do **not** put production code inside `src/test/`.
5. Polyfills in `src/test/setup.ts` must stay type-safe if that file is ever included again (avoid `private` fields pushed into public record arrays).
6. Do not invent a second sticky/held scroll for section heroes. Reuse `HeldHeroScene` + `_held-hero.scss` (Home and Services already share it). Forking Services scroll CSS caused Safari mobile bounce.
7. Mid-page held scenes (Services) are more sensitive than Home (top of page). Keep sticky height on **`svh` only** (never `dvh`), measure scroll in document space inside `ScrollScene`, and do not put heavy siblings inside the sticky track. Scope scene queries to `#services .held-hero-scene` so Home is never matched by mistake.

If CI or Vercel fails after a push, fix the build locally with `npm run build`, then push again — do not “retry” a broken commit.

## Architecture (do not fight this)

Section routes (`/`, `/skills`, `/portfolio`, `/process`, `/about`, `/certifications`, `/contact`) are **URL + metadata only**. Their `page.tsx` files return `null`. The real UI is a single-page experience:

- `SiteShell` hides `children` on section routes and mounts `SiteExperience`.
- `SiteExperience` renders `HomeSection` plus lazy sections and scrolls to the active one via `src/lib/sectionNav.ts`.
- Project detail (`/portfolio/[id]`) is a real page that renders `ProjectDetails`.

English is the default locale (no prefix). Spanish lives under `/es` (see `src/lib/locale.ts`). Every section and project page exists twice: `src/app/...` and `src/app/es/...`. `src/proxy.ts` only sets `x-locale` (Next.js 16 proxy; do not add `middleware.ts` back). The selected locale is stored in `localStorage` (`mulberry-locale`) and restored on every visit by `LOCALE_BOOTSTRAP_SCRIPT` in `src/app/layout.tsx`. `LanguageSwitch` writes the preference when the user toggles language.

When adding a section or route, update **both** locale trees, `src/data/navegation.ts` (`sections` for scroll/SEO, `links` for primary nav), `src/i18n/types.ts`, `src/i18n/en.ts`, `src/i18n/es.ts`, `src/lib/sectionNav.ts`, `SiteExperience`, and `src/app/sitemap.ts`. `/certifications` stays a section URL but is not in primary nav.

When asked to correct, change, or fix copy, labels, or UI text, apply the same change in **both** locales (`src/i18n/en.ts` and `src/i18n/es.ts`). Never leave one language stale.

## Where content lives

| Kind | Put it here |
| --- | --- |
| User-facing copy (both locales) | `src/i18n/en.ts` and `src/i18n/es.ts` — keep `Messages` in `src/i18n/types.ts` in sync |
| Site constants, URLs, SEO identity | `src/data/site.ts` |
| Nav links | `src/data/navegation.ts` (paths only; labels come from i18n) |
| Projects, skills, certs, about facts | `src/data/*.ts` |
| Project body copy (teaser/description/highlights) | `messages.projects[id]` in both dictionaries |

Do not hardcode UI strings in components. Use `useI18n()` (`t`, `href`, `locale`) on the client, or `getMessages(locale)` on the server. Build links with `href("/path")` / `localizePath`, never `/es/...` by hand. Copy/UI fixes must land in both dictionaries in the same change.

Metadata: `sectionPageMetadata(path, locale)` and `projectPageMetadata(id, locale)` in `src/lib/sectionMeta.ts`.

## UI and styles

- Functional client components. Reuse `src/components/ui/*` and terminal/build chrome before inventing new primitives.
- Held scroll heroes: `HeldHeroScene` (`src/components/ui/HeldHeroScene.tsx`) + `src/styles/scss/components/_held-hero.scss`. Home and Services must share this path; content classes stay section-specific.
- Styling is Sass only (no Tailwind, no CSS-in-JS). Tokens live in `src/styles/scss/tokens/`.
- `styles.scss` is first-paint chrome only. Section CSS goes in `src/styles/scss/sections/` or `components/_*.scss` and is imported from the section that needs it.
- Prefer existing class names and tokens (`_colors`, `_spacing`, `_breakpoints`, `_typography`).
- Images: WebP/AVIF under `public/images/`. Next `Image` + the remote hosts already allowlisted in `next.config.js`.

## SEO and i18n checklist

- `dynamic = "force-static"` on section pages.
- Canonical + `alternates.languages` (`en`, `es`, `x-default`) via the metadata helpers.
- New public URLs must appear in `sitemap.ts` for **both** locales.
- JSON-LD helpers are in `src/lib/jsonLd.ts`.

## Guardrails

- Do not turn section `page.tsx` files into full page layouts. That breaks the shared `SiteExperience` and scroll/focus behavior.
- Do not add a locale except by extending `LOCALES` and duplicating the `/es` route pattern.
- Do not commit secrets or change `GOOGLE_SITE_VERIFICATION` / analytics IDs unless asked.
- Do not ship to `main` without a passing `npm run build`.
- After UI, layout, routing, or copy changes, verify in the browser: both locales, the section you touched, and at least one neighboring section plus a project detail page.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
