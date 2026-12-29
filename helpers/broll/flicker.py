"""One-frame jumps and frozen spans in rendered scene video, the defects still frames can't show.

python3 flicker.py part_0.mp4 [part_1.mp4 ...]   (needs numpy, so use this repo's .venv)
Prints, per file: frame count, jumps as (frame, change to its nearer neighbor, change between the neighbors), frozen 3-second spans.
A jump is a frame that differs from both neighbors while they match each other. Some are meant (a neon sign
flickering on, a punch, a slam), so look at the five frames around each one. Ep 340's 12 held one real defect:
a fade that bounced because the cut stepped back 0.06 seconds.
"""
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np

W, H = 320, 180


def jumps(a):
    d1 = np.array([np.abs(a[i] - a[i - 1]).mean() for i in range(1, len(a))])
    d2 = np.array([np.abs(a[i + 1] - a[i - 1]).mean() for i in range(1, len(a) - 1)])
    out = []
    for n in range(1, len(a) - 1):
        near = min(d1[n - 1], d1[n])
        if near > 1.2 and d2[n - 1] < .45 * near:
            out.append((n, round(float(near), 2), round(float(d2[n - 1]), 2)))
    frozen = sum(1 for n in range(len(a) - 90) if d1[n:n + 90].max() < .02)
    return out, frozen


def check(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"scale={W}:{H}", "-pix_fmt", "gray",
                          "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.int16)
    return (path, len(a), *jumps(a))


if __name__ == "__main__":
    with ThreadPoolExecutor(5) as pool:
        for path, n, out, frozen in pool.map(check, sys.argv[1:]):
            print(f"{path}: {n} frames, {len(out)} jumps {out}, {frozen} frozen spans")
