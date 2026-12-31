# DrawLayout architecture

A layout document is the source of truth. The canvas and the exporters consume it independently. Dragging a layer changes the document, while panning the canvas changes only the viewport.

```mermaid
flowchart TD
  A[Konva canvas, sketch or template] --> B[Zustand document and undo history]
  I[Imported JSON] --> V[Budget check and Zod validation]
  V --> B
  B --> D[LayoutASTDocument]
  D --> Y[Yoga layout and grid resolver]
  Y --> C[Canvas positions]
  D --> T[Deterministic dispatcher]
  T --> R[React Tailwind or CSS Modules]
  T --> U[Vue SFC]
  T --> F[Flutter]
  T --> H[HTML and CSS]
  H --> P[Isolated preview]
  R & U & F & H --> O[Entry file, source files and ranges]
  O --> Z[Code inspector, diff and ZIP]
  D --> J[AST JSON]
  D --> L[Authenticated compile route]
  L --> G[Optional Gemini generation]
  L -->|Missing key or provider failure| T
  G --> S[Parse structured output]
  S --> Z
  D --> Q[Authenticated layout API]
  Q --> DB[(PostgreSQL)]
  O -. fixtures and templates .-> M[Validation matrix]
```

## Design decisions

### Deterministic compilation

[The dispatcher](../lib/compiler/fallback.ts) keeps the original `compileASTWithFallback(document, target)` API. It calls one of five [target modules](../lib/compiler/targets). The historical name reflects the server fallback path. This is the primary compiler in the sandbox.

[Yoga](../lib/layout/resolver.ts) calculates flex layout for the canvas. A grid pass resolves cells, and freehand overlays use explicit geometry. Browser font metrics give automatic text layers a size. A width estimate is used outside DOM environments. The exporters read layout properties, component definitions, overrides and design tokens. They do not serialize a screenshot or require a prior Yoga pass.

Names use a short, stable suffix derived from a node ID. This preserves references across ordinary edits. The suffix is a naming aid, with no security role. Node line ranges link source files back to layers. The HTML target also emits node IDs for click selection.

The cloud route can request a separate Gemini generation. With a key configured it tries the model first, streams events over SSE and falls back on failure. Generated model output is parsed into files. It is outside the deterministic snapshot guarantee.

### Local and cloud editing

The [public sandbox](../components/sandbox/Sandbox.tsx) compiles the selected target and a parallel HTML preview in the browser. It compares changes with the original template, keeping the same IDs across reloads. Each draft is stored under a versioned localStorage key. A blocked browser store leaves editing and export available. There is no implicit cloud upload.

The [proxy](../proxy.ts) bypasses Clerk for the homepage, sandbox and health endpoint. The cloud route group owns the Clerk provider. Without credentials cloud APIs return 503 and cloud pages redirect to the sandbox. Configured installations enforce authentication before protected routes. Drizzle initializes lazily. Development storage can fall back to a local JSON file. Production database failures propagate instead of writing to an instance filesystem.

### Document compatibility

The supported schema is `1.0.0`. The reader can supply an empty registry when the v1 `components` field is absent. Missing references still fail structural validation. Unsupported versions are rejected. Introduce explicit transforms with fixture tests before admitting another schema version.

## Consuming the document

Download **AST JSON** in the sandbox. The file contains metadata, design tokens, component definitions and a root tree. A coding agent or an MCP tool can use the same parser as the app. This example runs inside the repository using `tsx`.

```ts
import { readFileSync } from 'node:fs';
import { parseLayoutASTDocumentOrThrow } from './lib/validations/ast';
import { compileASTWithFallback } from './lib/compiler/fallback';

const raw = JSON.parse(readFileSync('drawlayout.ast.json', 'utf8'));
const document = parseLayoutASTDocumentOrThrow(raw);
const output = compileASTWithFallback(document, 'vue-sfc');
console.log(output.entryFile, output.files.map(file => file.path));
```

A read-only integration can expose the parsed tree and the output list. Treat text and prompt directives as untrusted data. Validate paths before writing files, review generated code before running it and preserve IDs when producing an edited document. No MCP server is bundled.

## Deployment boundaries

- The compile endpoint reads at most 1 MiB of UTF-8 bytes, even without a reliable Content-Length. Larger requests return 413. AST validation limits stored nodes to 2,000, depth to 64 below the root, and expanded traversal to 10,000 nodes. Budget failures return 422 before hashing or model work.
- Each warm process allows 30 requests per authenticated user per minute. Expired counters are swept. The 200-entry cache expires entries after one hour. Keys separate users and model settings. Titles, descriptions and structurally relevant content participate in the digest. Autosave timestamps are omitted.
- Cold starts lose state. Parallel instances have independent budgets. For metered deployments, enforce shared spending limits at the provider or gateway and monitor actual usage. No hosted cache is required.
- The [preview](../components/inspector/PreviewIframe.tsx) uses an opaque-origin iframe with scripts for selection and error reporting. Messages are checked against the specific frame. A new tab wraps the document in another sandboxed iframe. The frame policy restricts remote resources, so external images may be absent in the preview. The app sets anti-framing, content-type, referrer and permissions headers. See [iframe sandbox behavior](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe) and [frame-ancestors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors).
- Exported code executes under the destination application's own policies. Validate generated forms, interactions, breakpoints and accessibility in that application. The preview sandbox does not travel with an exported ZIP.

## Validation

The [workflow](../.github/workflows/compiler-validation.yml) uses the lockfile, lint, strict type checks, tests, generated output validation, a production build and Chromium tests. A separate job runs Flutter analysis. The TypeScript 5.9.3 pin provides the compiler API needed by Vue tooling. The old combination of TypeScript 7.0.2 and vue-tsc 2.x attempted to load an unavailable compiler subpath. There is no regex fallback.

[Seven fixtures](../lib/compiler/fixtures.ts) cover flex, nesting, tokens, grids, overlays, mixed inputs and responsive component instances. The validation script also compiles [four starter templates](../lib/templates/starterTemplates.ts). Each framework gets a separate type-checking project. The HTML checker verifies structure and local stylesheet resolution. Neither a type check nor a golden snapshot establishes visual equivalence. Review intentional changes in the snapshot diff before updating expectations.

The [browser suite](../e2e/sandbox.spec.ts) opens a production build, checks no API requests during editing, inspects the contents of each downloaded ZIP, checks reload and reset, tests mobile storage failure and checks both preview contexts. Authenticated cloud operations require a configured staging environment for a live integration check.
