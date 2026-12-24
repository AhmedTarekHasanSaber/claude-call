# the sounds of cartoons that nobody records: made here, by numbers (boing, a slide whistle, a pop, a heart, a poof …). Each → a float array at 44.1 kHz
import numpy as np
from scipy import signal as sg
FS=44100; PI=np.pi; rng=np.random.default_rng(5)
T=lambda s: np.arange(int(s*FS))/FS
def ph(f): return 2*PI*np.cumsum(f)/FS
def ex(t,a,d): return np.minimum(1,t/a)*np.exp(-np.maximum(0,t-a)/d)
def noise(n): return rng.standard_normal(n)
def bp(x,a,b,o=2): return sg.sosfilt(sg.butter(o,[a,b],"bp",fs=FS,output="sos"),x)
def lp(x,a,o=2): return sg.sosfilt(sg.butter(o,a,"lp",fs=FS,output="sos"),x)
def hp(x,a,o=2): return sg.sosfilt(sg.butter(o,a,"hp",fs=FS,output="sos"),x)
def mix(n,*p):
    y=np.zeros(int(n*FS)); 
    for at,x in p: i=int(at*FS); m=min(len(x),len(y)-i); y[i:i+m]+=x[:m]
    return y
def room(x,s=.18,w=.12):
    n=int(s*FS); h=noise(n)*np.exp(-np.arange(n)/FS/(s/5)); h=bp(h,300,6000); h/=np.sqrt((h**2).sum()); y=sg.fftconvolve(x,h); y=np.pad(y,(0,max(0,len(x)+n-len(y))))[:len(x)+n]; return np.pad(x,(0,n))+w*y
def bell(f,d,parts=((1,1,1),(2.76,.5,.55),(5.4,.25,.3),(8.9,.12,.18))):
    t=T(d*3.2); return sum(a*np.sin(2*PI*f*r*t)*np.exp(-t/(d*q)) for r,a,q in parts)*np.minimum(1,t/.002)
# ---- the spring: a long thin spring hit on a table: its high waves come before its low ones, its note wobbles down
def boing(f=180,d=.75,up=1.):
    t=T(d*1.5); w=1+.55*np.exp(-t/.09)*0+.35*np.sin(2*PI*(16-7*t/d)*t)*np.exp(-t/(d*.45)); g=f*(1.9-up*.9*np.minimum(1,t/(d*.9)))*w
    y=sum(a*np.sin(ph(g*k)+k) for k,a in ((1,1),(2.02,.6),(3.05,.42),(4.1,.25),(5.2,.14)))*ex(t,.004,d*.42); return room(np.tanh(1.4*y)*.7,.12,.08)
def slide(f0,f1,d,vib=.02):
    t=T(d); u=t/d; f=f0*(f1/f0)**(u**.9)*(1+vib*np.sin(2*PI*6.5*t)*u); br=bp(noise(len(t)),700,4000)*.05; y=np.sin(ph(f))+.18*np.sin(2*ph(f))+.05*np.sin(3*ph(f))+br; return room(y*np.minimum(1,t/.02)*np.minimum(1,(d-t)/.05),.15,.1)
def pop(f=520,d=.07):
    t=T(d*2.4); y=np.sin(ph(f*(1+1.6*np.exp(-t/.012))))*ex(t,.0015,d*.35); return y+.25*bp(noise(len(t)),1500,8000)*np.exp(-t/.004)
def bloop(f=320,d=.16,up=2.1):
    t=T(d*1.5); f_=f*(1+(up-1)*np.minimum(1,t/d)**1.5); return np.sin(ph(f_))*ex(t,.01,d*.4)+.15*np.sin(2*ph(f_))*ex(t,.01,d*.25)
def heart(rate=.72,n=1,d2=.2):
    """lub-dub: two soft thumps, the second higher and shorter; its overtones carry it over a small speaker"""
    def th(f,d,a):
        t=T(.24); f_=f*(1+.9*np.exp(-t/.018)); y=np.sin(ph(f_))*ex(t,.006,d); y=np.tanh(3.2*y); return a*(lp(y,620)+.9*bp(y,140,900)+.1*bp(noise(len(t)),90,400)*ex(t,.004,.03))
    b=mix(max(.5,d2+.3),(0,th(62,.075,1.)),(d2,th(82,.05,.72))); return mix(rate*n+.12,*[(i*rate,b) for i in range(n)])
