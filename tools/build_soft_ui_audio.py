"""Generate the original Slime Eats interface set, mono PCM with layered laboratory foley."""
from pathlib import Path
import math, wave, json, os
import numpy as np
from scipy import signal

RATE=24000
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/audio/ui-soft-r1'
OUT.mkdir(exist_ok=True,parents=True)
PREVIEW=Path(os.environ['SLIME_AUDIO_PREVIEW']) if 'SLIME_AUDIO_PREVIEW' in os.environ else None
sounds={}
def tone(n): return 440*2**((n-69)/12)
def note(m,f,g=.18,d=.15,a=.012,bend=0,kind='gel',pan=0):
    del pan
    return (m,f,g,d,a,bend,kind)
MODES={
    # Faster-decaying upper modes, like soft felt over a small resonant toy.
    'gel':[(1,1,1),(2,.13,.47),(3.01,.035,.28)],
    'wood':[(1,1,1),(2.14,.20,.43),(3.38,.060,.23),(4.5,.018,.16)],
    'glass':[(1,1,1),(2.005,.18,.58),(2.73,.060,.38),(3.86,.018,.19)],
    'rubber':[(1,1,1),(1.54,.12,.58),(2,.17,.48),(3.02,.08,.23)],
    'pulse':[(1,1,1),(2,.095,.64),(3,.04,.62)],
}
def voice(f, length, attack, bend, kind):
    t=np.arange(round(length*RATE))/RATE
    phase=2*np.pi*f*(t+bend*.028*(1-np.exp(-t/.028)))
    rise=np.sin(np.clip(t/attack,0,1)*np.pi/2)**2
    fade=np.sin(np.clip((length-t)/min(.048,length*.30),0,1)*np.pi/2)**2
    return sum(g*np.sin(phase*r)*rise*fade*np.exp(-3.4*t/(length*q)) for r,g,q in MODES[kind])
def put(name,total,peak,voices,mix=0):
    x=np.zeros(round(total*RATE))
    for delay,f,g,d,a,b,k in voices:
        s=voice(f,d,a,b,k)
        i=round(delay*RATE); j=min(len(x),i+len(s));x[i:j]+=s[:j-i]*g
    if mix:
        direct=x.copy()
        for dt,g in [(.031,mix),(.052,mix*.48),(.077,mix*.22)]:
            j=round(dt*RATE);x[j:]+=g*direct[:-j]
    sos=signal.butter(2,[104,3350],fs=RATE,btype='bandpass',output='sos')
    x=signal.sosfilt(sos,x)
    fade=np.linspace(1,0,min(400,len(x)))**2;x[-len(fade):]*=fade
    x[:8]=0;x[-8:]=0
    sounds[name]=(x*peak/max(np.max(np.abs(x)),1e-8)).astype('float32')
