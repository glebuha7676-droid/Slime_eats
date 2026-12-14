"""Stage a versioned try-on page only on GitHub Pages, never in the release ZIP."""
from pathlib import Path
from hashlib import sha256
import sys

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = Path(sys.argv[1])
SOURCE = ROOT / 'tools' / 'face_studio'
ROUTE = 'preview/face-studio'
DEST = OUTPUT / ROUTE
DEST.mkdir(parents=True, exist_ok=True)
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

def artifact(stem, ext, data):
    """Use a fresh URL whenever the bytes change, even behind an old cache."""
    file = f'{stem}-{sha256(data).hexdigest()[:16]}.{ext}'
    (DEST / file).write_bytes(data)
    return f'{ROUTE}/{file}'

urls = {
    'STUDIO_RENDERER': artifact('renderer', 'js', ';\n'.join((ROOT / path).read_text(encoding='utf-8') for path in parts).encode('utf-8')),
    'STUDIO_UI': artifact('face-studio', 'js', (SOURCE / 'face-studio.js').read_bytes()),
    'STUDIO_CSS': artifact('face-studio', 'css', (SOURCE / 'face-studio.css').read_bytes()),
}
html = (SOURCE / 'index.html').read_text(encoding='utf-8')
for key, url in urls.items():
    html = html.replace(f'@@{key}@@', url)
(DEST / 'index.html').write_text(html, encoding='utf-8')
# Supplied earlier links remain usable and load the same fingerprinted assets.
legacy = OUTPUT / 'preview' / 'faces'
legacy.mkdir(parents=True, exist_ok=True)
(legacy / 'index.html').write_text(html, encoding='utf-8')
