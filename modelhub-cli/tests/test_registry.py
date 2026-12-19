"""Offline tests for ``modelhub_cli.registry`` (repo create, commit push).

``chain`` and ``eip712`` are replaced by doubles injected through
``sys.modules``. No RPC, wallet, signature or network access happens here.
"""

from __future__ import annotations

import argparse
import base64
import json
import sys
from dataclasses import dataclass, field
from typing import Any

import modelhub_cli
import pytest
from eth_utils import keccak, to_checksum_address

from modelhub_cli import registry
from modelhub_cli.validation import raw_cid

ZERO = bytes(32)
REPO_ID_HEX = "0x73476c987d7c524fefe4d52e5c53e07141888994c81e339e494278847656548d"
REPO_ID = bytes.fromhex(REPO_ID_HEX[2:])
HEAD_A = bytes.fromhex("aa" * 32)
HEAD_B = bytes.fromhex("bb" * 32)
BASE_HEX = "0x" + "11" * 32
ARWEAVE_ID = "A" * 43  # 43 base64url chars of 32 zero bytes: canonical
IPFS_V0 = "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG"
SIGNER = "0x" + "ab" * 20


@dataclass
class FakeChain:
    """Chain double: records calls and returns canned values."""

    repo_exists: bool = True
    head: Any = ZERO
    calls: list[tuple[str, tuple[Any, ...]]] = field(default_factory=list)
    submits: list[tuple[str, str, tuple[Any, ...], bool]] = field(default_factory=list)
    option_calls: list[tuple[argparse.ArgumentParser, bool]] = field(default_factory=list)

    def add_options(self, parser: argparse.ArgumentParser, *, write: bool = False) -> None:
        self.option_calls.append((parser, write))
        parser.add_argument("--rpc-url", default=None, metavar="URL")
        parser.add_argument("--registry", default=None, metavar="ADDRESS")
        parser.add_argument("--adapter", default=None, metavar="ADDRESS")
        parser.add_argument("--staking", default=None, metavar="ADDRESS")
        parser.add_argument("--from", dest="sender", default=None, metavar="ADDRESS")
        mode = parser.add_mutually_exclusive_group()
        mode.add_argument("--dry-run", dest="dry_run", action="store_true")
        mode.add_argument("--send", action="store_true")

    def call(self, args: argparse.Namespace, name: str, method: str, params: tuple[Any, ...]) -> Any:
        assert isinstance(params, tuple), "params must be a tuple"
        self.calls.append((method, params))
        if method == "repoExists":
            return self.repo_exists
        if method == "headOf":
            return self.head
        raise AssertionError(f"unexpected read {method}")

    def submit(self, args: argparse.Namespace, name: str, method: str, params: tuple[Any, ...]) -> dict[str, Any]:
        assert isinstance(params, tuple), "params must be a tuple"
        self.submits.append((name, method, params, args.send))
        return {"ok": True, "method": method, "sent": args.send}


@dataclass
class FakeEip712:
    calls: list[tuple[argparse.Namespace, bytes, bytes, str, str]] = field(default_factory=list)

    def push_by_sig(
        self,
        args: argparse.Namespace,
        repo_id: bytes,
        parent_hash: bytes,
        manifest_cid: str,
        changelog_uri: str,
    ) -> dict[str, Any]:
        self.calls.append((args, repo_id, parent_hash, manifest_cid, changelog_uri))
        return {"signed": True, "via": "pushCommitBySig"}


class Harness:
    def __init__(self, chain: FakeChain, eip: FakeEip712, monkeypatch: pytest.MonkeyPatch) -> None:
        self.chain = chain
        self.eip = eip
        self._mp = monkeypatch

    def parser(self) -> argparse.ArgumentParser:
        parser = argparse.ArgumentParser(prog="modelhub", allow_abbrev=False)
        sub = parser.add_subparsers(dest="command", required=True)
        registry.register(sub)
        return parser

    def parse(self, argv: list[str]) -> argparse.Namespace:
        return self.parser().parse_args(argv)

    def run(self, argv: list[str]) -> int:
        args = self.parse(argv)
        return int(args.handler(args))


