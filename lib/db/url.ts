import { isPreviewDeployment } from '../deployment';

/**
 * The Postgres connection string for this deployment.
 *
 * Preview deployments read only `PREVIEW_DATABASE_URL` and never fall back to
 * `DATABASE_URL`: the Neon integration injects the production `DATABASE_URL`
 * into Preview too, so a fallback would put previews on production data. A
 * missing preview URL fails loudly instead.
 *
 * Imported by `drizzle.config.ts`, so it uses relative imports only.
 */
export function databaseUrl(): string | undefined {
  if (!isPreviewDeployment()) return process.env.DATABASE_URL;

  const url = process.env.PREVIEW_DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      'PREVIEW_DATABASE_URL is not set. Preview deployments never use DATABASE_URL (production); add a Preview-only PREVIEW_DATABASE_URL in Vercel.'
    );
  }
  return url;
}
