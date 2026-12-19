"""Offline command tests. Only the absent manifest peer and HTTP are doubled."""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import sys
from types import ModuleType
from unittest.mock import Mock

import pytest
import requests

from modelhub_cli import pin, providers, validation

ENDPOINT = "https://storage.invalid"
README = "模型\r\nHello!\n".encode()
MANIFEST = {
    "schema": "modelhub.manifest/1",
    "repo": {"slug": "one/two"},
    "readme": {"path": "README.md"},
    "builds": [{"shards": [{"sources": [{"type": "future", "ref": "x"}]}]}],
}


@pytest.fixture(autouse=True)
def validator(monkeypatch):
    def validate(obj):
        if not isinstance(obj, dict) or obj.get("schema") != MANIFEST["schema"]:
            raise ValueError("invalid test schema")

    module = ModuleType("modelhub_cli.manifest")
    check = Mock(side_effect=validate)
    monkeypatch.setattr(module, "validate_manifest", check, raising=False)
    monkeypatch.setitem(sys.modules, module.__name__, module)
    return check


@pytest.fixture(autouse=True)
def post(monkeypatch):
    mock = Mock(side_effect=AssertionError("unexpected upload"))
    monkeypatch.setattr(requests, "post", mock)
    monkeypatch.delattr(requests.sessions.Session, "request")
    monkeypatch.setattr(providers, "PROVIDERS", providers.PROVIDERS.copy())
    return mock


@pytest.fixture
def manifest(tmp_path):
    path = tmp_path / "source.json"
    path.write_text(json.dumps(MANIFEST), encoding="utf-8")
    (tmp_path / "README.md").write_bytes(README)
    return path


def invoke(path, provider, *options):
    parser = argparse.ArgumentParser()
    pin.register(parser.add_subparsers(required=True))
    args = parser.parse_args(
        ["pin", str(path), "--provider", provider, *map(str, options)]
    )
    return args.handler(args)


def output(capsys):
    lines = capsys.readouterr().out.splitlines()
    assert len(lines) == 1
    return json.loads(lines[0])


