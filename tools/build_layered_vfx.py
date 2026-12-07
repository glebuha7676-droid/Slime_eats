"""Offline authoring script. Runtime plays one mono render per cue, not separate voices."""
from pathlib import Path
import math, io, wave, json, os, subprocess
import numpy as np
from scipy import signal

R=24000
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/audio/vfx-layered-1'
OUT.mkdir(parents=True,exist_ok=True)
P=Path(os.environ['SLIME_VFX_PREVIEW']) if 'SLIME_VFX_PREVIEW' in os.environ else None
sounds={}
def smooth(x):
 x=np.clip(x,0,1);return x*x*(3-2*x)
def midi(n):return 440*2**((n-69)/12)
H={
 'gel':[(1,1,1),(2,.13,.48),(3.02,.04,.30)],
 'wood':[(1,1,1),(2.14,.20,.43),(3.38,.060,.23)],
 'ice':[(1,1,1),(2.04,.22,.59),(2.91,.115,.39),(4.07,.037,.24)],
 'fire':[(1,1,1),(1.999,.25,.5),(3.006,.095,.37),(3.89,.025,.18)],
 'arc':[(1,1,1),(1.47,.12,.43),(2.99,.18,.45),(4.35,.032,.27)],
 'felt':[(1,1,1),(1.54,.18,.55),(2.09,.095,.34)],
}
def tone(d,f,to,attack,decay,family,beat=0):
 t=np.arange(round(R*d))/R
 index=smooth(t/(max(.025,min(d,.27))))
 freq=f+(to-f)*index
 phase=2*np.pi*np.cumsum(freq)/R
 contour=smooth(t/attack)*smooth((d-t)/min(.07,.32*d))
 wobble=1 if not beat else .78+.22*np.cos(2*np.pi*(beat*t+1.4*t*t))
 return contour*wobble*sum(g*np.exp(-t/(q*decay))*np.sin(r*phase) for r,g,q in H[family])
def note(at,f,g,d,att,dec,family='gel',to=None,beat=0):
 return (at,g,tone(d,f,f if to is None else to,att,dec,family,beat))
def bow(at,d,f,to,g,family='gel',pulse=2.2,fade=.14):
 t=np.arange(round(R*d))/R
 phase=2*np.pi*np.cumsum(f+(to-f)*smooth(t/d))/R
 gain=smooth(t/min(.19,.36*d))*smooth((d-t)/min(fade,.49*d))
 beat=(.74+.26*np.sin(2*np.pi*(pulse*t+1.20*t*t))**2)
 # No broadband layer: small moving resonators convey the material.
 accent={'gel':.105,'fire':.16,'ice':.09,'arc':.17,'felt':.074,'wood':.12}[family]
 return at,g,gain*(.64*np.sin(phase)+accent*np.sin(phase*2+.38*np.sin(2*np.pi*t*3.4))+.042*np.sin(phase*3))*beat
