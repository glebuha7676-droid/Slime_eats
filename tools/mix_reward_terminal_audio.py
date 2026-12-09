#!/usr/bin/env python3
"""Mix the terminal's short foley cues from the existing game's sound library."""
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[1] / 'assets' / 'audio'
out = root / 'reward-terminal'
out.mkdir(exist_ok=True)
# source, duration, slew (sample-rate ratio), low-pass, gain, delay (ms), fade out
cues = {
    'index': [('wardrobe/latch.mp3', .085, 1.17, 2900, .39, 0, .043), ('wardrobe/tap-light.mp3', .09, 1.25, 4900, .16, 5, .052)],
    'detent': [('wardrobe/latch.mp3', .135, .94, 2850, .43, 0, .061), ('wardrobe/seat.mp3', .125, 1.16, 2100, .23, 8, .076)],
    'start': [('wardrobe/seat.mp3', .175, .84, 2600, .49, 0, .074), ('wardrobe/hinge.mp3', .26, 1.18, 3800, .38, 29, .145), ('ui-soft-r1/select.wav', .162, 1.00, 3900, .20, 84, .061)],
    'land': [('wardrobe/seat.mp3', .204, .99, 2900, .54, 0, .110), ('wardrobe/mint.mp3', .52, .94, 6500, .59, 31, .092)],
    'rare': [('wardrobe/seat.mp3', .236, .90, 3000, .48, 0, .105), ('wardrobe/gold.mp3', 1.14, 1.01, 6800, .57, 31, .155), ('ui-soft-r1/pickup.wav', .15, .95, 4500, .17, 260, .051)],
    'gift': [('wardrobe/pocket.mp3', .22, 1.08, 3600, .35, 0, .095), ('ui-soft-r1/reward.wav', .49, 1.08, 6500, .57, 28, .095)],
}
for name, layers in cues.items():
    args = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-nostdin', '-y']
    filters = []
    for i, (src, duration, ratio, freq, gain, delay, release) in enumerate(layers):
        args += ['-i', str(root / src)]
        filters.append(f'[{i}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=mono,'
                       f'asetrate={round(44100*ratio)},aresample=44100,atrim=duration={duration},'
                       f'afade=t=in:d=0.005,afade=t=out:st={duration-release:.3f}:d={release},'
                       f'lowpass=f={freq},volume={gain},adelay={delay}[a{i}]')
    filters.append(''.join(f'[a{i}]' for i in range(len(layers)))
                   + f'amix=inputs={len(layers)}:duration=longest:normalize=0,alimiter=limit=0.85:level=0:latency=1[mix]')
    args += ['-filter_complex', ';'.join(filters), '-map', '[mix]', '-map_metadata', '-1', '-codec:a', 'libmp3lame', '-q:a', '4', str(out / f'{name}.mp3')]
    subprocess.run(args, check=True)
