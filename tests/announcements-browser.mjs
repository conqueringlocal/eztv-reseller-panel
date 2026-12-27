import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = await import('/root/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs');
const root = process.cwd();
const output = process.env.ANNOUNCEMENT_SCREENSHOTS || '/tmp/eztv-announcements-screenshots';
mkdirSync(output, { recursive: true });
const bundle = await build({ stdin: { contents: `import React from 'react';import{createRoot}from'react-dom/client';import{BrowserRouter,Routes,Route,Link}from'react-router-dom';import{QueryClient,QueryClientProvider}from'@tanstack/react-query';import Admin from './src/pages/admin/AdminAnnouncements';import Updates from './src/pages/reseller/ResellerUpdates';import{AnnouncementPopup}from'./src/components/announcements/AnnouncementPopup';createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><BrowserRouter><AnnouncementPopup/><Routes><Route path='/admin/announcements' element={<Admin/>}/><Route path='/reseller/updates' element={<Updates/>}/><Route path='*' element={<main className='p-6'><h1>Reseller dashboard</h1><Link to='/reseller/customers'>Customers</Link><Link to='/reseller/updates'>Updates</Link></main>}/></Routes></BrowserRouter></QueryClientProvider>);`, loader: 'tsx', resolveDir: root }, bundle: true, write: false, format: 'esm', jsx: 'automatic', alias: { '@': path.join(root, 'src') }, plugins: [{ name: 'fixture-identity', setup(b) {
  b.onResolve({ filter: /contexts\/AuthContext|integrations\/supabase\/client|components\/layout\/DashboardLayout/ }, a => ({ path: a.path, namespace: 'fixture' }));
  b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ loader: 'tsx', resolveDir: root, contents:
    a.path.includes('DashboardLayout') ? `export const DashboardLayout=({children})=><main className='p-4 sm:p-8 bg-gray-50 min-h-screen'>{children}</main>;` :
    a.path.includes('AuthContext') ? `export const useAuth=()=>({user:{id:window.fixtureAccount,role:window.fixtureAccount==='admin'?'admin':'reseller'}});` :
    `import{createClient}from'@supabase/supabase-js';export const supportKey=window.fixtureSupport||null;export const supabase=createClient(location.origin+'/backend','fixture-public-key',{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{'X-Fixture-User':window.fixtureAccount}}});` }));
} }] });
const css = readFileSync(path.join('dist/assets', readdirSync('dist/assets').find(f => f.endsWith('.css'))));
let announcements = [], receipts = [], failAck = false, failReads = false, stamp = 0;
const now = () => new Date(Date.now() + (++stamp)).toISOString();
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://fixture');
    if (url.pathname === '/app.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end(bundle.outputFiles[0].text); }
    if (url.pathname === '/style.css') { res.setHeader('Content-Type', 'text/css'); return res.end(css); }
    if (url.pathname.startsWith('/backend/rest/v1/')) {
      res.setHeader('Content-Type', 'application/json');
      const who = req.headers['x-fixture-user'], table = url.pathname.split('/').at(-1);
      let body = ''; for await (const chunk of req) body += chunk;
      const values = body ? JSON.parse(body) : {};
      if (req.method === 'GET') {
        if (failReads) { res.statusCode = 503; return res.end('{"message":"fixture unavailable"}'); }
        return res.end(JSON.stringify(table === 'platform_announcements' ? announcements.filter(a => who === 'admin' || a.status === 'published') : receipts.filter(r => r.user_id === who)));
      }
      if (table === 'platform_announcement_receipts') {
        if (failAck) { res.statusCode = 503; return res.end('{"message":"fixture ack failed"}'); }
        if (!receipts.some(r => r.announcement_id === values.announcement_id && r.revision === values.revision && r.user_id === who)) receipts.push({ ...values, user_id: who, acknowledged_at: now() });
        res.statusCode = 201; return res.end();
      }
      assert.equal(who, 'admin');
      let a;
      if (req.method === 'POST') { a = { ...values, id: 'fixture-'+stamp, revision: values.status === 'published' ? 1 : 0, created_at: now(), updated_at: now(), published_at: null }; announcements.unshift(a); }
      else { a = announcements.find(a => 'eq.'+a.id === url.searchParams.get('id')); assert.ok(a); assert.equal('eq.'+a.updated_at, url.searchParams.get('updated_at'));
        if (values.status === 'published' && (a.status !== 'published' || Object.keys(values).some(k => values[k] !== a[k]))) a.revision++;
        Object.assign(a, values, { updated_at: now() }); }
      if (a.status === 'published') a.published_at = now();
      res.statusCode = req.method === 'POST' ? 201 : 200; return res.end(JSON.stringify(a));
    }
    res.setHeader('Content-Type', 'text/html'); res.end('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"></head><body><div id="root"></div><script type="module" src="/app.js"></script></body></html>');
  } catch { res.statusCode = 500; res.end('{"message":"fixture error"}'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch({ headless: true });
const errors = [];
async function context(account, width, support = false) {
  const c = await browser.newContext({ viewport: { width, height: 900 } });
  await c.addInitScript(({ account, support }) => { window.fixtureAccount = account; window.fixtureSupport = support; }, { account, support });
  await c.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
  c.on('page', p => p.on('pageerror', e => errors.push(e.message)));
  return c;
}
try {
  for (const width of [390, 1280]) {
    announcements = []; receipts = []; failAck = false; failReads = false;
    const admin = await context('admin', width), page = await admin.newPage();
    await page.goto(base+'/admin/announcements');
    await page.getByLabel('Title', { exact: true }).fill('Adding new customers with UMP');
    await page.getByLabel('Message', { exact: true }).fill('Choose the customer playlist.\n\nThen open View Credentials → Managed player login.\n\n<script>window.xss=true</script>');
    await page.getByLabel('Optional button destination').selectOption('/reseller/customers');
    await page.getByLabel('Button text').fill('View customers');
    await page.getByRole('button', { name: 'Save draft', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Draft saved' }).waitFor();
    const reseller = await context('reseller', width), p = await reseller.newPage();
    await p.goto(base+'/reseller'); await p.getByRole('heading', { name: 'Reseller dashboard' }).waitFor();
    await p.waitForTimeout(200); assert.equal(await p.getByRole('dialog').count(), 0);
    await page.getByRole('button', { name: 'Preview pop-up' }).click();
    await page.getByRole('dialog').waitFor();
    await page.screenshot({ path: output+`/admin-preview-${width}.png` });
    await page.getByRole('button', { name: 'Close preview' }).click();
    await page.getByRole('button', { name: 'Publish to all resellers' }).click();
    await page.getByRole('status').filter({ hasText: 'Published.' }).waitFor();
    await page.screenshot({ path: output+`/admin-editor-${width}.png` });
    await p.reload(); await p.getByRole('dialog').waitFor();
    assert.equal(await p.evaluate(() => window.xss), undefined);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const bounds = await p.getByRole('dialog').boundingBox(); assert.ok(bounds.width <= width && bounds.y >= 0 && bounds.y+bounds.height <= 900);
    await p.screenshot({ path: output+`/reseller-popup-${width}.png` });
    await p.keyboard.press('Escape'); await p.getByRole('dialog').waitFor({ state: 'hidden' });
    await p.getByRole('link', { name: 'Customers', exact: true }).click();
    assert.equal(await p.getByRole('dialog').count(), 0, 'Later survives SPA navigation');
    await p.reload(); await p.getByRole('dialog').waitFor();
    failAck = true; await p.getByRole('button', { name: 'Got it', exact: true }).click();
    await p.getByRole('alert').filter({ hasText: 'could not be saved' }).waitFor(); assert.equal(receipts.length, 0);
    failAck = false; await p.getByRole('button', { name: 'Got it', exact: true }).click();
    await p.getByRole('dialog').waitFor({ state: 'hidden' }); assert.equal(receipts.length, 1);
    await p.reload(); await p.waitForTimeout(200); assert.equal(await p.getByRole('dialog').count(), 0);
    const second = await context('reseller', width), secondPage = await second.newPage();
    await secondPage.goto(base+'/reseller'); await secondPage.waitForTimeout(200); assert.equal(await secondPage.getByRole('dialog').count(), 0, 'Receipt survives fresh browser context');
    await secondPage.goto(base+'/reseller/updates'); await secondPage.getByText('Acknowledged', { exact: true }).waitFor();
    const other = await context('other-reseller', width), o = await other.newPage();
    await o.goto(base+'/reseller'); await o.getByRole('dialog').waitFor();
    await o.getByRole('button', { name: 'View customers', exact: true }).click(); await o.waitForURL('**/reseller/customers'); assert.equal(receipts.length, 1, 'CTA does not mark message read');
    await page.getByLabel('Message', { exact: true }).fill('Updated instructions for adding a new customer.');
    await page.getByRole('button', { name: 'Save and republish' }).click(); await page.getByRole('status').filter({ hasText: 'Published.' }).waitFor();
    await p.reload(); await p.getByRole('dialog').waitFor(); await p.getByText('Updated instructions for adding a new customer.').waitFor();
    await page.getByRole('button', { name: 'Withdraw announcement' }).click(); await page.getByRole('status').filter({ hasText: 'Withdrawn.' }).waitFor();
    await p.reload(); await p.waitForTimeout(200); assert.equal(await p.getByRole('dialog').count(), 0);
    failReads = true; await p.reload(); await p.getByRole('heading', { name: 'Reseller dashboard' }).waitFor(); await p.waitForTimeout(200); assert.equal(await p.getByRole('dialog').count(), 0, 'Announcements failure never blocks dashboard');
    failReads = false;
    await Promise.all([admin.close(), reseller.close(), second.close(), other.close()]);
    console.log(`PASS ${width}px: admin draft/preview/publish/republish/withdraw, safe text, later/navigation, failed acknowledgement, durable per-user receipts, history, CTA, nonblocking failure`);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); await new Promise(r => server.close(r)); }
