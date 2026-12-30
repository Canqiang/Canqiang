"""Optionally render the former profile animation with https://github.com/czl9707/gh-space-shooter (MIT).

For a local preview, install gh-space-shooter==2.0.5 and pillow==13.0.0,
then run python scripts/shooter.py <folder> where <folder> contains calendar.json.
"""

import json
import random
import sys
from datetime import date, timedelta
from pathlib import Path

from gh_space_shooter.game import Animator, RandomStrategy
from PIL import Image, ImageDraw, _webp


def contribution_data(raw):
    counts, levels = raw["counts"], raw["levels"]
    start, end = date.fromisoformat(raw["start"]), date.fromisoformat(raw["end"])
    if (start.weekday() != 6 or (end - start).days + 1 != len(counts)
            or not 365 <= len(counts) <= 372 or sum(counts) != raw["total"]):
        raise ValueError("Expected a complete Sunday-first calendar")
    days = []
    for i, (count, level) in enumerate(zip(counts, levels, strict=True)):
        if count < 0 or not 0 <= level <= 4 or bool(count) != bool(level):
            raise ValueError(f"Invalid contribution intensity on day {i}")
        days.append(dict(date=(start + timedelta(days=i)).isoformat(), count=count, level=level))
    # Preserve the partial week at the right edge and every day on the left.
    weeks = [{"days": days[i:i+7]} for i in range(0, len(days), 7)]
    return dict(username="Canqiang", total_contributions=sum(counts), weeks=weeks)


def render(data, folder, stride):
    random.seed(44384776)
    # Animator's fps parameter controls physics. Use a separate 20 ms display
    # clock so the browser can play the ship's motion at 50 fps.
    animation = Animator(data, RandomStrategy(), fps=64, watermark=False)
    # Stream into Pillow's pinned libwebp binding. Keeping all RGB frames
    # resident would require gigabytes. Lossless coding keeps pixel edges crisp.
    encoder = None
    for i, frame in enumerate(animation.generate_frames()):
        if i > 12000:
            raise ValueError("Flight did not finish")
        if i == 0:
            encoder = _webp.WebPAnimEncoder(frame.size, 0, 0, False, 0, 0, False, False)
            # Match the rounded terminal and project cards on both GitHub themes.
            alpha = Image.new("L", frame.size, 0)
            ImageDraw.Draw(alpha).rounded_rectangle(
                (0, 0, frame.width - 1, frame.height - 1), radius=13, fill=255
            )
        frame.putalpha(alpha)
        if i == 0 or i == 57:
            frame.save(folder / "orbit-still.webp", lossless=True)
        if i % stride == 0:
            encoder.add(frame.getim(), i * 20, True, 54, 100, 3)
    encoder.add(None, (i + 1) * 20, True, 54, 100, 0)
    return encoder.assemble(b"", b"", b"")


def main(folder):
    raw = json.loads((folder / "calendar.json").read_text(encoding="utf-8"))
    data = contribution_data(raw)
    # Keep the image small enough for the GitHub README image proxy.
    for stride in (1, 2, 3, 4):
        output = render(data, folder, stride)
        if len(output) < 4_500_000:
            break
    else:
        raise ValueError("WebP exceeds the profile image budget")
    path = folder / "orbit.webp"
    path.write_bytes(output)
    with Image.open(path) as image:
        if image.n_frames < 2 or image.info.get("loop") != 0:
            raise ValueError("Expected a looping WebP")
        print(f"{image.size}, {image.n_frames} frames, {stride * 20} ms, {len(output)} bytes")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