def poof(d=.5):
    t=T(d); return lp(noise(len(t)),1500+2600*np.exp(-5*0),2)*ex(t,.012,d*.24)+.5*np.sin(ph(130*np.exp(-t*4)+40))*ex(t,.004,.06)
def tw(seq,gap=.07,d=.35,base=1.):
    return mix(gap*len(seq)+d*3.3,*[(i*gap,bell(f*base,d)*(.75+.25*(i==len(seq)-1))) for i,f in enumerate(seq)])
N=lambda m: 440*2**((m-69)/12)
def wobble(d=.9,f=190):
    t=T(d); q=1+.28*np.sin(2*PI*9*t)*np.exp(-t/(d*.6)); y=sg.sawtooth(ph(f*q),.5)+.4*np.sin(ph(2*f*q)); a=.55+.45*np.sin(2*PI*9*t+1); c=lp(y*a,1100); return c*ex(t,.02,d*.45)
def zipup(a=500,b=2600,d=.22):
    t=T(d); return (np.sin(ph(a*(b/a)**(t/d)))+.3*bp(noise(len(t)),1500,7000))*np.minimum(1,t/.01)*np.minimum(1,(d-t)/.03)
def zap(d=.28): 
    t=T(d); return np.tanh(2*np.sin(ph(1800*np.exp(-t*11)+180)+3*np.sin(2*PI*90*t)))*ex(t,.003,d*.4)
def beep(f=1250,d=.13): t=T(d); return (np.sin(2*PI*f*t)+.12*np.sin(4*PI*f*t))*np.minimum(1,t/.006)*np.minimum(1,(d-t)/.02)
def blink(): t=T(.09); return np.sin(ph(1500+900*np.minimum(1,t/.05)))*ex(t,.003,.018)
def droop(): return slide(620,190,.62,.035)
def rattle(d=.45,rate=26):
    n=int(d*rate); return mix(d+.05,*[(i/rate+rng.random()*.006,pop(900+rng.random()*500,.03)*(.6+.4*rng.random())*np.sin(PI*(i+.5)/n)) for i in range(n)])
def stretchy(d=.8):
    t=T(d); f=140+260*(t/d)**2; y=sg.sawtooth(ph(f*(1+.02*noise(len(t)).cumsum()/200))); g=(np.sin(ph(38+30*t/d))>.2)*1.; return bp(y*lp(g,300),300,2600)*np.minimum(1,t/.05)*np.minimum(1,(d-t)/.05)
def honk(): t=T(.42); f=330*(1+.05*np.sin(2*PI*3*t)); y=sg.square(ph(f),.35)+.6*sg.square(ph(f*1.26),.4); return bp(y,350,3000)*np.minimum(1,t/.012)*np.minimum(1,(.42-t)/.05)
def wahwah():
    p=[]; 
    for i,(m,d) in enumerate(((58,.34),(57,.34),(56,.34),(55,1.0))):
        t=T(d); v=1+(.018*np.sin(2*PI*5.5*t) if i==3 else 0); y=sg.sawtooth(ph(np.full(len(t),N(m))*v*(1-.02*np.exp(-t/.05)))); c=450+1500*np.clip(np.sin(PI*np.minimum(1,t/(d*.8))),0,1)**1.2; z=np.zeros(len(t)); s=0.; b=0.
        a=1-np.exp(-2*PI*c/FS); 
        for k in range(len(t)): s+=a[k]*(y[k]-s); b+=a[k]*(s-b); z[k]=b
        p.append((sum(q for _,q in ((58,.36),(57,.36),(56,.36))[:i]),z*np.minimum(1,t/.03)*np.minimum(1,(d-t)/.06)))
    return room(mix(2.2,*p),.2,.1)

