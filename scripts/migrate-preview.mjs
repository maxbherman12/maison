// Runs before `next build`. On Vercel Preview it applies Drizzle migrations to
// the preview database, so a branch with a schema change still works. Anywhere
// else it does nothing: production and local databases are migrated by hand.
//
// drizzle.config.ts resolves its URL through lib/db/url.ts, which on Preview
// only ever returns PREVIEW_DATABASE_URL.
import { spawnSync } from 'node:child_process';

if (process.env.VERCEL_ENV !== 'preview') process.exit(0);

console.log('[preview] Applying migrations to the preview database…');
const result = spawnSync('drizzle-kit', ['migrate'], { stdio: 'inherit' });
process.exit(result.status ?? 1);