@pytest.fixture
def h(monkeypatch: pytest.MonkeyPatch) -> Harness:
    chain = FakeChain()
    eip = FakeEip712()
    monkeypatch.setitem(sys.modules, "modelhub_cli.chain", chain)
    monkeypatch.setitem(sys.modules, "modelhub_cli.eip712", eip)
    monkeypatch.setattr(modelhub_cli, "chain", chain, raising=False)
    monkeypatch.setattr(modelhub_cli, "eip712", eip, raising=False)
    return Harness(chain, eip, monkeypatch)


def _json_out(capsys: pytest.CaptureFixture[str]) -> dict[str, Any]:
    out = capsys.readouterr().out
    loaded = json.loads(out)
    assert isinstance(loaded, dict)
    return loaded


def _push_argv(*extra: str, cid: str = raw_cid(b"hello"), parent: str = "0x" + "00" * 32) -> list[str]:
    return [
        "commit", "push",
        "--repo-id", REPO_ID_HEX,
        "--parent-hash", parent,
        "--manifest-cid", cid,
        *extra,
    ]


# --- selectors, ids, enum --------------------------------------------------
def test_abi_selectors_match_26d45bc_signatures() -> None:
    assert "0x" + keccak(b"createRepo(string,bytes32,uint8)")[:4].hex() == "0x13a1dff0"
    assert "0x" + keccak(b"pushCommit(bytes32,bytes32,string,string)")[:4].hex() == "0xf17cad3f"


def test_repo_id_is_keccak_of_utf8_slug() -> None:
    assert registry.repo_id_for_slug("acme/base-model") == REPO_ID_HEX


def test_relation_enum_order_is_fixed() -> None:
    assert registry.RELATIONS == ("BASE", "FINETUNE", "QUANTIZED", "ADAPTER", "MERGE")


# --- argparse -------------------------------------------------------------
def test_create_argparse_defaults_and_handler(h: Harness) -> None:
    args = h.parse(["repo", "create", "--slug", "acme/base-model", "--relation", "BASE"])
    assert args.slug == "acme/base-model"
    assert args.relation == "BASE"
    assert args.base_repo_id is None
    assert args.send is False
    assert args.handler is registry.handle_create


def test_push_argparse_defaults_and_handler(h: Harness) -> None:
    args = h.parse(_push_argv())
    assert args.changelog_uri == ""
    assert args.via_eip712 is False
    assert args.signer is None
    assert args.deadline is None
    assert args.send is False
    assert args.handler is registry.handle_push


def test_leaf_options_are_added_in_exact_order(h: Harness) -> None:
    h.parser()
    create_parser, create_write = h.chain.option_calls[0]
    push_parser, push_write = h.chain.option_calls[1]
    assert create_write is True and push_write is True
    create_opts = [o for a in create_parser._actions for o in a.option_strings]
    push_opts = [o for a in push_parser._actions for o in a.option_strings]
    assert create_opts == [
        "-h", "--help", "--slug", "--relation", "--base-repo-id",
        "--rpc-url", "--registry", "--adapter", "--staking", "--from", "--dry-run", "--send",
    ]
    assert push_opts == [
        "-h", "--help", "--repo-id", "--parent-hash", "--manifest-cid", "--changelog-uri",
        "--via-eip712", "--signer", "--deadline",
        "--rpc-url", "--registry", "--adapter", "--staking", "--from", "--dry-run", "--send",
    ]


def test_send_and_from_parse_into_namespace(h: Harness) -> None:
    args = h.parse(["repo", "create", "--slug", "acme/x", "--relation", "BASE", "--from", SIGNER, "--send"])
    assert args.send is True
    assert args.sender == SIGNER


def test_allow_abbrev_is_disabled(h: Harness) -> None:
    with pytest.raises(SystemExit):
        h.parse(["repo", "create", "--sl", "acme/x", "--relation", "BASE"])
    with pytest.raises(SystemExit):
        h.parse(["commit", "push", "--repo", REPO_ID_HEX, "--parent-hash", "0x" + "00" * 32,
                 "--manifest-cid", raw_cid(b"x")])


