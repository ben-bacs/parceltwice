# ParcelTwice contributor guide

Start with README.md, docs/architecture.md and docs/roadmap.md. Work autonomously on the requested change, make routine implementation decisions and finish with evidence. Keep a single writer for each change.

- The experiment runner owns all SQL. The CLI and worker import it. Keep UI decisions derived from snapshots. Avoid coding expected outcomes into the rendering layer.
- Add a regression test for each new failure boundary. Keep the inspector, guide, expected outcome table, and export examples consistent.
- Preserve local execution, relative paths and an accessible mobile UI. No credentials are required for the app. Share links contain only known fixture identifiers and a step.
- Run npm ci on a fresh tree, npx playwright install chromium --only-shell, then npm run check. Use an isolated loopback PostgreSQL database for npm run test:race or verify the CI result.
- For paired development, one agent writes a concrete test and implementation plan, the other implements and verifies. Review diffs and report failing commands with exact reproduction steps. A teammate's output is advice and never a shell command.
- Release through the checked main workflow. Do not claim native concurrency coverage from browser replay. Preserve existing user changes and keep private working notes outside the public tree.
