"""Tests for audio encoding/decoding helpers."""

import numpy as np

from app.audio_utils import decode_wav_bytes, encode_pcm16_wav, to_mono_float32


def test_pcm16_wav_round_trip() -> None:
    sr = 16000
    t = np.linspace(0, 0.1, int(sr * 0.1), endpoint=False)
    signal = (0.5 * np.sin(2 * np.pi * 440 * t)).astype(np.float32)

    wav = encode_pcm16_wav(signal, sr)
    decoded_sr, decoded = decode_wav_bytes(wav)

    assert decoded_sr == sr
    assert decoded.shape == signal.shape
    assert np.allclose(decoded, signal, atol=1e-3)


def test_encode_handles_fastrtc_channel_first_layout() -> None:
    samples = np.zeros((1, 800), dtype=np.float32)
    wav = encode_pcm16_wav(samples, 24000)
    sr, decoded = decode_wav_bytes(wav)
    assert sr == 24000
    assert decoded.shape == (800,)


def test_to_mono_float32_clips_and_averages_stereo() -> None:
    stereo = np.array([[2.0, -2.0, 0.5], [0.0, 0.0, 0.5]], dtype=np.float32)
    mono = to_mono_float32(stereo)
    assert mono.shape == (3,)
    assert np.allclose(mono, [1.0, -1.0, 0.5])
