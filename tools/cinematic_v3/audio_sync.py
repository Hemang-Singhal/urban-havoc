#!/usr/bin/env python3
"""
URBAN HAVOC — Cinematic Trailer Factory V3: Audio & Beat-Sync Engine
====================================================================
Supports three clean, copyright-respecting modes:
  1. silent         : Completely silent video master (default). Visual impact
                      points lock exactly to storyboard timestamps (04.0s,
                      08.0s, 15.0s, 21.0s, 23.0s, 25.0s, 27.5s).
  2. gameplay_audio : Assembles only the genuine captured `EngineAudio` WAVs
                      recorded from the game's OfflineAudioContext, aligned
                      frame-for-frame to every cut & montage clip, mastered to
                      -14 LUFS / -1 dBTP.
  3. supplied_audio : Analyses a user-supplied authorised audio file (e.g.
                      Dhurandhar title track supplied independently by user),
                      detects major percussion transients and rhythmic accents
                      via spectral flux, aligns major visual cuts cleanly
                      without altering original audio pitch or tempo, optionally
                      blends genuine gameplay audio underneath, and masters to
                      -14 LUFS / -1 dBTP.

Zero copyrighted music is bundled, recreated, or downloaded.
Also provides `--print-local-mix-cmd` so users can mix copyrighted music locally
on their own device without ever uploading the audio file to public GitHub.
"""

from __future__ import annotations

import argparse
import json
import math
import shutil
import subprocess
import tempfile
import wave
from pathlib import Path
from typing import Any

import numpy as np

SR = 48000


def _decode_to_mono_pcm(audio_path: Path, max_sec: float = 120.0) -> tuple[np.ndarray, int]:
    """Decodes WAV directly with stdlib `wave`, or any MP3/AAC/FLAC/M4A via FFmpeg."""
    if audio_path.suffix.lower() == ".wav":
        with wave.open(str(audio_path), "rb") as wf:
            ch = wf.getnchannels()
            sw = wf.getsampwidth()
            sr = wf.getframerate()
            n_frames = min(wf.getnframes(), int(max_sec * sr))
            raw = wf.readframes(n_frames)
        if sw == 2:
            arr = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
        elif sw == 4:
            arr = np.frombuffer(raw, dtype="<i4").astype(np.float32) / 2147483648.0
        else:
            raise ValueError(f"Unsupported WAV sample width: {sw}")
        if ch > 1:
            arr = arr.reshape(-1, ch).mean(axis=1)
        return arr, sr

    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg is required to decode non-WAV audio files")
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        tmp_wav = Path(tf.name)
    try:
        subprocess.run(
            [
                ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(audio_path), "-t", f"{max_sec:.2f}",
                "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", str(tmp_wav),
            ],
            check=True,
        )
        return _decode_to_mono_pcm(tmp_wav, max_sec=max_sec)
    finally:
        tmp_wav.unlink(missing_ok=True)


