import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const base=process.env.LEASE_TEST_URL||'http://localhost:3110';
assert(new URL(base).hostname==='localhost','This test uses fictional local fixtures only.');
mkdirSync('output/lease-signing',{recursive:true});
const browser=await chromium.launch();
const staff=await browser.newContext({viewport:{width:1360,height:1000}});
const tenant=await browser.newContext({viewport:{width:390,height:844}});
const page=await staff.newPage();const phone=await tenant.newPage();const errors=[];
for(const p of [page,phone])p.on('pageerror',e=>errors.push(e.message));
const headers={Origin:base};
async function ink(p){const c=p.locator('canvas');await c.scrollIntoViewIfNeeded();const b=await c.boundingBox();await p.mouse.move(b.x+30,b.y+50);await p.mouse.down();for(let i=1;i<18;i++)await p.mouse.move(b.x+30+i*9,b.y+60+Math.sin(i)*20);await p.mouse.up();}
async function post(body){const r=await staff.request.post(base+'/api/lease-admin',{headers,data:body});assert.equal(r.status(),200,await r.text());return r.json();}
async function record(id){const r=await staff.request.get(base+'/api/lease-admin?id='+id);assert.equal(r.status(),200);return (await r.json()).agreement;}
async function tenantSigns(url){await phone.goto(url);await phone.getByRole('button',{name:'Read full agreement',exact:true}).click();await phone.frameLocator('iframe').getByText('17. Acceptance and signatures',{exact:false}).waitFor();assert.equal(await phone.frameLocator('iframe').getByText('Review status:').count(),0);await phone.getByRole('button',{name:'Close reader'}).click();await phone.getByRole('textbox',{name:'Full name',exact:true}).fill('Fictional Main Site Test');await phone.getByRole('textbox',{name:'ID / passport number',exact:true}).fill('TEST-PASSPORT-ONLY');await ink(phone);await phone.getByRole('checkbox').check();await phone.getByRole('button',{name:'Agree & sign once'}).click();await phone.getByRole('heading',{name:'Thank you. Hamba signs next.'}).waitFor({timeout:60000});}
async function hambaSigns(){await page.getByRole('button',{name:'Refresh status',exact:true}).click();await page.getByRole('button',{name:'Review & countersign',exact:true}).click();await page.frameLocator('iframe').getByRole('heading',{name:'Tenant signature',exact:true}).waitFor();await page.getByRole('button',{name:'Close reader'}).click();await page.getByRole('textbox',{name:'Full name',exact:true}).fill('Fictional Hamba Representative');await ink(page);await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Countersign & complete'}).click();await page.getByRole('heading',{name:'Both parties have signed'}).waitFor({timeout:60000});}
try {
 await page.goto(base);await page.getByRole('link',{name:'Staff sign in',exact:true}).click();
 await page.getByRole('link',{name:/PROPERTY ADMINISTRATION Admin console/i}).click();
 await page.getByRole('heading',{name:'Admin console',exact:true}).waitFor();
 await page.getByRole('link',{name:/Lease agreements →/}).click();
 await page.getByRole('heading',{name:'Lease agreements',exact:true}).waitFor();
 await page.screenshot({path:'output/lease-signing/main-list.png',fullPage:true});
 await page.getByRole('link',{name:'Create lease',exact:true}).first().click();
 await page.getByLabel('Room / unit',{exact:true}).fill('LOCAL-NONBINDING-'+Date.now());
 await page.getByLabel('Tenant first name(s)',{exact:false}).fill('Fictional Main Site');
 await page.getByLabel('Tenant surname',{exact:false}).fill('Test');
 await page.getByLabel('Commencement date',{exact:true}).fill('2026-12-08');
 await page.getByLabel('Special conditions / agreed works',{exact:false}).fill('FICTIONAL AUTOMATED TEST ONLY — not a real tenancy or contract.');
 await page.getByRole('button',{name:'Create lease for signing',exact:true}).click();
 await page.getByRole('heading',{name:'Fictional Main Site Test · Version 1',exact:true}).waitFor();
 const id=new URL(page.url()).searchParams.get('id');const original=await record(id);assert(!original.amendmentNotes);
 await page.getByRole('button',{name:'Create signing link',exact:true}).click();
 const link=page.getByRole('textbox',{name:'Private signing link'});await link.waitFor();const url=await link.inputValue();
 assert.equal(new URL(url).origin,base);assert.equal(new URL(url).pathname,'/sign/new');const whatsapp=await page.getByRole('link',{name:'Share via WhatsApp'}).getAttribute('href');assert(decodeURIComponent(whatsapp).includes(url));
 await tenantSigns(url);await hambaSigns();
 const complete=await record(id);assert.equal(complete.status,'Completed');assert.equal(complete.tenant.idNumber,'TEST-PASSPORT-ONLY');assert(!Number.isNaN(Date.parse(complete.tenant.at)));
 for(const stage of ['tenant','completed']){const pdf=await staff.request.get(`${base}/api/lease-admin?id=${id}&view=pdf&stage=${stage}`);assert.equal(pdf.status(),200);assert((await pdf.body()).subarray(0,5).equals(Buffer.from('%PDF-')));}
 await page.getByRole('link',{name:'Update lease',exact:true}).click();
 assert.equal(await page.getByLabel('Tenant first name(s)',{exact:false}).inputValue(),'Fictional Main Site');
 assert.equal(await page.getByLabel('Tenant surname',{exact:false}).inputValue(),'Test');
 assert.equal(await page.getByLabel('Amendment notes (optional)',{exact:false}).inputValue(),'');
 await page.getByRole('button',{name:'Save new version for signing',exact:true}).click();
 await page.getByRole('heading',{name:'Fictional Main Site Test · Version 2',exact:true}).waitFor();
 const id2=new URL(page.url()).searchParams.get('id');const v2=await record(id2);assert.deepEqual(v2.draft,{...complete.draft,tenantId:'TEST-PASSPORT-ONLY'});assert.equal(v2.tenancyId,complete.tenancyId);assert.equal(v2.sourceAgreementId,id);assert(!v2.tenant);assert(!v2.amendmentNotes);assert.deepEqual(await record(id),complete);
 await page.getByRole('link',{name:'Update lease',exact:true}).click();await page.getByLabel('Monthly rent',{exact:false}).fill('2300');await page.getByLabel('Amendment notes (optional)',{exact:false}).fill('Fictional test: rent adjusted for this version.');await page.getByRole('button',{name:'Save new version for signing'}).click();
 await page.getByRole('heading',{name:'Fictional Main Site Test · Version 3',exact:true}).waitFor();const id3=new URL(page.url()).searchParams.get('id');const v3=await record(id3);assert.equal(v3.draft.rent,'2300');assert(v3.html.includes(v3.amendmentNotes));assert.deepEqual(await record(id2),v2);
 await page.getByRole('button',{name:'Create signing link',exact:true}).click();await link.waitFor();const revisedLink=await link.inputValue();assert.equal(new URL(revisedLink).pathname,'/sign/update');await tenantSigns(revisedLink);await hambaSigns();
 const stale=await staff.request.post(base+'/api/lease-admin',{headers,data:{action:'create',sourceId:id,draft:complete.draft}});assert.equal(stale.status(),409);
 await page.screenshot({path:'output/lease-signing/completed-version-3.png',fullPage:true,mask:[link]});
 await phone.getByRole('button',{name:'Refresh status',exact:true}).click();await phone.getByRole('heading',{name:'Your completed lease is ready'}).waitFor();assert(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'output/lease-signing/admin-phone.png',fullPage:true,mask:[link]});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const bad=await tenant.request.get(base+'/api/lease-sign',{headers:{Authorization:'Bearer invalid'}});assert.equal(bad.status(),410);
 const changed=await post({action:'link',id:id3,hours:24});const replacement=base+'/sign#'+changed.token;await phone.goto(replacement);await phone.getByRole('heading',{name:'Your completed lease is ready'}).waitFor();assert.equal(await phone.getByRole('button',{name:'Agree & sign once'}).count(),0);
 const old=await tenant.request.get(base+'/api/lease-sign',{headers:{Authorization:'Bearer '+new URL(revisedLink).hash.slice(1)}});assert.equal(old.status(),410);assert.equal((await old.json()).code,'LINK_UNAVAILABLE');
 await page.getByRole('button',{name:'Mark tenancy ended',exact:true}).click();await page.getByRole('button',{name:'Confirm end tenancy',exact:true}).click();await page.getByText('Tenancy ended. Lease history and signed copies are retained.',{exact:true}).waitFor();
 assert.equal(await page.getByRole('link',{name:'Update lease',exact:true}).count(),0);
 assert.equal((await tenant.request.get(base+'/api/lease-sign',{headers:{Authorization:'Bearer '+changed.token}})).status(),410);
 for(const value of [{action:'link',id:id3},{action:'create',sourceId:id3,draft:v3.draft}])assert.equal((await staff.request.post(base+'/api/lease-admin',{headers,data:value})).status(),409);
 assert.equal((await staff.request.get(`${base}/api/lease-admin?id=${id}&view=pdf`)).status(),200);
 const kept=await record(id);assert.deepEqual(kept.tenant,complete.tenant);assert.deepEqual(kept.hamba,complete.hamba);assert.equal(kept.html,complete.html);
 await page.getByRole('link',{name:'New tenant for this unit',exact:true}).click();
 assert.equal(await page.getByLabel('Room / unit',{exact:true}).inputValue(),original.draft.unit);
 assert.equal(await page.getByLabel('Tenant first name(s)',{exact:false}).inputValue(),'');assert.equal(await page.getByLabel('Tenant surname',{exact:false}).inputValue(),'');
 await page.getByLabel('Tenant first name(s)',{exact:false}).fill('Fictional Incoming');await page.getByLabel('Tenant surname',{exact:false}).fill('Test');await page.getByLabel('Commencement date',{exact:true}).fill('2027-02-01');await page.getByRole('button',{name:'Create lease for signing',exact:true}).click();await page.getByRole('heading',{name:'Fictional Incoming Test · Version 1',exact:true}).waitFor();
 const incoming=await record(new URL(page.url()).searchParams.get('id'));assert.notEqual(incoming.tenancyId,complete.tenancyId);assert.equal(incoming.draft.tenantId,'');assert.equal(incoming.draft.unit,complete.draft.unit);
 assert.deepEqual(errors,[]);writeFileSync('output/lease-signing/verified-fixtures.json',JSON.stringify({ids:[id,id2,id3]}));
 console.log('PASS: clicked home → staff → admin → list → create → tenant sign → countersign/PDF; unchanged update with blank notes; changed update with notes and new signatures; prior versions immutable; stale update rejected; same-origin sharing; replacement/replay safety; required ID and signing date; ended tenancy blocks links/updates and retains PDFs; separate new occupant; phone layout and no JS errors.');
} catch(e){await page.screenshot({path:'output/lease-signing/failure-admin.png',fullPage:true});await phone.screenshot({path:'output/lease-signing/failure-tenant.png',fullPage:true});throw e;}finally{await browser.close();}
