const { spawnSync } = require('child_process');
const path = require('path');

/**
 * Derive a direct (non-pooled) migration URL for Neon PostgreSQL so
 * `prisma migrate deploy` can acquire session advisory locks without P1002,
 * while keeping pooled DATABASE_URL for runtime application traffic.
 */
function buildDirectMigrationUrl(rawUrl) {
  if (!rawUrl) {
    return rawUrl;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.includes('-pooler.')) {
      parsed.hostname = parsed.hostname.replace('-pooler.', '.');
    }
    if (!parsed.searchParams.has('connect_timeout')) {
      parsed.searchParams.set('connect_timeout', '30');
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

module.exports = { buildDirectMigrationUrl };

if (require.main === module) {
  const migrationUrl = process.env.DIRECT_URL || buildDirectMigrationUrl(process.env.DATABASE_URL);
  const prismaCli = path.join(__dirname, '..', 'node_modules', 'prisma', 'build', 'index.js');

  const migrate = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      ...(migrationUrl ? { DATABASE_URL: migrationUrl } : {}),
    },
  });

  if (migrate.status !== 0) {
    process.exit(migrate.status ?? 1);
  }

  require(path.join(__dirname, '..', 'dist', 'main.js'));
}
