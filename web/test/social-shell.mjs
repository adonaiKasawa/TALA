import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const out=resolve('../docs/qa/ux-refonte-20261207/web-shell');await mkdir(out,{recursive:true});
const socket=createServer();await new Promise(r=>socket.listen(0,'127.0.0.1',r));const port=socket.address().port;await new Promise(r=>socket.close(r));
const origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{env:{...process.env,NEXT_DIST_DIR:process.env.NEXT_DIST_DIR||'.next-billing-build'},stdio:['ignore','pipe','pipe'],windowsHide:true});server.stdout.resume();server.stderr.resume();
let browser;const report={scope:'Fixtures navigateur isolées ; aucune action sur un compte réel.',checks:[],passed:false};
try {
 for(let n=0;;n++){try{if((await fetch(origin)).ok)break;}catch{}if(n>90||server.exitCode!==null)throw Error('Serveur indisponible');await new Promise(r=>setTimeout(r,500));}
 browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const page=await browser.newPage();page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',e=>errors.push(e.message));let failFeed=false;const feeds=[];
 await page.route('**/api/session',r=>r.fulfill({json:{csrf:'qa',identity:{email:'qa@example.test'},profile:{id:'qa-shell',username:'qa_shell',displayName:'Compte QA'}}}));
 await page.route('**/api/community/**',r=>{const u=new URL(r.request().url());if(u.pathname.endsWith('/feed')){feeds.push(u.search);return r.fulfill({status:failFeed?503:200,json:failFeed?{message:'Connexion interrompue pendant le test.'}:{items:[],nextCursor:null}});}if(u.pathname.endsWith('/inbox-overview'))return r.fulfill({json:{messagesUnread:2,activitiesUnread:1,requests:1,totalUnread:3}});return r.fulfill({json:{items:[]}});});
 for(const width of[320,360,768,1440]){
  await page.setViewportSize({width,height:900});await page.goto(origin);await page.waitForTimeout(300);await expect(page.getByRole('heading',{name:'Les premières histoires arrivent'})).toBeVisible();
  const nav=page.getByRole('navigation',{name:'Navigation principale',exact:true});await expect(nav.locator(':scope > a, :scope > button')).toHaveCount(5);
  for(const name of['Accueil','Explorer','Créer','Réception','Profil'])await expect(nav.getByRole('link',{name,exact:true})).toBeVisible();
  await expect(nav.getByLabel('3 éléments non lus')).toBeVisible();
  await page.getByRole('link',{name:'Abonnements',exact:true}).click();await expect(page).toHaveURL(/mode=following/);await expect(page.getByRole('link',{name:'Abonnements',exact:true})).toHaveAttribute('aria-current','page');
  await page.getByRole('link',{name:'Favoris',exact:true}).click();await expect(page).toHaveURL(/mode=saved/);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);if(overflow)throw Error('Débordement '+width);
  await page.screenshot({path:resolve(out,'accueil-'+width+'.png'),fullPage:true});report.checks.push('Navigation cinq destinations et fil '+width+'px');
 }
 failFeed=true;await page.goto(origin);await expect(page.getByRole('heading',{name:'Le fil ne peut pas s’ouvrir'})).toBeVisible();
 failFeed=false;await page.getByRole('button',{name:'Réessayer',exact:true}).click();await expect(page.getByRole('heading',{name:'Les premières histoires arrivent'})).toBeVisible();report.checks.push('Erreur réseau et reprise');
 if(errors.length)throw Error(errors.join('\n'));if(!feeds.some(q=>q.includes('mode=following'))||!feeds.some(q=>q.includes('mode=saved')))throw Error('Fil non raccordé');report.passed=true;
}finally{await writeFile(resolve(out,'validation.json'),JSON.stringify(report,null,2));await Promise.race([browser?.close(),new Promise(r=>setTimeout(r,3000))]);server.kill();}
console.log(JSON.stringify(report,null,2));