def raspberry(d=.95):   # a tongue out, «ثثثبب»: lips that flap ~55 times a second in a wet breath, slower at the end
    t=T(d); f=58*(1.15-.45*(t/d)**2)*(1+.05*lp(noise(len(t)),9)*30/ max(1e-9,np.abs(lp(noise(len(t)),9)*30).max())); p=np.mod(np.cumsum(f)/FS,1); g=np.exp(-p*7)+.35*np.exp(-np.mod(p+.45,1)*9)
    y=bp(noise(len(t)),260,2600)*g+.5*lp(sg.sawtooth(2*PI*np.cumsum(f)/FS),900)*g; return np.tanh(2.2*y/np.abs(y).max())*np.minimum(1,t/.03)*np.minimum(1,(d-t)/.12)
def kiss(up=1.):   # lips drawn in, then they come apart: a short rising squeak of air and a small wet pop
    t=T(.15); a=bp(noise(len(t)),1700,5200)*np.minimum(1,t/.03)*(.25+.75*(t/.15)**2)+.35*np.sin(ph(1500*up*(1+.9*(t/.15)**2)))*(t/.15)**2; b=pop(950*up,.035)*1.3; c=bp(noise(int(.03*FS)),900,3600)*np.exp(-T(.03)/.006)*.8; return mix(.3,(0,a*.5),(.142,b),(.146,c))
def stomp(d=.55):   # a very big foot: a low blow with its overtones, and the floor that shakes after it
    t=T(d); y=np.sin(ph(58*(1+1.2*np.exp(-t/.02))))*ex(t,.004,.11); y=np.tanh(3.5*y); r=bp(noise(len(t)),60,340)*ex(t,.012,.12); k=bp(noise(len(t)),300,1500)*np.exp(-t/.012); return lp(y,520)+.55*r/np.abs(r).max()+.35*k/np.abs(k).max()
def popcorn(d=3.2):   # first one, then many together, then a last one or two
    y=np.zeros(int(d*FS)); at=[.15,.42,.6]; u=.72
    while u<d-.35: at.append(u); q=(u-.7)/(d-1.05); u+=(.035+.16*(1-np.sin(PI*min(1,q*1.05)))**1.3)*(.45+1.1*rng.random())
    at.append(d-.12)
    for a in at:
        x=pop(330+rng.random()*520,.02+.025*rng.random())*(.5+.5*rng.random()); z=bp(noise(int(.05*FS)),700,4200)*np.exp(-T(.05)/.007)*.5; i=int(a*FS); 
        for q in(x,z): m=min(len(q),len(y)-i); y[i:i+m]+=q[:m]
    return y
def swipe(d=.32,a=900,b=2600):   # a soft brush, a lipstick, a cloth: one stroke
    t=T(d); return bp(noise(len(t)),a,b)*np.sin(PI*np.minimum(1,t/d))**1.4
def sonar():
    t=T(2.2); y=np.sin(2*PI*1050*t)*np.minimum(1,t/.004)*np.exp(-t/.28); return room(y,1.3,.45)
def refwhistle(d=.75):   # the pea whistle of a referee: two close notes that the pea beats ~38 times a second
    t=T(d); w=.62+.38*np.sin(2*PI*38*t+.6*np.sin(2*PI*3*t)); y=(np.sin(ph(2720+30*np.sin(2*PI*38*t)))+.8*np.sin(ph(2960+0*t)))*w+.12*bp(noise(len(t)),2200,6500); return room(y*np.minimum(1,t/.012)*np.minimum(1,(d-t)/.03),.2,.12)
def popper():   # a party popper: the bang, and the paper that flutters down
    b=pop(300,.05); n=bp(noise(int(.09*FS)),500,7000)*np.exp(-T(.09)/.014); t=T(.8); f=bp(noise(len(t)),2600,8500)*(.5+.5*np.sign(np.sin(2*PI*31*t+3*np.sin(2*PI*5*t))))*np.exp(-t/.28)*.13; return mix(.95,(0,b*1.1),(0,n*1.1),(.06,f))
def partyhorn(d=.95):   # the paper tongue that rolls out: a thin reed, up and down again
    t=T(d); u=t/d; f=420*(1+.28*np.sin(PI*np.minimum(1,u*1.05))**.7)*(1+.012*np.sin(2*PI*21*t)); y=sg.sawtooth(ph(f))*.6+sg.square(ph(f*1.004),.22)*.5; y=bp(y,600,4200); return y*np.minimum(1,t/.025)*np.minimum(1,(d-t)/.09)*(.75+.25*np.sin(2*PI*21*t))
