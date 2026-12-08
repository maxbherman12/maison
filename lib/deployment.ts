/**
 * Where this build is running. Free of imports so the proxy, the Drizzle
 * config, and build scripts can all use it.
 *
 * `VERCEL_ENV` is set by Vercel at build and run time: `production`,
 * `preview`, or `development`. It is unset locally.
 */
export function isPreviewDeployment(): boolean {
  return process.env.VERCEL_ENV === 'preview';
}
