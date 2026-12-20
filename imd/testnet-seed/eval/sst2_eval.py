"""SST-2 validation accuracy and CPU latency for a DistilBERT sequence classifier, in plain numpy.
usage: sst2_eval.py MODEL_DIR VALIDATION_PARQUET OUT_JSON"""
import json, sys, time, hashlib, platform
import numpy as np, pyarrow.parquet as pq
from safetensors.numpy import load_file
from tokenizers import BertWordPieceTokenizer

mdir, data, out = sys.argv[1:4]
cfg = json.load(open(f"{mdir}/config.json"))
W = {k: v.astype(np.float32) for k, v in load_file(f"{mdir}/model.safetensors").items()}
p = "distilbert."
tok = BertWordPieceTokenizer(f"{mdir}/vocab.txt", lowercase=True)
H, NH, L = cfg["dim"], cfg["n_heads"], cfg["n_layers"]

def ln(x, g, b, eps=1e-12):
    m = x.mean(-1, keepdims=True); v = ((x - m) ** 2).mean(-1, keepdims=True)
    return (x - m) / np.sqrt(v + eps) * g + b

from scipy.special import erf

def gelu(x):  # exact GELU, as in DistilBERT's "gelu" activation
    return 0.5 * x * (1 + erf(x / np.sqrt(2)))

def lin(x, name):
    return x @ W[name + ".weight"].T + W[name + ".bias"]

def forward(ids):
    n = len(ids)
    x = W[p + "embeddings.word_embeddings.weight"][ids] + W[p + "embeddings.position_embeddings.weight"][:n]
    x = ln(x, W[p + "embeddings.LayerNorm.weight"], W[p + "embeddings.LayerNorm.bias"])
    d = H // NH
    for i in range(L):
        q = f"{p}transformer.layer.{i}."
        Q = lin(x, q + "attention.q_lin").reshape(n, NH, d).transpose(1, 0, 2)
        K = lin(x, q + "attention.k_lin").reshape(n, NH, d).transpose(1, 0, 2)
        V = lin(x, q + "attention.v_lin").reshape(n, NH, d).transpose(1, 0, 2)
        s = Q @ K.transpose(0, 2, 1) / np.sqrt(d)
        s = np.exp(s - s.max(-1, keepdims=True)); s /= s.sum(-1, keepdims=True)
        a = (s @ V).transpose(1, 0, 2).reshape(n, H)
        x = ln(x + lin(a, q + "attention.out_lin"), W[q + "sa_layer_norm.weight"], W[q + "sa_layer_norm.bias"])
        f = lin(gelu(lin(x, q + "ffn.lin1")), q + "ffn.lin2")
        x = ln(x + f, W[q + "output_layer_norm.weight"], W[q + "output_layer_norm.bias"])
    h = np.maximum(lin(x[0], "pre_classifier"), 0)
    return lin(h, "classifier")

t = pq.read_table(data).to_pydict()
sents, labels = t["sentence"], t["label"]
label2id = {v.lower(): int(k) for k, v in cfg["id2label"].items()}
correct, times = 0, []
for s, y in zip(sents, labels):
    ids = tok.encode(s).ids[:512]
    t0 = time.perf_counter(); logits = forward(np.array(ids)); times.append(time.perf_counter() - t0)
    pred = int(np.argmax(logits))
    correct += int(pred == (label2id["positive"] if y == 1 else label2id["negative"]))
res = {
    "schema": "tessera.eval/1",
    "task": "sst2-validation-accuracy",
    "dataset": "stanfordnlp/sst2@8d51e7e4887a4caaa95b3fbebbf53c0490b58bbb data/validation-00000-of-00001.parquet",
    "datasetSha256": hashlib.sha256(open(data, "rb").read()).hexdigest(),
    "modelSha256": hashlib.sha256(open(f"{mdir}/model.safetensors", "rb").read()).hexdigest(),
    "examples": len(labels), "correct": correct, "accuracy": correct / len(labels),
    "latencyMsMedian": float(np.median(times) * 1000), "latencyMsMean": float(np.mean(times) * 1000),
    "runtime": f"numpy {np.__version__} float32, single thread batch 1, {platform.machine()}, python {platform.python_version()}",
    "method": "forward pass written in numpy from the safetensors weights; argmax of logits; label mapping from config.id2label",
}
open(out, "w").write(json.dumps(res, indent=2, sort_keys=True) + "\n")
print(json.dumps(res, indent=2))
