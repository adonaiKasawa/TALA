import 'dotenv/config';
import {before, beforeEach, after, test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {randomBytes,randomUUID,createHmac,createHash} from 'node:crypto';
import {resolve} from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {generateKeyPair,exportJWK,SignJWT} from 'jose';
const require=createRequire(import.meta.url);
const {createApiApp}=require('../dist/app.factory.js');
const {IdentitySyncService}=require('../dist/auth/identity-sync.service.js');
const {Database}=require('../dist/database/database.service.js');
if(process.env.NODE_ENV==='production'||!['localhost','127.0.0.1'].includes(new URL(process.env.DATABASE_URL).hostname))throw Error('Tests locaux uniquement');
let app,db,server,issuer,base,pair,jwk,owner,viewer,other,admin,noMfa,privateVideo,publicVideo;
const fixture='community_'+randomBytes(5).toString('hex'),states=new Map(),events=[];
let failEvents=false;
const syncKey=randomBytes(32).toString('hex');
const rateKeys=['read','write','upload','watch'].map(k=>createHash('sha256').update(`test:${k}:127.0.0.1`).digest('hex'));
async function actor(role='viewer',mfa=false){const subject=randomUUID();states.set(subject,{active:true,role});const token=await new SignJWT({client_id:fixture,scope:'tala.api',sid:fixture,gid:fixture,role,amr:mfa?['pwd','otp']:['pwd'],auth_time:Math.floor(Date.now()/1000)}).setProtectedHeader({alg:'RS256',typ:'at+jwt',kid:fixture}).setIssuer(issuer).setSubject(subject).setAudience('urn:tala:api').setIssuedAt().setExpirationTime('15m').sign(pair.privateKey);return{subject,token};}
const api=(path,method='GET',body,who=viewer)=>fetch(base+path,{method,headers:{...(who?{authorization:'Bearer '+who.token}:{}),...(body===undefined?{}:{'content-type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
async function profile(who,isPrivate=false){who.profile=await db.profile.create({data:{issuer,subject:who.subject,username:'qa_'+randomBytes(8).toString('hex'),displayName:'TALA QA',isPrivate,interests:['musique'],languages:['fr'],country:'CD'}});}
async function video(who,extra={}){return db.video.create({data:{issuer,subject:who.subject,profileId:who.profile.id,title:'Musique Kinshasa',description:'#musique',hashtags:['musique'],language:'fr',category:'musique',country:'CD',kind:'short',status:'published',visibility:'public',driver:'local',expectedBytes:1024,uploadedBytes:1024,duration:10,expiresAt:new Date(Date.now()+86400000),publishedAt:new Date(),...extra}});}
before(async()=>{
  process.env.NODE_ENV='test';process.env.MEDIA_ENABLED='true';process.env.MEDIA_DRIVER='local';process.env.MEDIA_QUEUE_DRIVER='postgres';process.env.MEDIA_ROOT=resolve('.local',fixture);process.env.IDENTITY_SYNC_KEY=syncKey;
  pair=await generateKeyPair('RS256');jwk={...await exportJWK(pair.publicKey),kid:fixture,alg:'RS256',use:'sig'};
  server=createServer((req,res)=>{res.setHeader('content-type','application/json');if(req.url==='/jwks'){res.end(JSON.stringify({keys:[jwk]}));return;}
    const expected=createHmac('sha256',Buffer.from(syncKey,'hex')).update(`GET\n${req.url}\n${req.headers['x-tala-time']}\n{}`).digest('hex');
    if(req.headers['x-tala-signature']!==expected){res.writeHead(401).end('{}');return;}
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/internal/identity-events'){if(failEvents){res.writeHead(503).end('{}');return;}res.end(JSON.stringify(events.filter(e=>BigInt(e.sequence)>BigInt(url.searchParams.get('after')||'0'))));return;}
    const subject=decodeURIComponent(url.pathname.split('/').at(-1));res.end(JSON.stringify(states.get(subject)||{active:false,role:'viewer'}));
  });await new Promise(r=>server.listen(0,'127.0.0.1',r));issuer=process.env.OIDC_ISSUER=`http://127.0.0.1:${server.address().port}`;
  [owner,viewer,other,admin,noMfa]=await Promise.all([actor('creator'),actor(),actor('creator'),actor('admin',true),actor('moderator')]);
  app=await createApiApp();await app.listen(0,'127.0.0.1');db=app.get(Database);base=await app.getUrl()+'/api/v1';
  for(const a of [owner,viewer,other,admin,noMfa])await profile(a,a===owner);
  privateVideo=await video(owner);publicVideo=await video(other);
});
beforeEach(async()=>db.rateBucket.deleteMany({where:{key:{in:rateKeys}}}));
after(async()=>{await app?.close();server?.closeAllConnections();if(server)await new Promise(r=>server.close(r));delete process.env.IDENTITY_SYNC_KEY;});

test('Rôles : spectateur interdit à l’import, créateur autorisé, rôle relu côté identité',async()=>{
  assert.equal((await api('/videos','POST',{title:'QA',size:1024})).status,403);
  assert.equal((await api('/videos','POST',{title:'QA',size:1024},other)).status,201);
  states.get(admin.subject).role='viewer';assert.equal((await api('/moderation/verifications','GET',undefined,admin)).status,403);states.get(admin.subject).role='admin';
  assert.equal((await api('/moderation/verifications','GET',undefined,noMfa)).status,403);
});
test('Compte privé : demande, approbation propriétaire, accès puis révocation',async()=>{
  assert.equal((await api(`/videos/${privateVideo.id}/playback`)).status,404);
  let r=await api(`/creators/${owner.profile.username}/relations/follow`,'PUT');assert.equal(r.status,200);assert.equal((await r.json()).pending,true);
  assert.equal((await api(`/videos/${privateVideo.id}/playback`)).status,404);
  assert.equal((await api(`/me/follow-requests/${viewer.profile.id}`,'PUT',{accept:true},other)).status,404);
  const list=await(await api('/me/follow-requests','GET',undefined,owner)).json();assert.equal(list[0].from.id,viewer.profile.id);
  assert.equal((await api(`/me/follow-requests/${viewer.profile.id}`,'PUT',{accept:true},owner)).status,200);
  assert.equal((await api(`/videos/${privateVideo.id}/playback`)).status,200);
  const privateComment=await(await api(`/videos/${privateVideo.id}/comments`,'POST',{text:'Commentaire privé'},owner)).json();assert.equal((await api(`/videos/${privateVideo.id}/comments`,'POST',{text:'Réponse autorisée',parentId:privateComment.id})).status,201);
  assert.ok((await(await api('/feed?mode=following')).json()).items.some(v=>v.id===privateVideo.id));
  await api(`/me/followers/${viewer.profile.id}`,'DELETE',undefined,owner);
  assert.equal((await api(`/videos/${privateVideo.id}/playback`)).status,404);
  await api(`/creators/${owner.profile.username}/relations/follow`,'PUT');await api(`/creators/${owner.profile.username}/relations/follow`,'DELETE');
  assert.equal(await db.creatorRelation.count({where:{fromId:viewer.profile.id,toId:owner.profile.id}}),0);
});
test('Épingles et republications : propriétaire, attribution et confidentialité',async()=>{
  assert.equal((await api(`/videos/${publicVideo.id}/pin`,'PUT',{rank:1})).status,404);
  assert.equal((await api(`/videos/${publicVideo.id}/pin`,'PUT',{rank:1},other)).status,200);
  assert.equal((await(await api(`/profiles/${other.profile.username}/pinned`)).json()).items[0].id,publicVideo.id);
  assert.equal((await api(`/videos/${publicVideo.id}/repost`,'PUT')).status,200);
  const reposts=await(await api(`/profiles/${viewer.profile.username}/reposts`)).json();assert.equal(reposts.items[0].creator.username,other.profile.username);
  await db.profile.update({where:{id:other.profile.id},data:{isPrivate:true}});
  assert.equal((await(await api(`/profiles/${viewer.profile.username}/reposts`)).json()).items.length,0);
  await db.profile.update({where:{id:other.profile.id},data:{isPrivate:false}});
});
test('Collections : aucune consultation croisée et ajouts concurrents idempotents',async()=>{
  const r=await api('/me/collections','POST',{name:'À revoir'});assert.equal(r.status,201);const col=await r.json();
  assert.equal((await api('/me/collections/'+col.id,'GET',undefined,other)).status,404);
  await Promise.all([api(`/me/collections/${col.id}/videos/${publicVideo.id}`,'PUT'),api(`/me/collections/${col.id}/videos/${publicVideo.id}`,'PUT')]);
  assert.equal((await(await api('/me/collections/'+col.id)).json()).items.length,1);
  assert.equal((await api('/me/collections/'+col.id,'PATCH',{name:'Mes idées'})).status,200);assert.equal((await(await api('/me/collections/'+col.id)).json()).name,'Mes idées');
  await api('/me/collections/'+col.id,'DELETE');assert.equal((await api('/me/collections/'+col.id)).status,404);
});
test('Commentaires : likes idempotents, épingle réservée et réponse vidéo propriétaire',async()=>{
  const r=await api(`/videos/${publicVideo.id}/comments`,'POST',{text:'Question QA'});const c=await r.json();assert.equal(r.status,201);
  await api(`/comments/${c.id}/like`,'PUT');await api(`/comments/${c.id}/like`,'PUT');assert.equal(await db.commentLike.count({where:{commentId:c.id}}),1);
  assert.equal((await api(`/comments/${c.id}/pin`,'PUT')).status,404);
  assert.equal((await api(`/comments/${c.id}/pin`,'PUT',undefined,other)).status,200);
  assert.equal((await api(`/comments/${c.id}/video-reply`,'PUT',{videoId:privateVideo.id},other)).status,404);
  assert.equal((await api(`/comments/${c.id}/video-reply`,'PUT',{videoId:publicVideo.id},other)).status,200);
  assert.equal((await db.video.findUnique({where:{id:publicVideo.id}})).replyToCommentId,c.id);
  const context=await(await api(`/videos/${publicVideo.id}/reply-context`)).json();assert.equal(context.commentId,c.id);
  const comments=await(await api(`/videos/${publicVideo.id}/comments`)).json();assert.equal(comments.items[0].likes,1);assert.equal(comments.items[0].liked,true);assert.equal(comments.items[0].pinned,true);
});
test('Téléchargements : refus par défaut, autorisation propriétaire et droits de lecture',async()=>{
  assert.equal((await api(`/videos/${publicVideo.id}/download`)).status,403);
  assert.equal((await api(`/videos/${publicVideo.id}`,'PATCH',{allowDownload:true},other)).status,200);
  const unchanged=await db.video.findUnique({where:{id:publicVideo.id}});assert.equal(unchanged.visibility,'public');assert.equal(unchanged.language,'fr');assert.equal(unchanged.category,'musique');
  const r=await api(`/videos/${publicVideo.id}/download`);assert.equal(r.status,200);assert.equal((await r.json()).type,'mp4');
  await db.profile.update({where:{id:other.profile.id},data:{isPrivate:true}});assert.equal((await api(`/videos/${publicVideo.id}/download`)).status,404);await db.profile.update({where:{id:other.profile.id},data:{isPrivate:false}});
});
test('Badge : file privée, MFA administrative, décision auditée et non rejouable',async()=>{
  const r=await api('/me/verification','POST',{reason:'Créateur QA avec une présence publique vérifiable.'},other);assert.equal(r.status,201);const request=await r.json();
  assert.equal((await api('/moderation/verifications')).status,403);
  assert.equal((await api('/moderation/verifications/'+request.id,'PUT',{approved:true,reason:'Vérifié'},noMfa)).status,403);
  assert.equal((await api('/moderation/verifications/'+request.id,'PUT',{approved:true,reason:'Vérifié'},admin)).status,200);
  assert.equal((await api('/moderation/verifications/'+request.id,'PUT',{approved:false,reason:'Rejoué'},admin)).status,409);
  assert.equal((await(await api('/profiles/'+other.profile.username)).json()).verified,true);
  assert.equal((await api(`/moderation/profiles/${other.profile.id}/verification`,'DELETE',{reason:'Test de révocation'},admin)).status,200);
  assert.equal((await(await api('/profiles/'+other.profile.username)).json()).verified,false);
});
test('Recherche et suggestions : filtres publics, pas de profil privé ni identité interne',async()=>{
  const r=await api('/search?q=musique','GET',undefined,null);assert.equal(r.status,200);const page=await r.json();assert.ok(page.videos.some(v=>v.id===publicVideo.id));assert.ok(!page.videos.some(v=>v.id===privateVideo.id));assert.ok(page.hashtags.includes('musique'));
  const suggestions=await(await api('/me/creator-suggestions')).json();assert.ok(suggestions.items.some(p=>p.username===other.profile.username));assert.ok(!JSON.stringify(suggestions).includes(other.subject));
});
test('Pour toi : préférences, pagination liée au spectateur, remise à zéro et filtrage tardif',async()=>{
  for(let i=0;i<4;i++)await video(other,{title:'Découverte '+i});
  const r=await api('/discover?limit=1&category=musique&language=fr&country=CD');assert.equal(r.status,200);const page=await r.json();assert.equal(page.items.length,1);assert.ok(page.nextCursor);
  assert.equal((await api('/discover?limit=1&cursor='+encodeURIComponent(page.nextCursor),'GET',undefined,other)).status,400);
  assert.equal((await api('/discover?limit=1&category=musique&language=fr&country=CD&cursor='+encodeURIComponent(page.nextCursor))).status,200);
  await api('/me/discovery/reset','POST',{});assert.equal((await db.profile.findUnique({where:{id:viewer.profile.id}})).interests.length,0);
  assert.equal((await api('/discover?limit=1&category=musique&language=fr&country=CD&cursor='+encodeURIComponent(page.nextCursor))).status,400);
});
test('Défis, sons et essais : droits de modération et exposition hors abonnés',async()=>{
  const now=Date.now(),body={slug:fixture,title:'Défi musique',description:'Défi QA',startsAt:new Date(now-1000).toISOString(),endsAt:new Date(now+86400000).toISOString()};
  assert.equal((await api('/moderation/challenges','POST',body)).status,403);const challenge=await(await api('/moderation/challenges','POST',body,admin)).json();assert.ok(challenge.id);
  const sound=await(await api(`/videos/${publicVideo.id}/sound`,'POST',{label:'Son original QA',reuseAllowed:true},other)).json();assert.ok(sound.id);
  const publicSound = await api(`/videos/${publicVideo.id}/original-sound`, 'GET', undefined, null);
  assert.equal(publicSound.status, 200);
  const attribution = await publicSound.json();
  assert.equal(attribution.creator.username, other.profile.username);
  assert.equal(attribution.source.id, publicVideo.id);
  assert.equal((await api(`/videos/${privateVideo.id}/original-sound`, 'GET', undefined, null)).status, 404);
  assert.equal((await api(`/videos/${privateVideo.id}/discovery-links`,'PUT',{soundId:sound.id,challengeId:challenge.id},owner)).status,200);
  assert.equal((await api(`/videos/${publicVideo.id}/discovery-links`,'PUT',{challengeId:challenge.id},other)).status,200);
  const publicChallenge = await api(`/feed?challenge=${challenge.id}`, 'GET', undefined, null);
  assert.equal(publicChallenge.status, 200);
  assert.deepEqual((await publicChallenge.json()).items.map(video => video.id), [publicVideo.id]);
  const trial=await video(other,{trial:true});assert.ok((await(await api('/discover?mode=trial')).json()).items.some(v=>v.id===trial.id));
  await api(`/creators/${other.profile.username}/relations/follow`,'PUT');assert.ok(!(await(await api('/discover?mode=trial')).json()).items.some(v=>v.id===trial.id));
  assert.equal((await api(`/videos/${trial.id}/trial-results`)).status,404);
  assert.equal((await api('/admin/recommendation-models/train','POST',{},admin)).status,409);
});
test('Modèle supervisé : corpus synthétique, évaluation séparée, activation et retour arrière',async()=>{
  const profiles=Array.from({length:20},()=>({id:randomUUID(),issuer,subject:randomUUID(),username:'qa_'+randomBytes(8).toString('hex'),displayName:'Corpus synthétique'}));
  await db.profile.createMany({data:profiles});const videos=[];for(let i=0;i<11;i++)videos.push(await video(other,{title:'Corpus modèle '+i}));
  const rows=Array.from({length:220},(_,i)=>({id:randomUUID(),profileId:profiles[i%20].id,videoId:videos[Math.floor(i/20)].id,surface:'short',watchedMs:i%2?8000:500,features:[1,i%2,0,0,0,0.5,0],createdAt:new Date(Date.now()-7200000+i*1000),updatedAt:new Date(Date.now()-3700000)}));
  await db.watchSession.createMany({data:rows});
  const trained=await api('/admin/recommendation-models/train','POST',{},admin);assert.equal(trained.status,201);const model=await trained.json();assert.equal(model.active,false);assert.equal(model.metrics.eligible,true);assert.ok(model.metrics.loss<model.metrics.baselineLoss);
  assert.equal((await api(`/admin/recommendation-models/${model.id}/active`,'PUT',undefined,admin)).status,200);
  assert.equal(await db.recommendationModel.count({where:{active:true}}),1);
  assert.equal((await api('/admin/recommendation-models/active','DELETE',undefined,admin)).status,200);assert.equal(await db.recommendationModel.count({where:{active:true}}),0);
});
test('Espace : grilles privées, favoris, compteurs et conversations contrôlées côté serveur',async()=>{
  await api(`/videos/${publicVideo.id}/reactions/save`,'PUT');
  const library=await(await api('/me/library?tab=favorites')).json();assert.ok(library.items.some(v=>v.id===publicVideo.id));assert.ok(library.stats.favorites>=1);assert.equal(library.viewScope,'cumulative');
  assert.equal((await fetch(base+'/me/library')).status,401);
  assert.equal((await api('/me/conversations','POST',{username:viewer.profile.username})).status,400);
  const first=await api('/me/conversations','POST',{username:other.profile.username});assert.equal(first.status,201);const thread=await first.json();assert.ok(thread.id);
  assert.equal((await(await api('/me/conversations','POST',{username:other.profile.username})).json()).id,thread.id);
  await api(`/conversations/${thread.id}/request`,'PUT',{accept:true},other);
  const data={text:'Bonjour TALA',clientId:randomUUID()};const sent=await api(`/conversations/${thread.id}/messages`,'POST',data);assert.equal(sent.status,201);const message=await sent.json();assert.equal((await(await api(`/conversations/${thread.id}/messages`,'POST',data)).json()).id,message.id);
  assert.equal((await api(`/conversations/${thread.id}/messages`,'GET',undefined,owner)).status,404);
  assert.equal((await api(`/conversations/${thread.id}/messages`,'POST',{...data,text:'intrusion'},owner)).status,404);
  const inbox=await(await api('/me/conversations','GET',undefined,other)).json();assert.equal(inbox.items.find(t=>t.id===thread.id).unread,1);
  const page=await(await api(`/conversations/${thread.id}/messages`,'GET',undefined,other)).json();assert.equal(page.items[0].text,data.text);assert.equal(page.me,other.profile.id);assert.equal(page.peer.issuer,undefined);assert.equal(page.peer.subject,undefined);assert.equal(page.peer.interests,undefined);
  await api(`/conversations/${thread.id}/read`,'PUT',undefined,other);assert.equal((await(await api('/me/conversations','GET',undefined,other)).json()).items.find(t=>t.id===thread.id).unread,0);
  assert.equal((await api(`/conversations/${thread.id}/messages`,'POST',{text:'x'.repeat(2001),clientId:randomUUID()})).status,400);
  await api(`/creators/${other.profile.username}/relations/block`,'PUT');assert.equal((await api(`/conversations/${thread.id}/messages`)).status,404);assert.equal((await api(`/conversations/${thread.id}/messages`,'POST',{text:'bloqué',clientId:randomUUID()})).status,404);await api(`/creators/${other.profile.username}/relations/block`,'DELETE');
  await api(`/creators/${other.profile.username}/relations/restrict`,'PUT');assert.equal((await(await api('/me/conversations')).json()).items.some(t=>t.id===thread.id),false);assert.equal((await api(`/conversations/${thread.id}/messages`)).status,404);await api(`/creators/${other.profile.username}/relations/restrict`,'DELETE');
});
  test('Demandes de messages : une introduction, destinataire exclusif, refus durable et partage vidéo sous contrôle des droits',async()=>{
    const alice=await actor(),bob=await actor(),carol=await actor();
    for(const who of [alice,bob,carol]) await profile(who);
    const thread=await(await api('/me/conversations','POST',{username:bob.profile.username},alice)).json();
    assert.equal(thread.status,'pending');
    assert.equal((await(await api('/me/conversations','GET',undefined,bob)).json()).items.some(t=>t.id===thread.id),false);
    const intents=[{text:'Bonjour',clientId:randomUUID()},{text:'Deuxième message',clientId:randomUUID()}];
    const responses=await Promise.all(intents.map(data=>api(`/conversations/${thread.id}/messages`,'POST',data,alice)));
    assert.deepEqual(responses.map(r=>r.status).sort(),[201,403]);
    const sentIndex=responses.findIndex(r=>r.status===201), first=await responses[sentIndex].json();
    assert.equal((await(await api(`/conversations/${thread.id}/messages`,'POST',intents[sentIndex],alice)).json()).id,first.id);
    assert.equal((await api(`/conversations/${thread.id}/messages`,'POST',{...intents[sentIndex],text:'Autre intention'},alice)).status,409);
    const inbox=await(await api('/me/conversations','GET',undefined,bob)).json();
    assert.equal(inbox.items[0].incomingRequest,true); assert.equal(inbox.items[0].unread,1);
    assert.equal((await(await api(`/conversations/${thread.id}/read`,'PUT',undefined,bob)).json()).read,false);
    assert.equal((await api(`/conversations/${thread.id}/request`,'PUT',{accept:true},alice)).status,403);
    assert.equal((await api(`/conversations/${thread.id}/request`,'PUT',{accept:true},carol)).status,404);
    assert.equal((await api(`/conversations/${thread.id}/messages`,'POST',{text:'Avant acceptation',clientId:randomUUID()},bob)).status,403);
    assert.equal((await api(`/conversations/${thread.id}/request`,'PUT',{accept:true},bob)).status,200);
    assert.equal((await api(`/conversations/${thread.id}/request`,'PUT',{accept:true},bob)).status,200);
    assert.equal((await api(`/conversations/${thread.id}/request`,'PUT',{accept:false},bob)).status,409);
    const payload={clientId:randomUUID(),videoId:publicVideo.id};
    const shared=await api(`/conversations/${thread.id}/messages`,'POST',payload,alice); assert.equal(shared.status,201);
    const message=await shared.json(); assert.equal(message.video.id,publicVideo.id); assert.equal(message.videoId,undefined);
    assert.equal((await(await api(`/conversations/${thread.id}/messages`,'POST',payload,alice)).json()).id,message.id);
    let page=await(await api(`/conversations/${thread.id}/messages`,'GET',undefined,bob)).json();
    assert.equal(page.canSend,true); assert.equal(page.items.at(-1).video.available,true);
    await db.video.update({where:{id:publicVideo.id},data:{visibility:'private'}});
    page=await(await api(`/conversations/${thread.id}/messages`,'GET',undefined,bob)).json();
    assert.deepEqual(page.items.at(-1).video,{available:false});
    assert.equal((await api(`/conversations/${thread.id}/messages`,'POST',{clientId:randomUUID(),videoId:publicVideo.id},alice)).status,404);
    await db.video.update({where:{id:publicVideo.id},data:{visibility:'public'}});
    const declined=await(await api('/me/conversations','POST',{username:carol.profile.username},alice)).json();
    await api(`/conversations/${declined.id}/messages`,'POST',{text:'Salut',clientId:randomUUID()},alice);
    assert.equal((await api(`/conversations/${declined.id}/request`,'PUT',{accept:false},carol)).status,200);
    assert.equal((await api(`/conversations/${declined.id}/messages`,'POST',{text:'Encore',clientId:randomUUID()},alice)).status,403);
    assert.equal((await(await api('/me/conversations','POST',{username:carol.profile.username},alice)).json()).status,'declined');
    await api(`/creators/${bob.profile.username}/relations/block`,'PUT',undefined,alice);
    assert.equal((await api(`/conversations/${thread.id}/messages`,'GET',undefined,bob)).status,404);
    await api(`/creators/${bob.profile.username}/relations/follow`,'PUT',undefined,carol);
    const known=await(await api('/me/conversations','POST',{username:carol.profile.username},bob)).json();
    assert.equal(known.status,'accepted');
    assert.equal((await api(`/conversations/${known.id}/messages`,'POST',{clientId:randomUUID(),text:'   '},bob)).status,400);
    assert.equal((await api(`/conversations/${known.id}/messages`,'POST',{clientId:randomUUID(),text:'Test',senderId:alice.profile.id},bob)).status,400);
  });
  test('Suspension et suppression : propagation durable, reprise après panne et révocation en direct',async()=>{
  const sync=app.get(IdentitySyncService);states.get(owner.subject).active=false;
  assert.equal((await api('/me/profile','GET',undefined,owner)).status,401);
  events.push({sequence:'1',subject:owner.subject,role:'creator',active:false,kind:'state',createdAt:new Date().toISOString()});
  failEvents=true;await assert.rejects(sync.poll());assert.equal((await db.profile.findUnique({where:{id:owner.profile.id}})).suspended,false);failEvents=false;
  await sync.poll();assert.equal((await db.profile.findUnique({where:{id:owner.profile.id}})).suspended,true);
  events.push({sequence:'2',subject:owner.subject,role:'creator',active:false,kind:'deleted',createdAt:new Date().toISOString()});await sync.poll();await sync.poll();
  assert.equal(await db.profile.findUnique({where:{id:owner.profile.id}}),null);assert.equal((await db.video.findUnique({where:{id:privateVideo.id}})).status,'deleted');assert.equal((await db.identitySync.findUnique({where:{issuer}})).sequence,2n);
});




// The social shell shares presentation while every API keeps enforcing its ACL.
test('Profil overview : accès privé, pseudonyme pointé et localisation publique consentie', async () => {
 const a=await actor('creator'), b=await actor(); await profile(a,true);await profile(b);
 await db.profile.update({where:{id:a.profile.id},data:{username:'qa.'+randomBytes(6).toString('hex'),bio:'Biographie réservée',category:'Musicien',location:'Kinshasa',verifiedAt:new Date()}});
 a.profile=await db.profile.findUnique({where:{id:a.profile.id}});const v=await video(a);
 const path='/profiles/'+a.profile.username+'/overview';
 let r=await api(path,'GET',undefined,null);assert.equal(r.status,200);let data=await r.json();
 assert.equal(data.canViewContent,false);assert.equal(data.counts.videos,null);assert.equal(data.profile.bio,undefined);assert.equal(data.profile.location,undefined);assert.equal(data.profile.country,undefined);assert.deepEqual(data.items,[]);
 data=await(await api(path,'GET',undefined,a)).json();assert.equal(data.own,true);assert.equal(data.profile.verified,true);assert.equal(data.profile.location,'Kinshasa');assert.equal(data.profile.country,undefined);assert.ok(data.items.some(i=>i.id===v.id));
 await api('/creators/'+a.profile.username+'/relations/follow','PUT',undefined,b);
 assert.equal((await(await api(path,'GET',undefined,b)).json()).canViewContent,false);
 await api('/me/follow-requests/'+b.profile.id,'PUT',{accept:true},a);
 data=await(await api(path,'GET',undefined,b)).json();assert.equal(data.canViewContent,true);assert.equal(data.profile.bio,'Biographie réservée');
 assert.ok((await(await api('/feed?creator='+a.profile.username,'GET',undefined,b)).json()).items.some(i=>i.id===v.id));
 await api('/creators/'+b.profile.username+'/relations/block','PUT',undefined,a);
 assert.equal((await api(path,'GET',undefined,b)).status,404);
 await db.profile.update({where:{id:a.profile.id},data:{suspended:true}});assert.equal((await api(path,'GET',undefined,null)).status,404);
});

test('Réception : compteurs globaux, recherche de message autorisé et exclusion des blocages',async()=>{
 const a=await actor(),b=await actor(),c=await actor();for(const x of[a,b,c])await profile(x);
 const create=async(peer,text,status='accepted')=>{const[leftId,rightId]=[a.profile.id,peer.profile.id].sort();return db.directThread.create({data:{pairKey:leftId+':'+rightId,leftId,rightId,status,requestFromId:peer.profile.id,messages:{create:{senderId:peer.profile.id,clientId:randomUUID(),text}}}});};
 const t=await create(b,'orchidee message autorisé','pending');await create(c,'autre échange');
 let r=await api('/me/inbox-overview','GET',undefined,null);assert.equal(r.status,401);
 let data=await(await api('/me/inbox-overview','GET',undefined,a)).json();assert.equal(data.messagesUnread,2);assert.equal(data.requests,1);assert.equal(data.totalUnread,data.messagesUnread+data.activitiesUnread);
 let rows=await(await api('/me/conversations?q=orchidee&unreadOnly=true','GET',undefined,a)).json();assert.equal(rows.items.length,1);assert.equal(rows.items[0].id,t.id);
 assert.equal((await(await api('/me/conversations?q=orchidee','GET',undefined,c)).json()).items.length,0);
 await db.directMessage.updateMany({where:{threadId:t.id},data:{readAt:new Date()}});
 assert.equal((await(await api('/me/conversations?q=orchidee&unreadOnly=true','GET',undefined,a)).json()).items.length,0);
 await api('/creators/'+c.profile.username+'/relations/block','PUT',undefined,a);
 data=await(await api('/me/inbox-overview','GET',undefined,a)).json();assert.equal(data.messagesUnread,0);
});

test('Réactions : notification unique, recherche et retrait cohérent',async()=>{
 const a=await actor('creator'),b=await actor();await profile(a);await profile(b);const v=await video(a,{title:'Orchidee QA'});
 for(let i=0;i<2;i++)assert.equal((await api('/videos/'+v.id+'/reactions/like','PUT',undefined,b)).status,200);
 let data=await(await api('/me/notifications?kind=likes&q=Orchidee&unreadOnly=true','GET',undefined,a)).json();assert.equal(data.items.length,1);assert.equal(data.items[0].kind,'likes');
 assert.equal((await(await api('/me/inbox-overview','GET',undefined,a)).json()).activitiesUnread,1);
 assert.equal((await(await api('/me/notifications?kind=likes&q=Absent','GET',undefined,a)).json()).unread,1);
 await api('/videos/'+v.id+'/reactions/like','DELETE',undefined,b);
 assert.equal((await(await api('/me/notifications?kind=likes','GET',undefined,a)).json()).items.length,0);
});

test('Miniatures : consultation publique sans donner accès à une vidéo privée',async()=>{
 const a=await actor('creator');await profile(a);const v=await video(a);
 const r=await api('/videos/'+v.id+'/thumbnail','GET',undefined,null);assert.equal(r.status,200);const data=await r.json();assert.ok(data.thumbnail.includes('/thumbnail?'));assert.equal(data.url,undefined);assert.equal(data.expiresIn,300);
 await db.profile.update({where:{id:a.profile.id},data:{isPrivate:true}});
 assert.equal((await api('/videos/'+v.id+'/thumbnail','GET',undefined,null)).status,404);
 assert.equal((await api('/videos/'+v.id+'/thumbnail','GET',undefined,a)).status,200);
});

test('Gestion des abonnés privés : liste réservée au propriétaire et révocation effective',async()=>{
 const a=await actor('creator'),b=await actor(),c=await actor();await profile(a,true);await profile(b,true);await profile(c);
 await db.creatorRelation.create({data:{fromId:b.profile.id,toId:a.profile.id,kind:'follow'}});
 const path='/creators/'+a.profile.username+'/followers';
 let data=await(await api(path,'GET',undefined,a)).json();assert.equal(data.items[0].id,b.profile.id);
 assert.equal((await api(path,'GET',undefined,c)).status,404);
 assert.equal((await api('/me/followers/'+b.profile.id,'DELETE',undefined,a)).status,200);
 data=await(await api(path,'GET',undefined,a)).json();assert.equal(data.items.length,0);
 assert.equal((await(await api('/profiles/'+a.profile.username+'/overview','GET',undefined,b)).json()).canViewContent,false);
});

test('Explorer : filtres vidéo, portée géographique et son sans fuite privée',async()=>{
 const a=await actor('creator');await profile(a);const name='orchidee'+randomBytes(4).toString('hex');
 const cd=await video(a,{title:name,country:'CD',viewCount:40}),fr=await video(a,{title:name,country:'FR',viewCount:90}),long=await video(a,{title:name,country:'CD',kind:'long',duration:90});
 const sound=await(await api('/videos/'+cd.id+'/sound','POST',{label:name,reuseAllowed:true},a)).json();assert.ok(sound.id);
 let data=await(await api('/search?q='+name+'&country=CD&kind=short&sort=popular','GET',undefined,null)).json();assert.deepEqual(data.videos.map(v=>v.id),[cd.id]);
 data=await(await api('/feed?sound='+sound.id,'GET',undefined,null)).json();assert.deepEqual(data.items.map(v=>v.id),[cd.id]);
 const national=await(await api('/discover/trends?country=CD','GET',undefined,null)).json();assert.equal(national.scope.country,'CD');assert.ok(!national.videos.some(v=>v.id===fr.id));
 const africa=await(await api('/discover/trends?region=africa','GET',undefined,null)).json();assert.ok(africa.videos.some(v=>v.id===cd.id));assert.ok(!africa.videos.some(v=>v.id===fr.id));
 assert.equal((await api('/search?q='+name+'&sort=invalid','GET',undefined,null)).status,400);
 await db.profile.update({where:{id:a.profile.id},data:{isPrivate:true}});
 data=await(await api('/feed?sound='+sound.id,'GET',undefined,null)).json();assert.equal(data.items.length,0);
});


test('Stories de l’accueil : abonnements autorisés, ordre et exclusion des archives', async () => {
  const member = await actor(), author = await actor(), publicAuthor = await actor();
  await profile(member);
  await profile(author, true);
  await profile(publicAuthor);
  const now = Date.now();
  const seed = async (who, moment, expired = false) => db.story.create({
    data: {
      profileId: who.profile.id, caption: 'Story de validation', mime: 'image/jpeg',
      size: 3, media: new Uint8Array([255, 216, 255]), createdAt: new Date(now + moment),
      expiresAt: new Date(now + (expired ? -1000 : 3_600_000)),
    },
  });
  const own = await seed(member, -4000);
  const first = await seed(author, -3000);
  const second = await seed(author, -2000);
  const expired = await seed(author, -86400000, true);
  await seed(publicAuthor, -1000);
  await api('/me/story-highlights', 'POST', { title: 'Archive', storyIds: [expired.id] }, author);
  const home = async (who) => {
    const response = await api('/feed/stories', 'GET', undefined, who);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    return (await response.json()).groups;
  };
  assert.deepEqual((await home(null)).map(group => group.id), [publicAuthor.profile.id, member.profile.id]);
  const relation = '/creators/' + author.profile.username + '/relations/follow';
  await api(relation, 'PUT', undefined, member);
  assert.deepEqual((await home(member)).map(group => group.id), [member.profile.id]);
  await api('/me/follow-requests/' + member.profile.id, 'PUT', { accept: true }, author);
  const groups = await home(member);
  assert.deepEqual(groups.map(group => [group.own, group.stories.map(story => story.id)]), [[true, [own.id]], [false, [first.id, second.id]]]);
  assert.ok(groups.every(group => group.stories.every(story => !('media' in story))));
  await db.profile.update({ where: { id: author.profile.id }, data: { suspended: true } });
  assert.deepEqual((await home(member)).map(group => group.id), [member.profile.id]);
  await db.profile.update({ where: { id: author.profile.id }, data: { suspended: false } });
  await api('/creators/' + member.profile.username + '/relations/block', 'PUT', undefined, author);
  assert.deepEqual((await home(member)).map(group => group.id), [member.profile.id]);
});

test('Stories : publication de vrais médias, confidentialité et cycle de vie des albums', async () => {
  const creator = await actor(), follower = await actor(), outsider = await actor();
  await profile(creator, true);
  await profile(follower);
  await profile(outsider);
  const route = '/profiles/' + creator.profile.username + '/stories';
  const ffmpeg = promisify(execFile);
  const { stdout: photo } = await ffmpeg(process.env.FFMPEG_PATH, [
    '-v', 'error', '-f', 'lavfi', '-i', 'color=c=gold:s=96x160',
    '-frames:v', '1', '-threads', '1', '-c:v', 'png', '-f', 'image2pipe', '-',
  ], { encoding: 'buffer', windowsHide: true });
  const { stdout: clip } = await ffmpeg(process.env.FFMPEG_PATH, [
    '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=96x160:rate=10',
    '-t', '1', '-c:v', 'libx264', '-threads', '1', '-pix_fmt', 'yuv420p',
    '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', '-',
  ], { encoding: 'buffer', windowsHide: true });
  const publish = (mime, body, who = creator) => fetch(base + '/stories', {
    method: 'POST', body, headers: {
      'content-type': mime,
      'x-story-caption': encodeURIComponent('Une histoire à Kinshasa'),
      ...(who ? { authorization: 'Bearer ' + who.token } : {}),
    },
  });
  assert.equal((await publish('image/png', photo, null)).status, 401);
  assert.equal((await publish('image/svg+xml', photo)).status, 400);
  assert.equal((await publish('image/png', Buffer.from('wrong'))).status, 400);
  assert.equal((await publish('image/png', Buffer.alloc(6 * 1024 * 1024 + 1))).status, 413);
  const photoResponse = await publish('image/png', photo);
  assert.equal(photoResponse.status, 201, await photoResponse.clone().text());
  const first = await photoResponse.json();
  assert.equal(first.mime, 'image/jpeg');
  assert.ok(!('media' in first));
  const elapsed = Date.parse(first.expiresAt) - Date.parse(first.createdAt);
  assert.ok(Math.abs(elapsed - 86400000) < 1000);
  const clipResponse = await publish('video/mp4', clip);
  assert.equal(clipResponse.status, 201, await clipResponse.clone().text());
  const second = await clipResponse.json();
  const mediaUrl = '/stories/' + first.id + '/media';
  assert.equal((await api(route, 'GET', undefined, null)).status, 404);
  assert.equal((await api(mediaUrl, 'GET', undefined, outsider)).status, 404);
  assert.equal((await api('/stories/' + first.id, 'DELETE', undefined, outsider)).status, 404);

  const username = creator.profile.username;
  await api('/creators/' + username + '/relations/follow', 'PUT', undefined, follower);
  assert.equal((await api(route, 'GET', undefined, follower)).status, 404);
  await api('/me/follow-requests/' + follower.profile.id, 'PUT', { accept: true }, creator);
  assert.equal((await (await api(route, 'GET', undefined, follower)).json()).active.length, 2);
  const jpeg = await api(mediaUrl, 'GET', undefined, follower);
  assert.equal(jpeg.headers.get('content-type'), 'image/jpeg');
  assert.equal(jpeg.headers.get('cache-control'), 'no-store');
  assert.deepEqual(Array.from(new Uint8Array(await jpeg.arrayBuffer()).slice(0, 3)), [255, 216, 255]);
  const mp4Url = base + '/stories/' + second.id + '/media';
  const headers = { authorization: 'Bearer ' + follower.token };
  const head = await fetch(mp4Url, { method: 'HEAD', headers });
  assert.ok(Number(head.headers.get('content-length')) > 16);
  const part = await fetch(mp4Url, { headers: { ...headers, range: 'bytes=0-7' } });
  assert.equal(part.status, 206);
  assert.equal(Buffer.from(await part.arrayBuffer()).subarray(4).toString(), 'ftyp');
  assert.equal((await fetch(mp4Url, { headers: { ...headers, range: 'bytes=9999999-' } })).status, 416);

  await db.story.updateMany({ where: { profileId: creator.profile.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
  assert.deepEqual((await (await api(route, 'GET', undefined, follower)).json()).active, []);
  assert.equal((await api(mediaUrl, 'GET', undefined, follower)).status, 404);
  assert.equal((await api(mediaUrl, 'GET', undefined, creator)).status, 200);
  assert.equal((await (await api('/me/stories', 'GET', undefined, creator)).json()).archive.length, 2);
  assert.equal((await api('/me/story-highlights', 'POST', { title: 'Volé', storyIds: [first.id] }, outsider)).status, 400);
  const albumResponse = await api('/me/story-highlights', 'POST', { title: 'Kinshasa', storyIds: [second.id, first.id] }, creator);
  assert.equal(albumResponse.status, 201);
  const album = await albumResponse.json();
  let publicPage = await (await api(route, 'GET', undefined, follower)).json();
  assert.deepEqual(publicPage.highlights[0].stories.map(item => item.id), [second.id, first.id]);
  assert.equal((await api(mediaUrl, 'GET', undefined, follower)).status, 200);
  assert.equal((await api('/me/story-highlights/' + album.id, 'PUT', { title: 'Autre', storyIds: [first.id] }, outsider)).status, 400);
  await api('/me/story-highlights/' + album.id, 'PUT', { title: 'Souvenirs', storyIds: [first.id] }, creator);
  publicPage = await (await api(route, 'GET', undefined, follower)).json();
  assert.equal(publicPage.highlights[0].title, 'Souvenirs');
  assert.equal((await api('/stories/' + second.id + '/media', 'GET', undefined, follower)).status, 404);

  await api('/creators/' + follower.profile.username + '/relations/block', 'PUT', undefined, creator);
  assert.equal((await api(mediaUrl, 'GET', undefined, follower)).status, 404);
  await db.profile.update({ where: { id: creator.profile.id }, data: { isPrivate: false } });
  assert.equal((await api(mediaUrl, 'GET', undefined, null)).status, 200);
  await db.profile.update({ where: { id: creator.profile.id }, data: { suspended: true } });
  assert.equal((await api(mediaUrl, 'GET', undefined, null)).status, 404);
  await db.profile.update({ where: { id: creator.profile.id }, data: { suspended: false } });
  await db.story.updateMany({ where: { profileId: creator.profile.id }, data: { expiresAt: new Date(Date.now() - 31 * 86400000) } });
  const { StoriesService } = require('../dist/stories/stories.service.js');
  await app.get(StoriesService).purge();
  assert.equal(await db.story.count({ where: { profileId: creator.profile.id } }), 1);
  assert.equal((await api('/me/story-highlights/' + album.id, 'DELETE', undefined, creator)).status, 200);
  await app.get(StoriesService).purge();
  assert.equal(await db.story.count({ where: { profileId: creator.profile.id } }), 0);

  const quota = createHash('sha256').update('story-publish:' + creator.profile.id).digest('hex');
  await db.rateBucket.update({ where: { key: quota }, data: { count: 9 } });
  const last = await publish('image/png', photo);
  assert.equal(last.status, 201);
  const issued = await last.json();
  assert.equal((await api('/stories/' + issued.id, 'DELETE', undefined, creator)).status, 200);
  assert.equal((await publish('image/png', photo)).status, 409);
});
