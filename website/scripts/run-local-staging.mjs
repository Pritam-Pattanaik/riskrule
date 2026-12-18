import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = resolve(fileURLToPath(new URL('..', import.meta.url)));
const runtime = join(repo, 'node_modules/.cache/riskrule-staging-runtime');
const requireRuntime = createRequire(join(runtime, 'package.json'));
const { default: EmbeddedPostgres } = await import(pathToFileURL(requireRuntime.resolve('embedded-postgres')).href);
const clusterDir = await mkdtemp(join(runtime, 'cluster-'));
const port = await new Promise((ok, fail) => {
  const probe = createServer().listen(0, '127.0.0.1');
  probe.once('error', fail);
  probe.once('listening', () => {
    const {port} = probe.address();
    probe.close(error => error ? fail(error) : ok(port));
  });
});
const password = randomBytes(32).toString('hex');
const pg = new EmbeddedPostgres({
  databaseDir: clusterDir, persistent: false, port, user: 'postgres', password, authMethod: 'scram-sha-256',
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  postgresFlags: ['-h', '127.0.0.1'],
  onLog: () => {},
  onError: error => console.error(String(error).slice(0, 1600)),
});
const dbUrl = name => 'postgresql://postgres:' + password + '@127.0.0.1:' + port + '/' + name;
const env = {
  ...process.env,
  DATABASE_URL: dbUrl('riskrule_core_qa'),
  PIPELINE_DATABASE_URL: dbUrl('riskrule_pipeline_qa'),
  RISK_STAGING_LOCAL: '1',
};
const cli = join(repo, 'server/node_modules/prisma/build/index.js');
function run(label, args, overrides = {}) {
  console.log('=== ' + label + ' ===');
  const p = spawnSync(process.execPath, args, { cwd: repo, env: { ...env, ...overrides }, stdio: 'inherit', timeout: 120000, windowsHide: true });
  if (p.error || p.status !== 0) throw new Error(label + ' failed (' + (p.status ?? p.error?.code) + ')');
}
await pg.initialise();
await pg.start();
try {
  await Promise.all(['riskrule_core_qa','riskrule_pipeline_qa','riskrule_upgrade_qa'].map(db => pg.createDatabase(db)));
  run('Fresh core migrations', [cli, 'migrate', 'deploy', '--schema', 'server/prisma/schema.prisma']);
  run('Pipeline schema', [cli, 'db', 'push', '--skip-generate', '--schema', 'server/prisma/pipeline.prisma']);
  const upgrade = pg.getPgClient('riskrule_upgrade_qa');
  await upgrade.connect();
  try {
    await upgrade.query(await readFile(join(repo, 'server/prisma/migrations/20261202000000_baseline/migration.sql'), 'utf8'));
    await upgrade.query('INSERT INTO users (id,email,password) VALUES (gen_random_uuid(),$1,$2)', ['before-upgrade@example.com','fixture']);
    const upgradeEnv = { DATABASE_URL: dbUrl('riskrule_upgrade_qa') };
    run('Record baseline on upgrade database', [cli, 'migrate', 'resolve', '--applied', '20261202000000_baseline', '--schema', 'server/prisma/schema.prisma'], upgradeEnv);
    run('Upgrade core with preexisting data', [cli, 'migrate', 'deploy', '--schema', 'server/prisma/schema.prisma'], upgradeEnv);
    const validation = await upgrade.query('SELECT must_change_password FROM users WHERE email = $1', ['before-upgrade@example.com']);
    if (validation.rowCount !== 1 || validation.rows[0].must_change_password !== false) throw new Error('Upgrade lost the seeded user or failed to backfill password flag');
    console.log('Upgrade preserved the existing user and correctly defaulted the new flag.');
  } finally {
    await upgrade.end();
  }
  run('Express and real PostgreSQL workflows', [join(repo,'server/node_modules/tsx/dist/cli.mjs'), '--test', 'server/tests/staging/local-database.test.ts']);
} finally {
  await pg.stop();
}
