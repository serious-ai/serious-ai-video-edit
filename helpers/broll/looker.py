"""looker.py <scene folder>... : renders stills for a scene builder that can't start Chrome.
Watches each folder's look/ask.txt (raw seconds, up to 8), runs mk.sh, writes the JPGs and look/done.txt.
The two limits below stay under the 110 s ask.sh waits, so a retry never gets the previous request's stills."""
import glob,os,subprocess,sys,time,threading
DIRS=[os.path.abspath(d) for d in sys.argv[1:]];busy=set()
def go(d,ask):
    try:
        t=[float(x) for x in ask.replace('\n',',').split(',') if x.strip()][:8];o=[]
        p=subprocess.run(['./mk.sh'],cwd=d,capture_output=True,text=True,timeout=20);o.append((p.stdout+p.stderr)[-1500:])
        if p.returncode==0:
            import json
            P=[q for s in json.load(open(d+'/stretches.json')) if s.get('pieces') for q in s['pieces']]
            ct=[];ok=[]
            for x in t:
                h=[q[0]+x-q[2] for q in P if q[2]-.001<=x<q[2]+q[1]-q[0]]
                if h: ct.append(h[0]);ok.append(x)
                else: o.append(f'{x}: cut from the episode')
            for f in glob.glob(d+'/look/*.jpg'): os.remove(f)
            r=subprocess.run(['node','kit/render.js','1920','1080','still',','.join(f'{c:.3f}' for c in ct),'look/f'],cwd=d,env={**os.environ,'SCENES':'scenes.html'},capture_output=True,text=True,timeout=80);o.append((r.stdout+r.stderr)[-1500:])
            o.append('times '+str(ok));o.append(' '.join(sorted(os.listdir(d+'/look'))))
    except Exception as e: o=[repr(e)]
    open(d+'/look/done.txt','w').write('\n'.join(o));busy.discard(d)
end=time.time()+3600*3
while time.time()<end:
    for f in [d+'/look/ask.txt' for d in DIRS if os.path.exists(d+'/look/ask.txt')]:
        d=os.path.dirname(os.path.dirname(f))
        if d in busy: continue
        time.sleep(.2)
        try: a=open(f).read();os.remove(f)
        except FileNotFoundError: continue  # another helper took it
        busy.add(d);threading.Thread(target=go,args=(d,a)).start()
    time.sleep(.5)
