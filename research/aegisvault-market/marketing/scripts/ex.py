import re,json,sys,os
def walk(o,f):
    if isinstance(o,dict):
        f(o)
        for v in o.values(): walk(v,f)
    elif isinstance(o,list):
        for v in o: walk(v,f)
out={}
for fn in sys.argv[1:]:
    h=open(fn).read(); s_id=os.path.basename(fn).split('.')[0]
    m=re.search(r'<script[^>]*id="?serialized-server-data"?[^>]*>(.*?)</script>',h,re.S)
    d=json.loads(m.group(1)); s=json.dumps(d)
    ld=re.search(r'id=software-application type="application/ld\+json">(.*?)</script>',h,re.S)
    ldj=json.loads(ld.group(1)) if ld else {}
    r={'name':ldj.get('name'),'category':ldj.get('applicationCategory'),'rating':ldj.get('aggregateRating',{}).get('ratingValue'),'count':ldj.get('aggregateRating',{}).get('reviewCount'),'offers':ldj.get('offers',{}).get('price') if isinstance(ldj.get('offers'),dict) else None}
    subs=set(); ann={}; iap=[]; priv=[]; vids=set(); shots=0
    def f(o):
        if o.get('$kind') in ('ProductLockup','Lockup') or 'subtitle' in o and isinstance(o.get('subtitle'),str) and o.get('title'):
            if isinstance(o.get('subtitle'),str): subs.add((o.get('title'),o['subtitle']))
        if o.get('$kind')=='Annotation':
            items=o.get('items',[])
            txt=[]
            for it in items:
                if it.get('$kind')=='textPair': txt.append(f"{it.get('leadingText')}={it.get('trailingText')}")
                lt=it.get('linkableText',{}).get('styledText',{}).get('rawText') if isinstance(it.get('linkableText'),dict) else None
                if lt: txt.append(lt)
                if it.get('text'): txt.append(str(it.get('text')))
            ann[o.get('title')]=o.get('summary') if not txt else '; '.join(txt)[:900]
        if o.get('$kind')=='PrivacyType': priv.append(o.get('title'))
    walk(d,f)
    vids=set(re.findall(r'https://[^"]+?\.m3u8',s))
    shots=len(set(re.findall(r'is1-ssl\.mzstatic\.com/image/thumb/PurpleSource[^/"]*/v4/[^"/]+/[^"/]+/[^"/]+/[^"/]+\.(?:png|jpg|jpeg)',s)))
    web=re.findall(r'"actionUrl": "(https?://[^"]+)", "actionDetails": \{"type": "developer"',s)
    events='AppEventLockup' in s or '"appEvent"' in s
    ev=re.findall(r'"\$kind": "AppEvent"[^}]{0,400}',s)
    desc=re.search(r'"\$kind": "ProductDescription".{0,80}?"rawText": "(.*?)", "rawTextType"',s)
    eq='editorsChoice' in s and re.search(r'"editorsChoice": \{',s)
    r.update(subtitles=list(subs)[:6],annotations=ann,privacy=priv,video_previews=len(vids),screenshot_assets=shots,website=web[:1],app_events=len(ev),desc=(desc.group(1)[:1500] if desc else None))
    out[s_id]=r
json.dump(out,open(os.path.join(os.path.dirname(sys.argv[0]),'..','asdata.json'),'w'),indent=1,ensure_ascii=False)
for k,v in out.items():
    print('=====',k,v['name'],v['category'],v['rating'],v['count'])
    print(' subs',v['subtitles']); print(' web',v['website'],'vid',v['video_previews'],'shots',v['screenshot_assets'],'events',v['app_events'],'priv',v['privacy'])
    for a in ['Languages','In-App Purchases','Category','Size','Age Rating','Compatibility','Seller']: print(' ',a,':',v['annotations'].get(a))
