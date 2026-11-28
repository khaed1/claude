import json,urllib.request,time,os
exec(open("comp.py").read().split("countries=")[0])  # reuse apps dict
countries="us gb ca au nz ie in sg za ph".split()
out={r["id"]:r for r in json.load(open("comp_reviews.json"))}
def get(u):
  for a in range(2):
    try:
      d=json.load(urllib.request.urlopen(u,timeout=20))
      es=d.get("feed",{}).get("entry",[])
      if isinstance(es,dict): es=[es]
      es=[e for e in es if "im:rating" in e]
      if es: return es
    except Exception: pass
    time.sleep(6)
  return []
for aid,name in apps.items():
  n0=len(out)
  for c in countries:
    for s in ["mostrecent","mosthelpful"]:
      for e in get(f"https://itunes.apple.com/{c}/rss/customerreviews/page=1/id={aid}/sortby={s}/json"):
        out[e["id"]["label"]]=dict(id=e["id"]["label"],app=name,country=c,rating=int(e["im:rating"]["label"]),title=e["title"]["label"],body=e["content"]["label"],version=e["im:version"]["label"],date=e["updated"]["label"][:10])
      time.sleep(2)
  print(name,len(out)-n0,flush=True)
  json.dump(list(out.values()),open("comp_reviews.json","w"),ensure_ascii=False)
print("TOTAL",len(out),flush=True)
