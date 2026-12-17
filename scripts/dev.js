const { spawn, execFileSync } = require('child_process');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const IS_WIN = process.platform === 'win32';

const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
};

function resolveMobileScript(argv) {
  if (argv.includes('--android')) return 'android';
  if (argv.includes('--ios')) return 'ios';
  if (argv.includes('--web')) return 'web';
  return 'start';
}

function formatPrefix(name, color) {
  return `${COLORS.bold}${color}[${name}]${COLORS.reset} `;
}

function attachPrefixedOutput(stream, target, prefix) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const rawLine of lines) {
      const line = rawLine.replace(/.*\r/, '');
      target.write(`${prefix}${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buffer.length > 0) {
      const line = buffer.replace(/.*\r/, '');
      target.write(`${prefix}${line}\n`);
      buffer = '';
    }
  });
}

function killProcessTree(child) {
  if (!child || child.pid == null || child.exitCode !== null || child.killed) {
    return;
  }
  if (IS_WIN) {
    try {
      execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
      });
      return;
    } catch {
      // Process may have already exited.
    }
  }
  try {
    child.kill('SIGTERM');
  } catch {
    // Ignore errors if already exited.
  }
}

function main() {
  const mobileScript = resolveMobileScript(process.argv.slice(2));
  const services = [
    { name: 'backend', dir: 'backend', script: 'start:dev', color: COLORS.cyan },
    { name: 'backoffice', dir: 'backoffice', script: 'dev', color: COLORS.magenta },
    { name: 'mobile', dir: 'mobile', script: mobileScript, color: COLORS.green },
  ];

  console.log(
    `${COLORS.bold}Starting RideMate services:${COLORS.reset} backend, backoffice, mobile (${mobileScript})\n` +
      `Press Ctrl+C to stop all services.\n`,
  );

  const children = [];
  let shuttingDown = false;
  let exitCode = 0;

  function shutdown(code = 0) {
    if (shuttingDown) return;
    shuttingDown = true;
    exitCode = code;
    console.log(`\n${COLORS.yellow}Stopping all services...${COLORS.reset}`);
    for (const entry of children) {
      killProcessTree(entry.child);
    }
    setTimeout(() => process.exit(exitCode), 250);
  }

  for (const svc of services) {
    const cwd = path.join(ROOT_DIR, svc.dir);
    const prefix = formatPrefix(svc.name, svc.color);
    const child = spawn(`npm run ${svc.script}`, {
      cwd,
      shell: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        FORCE_COLOR: process.env.FORCE_COLOR || '1',
      },
    });

    attachPrefixedOutput(child.stdout, process.stdout, prefix);
    attachPrefixedOutput(child.stderr, process.stderr, prefix);

    child.on('error', (err) => {
      process.stderr.write(`${prefix}${COLORS.red}Failed to start: ${err.message}${COLORS.reset}\n`);
      shutdown(1);
    });

    child.on('exit', (code, signal) => {
      if (shuttingDown) return;
      const reason = signal ? `signal ${signal}` : `code ${code ?? 0}`;
      process.stderr.write(
        `${prefix}${COLORS.red}Exited unexpectedly (${reason}).${COLORS.reset}\n`,
      );
      shutdown(code && code !== 0 ? code : 1);
    });

    children.push({ name: svc.name, child });
  }

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));
}

main();
