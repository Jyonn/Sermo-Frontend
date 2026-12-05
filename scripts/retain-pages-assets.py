"""Keep immutable files from recent Sermo Pages releases in the next deployment."""

import json
import os
import re
import shutil
import subprocess
import tarfile
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory


MAX_PREVIOUS_RELEASES = 5
HASHED_ASSET = re.compile(r"[\w.-]+-[\w-]{8,}\.[\w]+")


def gh_json(path):
    return json.loads(subprocess.check_output(["gh", "api", path], text=True))


def copy_hashed_file(source, name, output):
    if not HASHED_ASSET.fullmatch(name):
        return False
    destination = output / name
    if destination.exists():
        return False
    with destination.open("xb") as handle:
        shutil.copyfileobj(source, handle)
    return True


def copy_assets(directory, artifact_name, output):
    count = 0
    if artifact_name == "frontend-compiled-assets":
        for asset in directory.iterdir():
            if asset.is_file() and not asset.is_symlink():
                with asset.open("rb") as source:
                    count += copy_hashed_file(source, asset.name, output)
    else:
        # The first run can recover prior builds from the existing Pages artifacts.
        with tarfile.open(directory / "artifact.tar") as archive:
            for entry in archive:
                path = PurePosixPath(entry.name)
                if entry.isfile() and path.parent == PurePosixPath("assets") and HASHED_ASSET.fullmatch(path.name):
                    with archive.extractfile(entry) as source:
                        count += copy_hashed_file(source, path.name, output)
    return count


def retain(repository, output):
    runs = gh_json(f"repos/{repository}/actions/workflows/deploy-pages.yml/runs?branch=master&status=success&per_page={MAX_PREVIOUS_RELEASES}")
    if not output.is_dir():
        raise FileNotFoundError(output)
    for run in runs["workflow_runs"]:
        run_id = run["id"]
        info = gh_json(f"repos/{repository}/actions/runs/{run_id}/artifacts")
        names = {entry["name"] for entry in info["artifacts"] if not entry["expired"]}
        artifact = next((name for name in ("frontend-compiled-assets", "github-pages") if name in names), None)
        if not artifact:
            continue
        with TemporaryDirectory(prefix="frienden-assets-") as temporary:
            subprocess.run(["gh", "run", "download", str(run_id), "-R", repository, "-n", artifact, "-D", temporary], check=True)
            count = copy_assets(Path(temporary), artifact, output)
        print(f"Kept {count} immutable assets from Pages run {run_id}", flush=True)


if __name__ == "__main__":
    retain(os.environ["GITHUB_REPOSITORY"], Path("dist/assets"))
