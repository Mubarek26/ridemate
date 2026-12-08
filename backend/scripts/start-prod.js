const { spawnSync } = require('child_process');
const path = require('path');

const PRISMA_ADVISORY_LOCK_ID = 72707369;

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

function getSafeHost(rawUrl) {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return 'unknown';
  }
}

async function releaseLeakedPgbouncerLock(migrationUrl) {
  if (!migrationUrl) {
    return;
  }
  let prisma;
  try {
    const { PrismaClient } = require('@prisma/client');
    prisma = new PrismaClient({ datasources: { db: { url: migrationUrl } } });
    const rows = await prisma.$queryRawUnsafe(`
      SELECT pg_terminate_backend(a.pid) AS terminated, a.pid
      FROM pg_locks l
      JOIN pg_stat_activity a ON a.pid = l.pid
      WHERE l.locktype = 'advisory'
        AND l.objid = ${PRISMA_ADVISORY_LOCK_ID}
        AND a.application_name = 'pgbouncer'
        AND a.state = 'idle'
    `);
    if (Array.isArray(rows) && rows.length > 0) {
      console.warn('[start-prod] Released stale pgbouncer advisory lock:', rows);
    }
  } catch (err) {
    console.warn(
      '[start-prod] Advisory lock pre-check skipped:',
      err instanceof Error ? err.message : String(err),
    );
  } finally {
    if (prisma) {
      await prisma.$disconnect().catch(() => undefined);
    }
  }
}

async function main() {
  const migrationUrl = process.env.DIRECT_URL || buildDirectMigrationUrl(process.env.DATABASE_URL);
  const prismaCli = path.join(__dirname, '..', 'node_modules', 'prisma', 'build', 'index.js');
  const maxAttempts = 3;

  console.log(`[start-prod] Running Prisma migrations against host: ${getSafeHost(migrationUrl)}`);
  await releaseLeakedPgbouncerLock(migrationUrl);

  let lastStatus = 1;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const migrate = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      stdio: 'inherit',
      env: {
        ...process.env,
        ...(migrationUrl ? { DATABASE_URL: migrationUrl } : {}),
      },
    });
    lastStatus = migrate.status ?? 1;
    if (lastStatus === 0) {
      break;
    }
    if (attempt < maxAttempts) {
      console.warn(
        `[start-prod] Migration attempt ${attempt} failed (exit ${lastStatus}); retrying in 5s...`,
      );
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }

  if (lastStatus !== 0) {
    process.exit(lastStatus);
  }

  require(path.join(__dirname, '..', 'dist', 'main.js'));
}

module.exports = { buildDirectMigrationUrl };

if (require.main === module) {
  main().catch((err) => {
    console.error('[start-prod] Fatal startup error:', err);
    process.exit(1);
  });
}
