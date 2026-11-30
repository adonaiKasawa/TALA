import zipfile,io,json,os,hashlib
from PIL import Image
packs=[('CandleSmoke01','smoke','Fumée',20,4,64,160),('Explosion01','explosion','Explosion',5,5,192,192),('Flame02','flame','Flammes',16,4,96,192)]
items=[]
for name,id,label,cols,rows,w,h in packs:
 with zipfile.ZipFile('.local/vfx-unity/'+name+'.zip') as z:
  source=next(n for n in z.namelist() if n.endswith('.tga')); data=z.read(source)
  image=Image.open(io.BytesIO(data)).convert('RGBA').resize((cols*w,rows*h),Image.Resampling.LANCZOS)
  out=io.BytesIO();image.save(out,format='PNG');png=out.getvalue()
  for directory in ['mobile/src/video/vfx','web/public/studio/vfx','api/assets/vfx']:
   os.makedirs(directory,exist_ok=True);open(directory+'/'+id+'.png','wb').write(png)
  item=dict(id=id,label=label,columns=cols,rows=rows,frameWidth=w,frameHeight=h,frames=cols*rows,fps=24)
  items.append(item)
  print(id,image.size,len(png))
for directory in ['mobile/src/video','web/src/components/creation','api/src/videos']:
 text='// Unity Labs Paris flipbooks, CC0. Playback at 24 fps chosen by TALA.\nexport const vfxCatalog = '+json.dumps(items,ensure_ascii=False,indent=2)+' as const;\nexport type VfxId = typeof vfxCatalog[number][\'id\'];\nexport type VfxEdit = { id: VfxId; start: number; duration: number; x: number; y: number; scale: number; opacity: number };\n'
 if directory.startswith('mobile'):text+='export const vfxSources: Record<string, number> = {\n'+''.join("  '%s': require('./vfx/%s.png'),\n"%(i['id'],i['id']) for i in items)+'};\n'
 open(directory+'/vfx-catalog.ts','w',encoding='utf8').write(text)
os.makedirs('docs/licenses',exist_ok=True)
licensed=[]
for (name,id,*_),item in zip(packs,items):
 entry=dict(item)
 entry.update(download=f'https://unity3d.com/files/labs/downloads/vfx/assets01/{name}/{name}-flipbooks.zip',archiveSha256=hashlib.sha256(open('.local/vfx-unity/'+name+'.zip','rb').read()).hexdigest(),pngSha256=hashlib.sha256(open('api/assets/vfx/'+id+'.png','rb').read()).hexdigest())
 licensed.append(entry)
open('docs/licenses/unity-vfx-CC0.json','w',encoding='utf8').write(json.dumps(dict(author='Unity Labs Paris / Thomas Iche / Unity Technologies',source='https://unity.com/blog/engine-platform/free-vfx-image-sequences-flipbooks',license='CC0-1.0',licenseUrl='https://creativecommons.org/publicdomain/zero/1.0/',processing='TGA decoded, resized to integer cell grid, PNG alpha. TALA playback 24 fps.',packs=licensed),ensure_ascii=False,indent=2))
