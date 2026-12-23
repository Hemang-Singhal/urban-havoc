"""Original procedural score and telemetry-driven vehicle beds; no external media."""
import numpy as np, wave
RATE=48000
def mix(report,fps,path):
    rng=np.random.default_rng(1422)
    count=sum(len(x['states']) for x in report)*RATE//fps
    out=np.zeros((count,2),np.float32); cursor=0
    def add(y,start,gain=1,pan=0):
        i=max(0,int(start*RATE)); n=min(len(y),count-i)
        if n>0:out[i:i+n,0]+=y[:n]*gain*(1-pan*.45);out[i:i+n,1]+=y[:n]*gain*(1+pan*.45)
    t=np.arange(count)/RATE
    # 120 BPM original minor-key rhythmic synth; harmonic changes every 4 seconds.
    roots=np.array([55,55,65.406,49,55,65.406,49,55,55])
    root=roots[(t//4).astype(int)%len(roots)]
    phase=np.cumsum(root)*2*np.pi/RATE
    pulse=np.exp(-((t%.25)*13)); pad=(np.sin(phase)+.35*np.sin(phase*1.5)+.23*np.sin(phase*2))*pulse
    add(pad,0,.085)
    for st in np.arange(0,count/RATE,.5):
        tt=np.arange(int(.28*RATE))/RATE
        add(np.sin(2*np.pi*(47*tt+7*(1-np.exp(-tt*20))))*np.exp(-tt*17),st,.24)
        hh=np.arange(int(.08*RATE))/RATE
        add(rng.normal(0,1,len(hh))*np.exp(-hh*45),st+.25,.025,(-1)**int(st*2)*.5)
    for item in report:
        states=item['states'];q=item['shot'];duration=len(states)/fps;n=round(duration*RATE);tt=np.arange(n)/RATE
        speed=np.interp(tt,np.arange(len(states))/fps,[s['speed'] for s in states])
        kind=q['kind']; typ=q.get('vehicle',kind)
        freq= (24+speed*.18 if typ in ('heli','heli_mil') else 38+speed*.45 if typ in ('jet','falcon_jet','sky') else 29+speed*1.3)
        ph=np.cumsum(freq)*2*np.pi/RATE
        noise=rng.normal(0,1,n); smooth=np.convolve(noise,np.ones(24)/24,'same')
        env=np.minimum(1,tt*8)*np.minimum(1,(duration-tt)*8)
        if typ in ('heli','heli_mil'):
            bed=(.65*np.sin(ph)+.24*np.sin(ph*2)+smooth*(.5+.5*np.sin(ph)))*.17
        elif typ in ('jet','falcon_jet','sky'):
            bed=(smooth*1.3+np.sin(ph*.8)*.35+np.sin(ph*2.1)*.12)*.19
        else:
            bed=(np.sin(ph)*.55+np.sin(ph*2)*.22+np.sin(ph*3)*.11+smooth*.6)*.16
        add(bed*env,cursor/RATE)
        # Cut accent and filtered whoosh, distinctive but not misleading.
        h=np.arange(int(.32*RATE))/RATE
        add(np.sin(2*np.pi*(58*h+4*(1-np.exp(-h*12))))*np.exp(-h*12),cursor/RATE,.25)
        add(np.convolve(rng.normal(0,1,len(h)),np.ones(8)/8,'same')*np.sin(np.pi*h/.32)**2,cursor/RATE,.12,.4)
        for i in range(1,len(states)):
            a,b=states[i-1],states[i]
            if (b['gate'] and not a['gate']) or b['hits']>a['hits'] or b['damaged']>a['damaged']:
                h2=np.arange(int(.6*RATE))/RATE
                add((np.sin(2*np.pi*45*h2)*.8+np.convolve(rng.normal(0,1,len(h2)),np.ones(12)/12,'same'))*np.exp(-h2*9),cursor/RATE+i/fps,.33)
        cursor+=n
    # Smooth limiter, final fade; target conservative headroom.
    out=np.tanh(out*1.4)*.88
    fade=min(count//2,RATE//3);out[-fade:]*=np.linspace(1,0,fade)[:,None]
    with wave.open(str(path),'wb') as f:f.setnchannels(2);f.setsampwidth(2);f.setframerate(RATE);f.writeframes((out*32767).astype('<i2').tobytes())
