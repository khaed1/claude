import json,urllib.request,time,sys
APP="6758529311"
countries="us gb ca au sa ae eg kw qa bh om jo de fr es it nl in br mx tr se no ch ie nz sg ph za".split()
allr={};stats={}
for c in countries:
  for p in range(1,11):
    u=f"https://itunes.apple.com/{c}/rss/customerreviews/page={p}/id={APP}/sortby=mostrecent/json"
    for a in range(3):
      try: d=json.load(urllib.request.urlopen(u,timeout=20)); break
      except Exception as e: time.sleep(3); d=None
    if not d: print("fail",c,p,file=sys.stderr); break
    es=d.get("feed",{}).get("entry",[])
    if isinstance(es,dict): es=[es]
    es=[e for e in es if "im:rating" in e]
    if not es: break
    for e in es:
      allr[e["id"]["label"]]=dict(country=c,rating=int(e["im:rating"]["label"]),title=e["title"]["label"],body=e["content"]["label"],version=e["im:version"]["label"],date=e["updated"]["label"][:10],author=e["author"]["name"]["label"])
      stats[c]=stats.get(c,0)+1
    time.sleep(0.5)
    if len(es)<50: break
  time.sleep(0.5)
print(stats,len(allr))
json.dump(list(allr.values()),open("vaultaire_reviews.json","w"),ensure_ascii=False,indent=1)
