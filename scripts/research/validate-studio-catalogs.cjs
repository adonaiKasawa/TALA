const fs=require('fs'),path=require('path'),crypto=require('crypto'),{execFileSync}=require('child_process'),ts=require('../../api/node_modules/typescript');
const source=process.env.TALA_REAL_MEDIA,ffmpeg=process.env.TALA_FFMPEG;
if(!source||!ffmpeg)throw Error('TALA_REAL_MEDIA et TALA_FFMPEG requis ; aucun média synthétique.');
const modules=new Map();
function load(file){file=path.resolve(file);if(modules.has(file))return modules.get(file);const exp={};modules.set(file,exp);const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','exports',js)(name=>name.startsWith('.')?load(path.resolve(path.dirname(file),name.replace(/\.js$/,'.ts'))):require(name),exp);return exp;}
const {timelineGraph}=load('api/src/videos/timeline-graph.ts'),{transitionNames,transitionOverlap}=load('api/src/videos/transitions.ts'),{timedTextAss}=load('api/src/videos/timed-text.ts'),{textAnimations,textStyles}=load('api/src/videos/text-motion.ts');
const dir='docs/qa/studio-catalogs';fs.mkdirSync(dir+'/exports',{recursive:true});
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const result={at:new Date().toISOString(),sourceSha256:sha(source),scope:'FFmpeg graphes et ASS sur une vraie vidéo, pas le pipeline Mux complet',transitions:[],animations:[],styles:[]};
const run=args=>execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-nostdin','-y','-threads','2','-filter_complex_threads','1',...args],{timeout:60000,windowsHide:true,maxBuffer:1024*1024});
for(const id of transitionNames){const clip={videoFilters:'trim=start=0:end=1,setpts=PTS-STARTPTS',audioFilters:'anull',audio:[],muted:true,duration:1};const graph=timelineGraph({width:128,height:224,overlap:transitionOverlap(id),transition:id,overlay:false,timedTexts:[],clips:[clip,clip]},false);const file=dir+'/exports/transition-'+id+'.mp4';run(['-i',source,'-i',source,'-filter_complex',graph,'-map','[edited]','-an','-c:v','libx264','-preset','ultrafast',file]);result.transitions.push({id,file,sha256:sha(file)});}
for(const [kind,entries] of [['animations',textAnimations],['styles',textStyles]])for(const item of entries){const ass=timedTextAss([{text:'TALA — Chaque regard compte.',start:0,end:1,animation:kind==='animations'?item.id:'fade',style:kind==='styles'?item.id:'gold'}],360,640);const assFile=path.resolve(dir+'/sample.ass').replaceAll('\\','/').replace(':','\\:');fs.writeFileSync(dir+'/sample.ass',ass);const file=dir+'/exports/'+kind+'-'+item.id+'.mp4';run(['-i',source,'-t','1','-vf',`scale=360:640,ass='${assFile}'`,'-an','-c:v','libx264','-preset','ultrafast',file]);result[kind].push({id:item.id,file,sha256:sha(file)});}
if(sha(source)!==result.sourceSha256)throw Error('Source modifiée');
for(const item of [...result.transitions,...result.animations,...result.styles]) {
  const ffprobe=path.join(path.dirname(ffmpeg),process.platform==='win32'?'ffprobe.exe':'ffprobe');
  const probe=JSON.parse(execFileSync(ffprobe,['-v','error','-show_entries','format=duration:stream=width,height,codec_type','-of','json',item.file],{windowsHide:true,timeout:30000}));
  const video=probe.streams.find(stream=>stream.codec_type==='video');
  if(!video||Number(probe.format.duration)<=0)throw Error('Export vide : '+item.id);
  Object.assign(item,{duration:Number(probe.format.duration),width:video.width,height:video.height});
}
fs.writeFileSync(dir+'/render-validation.json',JSON.stringify(result,null,2));console.log(JSON.stringify({transitions:result.transitions.length,animations:result.animations.length,styles:result.styles.length}));
