#!/usr/bin/env python3
"""Generate web, Android, and Play Store icon assets from docs/jwletters_icon.jpeg."""

from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "docs" / "jwletters_icon.jpeg"

# Updated icon squircle bounds: x=102..1945, y=102..1945 (1844x1844).
CROP_BOX = (102, 102, 1946, 1946)

# Sampled corner gradient stops inside the squircle
TL = (2, 119, 189)    # #0277bd (cerulean)
TR = (35, 59, 159)    # #233b9f (indigo)
BL = (40, 53, 158)    # #28359e (cobalt-indigo)
BR = (84, 24, 146)    # #541892 (violet)


def bilinear_gradient(size: int) -> Image.Image:
    """Create a smooth diagonal cerulean-to-violet background matching the icon."""
    grad = Image.new("RGB", (size, size))
    px = grad.load()
    denom = max(1, size - 1)
    for y in range(size):
        ty = y / denom
        for x in range(size):
            tx = x / denom
            r = int((1 - tx) * (1 - ty) * TL[0] + tx * (1 - ty) * TR[0] + (1 - tx) * ty * BL[0] + tx * ty * BR[0])
            g = int((1 - tx) * (1 - ty) * TL[1] + tx * (1 - ty) * TR[1] + (1 - tx) * ty * BL[1] + tx * ty * BR[1])
            b = int((1 - tx) * (1 - ty) * TL[2] + tx * (1 - ty) * TR[2] + (1 - tx) * ty * BL[2] + tx * ty * BR[2])
            px[x, y] = (r, g, b)
    return grad


def rounded_mask(size: int, radius_ratio: float = 0.225, inset: int = 0) -> Image.Image:
    scale = 4
    big = Image.new("L", (size * scale, size * scale), 0)
    draw = ImageDraw.Draw(big)
    pad = inset * scale
    r = int((size - 2 * inset) * scale * radius_ratio)
    draw.rounded_rectangle((pad, pad, size * scale - 1 - pad, size * scale - 1 - pad), radius=r, fill=255)
    return big.resize((size, size), Image.Resampling.LANCZOS)


def circle_mask(size: int) -> Image.Image:
    scale = 4
    big = Image.new("L", (size * scale, size * scale), 0)
    draw = ImageDraw.Draw(big)
    draw.ellipse((0, 0, size * scale - 1, size * scale - 1), fill=255)
    return big.resize((size, size), Image.Resampling.LANCZOS)


def full_bleed_square(squircle: Image.Image, size: int) -> Image.Image:
    """Fill outer white corners behind the squircle with the matching gradient."""
    bg = bilinear_gradient(size).convert("RGBA")
    fg = squircle.resize((size, size), Image.Resampling.LANCZOS).convert("RGBA")
    # Inset slightly and feather 4px so zero white fringe remains around the squircle corners
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    inset = max(2, round(size * 0.008))
    steps = max(4, round(size * 0.02))
    for i in range(steps):
        alpha = int(255 * (i + 1) / steps)
        pad = inset + i
        r = max(4, int((size - 2 * pad) * 0.225))
        draw.rounded_rectangle((pad, pad, size - 1 - pad, size - 1 - pad), radius=r, fill=alpha)
    bg.paste(fg, (0, 0), mask)
    return bg.convert("RGB")


def save_rounded(squircle: Image.Image, path: Path, size: int) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    resized = squircle.resize((size, size), Image.Resampling.LANCZOS).convert("RGBA")
    # Inset 1px (or ~1% on large sizes) so no white edge pixels from the JPEG survive
    inset = max(1, round(size * 0.008))
    resized.putalpha(rounded_mask(size, radius_ratio=0.225, inset=inset))
    resized.save(path, format="PNG", optimize=True)


def save_round(full_bleed: Image.Image, path: Path, size: int) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    resized = full_bleed.resize((size, size), Image.Resampling.LANCZOS).convert("RGBA")
    resized.putalpha(circle_mask(size))
    resized.save(path, format="PNG", optimize=True)


def make_adaptive_foreground(squircle: Image.Image, out_path: Path) -> None:
    """Create a 432x432 adaptive foreground with artwork scaled into the 66dp (264px) safe zone."""
    canvas_size = 432
    inner_size = 304
    canvas = bilinear_gradient(canvas_size).convert("RGBA")

    inner = full_bleed_square(squircle, inner_size).convert("RGBA")
    # Smooth Gaussian-feathered mask so the scaled artwork blends seamlessly into the 432x432 gradient
    mask = Image.new("L", (inner_size, inner_size), 0)
    draw = ImageDraw.Draw(mask)
    pad = 14
    draw.rounded_rectangle((pad, pad, inner_size - 1 - pad, inner_size - 1 - pad), radius=48, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(8))

    offset = (canvas_size - inner_size) // 2
    canvas.paste(inner, (offset, offset), mask)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, format="PNG", optimize=True)


def main() -> None:
    im = Image.open(SRC).convert("RGB")
    squircle = im.crop(CROP_BOX)
    master_full = full_bleed_square(squircle, 1024)

    # Full-bleed square PNGs (Play Store 512x512, Apple touch icon, PWA/web 512)
    for out, size in [
        (ROOT / "docs" / "play-store-icon-512.png", 512),
        (ROOT / "client" / "public" / "apple-touch-icon.png", 180),
        (ROOT / "client" / "public" / "icon-512.png", 512),
    ]:
        out.parent.mkdir(parents=True, exist_ok=True)
        master_full.resize((size, size), Image.Resampling.LANCZOS).save(out, format="PNG", optimize=True)

    # Rounded-squircle icons (favicon, web header, Android in-app header)
    save_rounded(squircle, ROOT / "client" / "public" / "favicon.png", 64)
    save_rounded(squircle, ROOT / "client" / "public" / "icon-192.png", 192)
    save_rounded(squircle, ROOT / "android" / "app" / "src" / "main" / "res" / "drawable-nodpi" / "brand_mark.png", 192)

    # Android adaptive foreground (432x432)
    make_adaptive_foreground(
        squircle,
        ROOT / "android" / "app" / "src" / "main" / "res" / "drawable-nodpi" / "ic_launcher_foreground.png",
    )

    # Android legacy mipmap PNGs
    densities = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    res_dir = ROOT / "android" / "app" / "src" / "main" / "res"
    for density, px in densities.items():
        save_rounded(squircle, res_dir / f"mipmap-{density}" / "ic_launcher.png", px)
        save_round(master_full, res_dir / f"mipmap-{density}" / "ic_launcher_round.png", px)

    print("Generated brand icons successfully.")


if __name__ == "__main__":
    main()
