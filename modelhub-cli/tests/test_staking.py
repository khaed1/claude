"""Offline unit coverage for the staking component with a mocked chain peer."""
from __future__ import annotations

import argparse
import io
import json
from contextlib import redirect_stderr, redirect_stdout
from types import SimpleNamespace

import pytest

from modelhub_cli import staking


class FakeChain:
    def __init__(self, values=None, failures=None):
        self.values = values or {}
        self.failures = failures or {}
        self.calls = []
        self.submits = []

    def call(self, args, name, method, params):
        self.calls.append((name, method, params))
        if method in self.failures:
            raise RuntimeError(self.failures[method])
        return self.values[method] if method != "supportedStablecoinAt" else self.values[method][params[0]]

    def submit(self, args, name, method, params):
        self.submits.append((name, method, params))
        return {"sent": bool(args.send), "to": "staking", "method": method, "preview": list(params)}


def ns(**kwargs):
    defaults = dict(force_v1_staking=False, send=False)
    defaults.update(kwargs)
    return SimpleNamespace(**defaults)


def run(fn, args):
    out, err = io.StringIO(), io.StringIO()
    with redirect_stdout(out), redirect_stderr(err):
        code = fn(args)
    return code, json.loads(out.getvalue()), err.getvalue()


@pytest.mark.parametrize("tokens", [[], ["0x1", "0x2"]])
def test_status_reads_zero_or_many_tokens(monkeypatch, tokens):
    fake = FakeChain({"owner": "o", "treasury": "t", "disputeResolver": "r",
                      "supportedStablecoinCount": len(tokens), "supportedStablecoinAt": tokens})
    monkeypatch.setattr(staking, "_chain", lambda: fake)
    code, result, err = run(staking._status, ns())
    assert code == 0
    assert [t["address"] for t in result["supportedTokens"]] == tokens
    assert "WARNING: SecurityStaking v1 held pending v2 fixes" in err


def test_status_preserves_partial_reads(monkeypatch):
    fake = FakeChain({"owner": "o", "treasury": "t", "disputeResolver": "r",
                      "supportedStablecoinCount": 3, "supportedStablecoinAt": ["a", "b", "c"]})
    # Fail one index only.
    original = fake.call
    def call(args, name, method, params):
        if method == "supportedStablecoinAt" and params == (1,):
            fake.calls.append((name, method, params)); raise RuntimeError("bad index")
        return original(args, name, method, params)
    fake.call = call
    monkeypatch.setattr(staking, "_chain", lambda: fake)
    code, result, _ = run(staking._status, ns())
    assert code == 1
    assert [t["index"] for t in result["supportedTokens"]] == [0, 2]
    assert result["errors"][0]["index"] == 1


def test_unforced_write_warns_and_makes_no_rpc(monkeypatch):
    fake = FakeChain()
    monkeypatch.setattr(staking, "_chain", lambda: fake)
    args = ns()
    _, err = io.StringIO(), io.StringIO()
    with redirect_stderr(err), pytest.raises(ValueError, match="frozen"):
        staking._write(args, "stakeWithTerms", (), None)
    assert fake.calls == fake.submits == []


def test_forced_preview_and_stale_terms(monkeypatch):
    fake = FakeChain({"currentTermsHash": bytes.fromhex("11" * 32)})
    monkeypatch.setattr(staking, "_chain", lambda: fake)
    expected = bytes.fromhex("22" * 32)
    with pytest.raises(ValueError, match="stale"):
        staking._write(ns(force_v1_staking=True), "stakeWithTerms", (),
                       ("currentTermsHash", (), expected))
    assert not fake.submits
    fake.values["currentTermsHash"] = expected
    # Direct call with a captured output verifies a forced preview is not sent.
    code, out, _ = run(lambda a: staking._write(a, "stakeWithTerms", (),
                    ("currentTermsHash", (), expected)), ns(force_v1_staking=True))
    assert code == 0 and out["sent"] is False


@pytest.mark.parametrize("method,params", [
    ("stakeWithTerms", (b"a" * 32, "token", 7, b"b" * 32)),
    ("commitChallengeInRound", (9, b"c" * 32, 5)),
])
def test_forced_sends_are_forwarded_in_contract_argument_order(monkeypatch, method, params):
    preflight = "currentTermsHash" if method == "stakeWithTerms" else "getPosition"
    values = {"getPosition": (0, 0, 0, 0, 0, 0, 0, 0, 4)}
    if method == "stakeWithTerms":
        values["currentTermsHash"] = params[3]
    fake = FakeChain(values)
    monkeypatch.setattr(staking, "_chain", lambda: fake)
    check = (preflight, (), params[3]) if method == "stakeWithTerms" else (
        preflight, (params[0],), ("next-round", params[2]))
    code, out, _ = run(lambda a: staking._write(a, method, params, check),
                       ns(force_v1_staking=True, send=True))
    assert code == 0 and out["sent"] is True
    assert fake.calls[0][1] == preflight
    assert fake.submits == [("SecurityStaking", method, params)]


def test_challenge_round_preflight_and_nonzero_commitment(monkeypatch):
    fake = FakeChain({"getPosition": (0, 0, 0, 0, 0, 0, 0, 0, 4)})
    monkeypatch.setattr(staking, "_chain", lambda: fake)
    with pytest.raises(ValueError, match="stale"):
        staking._write(ns(force_v1_staking=True), "commitChallengeInRound", (1, b"x", 4),
                       ("getPosition", (1,), ("next-round", 4)))
    with pytest.raises(ValueError, match="nonzero"):
        staking._challenge(ns(commitment="0x" + "00" * 32, position_id="1", round="1"))
