"""Local JSON-RPC wallet shim for testing modelhub-cli --send on Sepolia.

Set PROXY_CHAIN_ID for another chain (314159 = Filecoin Calibration).
Typed data is signed with only the types its primaryType uses.

Signs eth_sendTransaction / eth_signTypedData_v4 / eth_accounts with the key in
$TESTNET_KEY and forwards every other call to the upstream RPC. Binds to
127.0.0.1 only and never logs the key.
"""
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

from eth_account import Account
from web3 import Web3

UPSTREAM = sys.argv[1]
PORT = int(sys.argv[2])
CHAIN_ID = int(os.environ.get("PROXY_CHAIN_ID", "11155111"))
ACCOUNT = Account.from_key(os.environ["TESTNET_KEY"])
W3 = Web3(Web3.HTTPProvider(UPSTREAM, request_kwargs={"timeout": 60}))
assert W3.eth.chain_id == CHAIN_ID, "upstream chain id mismatch"


def handle(method, params):
    if method == "eth_accounts":
        return [ACCOUNT.address]
    if method == "eth_sendTransaction":
        tx = dict(params[0])
        if Web3.to_checksum_address(tx["from"]) != ACCOUNT.address:
            raise ValueError("from is not the test wallet")
        tx.pop("from")
        tx["chainId"] = CHAIN_ID
        tx["to"] = Web3.to_checksum_address(tx["to"])
        tx["nonce"] = W3.eth.get_transaction_count(ACCOUNT.address, "pending")
        tx["gas"] = int(W3.eth.estimate_gas({**tx, "from": ACCOUNT.address}) * 1.2)
        base = W3.eth.get_block("latest")["baseFeePerGas"]
        tip = W3.eth.max_priority_fee
        tx["maxPriorityFeePerGas"] = tip
        tx["maxFeePerGas"] = base * 2 + tip
        signed = ACCOUNT.sign_transaction(tx)
        return "0x" + W3.eth.send_raw_transaction(signed.raw_transaction).hex().removeprefix("0x")
    if method == "eth_signTypedData_v4":
        addr, doc = params
        if Web3.to_checksum_address(addr) != ACCOUNT.address:
            raise ValueError("signer is not the test wallet")
        full = json.loads(doc)
        keep, todo = set(), [full["primaryType"]]
        while todo:
            name = todo.pop()
            if name in keep or name not in full["types"]:
                continue
            keep.add(name)
            todo += [f["type"].split("[")[0] for f in full["types"][name]]
        types = {k: v for k, v in full["types"].items() if k in keep}
        sig = ACCOUNT.sign_typed_data(full["domain"], types, full["message"]).signature
        return "0x" + sig.hex().removeprefix("0x")
    return W3.provider.make_request(method, params)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_POST(self):
        req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        try:
            out = handle(req["method"], req.get("params", []))
            if isinstance(out, dict) and ("result" in out or "error" in out):
                resp = {**out, "id": req.get("id"), "jsonrpc": "2.0"}
            else:
                resp = {"jsonrpc": "2.0", "id": req.get("id"), "result": out}
            if req["method"] in ("eth_sendTransaction", "eth_signTypedData_v4"):
                print(f"[signer] {req['method']} ok", file=sys.stderr, flush=True)
        except Exception as exc:  # message only, never the key
            resp = {"jsonrpc": "2.0", "id": req.get("id"),
                    "error": {"code": -32000, "message": type(exc).__name__ + ": " + str(exc)[:300]}}
            print(f"[signer] {req['method']} error {resp['error']['message']}", file=sys.stderr, flush=True)
        body = json.dumps(resp).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


print(f"[signer] {ACCOUNT.address} on 127.0.0.1:{PORT}", file=sys.stderr, flush=True)
HTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