def detect_percussion_onsets(audio_path: Path, max_sec: float = 60.0) -> dict[str, Any]:
    """
    Analyses an authorised audio file's waveform using short-time FFT spectral flux
    (emphasizing low/mid percussion bands 40 Hz – 4.5 kHz) to detect major hits and
    estimate tempo without altering original pitch or tempo.
    """
    mono, sr = _decode_to_mono_pcm(audio_path, max_sec=max_sec)
    duration_sec = len(mono) / float(sr)
    if len(mono) < 4096:
        raise ValueError("Supplied audio file is too short to analyse.")

    win = 1024
    hop = 256
    n_frames = max(1, (len(mono) - win) // hop)
    window = np.hanning(win).astype(np.float32)
    freqs = np.fft.rfftfreq(win, 1.0 / sr)
    band_mask = (freqs >= 40.0) & (freqs <= 4500.0)

    # Vectorised framing
    idx = np.arange(win)[None, :] + (np.arange(n_frames) * hop)[:, None]
    frames = mono[idx] * window[None, :]
    mag = np.abs(np.fft.rfft(frames, axis=1))[:, band_mask]
    log_mag = np.log1p(12.0 * mag)

    # Half-wave rectified spectral flux (detects sharp percussion attacks)
    diff = np.maximum(0.0, np.diff(log_mag, axis=0))
    flux = diff.mean(axis=1)
    # Adaptive local threshold (moving average + std)
    k = max(5, int(round(0.35 * sr / hop)))
    kernel = np.ones(k, dtype=np.float32) / k
    local_mean = np.convolve(flux, kernel, mode="same")
    local_std = np.sqrt(np.maximum(0.0, np.convolve((flux - local_mean) ** 2, kernel, mode="same")))
    thresh = local_mean + 1.35 * local_std + 0.02

    min_gap_frames = max(1, int(round(0.18 * sr / hop)))
    peaks: list[tuple[float, float]] = []
    last_i = -min_gap_frames
    for i in range(1, len(flux) - 1):
        if flux[i] > thresh[i] and flux[i] >= flux[i - 1] and flux[i] >= flux[i + 1]:
            if i - last_i >= min_gap_frames:
                t_sec = (i + 1) * hop / float(sr)
                strength = float((flux[i] - local_mean[i]) / max(1e-5, local_std[i]))
                peaks.append((round(t_sec, 4), round(strength, 3)))
                last_i = i

    # Estimate BPM from inter-onset intervals in [70, 175] BPM range
    bpm_est = 120.0
    if len(peaks) >= 4:
        times = np.array([p[0] for p in peaks], dtype=np.float32)
        iois = np.diff(times)
        valid = iois[(iois >= 0.34) & (iois <= 0.86)]
        if len(valid) >= 3:
            bpm_est = round(float(60.0 / np.median(valid)), 1)

    # Major accents sorted by time (top-strength peaks)
    strengths = [p[1] for p in peaks]
    major_cutoff = float(np.percentile(strengths, 65)) if len(strengths) >= 6 else 1.5
    major_accents = [p[0] for p in peaks if p[1] >= major_cutoff]

    return {
        "audio_file": audio_path.name,
        "sample_rate": sr,
        "duration_sec": round(duration_sec, 3),
        "estimated_bpm": bpm_est,
        "onset_count": len(peaks),
        "onsets": peaks[:160],
        "major_accents": major_accents[:60],
    }


def align_cuts_to_audio(
    target_impacts: list[float],
    analysis: dict[str, Any],
    max_shift_sec: float = 0.35,
) -> dict[str, Any]:
    """
    Computes an optimal audio start offset and gentle per-impact snap shifts
    (within +/- max_shift_sec) so major visual impacts land directly on percussion
    accents in the supplied track without altering the audio's pitch or tempo.
    """
    all_onsets = [p[0] for p in analysis.get("onsets", [])]
    majors = analysis.get("major_accents") or all_onsets
    if not all_onsets:
        return {"audio_offset_sec": 0.0, "aligned_impacts": target_impacts, "matched_count": 0, "total_impacts": len(target_impacts)}

    maj_arr = np.array(majors, dtype=np.float32)
    all_arr = np.array(all_onsets, dtype=np.float32)
    best_off = 0.0
    best_score = -1.0

    # Search small start offsets [0.0 .. 4.0s] in 0.05s increments (major accents weighted 1.5x, rhythmic onsets 1.0x)
    max_off = max(0.0, min(4.0, float(analysis["duration_sec"]) - max(target_impacts, default=30.0)))
    for off in np.arange(0.0, max_off + 0.001, 0.05):
        score = 0.0
        for imp in target_impacts:
            dm = float(np.min(np.abs(maj_arr - (imp + off))))
            da = float(np.min(np.abs(all_arr - (imp + off))))
            if dm <= max_shift_sec:
                score += 1.5 * (1.0 - (dm / max_shift_sec))
            elif da <= max_shift_sec:
                score += 1.0 * (1.0 - (da / max_shift_sec))
        if score > best_score:
            best_score = score
            best_off = float(off)

    aligned: list[float] = []
    matched = 0
    for imp in target_impacts:
        target_in_song = imp + best_off
        dm_idx = int(np.argmin(np.abs(maj_arr - target_in_song)))
        dm_t = float(maj_arr[dm_idx]) - best_off
        if abs(dm_t - imp) <= max_shift_sec:
            aligned.append(round(dm_t, 4))
            matched += 1
            continue
        da_idx = int(np.argmin(np.abs(all_arr - target_in_song)))
        da_t = float(all_arr[da_idx]) - best_off
        if abs(da_t - imp) <= max_shift_sec:
            aligned.append(round(da_t, 4))
            matched += 1
        else:
            aligned.append(round(imp, 4))

    return {
        "audio_offset_sec": round(best_off, 4),
        "aligned_impacts": aligned,
        "matched_count": matched,
        "total_impacts": len(target_impacts),
    }


def build_gameplay_audio_track(
    edit_segments: list[dict[str, Any]],
    out_wav: Path,
) -> bool:
    """
    Assembles a frame-accurate 48 kHz stereo WAV strictly from genuine captured
    game-engine WAV clips (`EngineAudio` OfflineAudioContext exports).
    Returns False if no game audio WAVs are available.
    """
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg binary not found on PATH")

    inputs: list[str] = []
    filters: list[str] = []
    labels: list[str] = []
    has_any = False

    for i, seg in enumerate(edit_segments):
        dur = float(seg["duration"])
        src_start = float(seg["source_start"])
        wav_p = seg.get("game_audio_wav")
        if wav_p and Path(wav_p).exists():
            has_any = True
            inputs.extend(["-i", str(wav_p)])
            filters.append(
                f"[{i}:a]atrim=start={src_start:.4f}:duration={dur:.4f},"
                f"asetpts=PTS-STARTPTS,aresample={SR},aformat=channel_layouts=stereo,"
                f"afade=t=in:st=0:d=0.02,afade=t=out:st={max(0.0, dur-0.03):.4f}:d=0.03[a{i}]"
            )
        else:
            inputs.extend(["-f", "lavfi", "-t", f"{dur:.4f}", "-i", f"anullsrc=r={SR}:cl=stereo"])
            filters.append(f"[{i}:a]aresample={SR},aformat=channel_layouts=stereo[a{i}]")
        labels.append(f"[a{i}]")

    if not has_any:
        return False

    total_dur = sum(float(s["duration"]) for s in edit_segments)
    fade_out_st = max(0.0, total_dur - 0.5)
    filters.append(
        f"{''.join(labels)}concat=n={len(labels)}:v=0:a=1,"
        f"afade=t=out:st={fade_out_st:.4f}:d=0.5,"
        f"loudnorm=I=-14:TP=-1.0:LRA=11,"
        f"alimiter=limit=0.891:attack=3:release=40[gmix]"
    )

    out_wav.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
            *inputs,
            "-filter_complex", ";".join(filters),
            "-map", "[gmix]",
            "-t", f"{total_dur:.4f}",
            "-c:a", "pcm_s16le", "-ar", str(SR), "-ac", "2",
            str(out_wav),
        ],
        check=True,
    )
    return True


