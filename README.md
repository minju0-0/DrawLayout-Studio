# DrawLayout Studio

**Deterministic AST + Yoga Layout wireframe-to-code compiler (no LLM required)**

Edit a layout on a canvas, inspect its typed tree and export UI source for React, Vue, Flutter or the web. The browser compiles every change locally. You can try all five targets without an account, database or API key.

[Try the local sandbox](http://localhost:3000/sandbox) · [How the compiler works](docs/architecture.md) · [Validation workflow](.github/workflows/compiler-validation.yml)

![The DrawLayout sandbox shows a live HTML preview, React source, and the selected headline’s AST.](docs/sandbox.png)

## Run locally

Use Node.js 24 and npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open [localhost:3000/sandbox](http://localhost:3000/sandbox). Choose **SaaS Landing Hero**, edit **Text content**, and switch to **Diff** to see which generated files changed. Choose another export target and download the ZIP. **AST JSON** saves the editable source document.

Each template has a separate browser draft. Reset replaces only the selected draft. Private browsing or clearing site data can remove local work, so export important documents.

## What the compiler produces

The same validated document and target produce the same files for a given compiler version. Template creation assigns new node IDs, which also affect generated filenames. Yoga resolves the canvas geometry. The source generators use the document’s layout rules to express those relationships in each framework.

| Target | Entry file | Automated checks |
| --- | --- | --- |
| React + Tailwind | `components/generated/Layout.tsx` | Strict TypeScript |
| React + CSS Modules | `components/generated/Layout.tsx` | Strict TypeScript with CSS module declarations |
| Vue 3 SFC | `components/generated/Layout.vue` | Real `vue-tsc` type checking |
| Flutter | `lib/widgets/generated/layout.dart` | Structural pre-check and separate Flutter SDK analysis |
| HTML/CSS | `index.html` | Balanced tags, document structure and stylesheet path |

Seven fixed fixtures and four starter templates exercise all five targets, for **55 combinations**. The fixed fixtures have **35 golden snapshots** covering filenames, contents, entry files and node mappings. Browser tests open the editor without credentials, verify persistence and inspect all five ZIPs.

The preview runs the HTML/CSS output of the same tree. It does not execute React, Vue or Dart. Framework ZIPs contain UI files for an existing project. Bring your own build system, assets, application logic and Tailwind setup as applicable. The HTML archive includes its stylesheet alongside the entry file.

## Verify changes

```sh
npm run lint
npm run typecheck
npm test
npm run validate:compiler
npm run build
npx playwright install chromium --only-shell
npm run test:e2e
```

Run browser tests after a keyless production build. They start a local server on port 3147. With a stable Flutter SDK on PATH, also run `npm run validate:flutter`. The SDK job analyzes all 11 generated examples. Errors and warnings fail the check. Flutter 3.50.4 reports informational deprecations for the SDK Material import. See [validation details](docs/architecture.md#validation).

## Deploy

For the public sandbox, deploy this repository as a Next.js app using Node.js 24, `npm ci` and `npm run build`. Use `npm start` on a Node host. No environment variables are needed. Verify `/`, `/sandbox` and `/api/health` in a private browser window. The health endpoint checks process availability only.

For the optional cloud studio, copy [the environment example](.env.local.example) to `.env.local` for development. Set the corresponding variables on the host before building.

| Service | Configuration |
| --- | --- |
| Clerk | Set both Clerk keys and the sign-in, sign-up and redirect URLs from the example. Configure the deployed origin in Clerk. |
| PostgreSQL | Set `DATABASE_URL`. Review [the schema](db/schema.ts) and apply it with `npm run db:push` to a fresh database. Review migrations before changing an existing database. |
| Gemini | Optional for authenticated compilation. Set `GEMINI_API_KEY` and optionally `GEMINI_MODEL`. This sends the document to the provider. Omit the key for deterministic compilation only. |

Test login, create, autosave, reload and deletion with two isolated accounts before enabling cloud traffic. The server cache and burst guard are per instance. Review [the deployment boundaries](docs/architecture.md#deployment-boundaries) before enabling paid model access.

## Stack

Next.js 16, React 19, TypeScript, Konva, Zustand, Immer, Yoga Layout, Zod, Drizzle ORM and PostgreSQL. Tests use Vitest, Playwright, TypeScript, Vue tooling and Flutter.

[MIT](LICENSE) © 2026 minju0-0