def encode(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def transaction(bundle):
    signature = b"offline signature fixture"
    return {
        "target": "",
        "quantity": "0",
        "signature": encode(signature),
        "id": encode(hashlib.sha256(signature).digest()),
        "data": encode(bundle),
        "data_size": str(len(bundle)),
    }


def signed_options(manifest, **changes):
    path = manifest.with_name("signed.json")
    tx = transaction(pin.build_bundle(manifest))
    path.write_text(json.dumps({**tx, **changes}), encoding="utf-8")
    return ["--signed-tx", path]


def respond(post, body, status=200):
    response = requests.Response()
    response.status_code = status
    response._content = (
        body.encode() if isinstance(body, str) else json.dumps(body).encode()
    )
    post.side_effect = None
    post.return_value = response


SEND = ["--send", "--endpoint", ENDPOINT + "/"]


@pytest.mark.parametrize("provider", ["dry-run", "ipfs", "arweave"])
def test_preview(manifest, provider, post, validator, capsys):
    original = manifest.read_bytes()
    out = manifest.with_name("bundle.json")
    assert invoke(manifest, provider, "--bundle-out", out) == 0
    validator.assert_called_once_with(MANIFEST)
    expected = {
        **MANIFEST,
        "readme": {
            "path": "README.md",
            "sha256": hashlib.sha256(README).hexdigest(),
            "content": README.decode(),
        },
    }
    bundle = json.dumps(
        expected, ensure_ascii=False, sort_keys=True, separators=(",", ":")
    ).encode()
    assert out.read_bytes() == bundle
    assert manifest.read_bytes() == original
    assert manifest.with_name("README.md").read_bytes() == README
    result = output(capsys)
    assert result == {
        "manifestCID": validation.raw_cid(bundle),
        "provider": provider,
        "published": False,
    }
    manifest.write_text(
        json.dumps(MANIFEST, sort_keys=True, indent=4), encoding="utf-8"
    )
    invoke(manifest, provider, "--dry-run", "--endpoint", ENDPOINT)
    assert output(capsys) == result
    other = manifest.with_name("notes.md")
    other.write_bytes(README + b"!")
    invoke(manifest, provider, "--readme", other)
    assert output(capsys)["manifestCID"] != result["manifestCID"]
    post.assert_not_called()


def test_pinned_digest(manifest, post):
    manifest.write_text(
        json.dumps(
            {**MANIFEST, "readme": {"sha256": hashlib.sha256(README).hexdigest()}}
        ),
        encoding="utf-8",
    )
    invoke(manifest, "ipfs")
    manifest.with_name("README.md").write_bytes(b"changed")
    with pytest.raises(ValueError, match="SHA-256"):
        invoke(manifest, "ipfs", *SEND)
    post.assert_not_called()


@pytest.mark.parametrize(
    "bad", ["schema", "syntax", "duplicate", "missing", "readme", "utf8"]
)
def test_bad_files(manifest, bad, post, capsys):
    if bad == "missing":
        manifest.unlink()
    elif bad == "readme":
        manifest.with_name("README.md").unlink()
    elif bad == "utf8":
        manifest.with_name("README.md").write_bytes(b"\xff")
    else:
        manifest.write_bytes(
            {"schema": b"{}", "syntax": b"{", "duplicate": b'{"a":1,"a":2}'}[bad]
        )
    with pytest.raises(ValueError):
        invoke(manifest, "ipfs", *SEND)
    post.assert_not_called()
    assert not capsys.readouterr().out


@pytest.mark.parametrize("name", ["source.json", "README.md"])
def test_no_overwrite(manifest, name, post):
    path = manifest.with_name(name)
    original = path.read_bytes()
    with pytest.raises(ValueError):
        invoke(manifest, "ipfs", *SEND, "--bundle-out", path)
    assert path.read_bytes() == original
    post.assert_not_called()


@pytest.mark.parametrize("options", [("--dry-run", "--send"), ("--se",)])
def test_bad_flags(manifest, options, post):
    with pytest.raises(SystemExit) as exc:
        invoke(manifest, "ipfs", *options)
    assert exc.value.code == 2
    post.assert_not_called()


@pytest.mark.parametrize(
    ("provider", "options"),
    [
        ("dry-run", SEND),
        ("ipfs", ["--send"]),
        ("arweave", SEND),
        ("ipfs", ["--send", "--endpoint", "file:///tmp"]),
        ("ipfs", [*SEND, "--signed-tx", "unused"]),
        ("arweave", [*SEND, "--signed-tx", "missing"]),
    ],
)
def test_local_rejection(manifest, provider, options, post):
    with pytest.raises(ValueError):
        invoke(manifest, provider, *options)
    post.assert_not_called()


def test_plugin(manifest, post, capsys):
    plugin = Mock(scheme="ipfs")
    plugin.upload.return_value = validation.raw_cid(b"plugin response")
    providers.register_provider("alternate", plugin)
    invoke(manifest, "alternate")
    assert not output(capsys)["published"]
    plugin.upload.assert_not_called()
    invoke(manifest, "alternate", *SEND)
    plugin.upload.assert_called_once_with(
        pin.build_bundle(manifest), endpoint=ENDPOINT, signed_tx=None
    )
    assert output(capsys) == {
        "provider": "alternate",
        "published": True,
        "manifestCID": "ipfs://" + plugin.upload.return_value,
    }
    providers.register_provider("ipfs", plugin)
    plugin.upload.return_value = encode(bytes(32))
    with pytest.raises(ValueError):
        invoke(manifest, "ipfs", *SEND)
    post.assert_not_called()


def test_kubo(manifest, post, capsys):
    out = manifest.with_name("bundle")
    cid = validation.raw_cid(b"HTTP response")
    respond(post, {"Hash": cid})
    assert invoke(manifest, "ipfs", *SEND, "--bundle-out", out) == 0
    post.assert_called_once()
    args, kwargs = post.call_args
    assert args == (ENDPOINT + "/api/v0/add",)
    assert kwargs["params"] == {"pin": "true", "cid-version": "1"}
    assert kwargs["files"]["file"] == (
        "manifest.json",
        out.read_bytes(),
        "application/json",
    )
    assert kwargs["timeout"] and kwargs["allow_redirects"] is False
    assert output(capsys) == {
        "provider": "ipfs",
        "published": True,
        "manifestCID": "ipfs://" + cid,
    }


@pytest.mark.parametrize(
    "body",
    [
        "not json",
        {},
        [],
        {"Hash": None},
        {"Hash": "garbage"},
        {"Hash": encode(bytes(32))},
        {"Hash": "ar://" + encode(bytes(32))},
        {"Hash": "ipns://name"},
        {"Hash": "http://storage.invalid"},
        {"Hash": "https://storage.invalid"},
    ],
)
def test_invalid_kubo(manifest, post, body, capsys):
    respond(post, body)
    with pytest.raises(ValueError):
        invoke(manifest, "ipfs", *SEND)
    assert not capsys.readouterr().out


@pytest.mark.parametrize("ack", ["OK", "json"])
def test_arweave(manifest, post, capsys, ack):
    options = signed_options(manifest)
    tx = json.loads(options[1].read_bytes())
    invoke(manifest, "arweave", *options)
    assert output(capsys)["published"] is False
    post.assert_not_called()
    respond(post, "OK" if ack == "OK" else {"id": tx["id"]})
    assert invoke(manifest, "arweave", *SEND, *options) == 0
    post.assert_called_once()
    args, kwargs = post.call_args
    assert args == (ENDPOINT + "/tx",)
    assert kwargs["json"] == tx
    assert kwargs["timeout"] and kwargs["allow_redirects"] is False
    assert output(capsys) == {
        "provider": "arweave",
        "published": True,
        "manifestCID": "ar://" + tx["id"],
    }


@pytest.mark.parametrize(
    "changes",
    [
        {"data": encode(b"other")},
        {"target": "recipient"},
        {"quantity": "1"},
        {"quantity": False},
        {"id": encode(bytes(32))},
        {"id": validation.raw_cid(b"wrong")},
        {"signature": ""},
        {"signature": "!!"},
        {"signature": "A"},
        {"data_size": "0"},
    ],
)
def test_bad_transaction(manifest, post, changes):
    with pytest.raises(ValueError):
        invoke(manifest, "arweave", *SEND, *signed_options(manifest, **changes))
    post.assert_not_called()


@pytest.mark.parametrize(
    "body",
    ["rejected", {"id": validation.raw_cid(b"wrong")}, {"id": encode(bytes(32))}],
)
def test_bad_ack(manifest, post, body, capsys):
    respond(post, body)
    with pytest.raises(ValueError):
        invoke(manifest, "arweave", *SEND, *signed_options(manifest))
    assert not capsys.readouterr().out


@pytest.mark.parametrize("provider", ["ipfs", "arweave"])
@pytest.mark.parametrize("status", [307, 400, 503, None])
def test_http_errors(manifest, post, provider, status, capsys):
    options = signed_options(manifest) if provider == "arweave" else []
    if status is None:
        post.side_effect = requests.Timeout()
    else:
        respond(post, "OK" if options else {"Hash": validation.raw_cid(b"x")}, status)
    with pytest.raises(ValueError):
        invoke(manifest, provider, *SEND, *options)
    post.assert_called_once()
    assert not capsys.readouterr().out


def test_external_signing_round_trip(manifest, post, capsys):
    export = manifest.with_name("export.json")
    invoke(manifest, "arweave", "--bundle-out", export)
    assert output(capsys)["published"] is False
    tx = transaction(export.read_bytes())
    signed = manifest.with_name("signed.json")
    signed.write_text(json.dumps(tx), encoding="utf-8")
    readme = manifest.with_name("README.md")
    readme.write_bytes(README + b"changed")
    for mode in (["--dry-run"], SEND):
        with pytest.raises(ValueError, match="differs from bundle"):
            invoke(manifest, "arweave", *mode, "--signed-tx", signed)
    post.assert_not_called()
    readme.write_bytes(README)
    respond(post, "OK")
    invoke(manifest, "arweave", *SEND, "--signed-tx", signed)
    assert output(capsys)["manifestCID"] == "ar://" + tx["id"]
    assert post.call_args.kwargs["json"] == tx


@pytest.mark.parametrize(
    ("name", "scheme"),
    [
        ("dry-run", "ipfs"),
        ("ipfs", "ar"),
        ("arweave", "ipfs"),
        ("other", "https"),
    ],
)
def test_registry_schemes(name, scheme):
    with pytest.raises(ValueError):
        providers.register_provider(name, Mock(scheme=scheme))