def put(name,d,peak,layers,*,lp=3350,reflection=0):
 a=np.zeros(round(R*d))
 for at,g,x in layers:
  i=round(R*at);j=min(len(x),len(a)-i)
  if j>0:a[i:i+j]+=g*x[:j]
 direct=a.copy()
 if reflection:
  for delay,g in [(.031,reflection),(.051,reflection*.49),(.076,reflection*.23)]:
   k=round(R*delay);a[k:]+=g*direct[:-k]
 filt=signal.butter(4,lp,btype='lowpass',fs=R,output='sos')
 a=signal.sosfilt(filt,a);a=signal.sosfilt(signal.butter(2,98,btype='highpass',fs=R,output='sos'),a)
 n=min(round(.022*R),len(a)//4);a[-n:]*=smooth(np.arange(n-1,-1,-1)/n)
 a[:4]=a[-4:]=0
 a*=peak/np.max(np.abs(a))
 assert np.isfinite(a).all() and np.max(np.abs(a))<=.36
 sounds[name]=a
def contact(f,at=0,g=.24,family='felt',length=.145):
 return note(at,f,g,length,.008,.035,family,to=f*.79)
def finish(f,at=0,g=.20,family='wood',d=.62,tones=(1,1.5,2)):
 return [note(at+i*.058,f*x,g*(.92 if i==0 else .86),min(d-.06*i,.48),.013,.09+i*.009,family,to=f*x*.995)
         for i,x in enumerate(tones)]
def upgrade(mode,f):
 p=[contact(f*.78,.018,.23),note(.09,f,.17,.24,.018,.064,mode,to=f*1.04),
    bow(.17,1.16,f*.92,f*1.31,.16,mode,2.4,.15)]
 for i,t in enumerate((.38,.63,.85,1.03,1.17)):
  p.append(note(t,f*(1.17+i*.167),.042+i*.008,.14 if mode=='fire' else .17,.015,.031,mode,to=f*(1.29+i*.167)))
 put('evo-rise-'+mode,1.43,.235,p,reflection=.036)
 put('evo-ready-'+mode,.75,.30,[contact(f,.0,.20),*finish(f,.014,.19,mode,.61),note(.157,f,.117,.42,.019,.125,'felt'),contact(f*.67,.51,.092,length=.18)],reflection=.064)
for m,f in [('fire',277.18),('ice',329.63),('gel',293.66)]:upgrade(m,f)
put('portal-open',.74,.258,[contact(319,.0,.18),bow(.028,.71,236,412,.26,'gel',2.4,.16),note(.18,411,.155,.38,.054,.111,'gel',to=659),note(.43,656,.14,.37,.025,.099,'ice',to=735)],reflection=.05)
put('portal-open-short',.163,.185,[contact(374,0,.19),note(.017,412,.14,.133,.018,.036,'gel',to=573)])
put('form-grow',.48,.252,[contact(350,0,.20,'felt'),bow(.039,.32,360,575,.20,'gel',2.4),note(.156,659,.16,.28,.020,.071,'ice',to=735)],reflection=.035)
put('form-rest',.36,.205,[note(0,529,.15,.265,.022,.083,'gel',to=354),contact(305,.086,.16,'felt')],reflection=.027)
put('portal-pass',.58,.266,[bow(0,.27,490,250,.24,'gel',3.3),contact(280,.111,.24,'gel'),note(.16,396,.126,.31,.023,.084,'ice',to=278)],reflection=.072)
put('meal-beam',.43,.202,[contact(470,.012,.09),bow(0,.35,415,661,.23,'gel',2.1),note(.152,610,.148,.22,.036,.082,'ice',to=720)])
put('meal-ready',.40,.269,[contact(358,0,.24,'felt'),*finish(392,.036,.15,'gel',.32,(1,1.25,1.66))],reflection=.06)
put('reward',.62,.292,[contact(354,0,.18,'felt'),*finish(523,.025,.18,'ice',.52,(1,1.2599,1.498,2))],reflection=.093)
put('victory',.88,.313,[contact(326,0,.19,'wood'),*finish(392,.035,.16,'ice',.72,(1,1.5,2,2.5198)),note(.22,392,.135,.55,.018,.145,'gel')],reflection=.083)
put('try-again',.54,.229,[contact(375,0,.16,'felt'),note(.063,440,.17,.24,.012,.074,'gel',to=419),note(.148,349,.163,.34,.018,.107,'felt',to=330)],reflection=.059)
put('impact',.42,.235,[contact(265,0,.27,'felt'),note(.028,380,.159,.28,.011,.078,'gel',to=278),note(.097,564,.112,.24,.017,.065,'wood',to=464)],reflection=.038)
put('core-clean',.75,.309,[contact(262,0,.24,'felt'),*finish(349,.034,.22,'ice',.61,(1,1.33,1.68,2)),note(.209,523,.15,.46,.015,.115,'gel')],reflection=.075)
# One shared mute style, but distinct elemental colours and different rhythms.
for name,d,peak,L in [
 ('fire-gather',.29,.226,[contact(316,0,.13),bow(.02,.20,310,488,.28,'fire',5.0),note(.099,541,.12,.16,.016,.045,'fire',to=618)]),
 ('fire-bloom',.50,.292,[contact(292,0,.26,'wood'),note(.015,440,.22,.29,.010,.093,'fire',to=273),note(.086,626,.146,.27,.019,.069,'fire',to=451),note(.196,410,.10,.26,.017,.058,'gel')]),
 ('snow-throw',.52,.244,[bow(0,.31,411,652,.23,'ice',2.6),note(.074,699,.15,.27,.016,.075,'ice',to=568),note(.153,932,.09,.26,.021,.081,'ice',to=785)]),
 ('snow-split',.39,.264,[contact(394,0,.19),note(.025,667,.19,.26,.009,.071,'ice',to=528),note(.093,880,.128,.255,.014,.083,'ice',to=749)]),
 ('arc-dash',.285,.252,[contact(311,0,.19),bow(.015,.21,325,728,.25,'arc',4.4),note(.098,760,.13,.16,.012,.054,'arc',to=610)]),
 ('arc-land',.36,.281,[contact(280,0,.26),note(.009,574,.19,.22,.011,.062,'arc',to=368),note(.073,841,.117,.21,.010,.068,'arc',to=607)]),
 ('infinity-charge',1.13,.263,[bow(0,.90,282,484,.29,'gel',1.9,.16),note(.19,554,.17,.38,.043,.115,'ice',to=632),note(.51,438,.19,.55,.036,.13,'arc',to=588)]),
 ('infinity-fuse',.45,.284,[contact(303,0,.22),note(.017,391,.21,.37,.017,.107,'gel',to=519),note(.063,659,.16,.26,.031,.087,'ice',to=740)]),
 ('infinity-out',.89,.306,[contact(258,0,.27),bow(.035,.65,339,218,.26,'arc',3.4),note(.051,555,.19,.38,.021,.117,'gel',to=367),note(.222,622,.15,.50,.042,.113,'ice',to=503)]),
 ('infinity-tail',.46,.238,[note(0,407,.20,.38,.018,.114,'gel',to=279),note(.079,522,.13,.31,.021,.085,'ice',to=421)]),
 ('phoenix-rise',.88,.278,[contact(280,0,.20),bow(.02,.77,300,518,.25,'fire',2.8),note(.189,528,.15,.44,.038,.115,'fire',to=663),note(.405,668,.13,.37,.041,.087,'gel',to=742)]),
 ('phoenix-flight',1.63,.304,[contact(298,0,.26,'wood'),bow(.027,1.31,497,291,.25,'fire',3.7,.24),note(.143,621,.16,.46,.028,.118,'fire',to=470),note(.518,528,.125,.51,.041,.131,'fire',to=410),note(.948,465,.1,.56,.05,.145,'gel',to=351)]),
 ('blizzard-rise',.89,.259,[bow(0,.73,356,572,.245,'ice',2.1),note(.221,625,.15,.40,.044,.089,'ice',to=716),note(.486,840,.126,.36,.038,.106,'ice',to=920)]),
 ('blizzard-surge',1.96,.288,[contact(327,0,.22),bow(.04,1.62,428,278,.19,'ice',2.2,.35),note(.046,660,.19,.49,.018,.117,'ice',to=583),note(.339,784,.156,.46,.02,.114,'ice',to=671),note(.682,699,.124,.46,.022,.111,'ice',to=587),note(1.09,583,.102,.63,.029,.153,'ice',to=466)]),
 ('thunder-build',.96,.255,[bow(0,.78,293,522,.255,'arc',3.9,.17),note(.238,555,.143,.30,.02,.085,'arc',to=625),note(.486,652,.136,.35,.022,.088,'arc',to=731)]),
 ('thunder-warning',.37,.194,[note(0,645,.182,.145,.016,.041,'felt',to=682),note(.124,709,.16,.210,.014,.065,'arc',to=750)]),
 ('thunder-land',.55,.298,[contact(249,0,.282,'felt'),note(.01,435,.205,.28,.008,.075,'arc',to=276),note(.067,687,.13,.34,.015,.084,'arc',to=478),note(.188,455,.10,.29,.021,.087,'gel')]),
 ('thunder-finale',.91,.304,[contact(262,0,.28,'wood'),note(.022,464,.207,.35,.011,.10,'arc',to=306),note(.094,696,.165,.49,.02,.114,'arc',to=524),*finish(392,.21,.10,'gel',.55)]),
]:
 put(name,d,peak,L,lp=3550 if 'arc' in name or 'thunder' in name else 3340,reflection=.057)
def pcm(x):
 out=io.BytesIO()
 with wave.open(out,'wb') as w:
  w.setparams((1,2,R,0,'NONE',''))
  w.writeframes(np.rint(x*32767).astype('<i2').tobytes())
 return out.getvalue()
for n,y in sounds.items():
 subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i','pipe:0','-map_metadata','-1','-c:a','libmp3lame','-b:a','56k',str(OUT/(n+'.mp3'))],input=pcm(y),check=True)
if P:
 P.mkdir(parents=True,exist_ok=True)
 def group(names,gap=.20):
  return np.concatenate([np.concatenate((sounds[n]*vol,np.zeros(round(gap*R)))) for n,vol in names])
 # Deliberate gaps between scenes; no artificially loud mastering.
 groups=[
   [('evo-rise-fire',.73),('evo-ready-fire',.80)],
   [('evo-rise-ice',.73),('evo-ready-ice',.80)],
   [('portal-open',.69),('portal-pass',.73)],
   [('reward',.77)],
   [('phoenix-rise',.69),('phoenix-flight',.72)],
   [('blizzard-rise',.67),('blizzard-surge',.71)],
   [('thunder-build',.68),('thunder-warning',.56),('thunder-land',.71),('thunder-finale',.72)],
 ]
 mix=np.concatenate([np.concatenate((group(g,0.07),np.zeros(round(.60*R)))) for g in groups])
 (P/'vfx-preview.wav').write_bytes(pcm(mix))
print(json.dumps({n:round(len(y)/R,3) for n,y in sounds.items()}))
