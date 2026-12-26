# Working on Let One Go

Use Node 24 and npm. Run `npm ci` to install, `npm run dev` to play, and `npm run verify` before pushing. Use
`npm run fmt` to format, `npm test` to run the rules tests, and `npm run bot -- 10` to play seeds 1–10 with every bot.

- Keep the rules independent of the page. `raid.ts` and `land.ts` run in Node. The browser renders the simulation and
  sends it player actions, and the bots send it their own actions.
- Use seeded random numbers in the simulation and drawing so the same seed and choices replay.
- Use original names and art. Never use a real game's names or art, or pictures from an image service.
- Put every change through a pull request and require `ci-passed`. Vercel builds a pull request preview only when the
  pull request gets the `preview` label. The workflow removes the label so it can be added again for a fresh preview.
  Configure the Vercel project to build only `main` and `preview/<number>` branches.
