# Publishing `tessera-hub` to PyPI

After this, anyone can run `pip install tessera-hub` and get the `tessera`
command. Uploads come from GitHub Actions with **Trusted Publishing**: PyPI
trusts one workflow in one repository, and no password or API token is stored
anywhere.

The workflow is `.github/workflows/publish-tessera-hub.yml` at the repository
root. It runs when a tag `tessera-hub-v<version>` is pushed: it checks the tag
against `pyproject.toml`, runs the offline tests, builds the sdist and wheel,
runs `twine check`, then uploads.

## Before the first release: choose a licence

The repository has no licence file yet, so `pyproject.toml` declares none.
Without one, others have no clear right to use or share the code. Pick one
(for example Apache-2.0 or MIT), add a `LICENSE` file in `modelhub-cli/`, and
add to `[project]` in `pyproject.toml`:

```toml
license = "Apache-2.0"          # or "MIT"
license-files = ["LICENSE"]
```

(also check that the code taken from `goal-3795`, see `PATCHES.md`, allows it).

## One-time setup (about 10 minutes)

1. **Make a PyPI account** at <https://pypi.org/account/register/> and confirm
   the email address.
2. **Turn on two-factor authentication**: Account settings → "Add 2FA with
   authentication application" (or a security key). PyPI requires 2FA before
   you can add a publisher.
3. **Add a "pending publisher"** (this reserves the name `tessera-hub` for
   this workflow; the project is created on the first upload):
   - Go to <https://pypi.org/manage/account/publishing/>.
   - Under "Add a new pending publisher", choose **GitHub**, and fill in:

     | Field | Value |
     |---|---|
     | PyPI Project Name | `tessera-hub` |
     | Owner | `khaed1` |
     | Repository name | `claude` |
     | Workflow name | `publish-tessera-hub.yml` |
     | Environment name | `pypi` |

   - Click **Add**.
4. **Create the `pypi` environment on GitHub**: repository → Settings →
   Environments → New environment → name it `pypi`. Recommended: under
   "Deployment protection rules" tick **Required reviewers** and add yourself,
   so every upload waits for your click. Under "Deployment branches and tags",
   allow tags matching `tessera-hub-v*`.
5. Make sure the workflow file is on the default branch (`main`).

## Each release

1. Set the version in `modelhub-cli/pyproject.toml` (`version = "0.2.0"`) and in
   `modelhub-cli/src/modelhub_cli/__init__.py` (`__version__`), and merge to `main`.
2. Tag that commit and push the tag:

   ```sh
   git tag tessera-hub-v0.2.0
   git push origin tessera-hub-v0.2.0
   ```

3. Watch the "Publish tessera-hub" run under the repository's **Actions** tab.
   If you set Required reviewers, approve the `publish` job.
4. Check <https://pypi.org/project/tessera-hub/>, then on another machine:

   ```sh
   pip install tessera-hub
   tessera --version
   tessera pull HuggingFaceTB/SmolLM2-135M-Instruct
   ```

A version number can be uploaded only once. If a release is wrong, fix it and
release the next version (for example 0.2.1). You can "yank" a bad version on
PyPI so that `pip` stops choosing it.

## Try it first on TestPyPI (optional)

Repeat the setup on <https://test.pypi.org> (a separate account), with the
same pending-publisher values but environment `testpypi`, create that GitHub
environment, and add to the workflow's publish step:

```yaml
      - uses: pypa/gh-action-pypi-publish@release/v1
        with:
          repository-url: https://test.pypi.org/legacy/
```

Then `pip install -i https://test.pypi.org/simple/ --extra-index-url https://pypi.org/simple/ tessera-hub`.

## Build locally (no upload)

```sh
cd modelhub-cli
python -m pip install build twine
python -m build
python -m twine check --strict dist/*
python -m pytest checks/test_release.py   # installs the wheel offline and drives it
```