def test_subcommands_are_required(h: Harness) -> None:
    with pytest.raises(SystemExit):
        h.parse(["repo"])
    with pytest.raises(SystemExit):
        h.parse(["commit"])


def test_relation_choices_are_enforced(h: Harness) -> None:
    with pytest.raises(SystemExit):
        h.parse(["repo", "create", "--slug", "acme/x", "--relation", "base"])


# --- repo create ----------------------------------------------------------
def test_create_base_dry_run_encodes_zero_base_and_relation_0(h: Harness, capsys: pytest.CaptureFixture[str]) -> None:
    assert h.run(["repo", "create", "--slug", "acme/base-model", "--relation", "BASE"]) == 0
    assert h.chain.calls == []
    assert h.chain.submits == [("ModelRegistry", "createRepo", ("acme/base-model", ZERO, 0), False)]
    out = _json_out(capsys)
    assert out["repoId"] == REPO_ID_HEX
    assert out["ok"] is True


def test_create_base_accepts_explicit_zero_base(h: Harness) -> None:
    assert h.run(["repo", "create", "--slug", "acme/x", "--relation", "BASE", "--base-repo-id", "0x" + "00" * 32]) == 0
    assert h.chain.submits[0][2] == ("acme/x", ZERO, 0)


@pytest.mark.parametrize(
    ("relation", "code"),
    [("FINETUNE", 1), ("QUANTIZED", 2), ("ADAPTER", 3), ("MERGE", 4)],
)
def test_derivative_relations_use_enum_and_base(h: Harness, relation: str, code: int) -> None:
    assert h.run(["repo", "create", "--slug", "acme/child", "--relation", relation, "--base-repo-id", BASE_HEX]) == 0
    assert h.chain.submits[0][2] == ("acme/child", bytes.fromhex("11" * 32), code)


def test_base_with_nonzero_base_is_refused(h: Harness) -> None:
    with pytest.raises(ValueError, match="BASE"):
        h.run(["repo", "create", "--slug", "acme/x", "--relation", "BASE", "--base-repo-id", BASE_HEX])
    assert h.chain.submits == [] and h.chain.calls == []


@pytest.mark.parametrize("relation", ["FINETUNE", "QUANTIZED", "ADAPTER", "MERGE"])
def test_derivative_without_base_is_refused(h: Harness, relation: str) -> None:
    with pytest.raises(ValueError, match="require --base-repo-id"):
        h.run(["repo", "create", "--slug", "acme/x", "--relation", relation])
    assert h.chain.submits == []


@pytest.mark.parametrize("relation", ["FINETUNE", "MERGE"])
def test_derivative_with_zero_base_is_refused(h: Harness, relation: str) -> None:
    with pytest.raises(ValueError, match="nonzero"):
        h.run(["repo", "create", "--slug", "acme/x", "--relation", relation, "--base-repo-id", "0x" + "00" * 32])
    assert h.chain.submits == []


@pytest.mark.parametrize(
    "bad",
    ["0x1234", "0x" + "11" * 31, "0x" + "11" * 33, "11" * 32, "0x" + "zz" * 32, "0X" + "11" * 32],
)
def test_malformed_base_bytes32_is_refused(h: Harness, bad: str) -> None:
    with pytest.raises(ValueError):
        h.run(["repo", "create", "--slug", "acme/x", "--relation", "FINETUNE", "--base-repo-id", bad])
    assert h.chain.submits == [] and h.chain.calls == []


@pytest.mark.parametrize(
    "slug",
    ["a", "ab", "Acme/base", "-acme", "acme-", "acme base", "acme\u00e9x", "a" * 97, ""],
)
def test_invalid_slug_is_refused_before_rpc(h: Harness, slug: str) -> None:
    with pytest.raises(ValueError):
        # "--slug=" form so a leading "-" is not read as an option
        h.run(["repo", "create", f"--slug={slug}", "--relation", "BASE", "--send"])
    assert h.chain.submits == [] and h.chain.calls == []


