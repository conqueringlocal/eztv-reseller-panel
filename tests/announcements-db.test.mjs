import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const container = `eztv-announcements-${process.pid}`;
const admin = '11111111-1111-4111-8111-111111111111', reseller = '22222222-2222-4222-8222-222222222222', other = '33333333-3333-4333-8333-333333333333';
const id = 'b9c28b7f-bdfb-4f32-9eab-32aba96c8990';
const sql = input => execFileSync('docker', ['exec', '-i', container, 'psql', '-XqAt', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8', stdio: 'pipe' }).trim();
const run = (who, statement) => sql(`BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='${who}'; ${statement}; COMMIT;`);
before(async () => {
  execFileSync('docker', ['run', '-d', '--name', container, '--network', 'none', '--label', 'eztv.disposable-test=true', '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', 'postgres:17-alpine'], { stdio: 'pipe' });
  for (let i = 0; i < 80; i++) { try { sql('SELECT 1'); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
  sql(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA auth, public TO authenticated, anon, service_role;
    CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT auth.uid()='${admin}'::uuid $$;
    INSERT INTO auth.users VALUES ('${admin}'),('${reseller}'),('${other}');`);
  sql(readFileSync('supabase/migrations/20261227160328_reseller_announcements.sql', 'utf8'));
});
after(() => execFileSync('docker', ['rm', '-f', '-v', container], { stdio: 'pipe' }));
test('draft is private; only admin can write or publish', () => {
  assert.equal(run(reseller, 'SELECT count(*) FROM platform_announcements'), '0');
  assert.equal(run(admin, 'SELECT count(*) FROM platform_announcements'), '1');
  assert.throws(() => sql('SET ROLE anon; SELECT * FROM platform_announcements'));
  assert.throws(() => run(reseller, "INSERT INTO platform_announcements(title,body) VALUES('bad','bad')"));
  assert.equal(run(reseller, `WITH changed AS (UPDATE platform_announcements SET status='published' WHERE id='${id}' RETURNING id) SELECT count(*) FROM changed`), '0');
  assert.equal(run(admin, `UPDATE platform_announcements SET status='published',revision=999 WHERE id='${id}' RETURNING revision`), '1');
  assert.equal(run(reseller, 'SELECT count(*) FROM platform_announcements'), '1');
});
test('receipts are private, durable, idempotent and bound to the exact version', () => {
  const insert = `INSERT INTO platform_announcement_receipts(announcement_id,revision) VALUES('${id}',1) ON CONFLICT DO NOTHING`;
  run(reseller, insert); run(reseller, insert);
  assert.equal(run(reseller, 'SELECT count(*) FROM platform_announcement_receipts'), '1');
  assert.equal(run(other, 'SELECT count(*) FROM platform_announcement_receipts'), '0');
  assert.equal(run(admin, 'SELECT count(*) FROM platform_announcement_receipts'), '1');
  assert.throws(() => run(other, `INSERT INTO platform_announcement_receipts(announcement_id,revision,user_id) VALUES('${id}',1,'${reseller}')`));
  assert.throws(() => run(other, `INSERT INTO platform_announcement_receipts(announcement_id,revision) VALUES('${id}',999)`));
  assert.throws(() => run(reseller, 'UPDATE platform_announcement_receipts SET revision=2'));
  assert.throws(() => run(reseller, 'DELETE FROM platform_announcement_receipts'));
});
test('editing a published message creates a new unread version; no-op saves do not', () => {
  assert.equal(run(admin, `UPDATE platform_announcements SET body=body||E'\n\nAdditional instructions' WHERE id='${id}' RETURNING revision`), '2');
  assert.equal(run(admin, `UPDATE platform_announcements SET title=title,revision=999 WHERE id='${id}' RETURNING revision`), '2');
  assert.equal(run(reseller, 'SELECT count(*) FROM platform_announcements a WHERE NOT EXISTS (SELECT 1 FROM platform_announcement_receipts r WHERE r.announcement_id=a.id AND r.revision=a.revision)'), '1');
  assert.throws(() => run(other, `INSERT INTO platform_announcement_receipts(announcement_id,revision) VALUES('${id}',1)`));
});
test('withdrawal hides messages and prevents acknowledgement; republishing creates a new version', () => {
  run(admin, `UPDATE platform_announcements SET status='draft' WHERE id='${id}'`);
  assert.equal(run(reseller, 'SELECT count(*) FROM platform_announcements'), '0');
  assert.throws(() => run(other, `INSERT INTO platform_announcement_receipts(announcement_id,revision) VALUES('${id}',2)`));
  assert.equal(run(admin, `UPDATE platform_announcements SET status='published' WHERE id='${id}' RETURNING revision`), '3');
});
test('links and input limits are enforced in the database', () => {
  for (const path of ['javascript:alert(1)', 'https://evil.invalid', '//evil.invalid', '/admin/settings']) {
    assert.throws(() => run(admin, `UPDATE platform_announcements SET action_path='${path}' WHERE id='${id}'`));
  }
  assert.throws(() => run(admin, `UPDATE platform_announcements SET title=' ' WHERE id='${id}'`));
  assert.throws(() => run(admin, `UPDATE platform_announcements SET body=repeat('x',6001) WHERE id='${id}'`));
  assert.equal(sql("SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN ('public.platform_announcements'::regclass,'public.platform_announcement_receipts'::regclass)"), 't');
});
