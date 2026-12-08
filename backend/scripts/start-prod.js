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

function getSafeHost(rawUrl) {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return 'unknown';
  }
}

module.exports = { buildDirectMigrationUrl };

if (require.main === module) {
  const migrationUrl = process.env.DIRECT_URL || buildDirectMigrationUrl(process.env.DATABASE_URL);
  const prismaCli = path.join(__dirname, '..', 'node_modules', 'prisma', 'build', 'index.js');
  const maxAttempts = 3;

  console.log(`[start-prod] Running Prisma migrations against host: ${getSafeHost(migrationUrl)}`);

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
      console.warn(`[start-prod] Migration attempt ${attempt} failed (exit ${lastStatus}); retrying in 5s...`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5000);
    }
  }

  if (lastStatus !== 0) {
    process.exit(lastStatus);
  }

  require(path.join(__dirname, '..', 'dist', 'main.js'));
}
