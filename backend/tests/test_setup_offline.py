import shutil
import sys
import zipfile
from pathlib import Path
from unittest.mock import Mock, call

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import setup_offline_assets as setup


@pytest.fixture
def cache(monkeypatch, tmp_path):
    monkeypatch.setattr(setup, "SOURCE", tmp_path / "source")
    monkeypatch.setattr(setup, "MEDIA", tmp_path / "media")
    setup.SOURCE.mkdir()
    for name in setup.WASM_FILES:
        (setup.SOURCE / name).write_bytes(b"\0asm" if name.endswith("wasm") else b"js")
    shutil.copytree(ROOT / "frontend/public/modules", tmp_path / "modules")
    monkeypatch.setenv("MODULES_DIR", str(tmp_path / "modules"))
    monkeypatch.setenv("ENABLE_FASTRTC", "0")

    def download(url, path):
        with zipfile.ZipFile(path, "w") as archive:
            for name in ("hand_detector", "hand_landmarks_detector"):
                archive.writestr(name + ".tflite", b"1234TFL3")

    monkeypatch.setattr(setup.urllib.request, "urlretrieve", Mock(side_effect=download))
    probe = Mock()
    monkeypatch.setattr(setup, "probe", probe)
    return probe


def test_ready_reuses_existing_assets(cache, capsys):
    assert setup.main([]) == setup.main([]) == 0
    assert "Offline assets: READY" in capsys.readouterr().out
    setup.urllib.request.urlretrieve.assert_called_once()
    assert cache.call_args_list == [call("whisper", True), call("kokoro", True)] * 2


def test_partial_download(cache, capsys):
    def fail(url, path):
        path.write_bytes(b"unfinished")
        raise OSError("connection lost")

    setup.urllib.request.urlretrieve.side_effect = fail
    assert setup.main([]) == 1
    assert not list(setup.MEDIA.glob("hand*"))
    report = capsys.readouterr().out
    assert "connection lost" in report and "--mediapipe" in report


def test_incomplete_files(cache, tmp_path, capsys):
    assert setup.main([]) == 0
    (setup.MEDIA / "hand_landmarker.task").write_bytes(b"broken")
    (setup.MEDIA / "wasm" / setup.WASM_FILES[0]).unlink()
    (tmp_path / "modules/pendulum/model.glb").write_bytes(b"glTF")
    (tmp_path / "modules/pendulum/graph.json").write_text("{}")
    assert setup.main(["--check"]) == 1
    assert capsys.readouterr().out.count("[MISSING]") == 4


def test_enabled_vad_requires_offline_reload(cache, monkeypatch, capsys):
    monkeypatch.setenv("ENABLE_FASTRTC", "1")

    def probe(name, offline):
        if name == "fastrtc" and offline:
            raise RuntimeError("partial cache")

    cache.side_effect = probe
    assert setup.main([]) == 1
    assert cache.call_args_list[-3:] == [call("fastrtc", True), call("fastrtc", False),
                                         call("fastrtc", True)]
    assert "[MISSING] FastRTC" in capsys.readouterr().out
