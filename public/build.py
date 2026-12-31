"""Offline WGS84 OSM XML -> drive graph, coastline, DEM and diagnostic overlay."""
import sys, gzip, math, json, collections, re, xml.etree.ElementTree as ET
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent/'lib'))
import numpy as np
import shapely as sh
from shapely.ops import polygonize, linemerge
from PIL import Image, ImageDraw, ImageFont
out=Path('public')
def write(name,data):
    (out/name).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
lon,lat=119.7713,5.029
r=math.radians(lat)
v=1-.00669437999014*math.sin(r)**2
sx=math.pi/180*6378137*math.cos(r)/math.sqrt(v)
sz=math.pi/180*6378137*(1-.00669437999014)/v**1.5
def project(p):
    return [round((p[0]-lon)*sx,2),round((lat-p[1])*sz,2)]
def inverse(p):
    return [lon+p[0]/sx,lat-p[1]/sz]
def load(name):
    with gzip.open(out/(name+'.osm.gz')) as f:
        return ET.parse(f).getroot()
def tags(el):
    return {a.get('k'):a.get('v') for a in el.findall('tag')}
def refs(el):
    return [int(i.get('ref')) for i in el.findall('nd')]
def nodes(m):
    return {int(n.get('id')):[float(n.get('lon')),float(n.get('lat'))] for n in m.findall('node')}
def relation(name):
    root=load(name)
    coords=nodes(root)
    ways={w.get('id'):refs(w) for w in root.findall('way')}
    line=linemerge([[coords[i] for i in ways[m.get('ref')]] for m in root.findall('relation/member') if m.get('role')=='outer'])
    assert line.is_ring
    return sh.Polygon(line)
mun=relation('municipality')
island=relation('island')
bounds=[119.731,5.001,119.787,5.044]
aoi=sh.box(*bounds).intersection(mun)
assert aoi.contains(island)
write('area.geojson',dict(type='FeatureCollection',features=[dict(type='Feature',properties=dict(name=name,source=src,license='ODbL 1.0',retrieved='2026-12-31'),geometry=sh.geometry.mapping(poly)) for name,poly,src in [('Bongao',mun,'OSM r3811043'),('Bongao Island',island,'OSM r10138553'),('AOI',aoi,'game clip')]]))
m=load('town')
coords=nodes(m)
xy={i:project(p) for i,p in coords.items()}
box=sh.Polygon([project(p) for p in aoi.exterior.coords])
x0,z0,x1,z1=box.bounds
print('Extent',box.bounds,'municipality',mun.bounds)
def inside(p):
    return x0<=p[0]<=x1 and z0<=p[1]<=z1 and box.covers(sh.Point(p))
widths=dict(secondary=9,tertiary=8,residential=6.3,unclassified=6.5,service=4.8,track=4,secondary_link=6,tertiary_link=6,living_street=5)
coast=[]; roads=[]; adj=collections.defaultdict(set); places=[]; buildings=[]; areas=[]
for w in m:
    t=tags(w)
    if not t or w.tag not in ('node','way'): continue
    ids=refs(w) if w.tag=='way' else [int(w.get('id'))]
    path=[xy[i] for i in ids]
    way=int(w.get('id'))
    if t.get('natural')=='coastline': coast.append(sh.LineString(path))
    if t.get('highway') in widths and t.get('area')!='yes' and not any(t.get(k) in ('no','private') for k in ('access','motor_vehicle','motorcycle','vehicle')):
        links=[(a,b) for a,b in zip(ids,ids[1:]) if inside(xy[a]) and inside(xy[b]) and a!=b]
        if links:
            roads.append((way,t,links))
            for a,b in links:
                adj[a].add(b);adj[b].add(a)
    p=path[0]
    if len(path)>2 and path[0]==path[-1]:
        shape=sh.Polygon(path)
        p=list(shape.centroid.coords[0])
        if inside(p) and shape.area>3:
            if 'building' in t and t['building']!='no':
                if not shape.is_valid: continue
                height=float(t['height']) if t.get('height','').replace('.','',1).isdigit() else float(t['building:levels'])*3.25 if t.get('building:levels','').isdigit() else 0
                buildings.append([path[:-1],height,t.get('building'),way])
            if t.get('landuse') or t.get('natural')=='wood':
                areas.append([path[:-1],t.get('landuse','wood')])
    kind=t.get('place') or t.get('amenity') or t.get('natural') or t.get('man_made')
    if kind in ('town','village','quarter','neighbourhood','marketplace','townhall','place_of_worship','peak','hill','fuel','lighthouse','taxi','bus_station','hospital','university') and inside(p) and t.get('name'):
        places.append([*map(lambda v:round(v,2),p),t['name'],kind,w.tag[0]+str(way)])
