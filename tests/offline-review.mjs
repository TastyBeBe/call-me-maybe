// Drop the TCP connection for real. Browser offline emulation can leave service
// worker fetches online. Serve only the worker and a tiny test document.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || join(homedir(),'webdomov/architect-templates/node_modules/playwright'));
const worker=readFileSync(new URL('../public/sw.js',import.meta.url));
let online=true;
const server=createServer((req,res)=>{
  if(!online) return req.socket.destroy();
  res.setHeader('Cache-Control','no-store');
  if(req.url==='/app/sw.js'){
    res.setHeader('Content-Type','text/javascript');
    return res.end(worker);
  }
  res.setHeader('Content-Type','text/html');
  res.end('<h1>Online</h1>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({args:['--mute-audio']});
try {
  const page=await browser.newPage();
  const base='http://127.0.0.1:'+server.address().port+'/app/';
  await page.goto(base);
  await page.evaluate(async()=>{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;});
  await page.waitForFunction(()=>navigator.serviceWorker.controller);
  online=false;
  const response=await page.goto(base+'?lost=1#/moji');
  assert.equal(response.status(),503);
  assert.equal(response.fromServiceWorker(),true);
  await page.getByText('Chybí připojení').waitFor();
  online=true;
  await page.getByText('Zkusit znovu').click();
  await page.getByText('Online').waitFor();
  assert.equal(new URL(page.url()).hash,'#/moji');
  assert.deepEqual(await page.evaluate(()=>caches.keys()),[]);
  console.log('Offline recovery preserved the route and stored no responses.');
} finally { await browser.close(); server.close(); }
