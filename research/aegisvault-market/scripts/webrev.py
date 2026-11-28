import json,urllib.request,time,re,sys
exec(open("comp.py").read().split("countries=")[0])
countries="us gb ca au nz ie in sg za ph".split()
out={r["id"]:r for r in json.load(open("comp_reviews.json"))}
dec=json.JSONDecoder()
for aid,name in apps.items():
  n0=len(out)
  for c in countries:
    u=f"https://apps.apple.com/{c}/app/id{aid}"
    try: s=urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0"}),timeout=25).read().decode("utf-8","ignore")
    except Exception as e: print("fail",name,c,e,flush=True); time.sleep(5); continue
    for m in re.finditer(r'"review":\{"\$kind":"Review"',s):
      try: o,_=dec.raw_decode(s,m.start()+9)
      except Exception: continue
      k="web"+str(o.get("id"))
      if k in out: continue
      out[k]=dict(id=k,app=name,country=c,rating=o.get("rating"),title=o.get("title",""),body=o.get("contents",""),version="",date=(o.get("date") or "")[:10],dev_replied=bool(o.get("response")))
    time.sleep(2)
  print(name,len(out)-n0,flush=True)
  json.dump(list(out.values()),open("comp_reviews.json","w"),ensure_ascii=False)
print("TOTAL",len(out),flush=True)