def flood(origin,g):
    seen={origin};q=[origin]
    for i in q:
        for j in g[i]:
            if j not in seen: seen.add(j);q.append(j)
    return seen
origin=min(adj,key=lambda i: math.hypot(*xy[i]))
connected=flood(origin,adj)
index={id:i for i,id in enumerate(sorted(connected))}
points=[[*xy[i],i] for i in index]
edges=[]; ways=[];directed=collections.defaultdict(set);back=collections.defaultdict(set)
for id,t,links in roads:
    if links[0][0] not in connected and not any(a in connected for a,b in links): continue
    oneway=t.get('oneway','yes' if t.get('junction')=='roundabout' else 'no')
    direction=-1 if oneway=='-1' else int(oneway in ('yes','true','1'))
    width=float(t['width']) if re.fullmatch(r'[0-9.]+',t.get('width','')) else widths[t['highway']]
    w=len(ways)
    ways.append(dict(id=id,name=t.get('name',t.get('bridge:name','')),width=width,dir=direction,**{k:t[k] for k in ['highway','bridge','layer','surface','lanes','sidewalk','junction','access','oneway'] if k in t}))
    for a,b in links:
        if a not in connected: continue
        i,j=index[a],index[b]
        edges.append([i,j,w])
        if direction>=0: directed[i].add(j);back[j].add(i)
        if direction<=0: directed[j].add(i);back[i].add(j)
core=sorted(flood(index[origin],directed)&flood(index[origin],back))
print(len(core),'round trip /',len(points),'nodes /',len(adj),'total /',len(edges),'links /',len(ways),'ways /',len(buildings),'buildings')
assert len(core)>len(points)*.8
# Coastlines have land on the left (right in our reflected x,z plane).
lines=sh.union_all(coast).intersection(box)
polys=list(polygonize(sh.union_all([lines,box.boundary])))
land=[]
for poly in polys:
    for ring in [poly.exterior,*poly.interiors]:
        mid=ring.interpolate(.41,normalized=True)
        if mid.distance(lines)>.1: continue
        break
    else: continue
    l=min(coast,key=lambda c:c.distance(mid))
    d=l.project(mid)
    p,q=l.interpolate(max(0,d-.1)),l.interpolate(min(l.length,d+.1))
    norm=math.hypot(q.y-p.y,q.x-p.x)
    if norm and poly.covers(sh.Point(mid.x+(q.y-p.y)*.04/norm,mid.y-(q.x-p.x)*.04/norm)):land.append(poly)
land=sh.union_all(land)
main=sh.Polygon([project(p) for p in island.exterior.coords])
print('land, island, missed m2',land.area,main.area,main.difference(land).area)
assert main.difference(land).area<2
coasts=[list(p.exterior.coords) for p in sh.get_parts(land) if p.area>3]
# One arc-second Skadi. Sample in metres then soften canopy / building artefacts.
tile=np.frombuffer(gzip.decompress(Path('gis/N05E119.hgt.gz').read_bytes()),dtype='>i2').reshape(3601,3601)
step=24
X,Z=np.meshgrid(np.arange(x0,x1+step,step),np.arange(z0,z1+step,step))
u=(lon+X/sx-119)*3600;v=(6-lat+Z/sz)*3600
i=u.astype(int);j=v.astype(int);u-=i;v-=j
H=(1-v)*((1-u)*tile[j,i]+u*tile[j,i+1])+v*((1-u)*tile[j+1,i]+u*tile[j+1,i+1])
print('DEM',H.min(),H.max(),np.sum(H<-500))
assert H.min()>-500
H=np.maximum(0,H-5)
for k in range(3):
    P=np.pad(H,1,mode='edge')
    H=(4*H+P[:-2,1:-1]+P[2:,1:-1]+P[1:-1,:-2]+P[1:-1,2:])/8
# Clamp grade in a corridor around roads without changing x/z.
network=sh.MultiLineString([[points[a][:2],points[b][:2]] for a,b,w in edges])
zone=sh.contains_xy(network.buffer(49),X,Z)
for _ in range(20):
    P=np.pad(H,1,mode='edge')
    low=np.minimum.reduce([P[:-2,1:-1],P[2:,1:-1],P[1:-1,:-2],P[1:-1,2:]])
    H=np.where(zone,np.minimum(H,low+2.2),H)
