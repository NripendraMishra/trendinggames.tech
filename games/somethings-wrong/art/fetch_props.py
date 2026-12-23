# Downloads the furniture and the floor (CC0, polyhaven.com) into a folder outside the project. Files that are there already are left alone.
# Usage: python fetch_props.py <folder>
import json,os,sys,urllib.request
from concurrent.futures import ThreadPoolExecutor
out=sys.argv[1]
MODELS="Sofa_01 ArmChair_01 Rockingchair_01 vintage_grandfather_clock_01 ornate_mirror_01 fancy_picture_frame_01 fancy_picture_frame_02 hanging_picture_frame_03 gothic_coffee_table brass_candleholders antique_ceramic_vase_01 book_encyclopedia_set_01 mantel_clock_01 ClassicConsole_01 GothicCabinet_01 vintage_oil_lamp horse_statue_01 marble_bust_01 side_table_tall_01 bull_head standing_picture_frame_01".split()
def get(u):
    if not u.startswith(('https://api.polyhaven.com/','https://dl.polyhaven.org/')): raise ValueError(u)
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-fetch/1.0'}),timeout=20).read()
jobs=[]
def model(i):
    g=json.loads(get('https://api.polyhaven.com/files/'+i))['gltf']['1k']['gltf']
    r=[(g['url'],f'{i}/{i}.gltf')]
    for k,v in g['include'].items():
        if '..' in k or k.startswith('/'): raise ValueError(k)
        r.append((v['url'],f'{i}/{k}'))
    return r
def tex(i):
    f=json.loads(get('https://api.polyhaven.com/files/'+i)); r=[]
    for n in('Diffuse','nor_gl','Rough'):
        r.append((f[n]['1k']['jpg']['url'],f'tex/{i}_{n}.jpg'))
    return r
with ThreadPoolExecutor(12) as p:
    for r in list(p.map(model,MODELS))+list(p.map(tex,['old_wooden_floor_02','herringbone_parquet'])): jobs+=r
    def save(j):
        q=os.path.join(out,j[1])
        if os.path.exists(q): return 0
        os.makedirs(os.path.dirname(q),exist_ok=True)
        for t in range(3):
            try: d=get(j[0]); break
            except OSError:
                if t==2: print('FAILED',j[1]); return 0
        open(q,'wb').write(d); return len(d)
    n=sum(p.map(save,jobs)); print(len(jobs),'files, new',round(n/1e6,1),'MB; missing',[j[1] for j in jobs if not os.path.exists(os.path.join(out,j[1]))])
