"""One-time setup script to cache all local models and MediaPipe assets for offline use.

Run while online:
  python scripts/setup_offline_assets.py

Downloads/copies:
  1. MediaPipe WASM files from frontend/node_modules/@mediapipe/tasks-vision/wasm
     into frontend/public/mediapipe/wasm
  2. MediaPipe hand_landmarker.task into frontend/public/mediapipe/hand_landmarker.task
  3. faster-whisper model (WHISPER_MODEL_SIZE, default base.en)
  4. Kokoro-82M pipeline + default English voice (KOKORO_VOICE, default af_heart)
"""

from __future__ import annotations

import os
import shutil
import sys
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
MEDIAPIPE_DIR = REPO_ROOT / "frontend" / "public" / "mediapipe"
MEDIAPIPE_WASM_SRC = REPO_ROOT / "frontend" / "node_modules" / "@mediapipe" / "tasks-vision" / "wasm"
HAND_LANDMARKER_URL = (
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/"
    "hand_landmarker/float16/1/hand_landmarker.task"
)


def copy_mediapipe_wasm() -> None:
    if not MEDIAPIPE_WASM_SRC.is_dir():
        print(f"[skip] MediaPipe WASM source not found ({MEDIAPIPE_WASM_SRC}). Run npm install in frontend/.")
        return
    dst = MEDIAPIPE_DIR / "wasm"
    dst.mkdir(parents=True, exist_ok=True)
    count = 0
    for item in MEDIAPIPE_WASM_SRC.iterdir():
        if item.is_file():
            shutil.copy2(item, dst / item.name)
            count += 1
    print(f"[ok] Copied {count} MediaPipe WASM files to {dst}")


def download_hand_landmarker() -> None:
    MEDIAPIPE_DIR.mkdir(parents=True, exist_ok=True)
    target = MEDIAPIPE_DIR / "hand_landmarker.task"
    if target.is_file() and target.stat().st_size > 1_000_000:
        print(f"[ok] MediaPipe model already present: {target} ({target.stat().st_size} bytes)")
        return
    print(f"[..] Downloading MediaPipe hand_landmarker.task to {target}...")
    urllib.request.urlretrieve(HAND_LANDMARKER_URL, target)
    print(f"[ok] Downloaded {target} ({target.stat().st_size} bytes)")


def cache_whisper() -> None:
    model_size = os.getenv("WHISPER_MODEL_SIZE", "base.en")
    print(f"[..] Pre-caching faster-whisper model '{model_size}'...")
    from faster_whisper import WhisperModel

    WhisperModel(model_size, device="cpu", compute_type="int8")
    print(f"[ok] Cached faster-whisper model '{model_size}'")


def cache_kokoro() -> None:
    lang = os.getenv("KOKORO_LANGUAGE", "a")
    voice = os.getenv("KOKORO_VOICE", "af_heart")
    print(f"[..] Pre-caching Kokoro-82M (lang={lang}, voice={voice})...")
    try:
        import en_core_web_sm  # noqa: F401
    except ImportError:
        print(
            "[warn] spaCy model 'en_core_web_sm' is missing. Install backend/requirements.txt "
            "(or install en_core_web_sm-3.8.0-py3-none-any.whl) so Kokoro works offline."
        )
        return
    from kokoro import KPipeline

    pipeline = KPipeline(lang_code=lang, repo_id="hexgrad/Kokoro-82M")
    # Trigger voice tensor download into HF cache
    list(pipeline("Ready.", voice=voice, speed=1.0))
    print(f"[ok] Cached Kokoro-82M with voice '{voice}'")


def cache_fastrtc_vad() -> None:
    print("[..] Pre-caching FastRTC Silero VAD model...")
    from fastrtc import get_silero_model

    get_silero_model()
    print("[ok] Cached FastRTC Silero VAD model")


def main() -> None:
    flags = set(sys.argv[1:])
    run_all = not flags
    if run_all or "--mediapipe" in flags:
        copy_mediapipe_wasm()
        try:
            download_hand_landmarker()
        except Exception as exc:
            print(f"[warn] Failed to download hand_landmarker.task: {exc}")
    if run_all or "--whisper" in flags:
        try:
            cache_whisper()
        except Exception as exc:
            print(f"[warn] Failed to cache Whisper model: {exc}")
    if run_all or "--kokoro" in flags:
        try:
            cache_kokoro()
        except Exception as exc:
            print(f"[warn] Failed to cache Kokoro model: {exc}")
    if run_all or "--fastrtc" in flags:
        try:
            cache_fastrtc_vad()
        except Exception as exc:
            print(f"[warn] Failed to cache FastRTC VAD model: {exc}")


if __name__ == "__main__":
    main()
