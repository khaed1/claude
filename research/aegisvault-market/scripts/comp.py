import json,urllib.request,time,sys,os
apps={417571834:"Private Photo Vault",510873505:"Keepsafe",1186436980:"Privault",1449239240:"SPV Secret Photo Vault",1174964304:"Secret Photo Album SA",867586326:"PV Secret Photo Album",1165276801:"Calculator# Hide Photos",448033053:"Secret Photo Vault Lock Photos",427701370:"SV Private Photo Vault PRO",1195429570:"Safe Lock",523488488:"Hide it Pro",471303390:"KYMS",1459036428:"Secret Photo Album ++",1462756877:"1Locker",488030828:"Best Secret Folder",1136259225:"InCalc",1259156494:"Darkbox",6446200267:"Calculator Lock Zipo"}
countries=["us","gb","ca","au"]
out={}
if os.path.exists("comp_reviews.json"): out={r["id"]:r for r in json.load(open("comp_reviews.json"))}
for aid,name in apps.items():
  n0=len(out)
  for c in countries:
    for p in range(1,11):
      u=f"https://itunes.apple.com/{c}/rss/customerreviews/page={p}/id={aid}/sortby=mostrecent/json"
      d=None
      for a in range(4):
        try: d=json.load(urllib.request.urlopen(u,timeout=20)); break
        except Exception as e: time.sleep(4*(a+1))
      if not d: print("fail",name,c,p,flush=True); break
      es=d.get("feed",{}).get("entry",[])
      if isinstance(es,dict): es=[es]
      es=[e for e in es if "im:rating" in e]
      for e in es:
        out[e["id"]["label"]]=dict(id=e["id"]["label"],app=name,country=c,rating=int(e["im:rating"]["label"]),title=e["title"]["label"],body=e["content"]["label"],version=e["im:version"]["label"],date=e["updated"]["label"][:10])
      time.sleep(0.6)
      if len(es)<50: break
  print(name,len(out)-n0,flush=True)
  json.dump(list(out.values()),open("comp_reviews.json","w"),ensure_ascii=False)
print("TOTAL",len(out))
