"""Populate local assets and verify offline readiness from the repository root."""

import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.config import get_settings
from app.knowledge_graph import validate_graph
from app.modules_repo import ModulesRepository

MEDIA = ROOT / "frontend/public/mediapipe"
SOURCE = ROOT / "frontend/node_modules/@mediapipe/tasks-vision/wasm"
HAND_URL = ("https://storage.googleapis.com/mediapipe-models/hand_landmarker/"
            "hand_landmarker/float16/1/hand_landmarker.task")
WASM_FILES = [f"vision_wasm{variant}_internal.{ext}"
              for variant in ("", "_module", "_nosimd") for ext in ("js", "wasm")]


def wasm(install):
    for name in WASM_FILES:
        source, target = SOURCE / name, MEDIA / "wasm" / name
        data = source.read_bytes()
        if not data or (name.endswith(".wasm") and not data.startswith(b"\0asm")):
            raise ValueError(f"Invalid {source}")
        if not target.exists() or target.read_bytes() != data:
            if not install:
                raise ValueError(f"Missing or outdated {target}")
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)


def validate_hand(path):
    with zipfile.ZipFile(path) as archive:
        for name in ("hand_detector.tflite", "hand_landmarks_detector.tflite"):
            if archive.read(name)[4:8] != b"TFL3":
                raise ValueError(f"Invalid {name}")


def hand(install):
    path = MEDIA / "hand_landmarker.task"
    try:
        validate_hand(path)
        return
    except (OSError, zipfile.BadZipFile, KeyError, ValueError):
        if not install:
            raise
    MEDIA.mkdir(parents=True, exist_ok=True)
    partial = path.with_suffix(".part")
    try:
        urllib.request.urlretrieve(HAND_URL, partial)
        validate_hand(partial)
        partial.replace(path)
    finally:
        partial.unlink(missing_ok=True)


def load_model(name):
    cfg = get_settings()
    if name == "whisper":
        from faster_whisper import WhisperModel
        from faster_whisper.utils import download_model

        path = Path(cfg.whisper_model_size)
        if not path.is_dir():
            path = Path(download_model(cfg.whisper_model_size,
                                       local_files_only=os.getenv("HF_HUB_OFFLINE") == "1"))
        if not (path / "tokenizer.json").is_file():
            raise ValueError(f"Missing tokenizer in {path}")
        WhisperModel(str(path), device="cpu", compute_type="int8")
    elif name == "kokoro":
        import en_core_web_sm  # noqa: F401
        from kokoro import KPipeline

        voice = cfg.kokoro_voice.removesuffix(".pt")
        local = cfg.kokoro_voices_dir / f"{voice}.pt"
        pipeline = KPipeline(lang_code=cfg.kokoro_language, repo_id="hexgrad/Kokoro-82M")
        if not list(pipeline("Ready.", voice=str(local) if local.is_file() else voice)):
            raise ValueError("No audio generated")
    else:
        from fastrtc import get_silero_model

        if get_silero_model() is None:
            raise ValueError("Silero VAD unavailable")


def probe(name, offline):
    # Hub libraries read offline settings at import time. Use a fresh process
    # to avoid reusing an in-memory model or an online client for verification.
    flag = "1" if offline else "0"
    env = dict(os.environ, HF_HUB_OFFLINE=flag, TRANSFORMERS_OFFLINE=flag, LOCAL_FILES_ONLY=flag)
    result = subprocess.run([sys.executable, __file__, "--load", name],
                            env=env, capture_output=True, text=True, errors="replace")
    if result.returncode:
        detail = (result.stderr or result.stdout).strip().splitlines()
        raise RuntimeError(detail[-1] if detail else f"Loader exited {result.returncode}")


def model(name, install):
    try:
        probe(name, True)
    except RuntimeError:
        if not install:
            raise
        probe(name, False)
        probe(name, True)


def check_glb(path):
    data = path.read_bytes()
    if (len(data) < 20 or data[:8] != b"glTF\x02\0\0\0"
            or int.from_bytes(data[8:12], "little") != len(data)):
        raise ValueError(f"Invalid or truncated GLB {path}")


def check_graph(repo, module_id):
    graph = repo.load_graph(module_id)
    errors = validate_graph(graph)
    if errors or graph.get("moduleId") != module_id:
        raise ValueError(errors or "Module ID mismatch")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    names = ("whisper", "kokoro", "fastrtc")
    for name in ("mediapipe", *names):
        parser.add_argument("--" + name, action="store_true")
    parser.add_argument("--check", action="store_true", help="Verify only, without downloads")
    parser.add_argument("--load", choices=names, help=argparse.SUPPRESS)
    args = parser.parse_args(argv)
    if args.load:
        load_model(args.load)
        return 0

    cfg = get_settings()
    report = []

    def check(label, action, remedy):
        try:
            action()
            report.append(f"[READY] {label}")
        except Exception as exc:
            report.append(f"[MISSING] {label}: {exc}. {remedy}")

    def selected(name):
        return not args.check and (getattr(args, name) or not any(vars(args).values()))

    retry = "Retry scripts/setup_offline_assets.py --"
    check("MediaPipe WASM", lambda: wasm(selected("mediapipe")),
          "Run npm ci in frontend. " + retry + "mediapipe")
    check("Hand landmarker", lambda: hand(selected("mediapipe")), retry + "mediapipe")
    for name, label in (("whisper", f"Whisper {cfg.whisper_model_size}"),
                        ("kokoro", f"Kokoro-82M + {cfg.kokoro_voice}"),
                        ("fastrtc", "FastRTC Silero VAD")):
        if name == "fastrtc" and not cfg.enable_fastrtc:
            report.append(f"[OPTIONAL] {label} disabled")
            continue
        check(label, lambda n=name: model(n, selected(n)), retry + name)

    repo = ModulesRepository(cfg.modules_dir)
    restore = "Restore the module files from Git."

    def modules():
        entries = [entry for entry in repo.list_modules() if entry.ready]
        if not entries:
            raise ValueError("No ready modules")
        for entry in entries:
            check(entry.id + " GLB", lambda e=entry: check_glb(repo.resolve_asset_path(e.model)), restore)
            check(entry.id + " graph", lambda e=entry: check_graph(repo, e.id), restore)

    check("Module catalog", modules, restore)
    failed = any(line.startswith("[MISSING]") for line in report)
    print("\nOffline assets:", "INCOMPLETE" if failed else "READY", flush=True)
    print(*report, sep="\n")
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