def master_supplied_audio_mix(
    supplied_audio: Path,
    audio_offset_sec: float,
    total_dur_sec: float,
    gameplay_wav: Path | None,
    gameplay_gain: float,
    out_master_wav: Path,
) -> None:
    """
    Mixes user-supplied authorised music (preserving original pitch & tempo) with
    optional genuine captured gameplay audio beneath it, mastered to -14 LUFS / -1 dBTP.
    """
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg binary not found on PATH")

    fade_st = max(0.0, total_dur_sec - 0.65)
    inputs = ["-ss", f"{audio_offset_sec:.4f}", "-i", str(supplied_audio)]

    if gameplay_wav and gameplay_wav.exists() and gameplay_gain > 0.01:
        inputs.extend(["-i", str(gameplay_wav)])
        fc = (
            f"[0:a]aresample={SR},aformat=channel_layouts=stereo,atrim=0:{total_dur_sec:.4f},"
            f"asetpts=PTS-STARTPTS,volume=0.92[mus];"
            f"[1:a]aresample={SR},aformat=channel_layouts=stereo,atrim=0:{total_dur_sec:.4f},"
            f"asetpts=PTS-STARTPTS,highpass=f=70,volume={gameplay_gain:.3f}[sfx];"
            f"[mus][sfx]amix=inputs=2:duration=first:normalize=0,"
            f"afade=t=in:st=0:d=0.06,afade=t=out:st={fade_st:.4f}:d=0.65,"
            f"loudnorm=I=-14:TP=-1.0:LRA=9,alimiter=limit=0.891:attack=3:release=40[out]"
        )
    else:
        fc = (
            f"[0:a]aresample={SR},aformat=channel_layouts=stereo,atrim=0:{total_dur_sec:.4f},"
            f"asetpts=PTS-STARTPTS,"
            f"afade=t=in:st=0:d=0.06,afade=t=out:st={fade_st:.4f}:d=0.65,"
            f"loudnorm=I=-14:TP=-1.0:LRA=9,alimiter=limit=0.891:attack=3:release=40[out]"
        )

    out_master_wav.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
            *inputs,
            "-filter_complex", fc,
            "-map", "[out]",
            "-t", f"{total_dur_sec:.4f}",
            "-c:a", "pcm_s16le", "-ar", str(SR), "-ac", "2",
            str(out_master_wav),
        ],
        check=True,
    )