def test_create_send_checks_base_exists_and_submits(h: Harness) -> None:
    h.run(["repo", "create", "--slug", "acme/child", "--relation", "FINETUNE", "--base-repo-id", BASE_HEX, "--send"])
    assert h.chain.calls == [("repoExists", (bytes.fromhex("11" * 32),))]
    assert h.chain.submits == [("ModelRegistry", "createRepo", ("acme/child", bytes.fromhex("11" * 32), 1), True)]


def test_create_send_refuses_missing_base(h: Harness) -> None:
    h.chain.repo_exists = False
    with pytest.raises(ValueError, match="does not exist"):
        h.run(["repo", "create", "--slug", "acme/child", "--relation", "FINETUNE", "--base-repo-id", BASE_HEX, "--send"])
    assert h.chain.submits == []


def test_create_send_base_relation_does_no_existence_check(h: Harness) -> None:
    h.run(["repo", "create", "--slug", "acme/base", "--relation", "BASE", "--send"])
    assert h.chain.calls == []
    assert h.chain.submits[0][3] is True


def test_create_dry_run_does_no_existence_check(h: Harness) -> None:
    h.chain.repo_exists = False
    h.run(["repo", "create", "--slug", "acme/child", "--relation", "FINETUNE", "--base-repo-id", BASE_HEX])
    assert h.chain.calls == []
    assert h.chain.submits[0][3] is False


# --- commit push: direct --------------------------------------------------
def test_push_direct_dry_run_is_offline_and_preserves_strings(h: Harness, capsys: pytest.CaptureFixture[str]) -> None:
    cid = raw_cid(b"hello")
    assert h.run(_push_argv(cid=cid)) == 0
    assert h.chain.calls == []
    name, method, params, sent = h.chain.submits[0]
    assert (name, method, sent) == ("ModelRegistry", "pushCommit", False)
    assert params == (REPO_ID, ZERO, cid, "")
    assert _json_out(capsys)["method"] == "pushCommit"


def test_push_direct_preserves_changelog_uri(h: Harness) -> None:
    uri = "ipfs://bafy/changelog.md"
    h.run(_push_argv("--changelog-uri", uri))
    assert h.chain.submits[0][2][3] == uri


@pytest.mark.parametrize(
    "cid",
    [
        "ipns://k51qzi5uqu5dgdqsv4h2oc6e2pp1spxq3m4r3ceg2yk2h3c6b1w1mv7r0fxxuc",
        "https://example.com/manifest.json",
        "http://example.com/manifest.json",
        "ipfs://" + "Qm" + "x" * 44,
        "/ipfs/" + IPFS_V0,
        "ar://" + "A" * 42,
        "A" * 42,
        "Qm" + "x" * 10,
        "IPFS://" + raw_cid(b"hello"),
        "AR://" + ARWEAVE_ID,
        "x" * 129,
        "",
        "bafy with space",
    ],
)
def test_push_refuses_mutable_or_malformed_cid_without_rpc(h: Harness, cid: str) -> None:
    with pytest.raises(ValueError):
        h.run(["commit", "push", "--repo-id", REPO_ID_HEX, "--parent-hash", "0x" + "00" * 32,
               "--manifest-cid", cid, "--send"])
    assert h.chain.calls == [] and h.chain.submits == [] and h.eip.calls == []


@pytest.mark.parametrize(
    "cid",
    [raw_cid(b"hello"), "ipfs://" + raw_cid(b"hello"), IPFS_V0, ARWEAVE_ID, "ar://" + ARWEAVE_ID],
)
def test_push_accepts_valid_ipfs_and_arweave_ids(h: Harness, cid: str) -> None:
    h.run(_push_argv(cid=cid))
    assert h.chain.submits[0][2][2] == cid


def test_push_refuses_changelog_over_256_bytes(h: Harness) -> None:
    with pytest.raises(ValueError, match="256"):
        h.run(_push_argv("--changelog-uri", "x" * 257))
    assert h.chain.submits == []