H=np.round(H+.6,2)
height,width=X.shape
def elev(x,z):
    u,v=(x-x0)/step,(z-z0)/step
    i,j=int(u),int(v);u-=i;v-=j
    a,b=H[j,i:i+2];c,d=H[j+1,i:i+2]
    return a+(b-a)*u+(c-a)*v if u+v<=1 else d+(c-d)*(1-u)+(b-d)*(1-v)
# Clip the triangulated DEM at the exact shore. Export interleaved xyz vertices.
mesh=[];sh.prepare(land)
def add(tri):
    for x,z in tri: mesh.extend([x,elev(x,z),z])
for j in range(height-1):
    for i in range(width-1):
        x,z=X[j,i],Z[j,i]
        cell=sh.box(x,z,x+step,z+step)
        if not land.intersects(cell):continue
        full=land.covers(cell)
        a,b,c,d=(x,z),(x+step,z),(x,z+step),(x+step,z+step)
        for tri in [(a,c,b),(b,c,d)]:
            if full: add(tri);continue
            clip=sh.intersection(sh.Polygon(tri),land)
            if clip.area<.0001: continue
            for piece in sh.get_parts(sh.constrained_delaunay_triangles(clip)):
                add(list(piece.exterior.coords)[:3])
np.array(mesh,dtype='<f4').tofile(out/'land.bin')
data=dict(origin=[lon,lat,sx,sz],bounds=[x0,z0,x1,z1],points=points,edges=edges,ways=ways,core=core,places=places,coast=coasts,buildings=buildings,areas=areas,grid=[step,width,height],heights=H.flatten().tolist())
write('map.json',data)
print('triangles',len(mesh)//9,'places',[(a[2],a[3],round(a[0]),round(a[1])) for a in places])
print('roads over water',round(network.difference(land).length),'of',round(network.length),'metres')
for n in ['bridge','oneway','surface','lanes','name','sidewalk','junction']:
    print(n,sum(1 for w in ways if w.get(n)))
# Dual stroke overview. Wide dark source under narrow bright graph.
size=1800; ratio=size/(x1-x0)
img=Image.new('RGB',(size+80,round((z1-z0)*ratio)+185),'#73cee3')
draw=ImageDraw.Draw(img)
def at(p):return (round(40+(p[0]-x0)*ratio),round(110+(p[1]-z0)*ratio))
for i in range(0,len(mesh),9):
    h=mesh[i+1]
    draw.polygon([at([mesh[k],mesh[k+2]]) for k in range(i,i+9,3)],fill=(max(46,int(203-h*.8)),max(115,int(226-h*.51)),max(81,int(154-h*.3))))
for c in coasts:draw.line([at(p) for p in c],'#137692',2)
for id,t,links in roads:
    for a,b in links:draw.line([at(xy[a]),at(xy[b])],'#202655' if a in connected else '#819092',7)
for a,b,w in edges:draw.line([at(points[a]),at(points[b])],'#ffb826',3)
font=ImageFont.load_default(21)
for x,z,name,kind,id in places:
    if kind not in ('townhall','marketplace','hill','quarter','lighthouse','village'):continue
    p=at([x,z])
    draw.circle(p,7,'#ce3042')
    draw.text((p[0]+10,p[1]-20),name,'#131944',font,stroke_width=3,stroke_fill='white')
draw.rectangle([at([x0,z0]),at([x1,z1])],outline='#111c42',width=3)
draw.rectangle((0,0,size+80,96),'#111c42')
draw.text((40,9),'BONGAO   /   TAWI-TAWI                                N   ^', '#fff4db',ImageFont.load_default(39))
draw.text((40,60),'NAVY   OSM roads     /     GOLD   game graph     /     GREY   excluded components     /     GREEN   elevation     /     RED   selected labels     /     Frame   AOI', '#fff4db',font)
draw.line([(40,img.height-50),(40+ratio*500,img.height-50)],'#111c42',6)
draw.text((205,img.height-62),'500 m       © OpenStreetMap contributors   ODbL 1.0    /    Mapzen terrain, SRTM courtesy of USGS    /    31 Dec 2026','#111c42',font)
img.save(out/'overview.png')
