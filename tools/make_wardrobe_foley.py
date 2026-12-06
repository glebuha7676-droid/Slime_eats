"""Rebuild the original Slime Eats capsule foley. Requires NumPy and FFmpeg."""
from pathlib import Path
import math
import subprocess
import sys
import tempfile
import wave

import numpy as np

RATE = 44100
OUT = Path(__file__).resolve().parents[1] / "assets/audio/wardrobe"
RNG = np.random.default_rng(62517)
TAU = math.tau


def empty(seconds):
    return np.zeros(round(RATE * seconds))


def add(dst, src, at=0, gain=1):
    i = round(at * RATE)
    n = min(len(dst) - i, len(src))
    if n > 0:
        dst[i : i + n] += gain * src[:n]


def env(t, rise, decay):
    return np.minimum(t / rise, 1) ** 1.1 * np.exp(-t / decay)


def tone(seconds, root, end, rise, decay, over=.20):
    t = np.arange(round(seconds * RATE)) / RATE
    phase = TAU * (root * t + (end - root) * t * t / (2 * seconds))
    return (np.sin(phase) + over * np.sin(2.01 * phase + .10)) * env(t, rise, decay)


def noise(seconds, low, high, rise, decay):
    n = round(seconds * RATE)
    t = np.arange(n) / RATE
    f = np.fft.rfftfreq(n, 1 / RATE)
    lf = np.maximum(1, low)
    passband = (1 - np.exp(-(f / lf) ** 4)) * np.exp(-(f / high) ** 4)
    signal = np.fft.irfft(np.fft.rfft(RNG.normal(size=n)) * passband, n)
    return signal * env(t, rise, decay) / max(np.std(signal), .001)


def thoc(dst, at, root, weight):
    add(dst, tone(.22, root, root * .48, .004, .048, .17), at, weight * .58)
    add(dst, noise(.10, 290, 2300, .002, .018), at, weight * .32)
    add(dst, tone(.12, root * 3.74, root * 3.2, .002, .023, .10), at+.008, weight*.26)


def note(midi, seconds=.55, decay=.18):
    f = 440 * 2 ** ((midi - 69) / 12)
    t = np.arange(round(RATE * seconds)) / RATE
    return (.74 * np.sin(TAU*f*t)*env(t,.007,decay)
            + .17*np.sin(TAU*f*2.008*t)*env(t,.004,decay*.63)
            + .11*np.sin(TAU*f*3.015*t)*env(t,.004,decay*.39)
            + .06*np.sin(TAU*f*.503*t)*env(t,.012,decay*1.14))


def output(name, data, peak=.67):
    if len(sys.argv)>1 and name not in sys.argv[1:]:
        return
    # No rough end cut. High-pass DC removal and ample preset headroom.
    data = data - np.mean(data)
    tail = min(round(RATE*.035),len(data))
    data[-tail:] *= np.linspace(1,0,tail) ** 2
    data = .92*np.tanh(data*1.27)
    data *= peak / max(np.max(np.abs(data)),.01)
    stereo = np.column_stack((data, data))
    with tempfile.TemporaryDirectory() as tmp:
        wav=Path(tmp)/"source.wav"
        with wave.open(str(wav),"wb") as stream:
            stream.setparams((2,2,RATE,0,"NONE","not compressed"))
            stream.writeframes((stereo*32767).astype("<i2").tobytes())
        subprocess.run(["ffmpeg","-v","error","-y","-i",str(wav),"-c:a","libmp3lame","-q:a","5",
                        "-map_metadata","-1",str(OUT/(name+".mp3"))],check=True)


def main():
    OUT.mkdir(parents=True,exist_ok=True)
    # The scanner is a soft, filtered motor with a tiny rising double indicator.
    a=empty(.56);add(a,noise(.52,380,4800,.045,.18),0,.10)
    add(a,tone(.47,158,358,.052,.25,.33),.012,.29)
    add(a,tone(.32,720,1050,.029,.11,.08),.16,.11)
    add(a,note(82,.23,.067),.31,.10);output("scanner",a,.61)
    a=empty(.30);thoc(a,0,193,.78);thoc(a,.047,345,.40);output("seat",a,.65)
    a=empty(.19);thoc(a,0,244,.58);add(a,note(82,.15,.043),.025,.15);output("tap-light",a,.58)
    a=empty(.24);thoc(a,0,174,.85);add(a,note(85,.17,.048),.040,.15);output("tap-deep",a,.61)
    a=empty(.43);thoc(a,0,152,.48);add(a,noise(.38,300,2350,.05,.22),.019,.09)
    add(a,tone(.36,139,268,.045,.21,.23),.035,.21);output("tension",a,.58)
    a=empty(.135);add(a,noise(.088,900,5200,.0016,.017),0,.37)
    add(a,tone(.105,720,505,.002,.025,.13),.003,.25);output("latch",a,.57)
    a=empty(.27);thoc(a,0,219,.82);add(a,noise(.12,850,5900,.007,.034),.012,.20)
    thoc(a,.041,311,.26);output("hinge",a,.66)
    groups={
        "mint":([76,81],.071,.115,.59),
        "prism":([74,81,86],.078,.155,.65),
        "violet":([69,76,81,84],.074,.190,.69),
        "gold":([62,69,74,78,81,86],.067,.236,.74),
    }
    for name,(notes,spacing,decay,peak) in groups.items():
        a=empty(max(.65, len(notes)*spacing+decay*3.2))
        add(a,noise(.22,1250,7200,.010,.066),0,.065)
        add(a,tone(.24,187,86,.006,.056,.14),.003,.145 if name!="gold" else .23)
        for i,midi in enumerate(notes):
            add(a,note(midi,decay*3.6,decay),.006+i*spacing,.23-i*.013)
        if name in ("gold","violet"):
            # A quiet final octave reflection rather than another impact.
            add(a,note(notes[-1]+12,.34,.11),.19+len(notes)*spacing,.041)
        output(name,a,peak)
    a=empty(.405);add(a,noise(.37,550,4800,.025,.13),0,.07)
    add(a,tone(.30,265,580,.034,.14,.10),.011,.18)
    add(a,note(83,.24,.072),.139,.10);output("send",a,.53)
    a=empty(.28);thoc(a,0,245,.47);add(a,note(88,.23,.080),.018,.15);output("pocket",a,.59)
    a=empty(1.43);add(a,noise(.34,1350,6200,.022,.12),0,.085)
    add(a,tone(.27,294,135,.008,.075,.19),.008,.19)
    for i,(pitch,at) in enumerate([(62,.023),(69,.075),(76,.14),(81,.22),(86,.315),(90,.427),(93,.537)]):
        add(a,note(pitch,.85 if i<4 else .61,.25),at,.23-i*.013)
    add(a,note(88,.53,.15),.636,.087)
    add(a,note(78,.65,.22),.494,.084)
    output("spectrum",a,.75)


if __name__=="__main__":
    main()
