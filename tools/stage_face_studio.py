"""Add the isolated try-on page only to GitHub Pages, never to the game ZIP."""
from pathlib import Path
import shutil
import sys

ROOT = Path(__file__).resolve().parent.parent
DEST = Path(sys.argv[1]) / 'preview' / 'faces'
DEST.mkdir(parents=True, exist_ok=True)
for path in sorted((ROOT / 'tools' / 'face_studio').iterdir()):
    if path.is_file():
        shutil.copyfile(path, DEST / path.name)
parts = [
    'js/config/image-paths.js', 'js/config/game-config.js', 'js/core/game-assets.js',
    'js/config/accessory-fit.js', 'js/config/spectral-contours.js', 'js/rendering/spectral-glow.js',
    'js/rendering/slime-avatar.js', 'js/rendering/slime-accessories.js',
    'js/rendering/slime-led-performance.js', 'js/rendering/slime-wearable-form-fit.js',
    'js/rendering/slime-headphones-fit.js', 'js/rendering/slime-flower-crown-fit.js',
    'js/rendering/slime-aura-wearable.js', 'js/rendering/slime-approved-wearables-a.js',
    'js/rendering/slime-approved-wearables-b.js', 'js/rendering/slime-face-rig.js',
    'js/rendering/slime-reactive-accessories.js', 'js/rendering/slime-emotions.js',
    'js/rendering/home-slime-play.js',
]
(DEST / 'renderer.js').write_text(';\n'.join((ROOT / path).read_text(encoding='utf-8') for path in parts),encoding='utf-8')
