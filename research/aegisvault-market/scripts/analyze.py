import json,re,collections,sys
R=json.load(open("comp_reviews.json"))
themes={
 "data_loss":r"\b(lost|lose|losing|gone|disappear|deleted|wiped|vanish|missing)\b.{0,40}\b(photo|pic|video|everything|all|file|memor)|\ball (my )?(photos|pictures|videos) (are |were )?(gone|deleted|lost)",
 "new_phone_migration":r"new (iphone|phone|device)|switch(ed)? (phone|iphone)|transfer(r?ing)? (to|my)|restore|upgrade(d)? (my )?(phone|iphone)|migrat",
 "backup_export":r"\bbackup|back up|export|icloud|move (them|photos|pictures) (out|back)|get (my )?(photos|pictures) (out|back)",
 "subscription_price":r"subscri|paywall|pay ?wall|expensive|price|\$\d|money|charg|scam|rip ?off|free trial|premium|refund|cancel",
 "ads":r"\bads?\b|advert|commercial",
 "locked_out_password":r"forgot|forget|locked out|can.?t (get|log) in|reset (my )?(pin|password|passcode)|wrong (pin|password|passcode)|face ?id|passcode",
 "crash_bugs":r"crash|bug|glitch|freez|won.?t open|doesn.?t open|black screen|not working|stopped working|keeps closing|load(ing)? forever",
 "after_update":r"(since|after) (the )?(latest |last |new |recent )?update|updated",
 "support":r"support|customer service|contact|email(ed)? (them|the|you)|no response|respond|developer",
 "import_slow_quality":r"import|slow|quality|blurry|compress|resolution|takes forever|upload",
 "video_playback":r"video.{0,30}(play|won.?t|doesn.?t|sound|audio|stutter)|playback",
 "organization":r"album|folder|organi[sz]|sort|tag|search",
 "delete_original":r"delete (from|the) (camera roll|original|photos app|gallery)|recently deleted|camera roll",
 "privacy_trust":r"privacy|trust|encrypt|tracking|data (collection|sold)|spy|safe\?|secure\?",
 "decoy_disguise":r"decoy|fake|calculator|disguise|duress|break.?in|intruder",
 "storage":r"storage|space|gb\b|full",
}
C={k:re.compile(v,re.I) for k,v in themes.items()}
neg=[r for r in R if r["rating"]<=3]
print("total",len(R),"neg<=3",len(neg),"1star",sum(r["rating"]==1 for r in R))
print(collections.Counter(r["app"] for r in R).most_common())
cnt=collections.Counter(); apps=collections.defaultdict(set); poscnt=collections.Counter()
for r in R:
  t=r["title"]+" . "+r["body"]
  for k,c in C.items():
    if c.search(t):
      (cnt if r["rating"]<=3 else poscnt)[k]+=1
      if r["rating"]<=3: apps[k].add(r["app"])
print("\nTHEME | neg count | %neg | #apps | pos mentions")
for k,v in cnt.most_common(): print(f"{k:22} {v:5} {100*v/len(neg):5.1f}% {len(apps[k]):3} {poscnt[k]:5}")
json.dump({k:[r for r in neg if C[k].search(r['title']+' . '+r['body'])] for k in themes},open("by_theme.json","w"),ensure_ascii=False)
