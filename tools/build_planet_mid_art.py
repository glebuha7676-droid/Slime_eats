"""Compose the 50% variants from the already shipped clean/infected art.

No runtime compositing, generated images are lazy-loaded like the full versions.
Pillow and NumPy are required only to regenerate the art.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1] / "assets" / "worlds"
WORLDS = {"slime": (.50, .20, False), "candy": (.46, -.26, True),
          "magma": (.45, -.26, True), "sky": (.48, .24, False)}

def weight(size, threshold, inclination, width, reverse=False):
    x = np.linspace(0, 1, size[0], dtype=np.float32)[None, :]
    y = np.linspace(0, 1, size[1], dtype=np.float32)[:, None]
    boundary = threshold + inclination * (y - .5) + .022 * np.sin(y * 10)
    fraction = (x - boundary) / width + .5
    fraction = np.clip(fraction, 0, 1)
    fraction = fraction * fraction * (3 - 2 * fraction)
    return 1 - fraction if reverse else fraction

def blend(base, infected, blend_weight):
    a = np.asarray(base, dtype=np.float32)/255
    b = np.asarray(infected, dtype=np.float32)/255
    w = blend_weight[:, :, None]
    alpha = a[:, :, 3:4]*(1-w) + b[:, :, 3:4]*w
    rgb = (a[:, :, :3]*a[:, :, 3:4]*(1-w) + b[:, :, :3]*b[:, :, 3:4]*w)
    rgb /= np.maximum(alpha, 1e-6)
    return Image.fromarray(np.uint8(np.clip(np.rint(np.concatenate([rgb,alpha], axis=2)*255),0,255)), 'RGBA')

def open_art(file):
    return Image.open(file).convert('RGBA')

for world, (threshold, incline, reverse) in WORLDS.items():
    root = ROOT / world
    base = open_art(root / 'planet.webp')
    infected = open_art(root / 'planet-influence-100.webp')
    assert base.size == infected.size, world
    blend(base, infected, weight(base.size, threshold, incline, .22, reverse)).save(
        root / 'planet-influence-50.webp', quality=91, method=6)
    for layer in ('far', 'near'):
        bg = root / 'background'
        base = open_art(bg / f'{layer}.webp')
        infected = open_art(bg / f'{layer}-influence-100.webp')
        if layer == 'near':
            # Keep full-width cropping on the parallax layer. Art is opaque
            # only at the two flanks, so each remains one crisp silhouette.
            infected = infected.resize(base.size, Image.Resampling.LANCZOS)
            mask = weight(base.size, .51, 0, .13, reverse)
        else:
            infected = ImageOps.fit(infected, base.size, Image.Resampling.LANCZOS)
            mask = .7 * weight(base.size, .49, incline, .62, reverse)
        variant = blend(base, infected, mask)
        if layer == 'far':
            assert variant.getchannel('A').getextrema() == (255, 255), world
            variant = variant.convert('RGB')
        variant.save(bg / f'{layer}-influence-50.webp', quality=89, method=6)