def test_push_counts_changelog_in_utf8_bytes(h: Harness) -> None:
    with pytest.raises(ValueError, match="256"):
        h.run(_push_argv("--changelog-uri", "\u00e9" * 129))  # 258 bytes
    assert h.chain.submits == []


def test_push_accepts_changelog_of_exactly_256_bytes(h: Harness) -> None:
    h.run(_push_argv("--changelog-uri", "x" * 256))
    assert len(h.chain.submits[0][2][3].encode()) == 256


@pytest.mark.parametrize("parent", ["0x" + "00" * 31, "0x" + "00" * 33, "00" * 32])
def test_push_refuses_malformed_parent(h: Harness, parent: str) -> None:
    with pytest.raises(ValueError):
        h.run(_push_argv(parent=parent))
    assert h.chain.submits == []


def test_push_refuses_zero_repo_id(h: Harness) -> None:
    with pytest.raises(ValueError, match="nonzero"):
        h.run(["commit", "push", "--repo-id", "0x" + "00" * 32, "--parent-hash", "0x" + "00" * 32,
               "--manifest-cid", raw_cid(b"x")])
    assert h.chain.submits == []


def test_push_send_first_commit_allows_zero_parent(h: Harness) -> None:
    h.chain.head = ZERO
    h.run(_push_argv("--send"))
    assert [c[0] for c in h.chain.calls] == ["repoExists", "headOf"]
    assert h.chain.submits[0][3] is True


def test_push_send_first_commit_refuses_nonzero_parent(h: Harness) -> None:
    h.chain.head = ZERO
    with pytest.raises(ValueError, match="first commit"):
        h.run(_push_argv("--send", parent="0x" + "cc" * 32))
    assert h.chain.submits == []


def test_push_send_refuses_stale_parent(h: Harness) -> None:
    h.chain.head = HEAD_A
    with pytest.raises(ValueError, match="stale"):
        h.run(_push_argv("--send", parent="0x" + "bb" * 32))
    assert h.chain.submits == []


def test_push_send_refuses_zero_parent_when_head_exists(h: Harness) -> None:
    h.chain.head = HEAD_A
    with pytest.raises(ValueError, match="stale"):
        h.run(_push_argv("--send"))
    assert h.chain.submits == []


def test_push_send_accepts_current_head_as_parent(h: Harness) -> None:
    h.chain.head = HEAD_B
    h.run(_push_argv("--send", parent="0x" + "bb" * 32))
    assert h.chain.calls == [("repoExists", (REPO_ID,)), ("headOf", (REPO_ID,))]
    assert h.chain.submits[0][2][1] == HEAD_B and h.chain.submits[0][3] is True


def test_push_send_refuses_unknown_repo(h: Harness) -> None:
    h.chain.repo_exists = False
    with pytest.raises(ValueError, match="does not exist"):
        h.run(_push_argv("--send"))
    assert h.chain.submits == []
    assert [c[0] for c in h.chain.calls] == ["repoExists"]


def test_push_dry_run_does_not_read_chain_state(h: Harness) -> None:
    h.chain.repo_exists = False
    h.chain.head = HEAD_A
    h.run(_push_argv())
    assert h.chain.calls == []
    assert h.chain.submits[0][3] is False


# --- commit push: signature-only flags in direct mode -----------------------
def test_signer_in_direct_mode_is_refused(h: Harness) -> None:
    with pytest.raises(ValueError, match="--via-eip712"):
        h.run(_push_argv("--signer", SIGNER))
    assert h.chain.submits == [] and h.eip.calls == []


def test_deadline_in_direct_mode_is_refused(h: Harness) -> None:
    with pytest.raises(ValueError, match="--via-eip712"):
        h.run(_push_argv("--deadline", "1900000000"))
    assert h.chain.submits == [] and h.eip.calls == []


