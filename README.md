# ClauseGuard AI — Contract & Document Red-Flag Reviewer

[Live demo](https://raeedjhr.github.io/clauseguard-ai/) · [Acceptance criteria and local audit](QA.md)

A Malaysian employee, tenant or freelancer can use ClauseGuard to check what a contract says before signing. Each finding links back to its source, explains a possible consequence and suggests language for a negotiation. Try any of the three fictional contracts in English or Bahasa Melayu without an account or API key.

## What it does

- **Review locally** with bilingual clause rules, severity counts, a risk gauge and explicit uncertainty. Optional Google Gemini classification complements the rules with automatic local fallback.
- **Read the evidence** in a two-way document and findings view. PDF findings include page numbers where available.
- **Prepare a response** with rights and obligations, key terms, dates and amounts, proposed rewrites, email drafts and WhatsApp questions.
- **Track decisions** with a four-state checklist and local history. Download a paginated PDF or Markdown report.
- **Switch language or theme** and use native buttons, labelled controls, keyboard focus and status announcements. Switching the interface preserves the original contract language.

## Run locally

Use Node.js 24 LTS or newer and npm. From the project directory run

```sh
npm ci
npm run dev
```

Open the address printed by Vite. No server credentials or environment variables are required.

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

Development uses `/`. The production build and preview use `/clauseguard-ai/`. Vite emits the PDF.js worker as a same-origin asset with the same base path. For GitHub Pages, select **GitHub Actions** as the Pages source. The workflow verifies pushes to `main` before deploying only `dist/`. The demo link is the intended destination pending publication.

Run `npm run qa` after building to start a temporary loopback preview on port 4187. The test uses Microsoft Edge on Windows and Playwright Chromium elsewhere. Install the latter with `npx playwright install chromium` where needed. The suite generates synthetic files, intercepts Gemini requests and writes local screenshots and exports under ignored `.qa/`.

## Architecture

Vite, strict TypeScript, React, Tailwind CSS and Lucide power the UI. PDF.js reads text layers. JSZip streams the main DOCX XML part into a size-limited buffer for DOMParser. jsPDF generates reports in the browser. Vitest covers extraction, rules, validation and negotiation templates. Playwright and axe-core check browser behaviour.

| Input | Limits and caveats |
| --- | --- |
| PDF | 100 pages, selectable text only. No OCR. Check images, columns and missing pages. |
| DOCX | 4 MiB uncompressed body XML. Headers, footnotes and text in images may be omitted. |
| TXT or paste | UTF-8 for files. Use at least 40 characters with recognisable contract terms. |
| All | 10 MiB per file and 150,000 characters. Long clauses may split at 900 characters. Up to 120 findings are displayed. |

## Privacy and trust

All parsing, local scoring and export run client-side. No application backend or analytics is required. Offline mode refers to local analysis. Loading the site and its lazy-loaded libraries still needs access to the static host unless already cached.

- The app saves extracted text, names, results and checklist decisions **unencrypted** in browser local storage. Other applications sharing the same origin, including other GitHub Pages projects on that hostname, can potentially read them. Avoid shared devices and use an isolated local origin for sensitive work.
- Delete an individual review in History or use **Clear All Data** to remove this app’s saved records, preferences, current draft and in-memory key. Close other tabs separately. Downloads, clipboard contents, backups and previously submitted data remain outside the app’s control.
- An optional API key stays in tab memory until cleared or reloaded. Test Key sends the model name and key to Google. Only explicit consent for a particular review sends its extracted text, classification instructions, model and key to Google. Normal connection metadata also reaches Google. Review [Google’s terms](https://ai.google.dev/gemini-api/terms) and obtain permission before sharing confidential material. Provider limits and charges may apply.
- The contract is treated as untrusted data. Gemini can only propose known risk categories with quotations. The app rejects malformed results and omits unmatched or ambiguous quotes. It displays the matching original clause and locally authored explanations as text. A real quotation can still be misclassified. Prompt injection and hallucination remain possible.

## Reading the score

Each critical, high, medium and fair match contributes 26, 14, 6 and 0 points respectively. The score is `round(100 × (1 − exp(−points / 71)))`. This prioritisation heuristic can count repeated clauses. A low score does not establish that an agreement is safe. Roles assume the reader is the employee, tenant or freelancer. Check party names, exceptions, definitions and schedules manually.

## Legal disclaimer

For reference and education only. Seek qualified Malaysian legal advice for your circumstances. Statutory prompts refer to the [Employment Act 1955, sections 12 and 24](https://jtksm.mohr.gov.my/sites/default/files/2023-11/Akta%20Kerja%201955%20%28Akta%20265%29.pdf) and the [Contracts Act 1950, section 28](https://lom.agc.gov.my/ilims/upload/portal/akta/outputaktap/2257239_BI/136%20CONTARCTS%201950%20REPRINT%201997.pdf#page=26). Check current amendments, territorial scope and exceptions. Suggested notice periods, fees and deposit arrangements are negotiation examples. They do not establish mandatory legal terms.
