# Let One Go

Defend a vault over six nights in this browser tower defense game. Raiders who make it home teach the next wave their
route. Place guns and walls around the vault, and let thieves escape with cheap bait to lead more raiders away.

<img src="docs/let-one-go.png" width="540" alt="Bright raider trails converge on the vault as the player sets bait and defenses." />

Use Node 24. Run `npm ci` and `npm run dev`, then open the URL Vite prints. Add `?seed=7` to replay a land. Run
`npm run verify` for format checks, typed lint, Node tests, and the production build.

[`src/raid.ts`](src/raid.ts) owns the rules and advances them in fixed steps. The browser draws each step and handles
input. [`tools/bot.ts`](tools/bot.ts) plays the same rules in Node by placing defenses between nights. Run
`npm run bot -- 10` to compare every strategy on seeds 1–10.
