"""Records a narration script with ElevenLabs, one take per line, and stores per-word timings.
Usage: python3 scripts/voice.py voice/short1.json   (the key is added by the network, or set ELEVENLABS_API_KEY)"""
import base64, json, os, subprocess, sys
path = sys.argv[1]; d = json.load(open(path)); out = path[:-5]; os.makedirs(out, exist_ok=True)
key = ["-H", "xi-api-key: " + os.environ["ELEVENLABS_API_KEY"]] if os.environ.get("ELEVENLABS_API_KEY") else []
lines = d["lines"]; result = []
for i, l in enumerate(lines):
    f = f"{out}/{i:02d}"
    if not (os.path.exists(f + ".json") and json.load(open(f + ".json"))["text"] == l["text"]):
        body = {"text": l["text"], "model_id": d["model"], "voice_settings": d["settings"], "seed": 7,
                "previous_text": lines[i-1]["text"] if i else None, "next_text": lines[i+1]["text"] if i + 1 < len(lines) else None}
        r = subprocess.run(["curl", "-s", "-m", "90", *key, "-H", "Content-Type: application/json", "-d", json.dumps(body),
            f"https://api.elevenlabs.io/v1/text-to-speech/{d['voice_id']}/with-timestamps?output_format=mp3_44100_128"], capture_output=True, text=True)
        j = json.loads(r.stdout)
        if "audio_base64" not in j: sys.exit(r.stdout[:400])
        open(f + ".mp3", "wb").write(base64.b64decode(j["audio_base64"]))
        a = j["alignment"]; words = []; cur = None
        for c, s, e in zip(a["characters"], a["character_start_times_seconds"], a["character_end_times_seconds"]):
            if c.isspace(): cur = None; continue
            if cur is None: cur = {"w": "", "s": s, "e": e}; words.append(cur)
            cur["w"] += c; cur["e"] = e
        json.dump({"text": l["text"], "words": words}, open(f + ".json", "w"))
    w = json.load(open(f + ".json"))["words"]; result.append((l["id"], round(w[0]["s"], 2), round(w[-1]["e"], 2)))
for r in result: print(*r)
print("total speech", round(sum(r[2] for r in result), 1))