def local_mix_command_string(silent_mp4: str, audio_file: str, out_mp4: str, offset_sec: float = 0.0, dur_sec: float = 30.0) -> str:
    """Returns a copy-paste FFmpeg command for private local-only mixing (keeps copyrighted tracks off GitHub)."""
    fade_st = max(0.0, dur_sec - 0.65)
    return (
        f'ffmpeg -y -i "{silent_mp4}" -ss {offset_sec:.2f} -i "{audio_file}" '
        f'-map 0:v:0 -map 1:a:0 -c:v copy '
        f'-af "atrim=0:{dur_sec:.2f},asetpts=PTS-STARTPTS,afade=t=out:st={fade_st:.2f}:d=0.65,'
        f'loudnorm=I=-14:TP=-1.0:LRA=9,alimiter=limit=0.891" '
        f'-c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart -shortest "{out_mp4}"'
    )


def main() -> int:
    ap = argparse.ArgumentParser(description="URBAN HAVOC V3 Audio Analysis & Sync Utility")
    ap.add_argument("--analyse", type=Path, help="Analyse an authorised WAV/MP3 audio file for percussion onsets")
    ap.add_argument("--impacts", type=str, default="4,8,15,21,23,25,27.5")
    ap.add_argument("--print-local-mix-cmd", action="store_true")
    ap.add_argument("--silent-mp4", default="urban-havoc-v3-silent.mp4")
    ap.add_argument("--audio-file", default="your-authorised-track.mp3")
    ap.add_argument("--output-mp4", default="urban-havoc-v3-final.mp4")
    ap.add_argument("--offset", type=float, default=0.0)
    ap.add_argument("--duration", type=float, default=30.0)
    args = ap.parse_args()

    if args.print_local_mix_cmd:
        print(local_mix_command_string(args.silent_mp4, args.audio_file, args.output_mp4, args.offset, args.duration))
        return 0

    if args.analyse:
        analysis = detect_percussion_onsets(args.analyse)
        impacts = [float(x.strip()) for x in args.impacts.split(",") if x.strip()]
        alignment = align_cuts_to_audio(impacts, analysis)
        print(json.dumps({"analysis": {k: v for k, v in analysis.items() if k != "onsets"}, "alignment": alignment}, indent=2))
        return 0

    ap.print_help()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
