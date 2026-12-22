"""Audio encoding/decoding helpers requiring no system ffmpeg binary."""

from __future__ import annotations

import base64
import io
import wave

import numpy as np


def encode_pcm16_wav(samples: np.ndarray, sample_rate: int) -> bytes:
    """Encode a 1D or (1, N) / (N, C) float32/int16 numpy array into PCM16 WAV bytes."""
    arr = np.asarray(samples)
    if arr.ndim == 2:
        # Handle both FastRTC (channels, samples) and soundfile (samples, channels) layouts.
        if arr.shape[0] <= 2 and arr.shape[1] > arr.shape[0]:
            arr = arr.mean(axis=0)
        else:
            arr = arr.mean(axis=1)
    elif arr.ndim > 2:
        arr = arr.reshape(-1)

    if arr.size == 0:
        pcm = np.zeros(0, dtype=np.int16)
    elif np.issubdtype(arr.dtype, np.floating):
        clipped = np.clip(arr, -1.0, 1.0)
        pcm = (clipped * 32767.0).astype(np.int16)
    elif arr.dtype == np.int16:
        pcm = arr
    else:
        pcm = np.clip(arr.astype(np.int32), -32768, 32767).astype(np.int16)

    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(int(sample_rate))
        wf.writeframes(pcm.tobytes())
    return buf.getvalue()


def to_mono_float32(samples: np.ndarray) -> np.ndarray:
    """Convert audio array from (channels, samples), (samples, channels), or 1D into mono float32 in [-1, 1]."""
    arr = np.asarray(samples)
    if arr.ndim == 2:
        if arr.shape[0] <= 2 and arr.shape[1] > arr.shape[0]:
            arr = arr.mean(axis=0)
        else:
            arr = arr.mean(axis=1)
    elif arr.ndim > 2:
        arr = arr.reshape(-1)

    if arr.size == 0:
        return np.zeros(0, dtype=np.float32)

    if np.issubdtype(arr.dtype, np.integer):
        info = np.iinfo(arr.dtype)
        scale = float(max(abs(info.min), info.max))
        arr = arr.astype(np.float32) / scale
    else:
        arr = arr.astype(np.float32)
    return np.clip(arr, -1.0, 1.0)


def decode_wav_bytes(data: bytes) -> tuple[int, np.ndarray]:
    """Decode WAV bytes (stdlib wave first, soundfile fallback) into (sample_rate, mono float32 array)."""
    try:
        with wave.open(io.BytesIO(data), "rb") as wf:
            sr = wf.getframerate()
            channels = wf.getnchannels()
            sampwidth = wf.getsampwidth()
            raw = wf.readframes(wf.getnframes())
        if sampwidth == 2:
            arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
        elif sampwidth == 1:
            arr = (np.frombuffer(raw, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0
        elif sampwidth == 4:
            arr = np.frombuffer(raw, dtype=np.int32).astype(np.float32) / 2147483648.0
        else:
            raise ValueError(f"Unsupported WAV sample width: {sampwidth}")
        if channels > 1:
            arr = arr.reshape(-1, channels).mean(axis=1)
        return sr, arr
    except Exception:
        import soundfile as sf

        arr, sr = sf.read(io.BytesIO(data), dtype="float32", always_2d=False)
        return int(sr), to_mono_float32(arr)


def wav_bytes_to_base64(wav_bytes: bytes) -> str:
    return base64.b64encode(wav_bytes).decode("ascii")