def inflate(n=3):   # a balloon that is blown up: breath after breath, each one higher (it is tighter)
    p=[]
    for i in range(n): t=T(.52); y=bp(noise(len(t)),500+260*i,1900+620*i)*np.sin(PI*t/.52)**.8+.22*np.sin(ph((190+70*i)*(1+.35*t/.52)))*np.sin(PI*t/.52); p.append((i*.66,y))
    return mix(n*.66,*p)
def _res(x,f,b):
    r=np.exp(-PI*b/FS); return sg.lfilter([1-r],[1,-2*r*np.cos(2*PI*f/FS),r*r],x)
def monkey():   # «أوو أوو آه آه»: short hoots that climb, then two open screams
    def h(f0,f1,d,F): t=T(d); f=f0*(f1/f0)**(t/d); y=sg.sawtooth(ph(f*(1+.02*np.sin(2*PI*27*t))))+.25*noise(len(t)); y=sum(g*_res(y,q,b) for q,b,g in F); return y/np.abs(y).max()*np.minimum(1,t/.02)*np.minimum(1,(d-t)/.04)
    U=((380,90,1),(850,120,.7),(2500,250,.15)); A=((880,120,1),(1450,150,.9),(2900,260,.35)); return mix(1.75,(0,.6*h(330,430,.16,U)),(.24,.7*h(360,480,.16,U)),(.47,.8*h(400,560,.17,U)),(.72,h(560,820,.2,A)),(1.0,h(620,900,.21,A)),(1.3,h(640,760,.3,A)))
def doum(): t=T(.5); return np.sin(ph(92*(1+.55*np.exp(-t/.018))))*ex(t,.002,.12)*1.1+.45*np.sin(ph(184*(1+.3*np.exp(-t/.02))))*ex(t,.002,.07)+.25*bp(noise(len(t)),200,1400)*np.exp(-t/.008)
def tek(): t=T(.2); return (np.sin(2*PI*830*t)*.6+np.sin(2*PI*1390*t)*.5+np.sin(2*PI*2210*t)*.3)*ex(t,.001,.028)+.8*bp(noise(len(t)),1800,7000)*np.exp(-t/.010)
def clop(f=880,d=.12):   # a hoof on a stone: two halves of a coconut
    t=T(d*2); y=(np.sin(2*PI*f*t)+.6*np.sin(2*PI*f*1.52*t+1)+.35*np.sin(2*PI*f*2.31*t))*ex(t,.001,d*.2); return y+.5*bp(noise(len(t)),600,3200)*np.exp(-t/.006)+.35*np.sin(ph(230*np.exp(-t*9)+90))*ex(t,.002,.03)
def pat(f=150,d=.12):   # a paw or a shoe on the floor, soft
    t=T(d*1.6); return np.sin(ph(f*(1+.6*np.exp(-t/.012))))*ex(t,.003,d*.22)+.5*np.sin(ph(2.1*f*(1+.4*np.exp(-t/.01))))*ex(t,.002,d*.14)+.45*bp(noise(len(t)),500,2600)*np.exp(-t/.012)
def ufo(d=3.):   # a saucer hangs in the air: goes round and round without a seam (whole numbers of swings in it)
    t=T(d); w=2*PI*t/d; f=ph(420+70*np.sin(w*12)); f-=(f[-1]+2*PI*420/FS)%(2*PI)*t/d; y=np.sin(f)*(.7+.3*np.sin(w*24))+.35*np.sin(2*f+np.sin(w*3))+.2*np.sin(np.round(210*d)*w); return lp(np.concatenate([y,y,y]),2600)[len(t):2*len(t)]
def splat(d=.34):   # something soft and wet lands: a pancake, a puddle
    t=T(d); return lp(noise(len(t)),1100)*ex(t,.003,.045)*1.2+.8*np.sin(ph(240*np.exp(-t*7)+70))*ex(t,.004,.07)+.25*bp(noise(len(t)),1500,5000)*ex(np.maximum(0,t-.05),.004,.03)
