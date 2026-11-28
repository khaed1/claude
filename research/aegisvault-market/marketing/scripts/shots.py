import re,sys,os,urllib.request,io
from PIL import Image
src,dst=sys.argv[1],sys.argv[2]
for fn in sorted(os.listdir(src)):
    if not fn.endswith('.html') or fn.startswith('398'): continue
    h=open(os.path.join(src,fn)).read()
    urls=[]
    for u,w,hh in re.findall(r'(https://is\d-ssl\.mzstatic\.com/image/thumb/[^"\s,]*?)/(\d+)x(\d+)bb',h):
        if int(hh)>int(w)*1.6 and u not in urls: urls.append(u)
    ims=[]
    for u in urls[:6]:
        try:
            req=urllib.request.Request(u+'/300x650bb.jpg',headers={'User-Agent':'Mozilla/5.0'})
            im=Image.open(io.BytesIO(urllib.request.urlopen(req,timeout=20).read())).convert('RGB')
            im.thumbnail((300,650)); ims.append(im)
        except Exception as e: print(fn,e)
    if not ims: print(fn,'none',len(urls)); continue
    W=sum(i.width for i in ims)+10*len(ims); H=max(i.height for i in ims)
    sheet=Image.new('RGB',(W,H),'white'); x=0
    for i in ims: sheet.paste(i,(x,0)); x+=i.width+10
    sheet.save(os.path.join(dst,fn.replace('.html','.jpg')),quality=80)
    print(fn,len(urls),'->',len(ims))