K=note; N=tone
# Contact and navigation: low, dry mallet starts; short, rounded endings.
put('tap',.088,.20,[K(0,438,d=.073,a=.006,bend=.13,kind='wood'),K(.008,288,.09,.070,.012,-.06)])
put('press',.139,.246,[K(0,342,.21,.091,.006,.28,'rubber'),K(.027,516,.12,.095,.013,-.10,'wood')])
put('tab',.149,.222,[K(0,N(74),.17,.108,.009,-.11,'wood'),K(.034,N(76),.10,.095,.010,-.04,'gel')])
put('select',.203,.251,[K(0,N(76),.16,.116,.009,.18,'gel'),K(.051,N(81),.14,.132,.013,-.05,'glass')],.04)
put('confirm',.334,.285,[K(0,N(69),.10,.19,.014,-.04,'wood'),K(.066,N(76),.17,.215,.014,-.07),K(.133,N(81),.15,.184,.015,.07,'glass')],.075)
put('back',.151,.194,[K(0,536,.14,.085,.010,.08,'wood'),K(.039,349,.14,.102,.009,.17,'gel')])
put('toggle',.126,.200,[K(0,491,.16,.084,.008,.22,'wood'),K(.032,660,.10,.079,.014,-.08,'gel')])
put('open',.270,.248,[K(0,381,.14,.173,.024,-.28,'rubber'),K(.072,N(74),.16,.156,.014,-.09),K(.126,N(79),.067,.131,.020,.02,'glass')],.052)
put('close',.220,.223,[K(0,540,.15,.130,.014,.28,'gel'),K(.059,325,.18,.147,.010,.14,'wood')],.033)
put('locked',.237,.204,[K(0,377,.19,.147,.012,.08,'wood'),K(.066,284,.13,.133,.019,.02,'rubber')])
put('world',.313,.254,[K(0,328,.12,.185,.021,-.45,'rubber'),K(.068,N(74),.16,.160,.016,.06),K(.145,N(81),.11,.156,.014,-.04,'glass')],.060)
put('swap',.198,.221,[K(0,502,.14,.126,.010,.28,'rubber'),K(.056,601,.17,.125,.014,-.15,'wood')])
put('reroll',.265,.235,[K(0,473,.12,.109,.013,-.14,'rubber'),K(.062,620,.13,.110,.013,-.20,'rubber'),K(.139,511,.16,.111,.008,.11,'wood')],.039)
put('start',.292,.262,[K(0,333,.16,.159,.010,.18,'wood'),K(.060,N(74),.14,.176,.015,-.10,'gel'),K(.119,N(78),.12,.153,.015,-.09,'glass')],.040)
# Laboratory: two toy-reed layers, then a short glass resolution, narrower than reward.
put('food-beam',.409,.158,[K(0,493,.18,.334,.067,-.47,'pulse'),K(.078,650,.11,.265,.036,-.32,'gel'),K(.241,798,.10,.146,.039,-.26,'glass')],.075)
put('food-made',.365,.266,[K(0,N(69),.17,.164,.015,.10,'wood'),K(.061,N(76),.16,.221,.018,-.08,'gel'),K(.140,N(81),.17,.208,.016,.05,'glass')],.083)
# The beam begins at 30% of the 2.16 s reveal in lab-synthesis-animation.js.
def build_synthesis():
    def track(seconds):
        return np.zeros(round(RATE*seconds))

    def layer(bus, name, at, speed, gain, reverse=False, segment=None):
        path = ROOT/'assets/audio'/(name+'.wav')
        with wave.open(str(path), 'rb') as src:
            rate = src.getframerate()
            assert src.getsampwidth() == 2
            data = np.frombuffer(src.readframes(src.getnframes()), '<i2')
            sample = data.reshape(-1, src.getnchannels()).mean(axis=1)
        if segment:
            sample = sample[round(rate*segment[0]):round(rate*segment[1])]
        if reverse:
            sample = sample[::-1]
        sample = signal.resample(sample, round(len(sample)*RATE/(rate*speed)))
        start = round(at*RATE)
        sample = sample[:len(bus)-start]
        fade = min(len(sample)//3, 480)
        sample[:48] *= np.linspace(0,1,48)
        sample[-fade:] *= np.linspace(1,0,fade)
        bus[start:start+len(sample)] += gain*sample/max(1,np.max(np.abs(sample)))

    def finish(name, bus, peak):
        dry = bus.copy()
        for delay,gain in [(.021,.11),(.037,.08),(.061,.05),(.097,.03)]:
            lag = round(RATE*delay)
            bus[lag:] += dry[:-lag]*gain
        eq = signal.butter(2,[108,4900],fs=RATE,btype='bandpass',output='sos')
        bus = np.tanh(1.45*signal.sosfilt(eq,bus))
        bus[-960:] *= np.linspace(1,0,960)**2
        sounds[name] = (peak*bus/np.max(np.abs(bus))).astype('float32')

    controls = 'lab-controls/'
    start = track(.88)
    layer(start, controls+'pad-press', 0, .74, .52)
    layer(start, controls+'panel-seat', .008, .85, .68)
    layer(start, controls+'panel-lift', .118, .81, .23)
    layer(start, 'materials/cloud-1', .15, .55, .46)
    layer(start, controls+'meal-beam', .295, .76, .35, reverse=True)
    layer(start, 'materials/cloud-2', .52, .55, .26)
    finish('lab-start', start, .29)

    beam = track(1.69)
    layer(beam, controls+'reactor-field', 0, 1.64, .48, segment=(1.34,4.10))
    layer(beam, controls+'meal-beam', 0, .86, .32)
    for i, at in enumerate([.09,.39,.66,.89,1.08,1.23,1.35]):
        layer(beam, 'materials/cloud-'+str(i%3), at, .65+i*.07, .19)
        layer(beam, controls+'food', at+.018, .75+i*.086, .12)
    layer(beam, controls+'portal-pass', 1.03, .76, .53, reverse=True)
    t = np.arange(len(beam))/RATE
    beam *= np.interp(t,[0,.04,.45,1.35,1.48,1.56,1.69],[0,.66,.48,.96,1,.12,0])
    finish('lab-bed', beam, .31)

    reveal = track(.84)
    layer(reveal, controls+'light-burst', 0, .82, .7, segment=(0,.13))
    layer(reveal, 'materials/cloud-0', 0, .8, .51)
    layer(reveal, controls+'home-reward-burst', .018, .72, .6)
    layer(reveal, controls+'panel-lift', .063, 1.14, .2)
    layer(reveal, controls+'home-reward-collect', .09, 1.04, .25)
    layer(reveal, controls+'home-reward-burst', .19, 1.38, .14)
    layer(reveal, 'materials/cloud-2', .18, .42, .13)
    finish('lab-ready', reveal, .34)

build_synthesis()
put('upgrade-rise',.515,.212,[K(0,N(66),.15,.272,.058,-.30,'pulse'),K(.100,N(73),.11,.277,.047,-.27,'gel'),K(.218,N(76),.17,.281,.039,-.18,'glass')],.10)
put('upgrade-done',.566,.301,[K(0,N(69),.16,.275,.013,.12,'wood'),K(.056,N(76),.16,.273,.020,-.04),K(.139,N(78),.18,.278,.021,.02,'glass'),K(.225,N(85),.17,.294,.023,-.04,'glass'),K(.232,N(69),.080,.268,.025,-.03,'gel')],.115)
put('reward',.534,.290,[K(0,N(74),.13,.252,.016,.10,'wood'),K(.066,N(78),.12,.260,.016,-.05,'glass'),K(.139,N(81),.16,.280,.017,0,'glass'),K(.215,N(86),.14,.290,.020,-.06,'glass')],.108)
put('pickup',.168,.189,[K(0,N(81),.15,.133,.007,.16,'gel'),K(.047,N(83),.09,.111,.010,.10,'glass')],.041)
def wave_file(path, x):
    with wave.open(str(path),'wb') as wav:
        wav.setparams((1,2,RATE,0,'NONE','not compressed'))
        wav.writeframes(np.rint(np.clip(x,-1,1)*32767).astype('<i2').tobytes())
for name,x in sounds.items():
    wave_file(OUT/f'{name}.wav',x)
if PREVIEW:
    PREVIEW.mkdir(exist_ok=True,parents=True)
    s=lambda d:np.zeros(round(RATE*d))
    groups=[
        (('tap',.77),('press',.78),('tap',.77),('tap',.77),('tab',.76),('tab',.76),('select',.8),('locked',.72)),
        (('open',.81),('toggle',.74),('close',.79),('world',.8),('swap',.79),('reroll',.79),('start',.82),('back',.77),('confirm',.83)),
        (('food-beam',.72),('food-made',.82),('lab-start',.80),('lab-bed',.45),('lab-ready',.84),('upgrade-rise',.76),('upgrade-done',.85),('reward',.83),('pickup',.74)),
    ]
    playlist=[]
    for group in groups:
        take=s(.20)
        for name,g in group:
            y=sounds[name].copy()*g
            if name=='lab-bed':
                r=np.sin(np.linspace(0,np.pi/2,1200))**2;y[:1200]*=r;y[-1200:]*=r[::-1]
            take=np.concatenate((take,y,s(.31)))
        playlist.append(take)
    wave_file(PREVIEW/'ui-demo.wav',np.concatenate(playlist))
print(json.dumps({k:len(x)/RATE for k,x in sounds.items()}))