def whirr(d=1.8,r=3.1):   # a rope that goes round and round over a head
    t=T(d); a=(.5-.5*np.cos(2*PI*r*t))**1.6; n=noise(len(t)); y=bp(n,350,900)*(1-a)*.5+bp(n,700,2400)*a; return y*np.minimum(1,t/.08)*np.minimum(1,(d-t)/.15)
def ooo(d=1.7):   # a small funny ghost: «ooooOOoo», a voice like a saw that sings
    t=T(d); u=t/d; f=(300+230*np.sin(PI*u)**1.3)*(1+.028*np.sin(2*PI*5.6*t)*np.minimum(1,u*3)); y=np.sin(ph(f))+.34*np.sin(2*ph(f))+.08*np.sin(3*ph(f))+.05*bp(noise(len(t)),400,1600); return room(lp(y,1500)*np.minimum(1,t/.12)*np.minimum(1,(d-t)/.35),.35,.25)
def flutter(d=.8,r=24):   # the wings of a butterfly, very near
    t=T(d); return bp(noise(len(t)),700,3600)*(.5-.5*np.cos(2*PI*r*t))**2*np.sin(PI*t/d)**.6
def net(d=.42):   # a ball into the net
    t=T(d); return hp(noise(len(t)),2200)*ex(t,.01,.09)*(1+.5*np.sin(2*PI*46*t))+.4*bp(noise(len(t)),300,1200)*ex(t,.006,.05)
MAKE={
 "heartbeat":[lambda:heart(.72,1),lambda:heart(.72,1,.18)],
 "boing":[lambda:boing(),lambda:boing(230,.55),lambda:boing(150,.95)],
 "boingup":[lambda:boing(200,.5,-.8)],
 "slideup":[lambda:slide(420,1500,.55),lambda:slide(520,1900,.4)],
 "slidedown":[lambda:slide(1500,380,.6),lambda:slide(1900,300,.95)],
 "pop":[lambda:pop(),lambda:pop(690,.055),lambda:pop(410,.08)],
 "bloop":[lambda:bloop(),lambda:bloop(430,.12),lambda:bloop(260,.2,2.4)],
 "poof":[lambda:poof(),lambda:poof(.36)],
 "twinkle":[lambda:tw([N(m) for m in (84,88,91,96)],.075,.3),lambda:tw([N(m) for m in (91,96,100)],.06,.28),lambda:tw([N(m) for m in (96,93,100,98,103)],.055,.22)],
 "ding":[lambda:bell(N(91),.5),lambda:bell(N(96),.42)],
 "tada":[lambda:mix(1.5,(0,tw([N(m) for m in (72,76,79)],.0,.22)),(.17,tw([N(m) for m in (72,76,79,84,88)],.0,.55)))],
 "wobble":[lambda:wobble(),lambda:wobble(.6,240)],
 "zipup":[lambda:zipup()],"zipdown":[lambda:zipup(2400,420,.24)],
 "zap":[lambda:zap()],"beep":[lambda:beep(),lambda:beep(980)],"blink":[blink],"droop":[droop],"rattle2":[rattle],"stretchy":[stretchy],"toyhorn":[honk],"wahwah":[wahwah],
 "tick":[lambda:pop(1900,.02)*.8],
 "raspberry":[raspberry],"kiss":[lambda:kiss(),lambda:kiss(1.18)],"stomp":[stomp],"popcorn":[popcorn],"swipe":[lambda:swipe(),lambda:swipe(.26,1100,3200)],"sonar":[sonar],"refwhistle":[lambda:refwhistle(.42),lambda:refwhistle(.9)],"popper":[popper],"partyhorn":[partyhorn],"inflate":[inflate],"monkey":[monkey],"doum":[doum],"tek":[tek],"splat":[splat],"whirr":[whirr],"ooo":[ooo],"flutter":[flutter,lambda:flutter(.55,28)],"net":[net],"clop":[lambda:clop(),lambda:clop(1010,.1)],"pat":[lambda:pat(),lambda:pat(176,.1)],"ufo":[ufo],
}
if __name__=="__main__":
    import time
    t=time.time(); n=0
    for k,l in MAKE.items():
        for f in l: x=f(); n+=1; assert np.isfinite(x).all() and np.abs(x).max()>.01,k
    print(len(MAKE),"kinds",n,"sounds",round(time.time()-t,1),"s")