# --- commit push: signed (--via-eip712) -------------------------------------
def test_via_eip712_routes_validated_values_to_signed_path(h: Harness, capsys: pytest.CaptureFixture[str]) -> None:
    cid = "ipfs://" + raw_cid(b"hello")
    assert h.run(_push_argv("--via-eip712", "--changelog-uri", "ar://" + ARWEAVE_ID, "--signer", SIGNER,
                            "--deadline", "1900000000", cid=cid, parent="0x" + "bb" * 32)) == 0
    assert h.chain.calls == [] and h.chain.submits == []
    assert len(h.eip.calls) == 1
    args, repo_id, parent, manifest_cid, changelog = h.eip.calls[0]
    assert repo_id == REPO_ID and isinstance(repo_id, bytes)
    assert parent == bytes.fromhex("bb" * 32) and isinstance(parent, bytes)
    assert manifest_cid == cid
    assert changelog == "ar://" + ARWEAVE_ID
    assert args.signer == to_checksum_address(SIGNER)
    assert args.deadline == 1900000000
    assert _json_out(capsys) == {"signed": True, "via": "pushCommitBySig"}


def test_via_eip712_signer_is_checksummed(h: Harness) -> None:
    h.run(_push_argv("--via-eip712", "--signer", SIGNER.lower()))
    assert h.eip.calls[0][0].signer == to_checksum_address(SIGNER)


def test_via_eip712_defaults_leave_signer_and_deadline_unset(h: Harness) -> None:
    h.run(_push_argv("--via-eip712"))
    args = h.eip.calls[0][0]
    assert args.signer is None and args.deadline is None


@pytest.mark.parametrize("signer", ["0x" + "00" * 20, "0x1234", "not-an-address"])
def test_via_eip712_refuses_bad_signer(h: Harness, signer: str) -> None:
    with pytest.raises(ValueError):
        h.run(_push_argv("--via-eip712", "--signer", signer))
    assert h.eip.calls == []


@pytest.mark.parametrize("deadline", ["0", "-5", str(2**256)])
def test_via_eip712_refuses_out_of_range_deadline(h: Harness, deadline: str) -> None:
    with pytest.raises(ValueError, match="deadline"):
        h.run(_push_argv("--via-eip712", "--deadline", deadline))
    assert h.eip.calls == []


def test_via_eip712_refuses_bad_cid_before_signing(h: Harness) -> None:
    with pytest.raises(ValueError):
        h.run(_push_argv("--via-eip712", "--signer", SIGNER, cid="ipns://k51qzi5uqu5dgdqsv4h2oc6e2pp1spxq3m4r3ceg2yk2h3c6b1w1mv7r0fxxuc"))
    assert h.eip.calls == [] and h.chain.calls == []


def test_via_eip712_refuses_changelog_over_limit_before_signing(h: Harness) -> None:
    with pytest.raises(ValueError, match="256"):
        h.run(_push_argv("--via-eip712", "--changelog-uri", "x" * 300))
    assert h.eip.calls == []


def test_via_eip712_refuses_bad_parent_before_signing(h: Harness) -> None:
    with pytest.raises(ValueError):
        h.run(_push_argv("--via-eip712", parent="0x1234"))
    assert h.eip.calls == []


def test_via_eip712_send_without_deadline_warns_on_stderr(h: Harness, capsys: pytest.CaptureFixture[str]) -> None:
    h.run(_push_argv("--via-eip712", "--send"))
    captured = capsys.readouterr()
    assert "warning: no --deadline" in captured.err
    assert json.loads(captured.out) == {"signed": True, "via": "pushCommitBySig"}


def test_signed_flags_parse_as_defaults_then_values(h: Harness) -> None:
    args = h.parse(_push_argv("--via-eip712", "--signer", SIGNER, "--deadline", "42", "--send"))
    assert args.via_eip712 is True
    assert args.signer == SIGNER
    assert args.deadline == 42
    assert args.send is True


def test_success_output_is_one_json_object(h: Harness, capsys: pytest.CaptureFixture[str]) -> None:
    h.run(["repo", "create", "--slug", "acme/base-model", "--relation", "BASE"])
    out = capsys.readouterr().out
    assert out.count("\n") >= 1
    assert json.loads(out)["repoId"] == REPO_ID_HEX
