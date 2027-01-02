"""Apex the breacher: body, uniform and gear in a pose that can walk. Saves apex.blend."""
import face
from dress import *
def main():
    t0=time.time(); reset(); vs,faces,uvs,fuv,W,rest,p,gm=posed(True)
    C=dict(cloth=mat('uniform',(.20,.165,.105),.85),trouser=mat('trouser',(.185,.155,.10),.86),vest=mat('vest',(.125,.105,.068),.88),web=mat('web',(.085,.072,.047),.9),pouch=mat('pouch',(.145,.118,.074),.88),glove=mat('glove',(.088,.066,.040),.78),knit=mat('knit',(.05,.045,.035),.95),boot=mat('boot',(.125,.083,.046),.66),sole=mat('sole',(.018,.016,.014),.9),helmet=mat('helmet',(.155,.132,.085),.72),metal=mat('metal',(.05,.05,.055),.45,.8),plastic=mat('plastic',(.045,.042,.033),.6),shell=mat('shell',(.34,.022,.016),.38),brass=mat('brass',(.50,.33,.11),.35,1.0),lens=mat('lens',(.012,.014,.018),.08),shirt=mat('shirt',(.155,.125,.082),.9))
    body=mesh('body',vs,faces,fuv,uvs,W,lambda g,f:g=='body'); hull=mesh('hull',vs,faces,fuv,uvs,W,lambda g,f:g=='body'); mod(hull,'COLLISION'); hull.collision.thickness_outer=.004; hull.collision.cloth_friction=14
    rz=lambda f:sum(rest[i].z for i in f)/len(f); rx=lambda f:abs(sum(rest[i].x for i in f)/len(f)); part=lambda pat:(lambda f:sum(sum(w for b,w in W[i].items() if re.match(pat,b)) for i in f)/len(f)); arm=part('upperarm|lowerarm|wrist|finger'); fore=part('lowerarm|wrist|finger')
    def garment(name,want,inf,levels,m):
        o=mesh(name,vs,faces,fuv,uvs,W,want); src=list(o['source']); inflate(o,inf); mod(o,'SUBSURF',levels=levels,render_levels=levels); ra=o.data.attributes.new('rest','FLOAT_VECTOR','POINT')
        for k,i in enumerate(src): ra.data[k].vector=rest[i]
        o=apply(o); o.data.materials.clear(); o.data.materials.append(m); return o
    R=lambda o:[Vector(d.vector) for d in o.data.attributes['rest'].data]; top=max(rest[i].z for g,f in faces if g=='body' for i in f); K=top/1.95
    tr=garment('trousers',lambda g,f:g=='helper-tights' and rz(f)<1.10*K and rz(f)>.205 and arm(f)<.3,lambda v:.015,2,C['trouser']); r=R(tr)
    for v,q in zip(tr.data.vertices,r):
        k=max(0,1-abs(q.z-.27)/.07); v.co+=v.normal*(.017*k)+Vector((0,0,-.012*k)); v.co+=v.normal*noise.noise(v.co*9)*.007
    tr=cloth(tr,hull,lambda v:1 if r[v.index].z>1.05*K or r[v.index].z<.235 else 0,36,-.10); print('trousers',round(time.time()-t0),flush=True)
    # the jacket: sleeves rolled above the elbow, and a free hem that hangs over the hips
    ja=garment('jacket',lambda g,f:g=='helper-tights' and ((arm(f)>=.3 and fore(f)<.42) or (arm(f)<.3 and rz(f)>.86*K)),lambda v:.016,2,C['cloth']); r=R(ja); cz=max(q.z for q in r); el={n:p.H('lowerarm01.'+n) for n in 'LR'}
    for v,q in zip(ja.data.vertices,r):
        if abs(q.x)<.2: k=max(0,min(1,(1.0*K-q.z)/.12)); out=Vector((v.co.x,v.co.y+.0,0)).normalized(); v.co+=out*(.030*k)
        v.co+=v.normal*noise.noise(v.co*9+Vector((5,0,0)))*.007
    near=[min((v.co-el['L']).length,(v.co-el['R']).length) for v in ja.data.vertices]
    def pin(v): q=r[v.index]; return 1 if near[v.index]<.055 or q.z>cz-.03 else (.5 if abs(q.z-1.03*K)<.018 and abs(q.x)<.25 else 0)
    ja=cloth(ja,hull,pin,36,-.085); print('jacket',round(time.time()-t0),flush=True)
    def crop(o,bad):
        a=o.data.attributes['rest'].data; bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[v for v in bm.verts if bad(Vector(a[v.index].vector))],context='VERTS'); bm.to_mesh(o.data); bm.free()
    crop(tr,lambda q:q.z<.238); mod(ja,'SOLIDIFY',thickness=.0035,offset=-1); ja=apply(ja)
    O=[tr,ja]; A=O.append
    # rolled cuffs
    for s in 'LR':
        e=p.H('lowerarm01.'+s); d=(e-p.H('upperarm01.'+s)).normalized(); c=e-d*.030; B_=Matrix((d.orthogonal().normalized(),d.cross(d.orthogonal()).normalized(),d)).transposed()
        bv=BVHTree.FromObject(body,bpy.context.evaluated_depsgraph_get())
        for off,rr in((-.016,.013),(.004,.015),(.022,.013)):
            pts=[]
            for i in range(14):
                a=i/14*math.tau; dd=B_@Vector((math.cos(a),math.sin(a),0)); h=bv.ray_cast(c+d*off+dd*.12,-dd,.2)[0]; pts.append((h or c+d*off+dd*.055)+dd*(rr*.95)+d*noise.noise(Vector((a*2,off*90,1)))*.006)
            A(tube('roll',pts,rr*(1+.0),C['cloth'],10,True))
    # bare forearms, gloves, and a watch
    skinm=None
    hz=part('wrist|finger'); fa=mesh('forearm',vs,faces,fuv,uvs,W,lambda g,f:g=='body' and fore(f)>.2 and hz(f)<.75); src=list(fa['source']); a=fa.data.attributes.new('rest','FLOAT_VECTOR','POINT')
    for k,i in enumerate(src): a.data[k].vector=rest[i]
    mod(fa,'SUBSURF',levels=1,render_levels=1); fa=apply(fa); mk=face.marks_rest(rest,faces); face.paint(fa,mk,plain=True); fa.data.materials.clear(); sk=face.skin_material(); fa.data.materials.append(sk); A(fa)
    gl=mesh('gloves',vs,faces,fuv,uvs,W,lambda g,f:g=='body' and hz(f)>.30); inflate(gl,.0024); gl.data.materials.append(C['glove']); mod(gl,'SUBSURF',levels=1); A(apply(gl))
    for s in 'LR':
        w=p.H('wrist.'+s); d=(w-p.H('lowerarm01.'+s)).normalized(); bv=BVHTree.FromObject(body,bpy.context.evaluated_depsgraph_get()); B_=Matrix((d.orthogonal().normalized(),d.cross(d.orthogonal()).normalized(),d)).transposed()
        fr=lambda q,b,w=w,d=d,B_=B_:(w+d*b+(B_@Vector((math.cos(q),math.sin(q),0)))*.09,-(B_@Vector((math.cos(q),math.sin(q),0))))
        A(panel('strap',bv,fr,(0,math.tau),(-.016,.014),26,2,.005,.006,C['web'],.0015,None,2,far=.12))
        k=[p.H(f'finger{f}-1.{s}') for f in(2,3,4,5)]; back=(p.H('wrist.'+s)-p.H('finger3-1.'+s)).cross(k[3]-k[0]).normalized(); th=p.H('finger1-2.'+s)-p.H('wrist.'+s); back=-back if back.dot(th)>0 else back; ac=(k[3]-k[0]).normalized(); gb=BVHTree.FromObject(O[-3] if s=='L' else O[-4],bpy.context.evaluated_depsgraph_get())
    # the head
    hd=part('head|neck0'); H=p.G['head']
    fo,mk=face.head(vs,faces,fuv,uvs,W,lambda g,f:g=='body' and hd(f)>.25,2,rest=rest,skin=sk); A(fo); ey=face.eyes(mk)
    for o in ey: o.data.transform(H); A(o)
    ne=mesh('collarskin',vs,faces,fuv,uvs,W,lambda g,f:g=='helper-tights' and rz(f)>cz-.055 and arm(f)<.3); inflate(ne,.008); ne.data.materials.append(C['shirt']); mod(ne,'SUBSURF',levels=1); mod(ne,'SOLIDIFY',thickness=.004,offset=0); A(apply(ne))
    gear(O,p,C,ja,tr,rest,mk['C'],H,True); boots(O,p,C,vs,faces,fuv,uvs,W,rest)
    gun,glass,GM=G.build()
    for o in(gun,glass): o.data.transform(gm)
    body.hide_render=hull.hide_render=True; bpy.context.view_layer.update(); parts=[apply(o) for o in O]
    HEAD=('face','eyeL','eyeR','shell','rim','rail','rail2','cup','cupi','cupband','chin','chin2','boom','mic','shroud','velcro','battery'); ARMS=('roll','forearm','gloves','strap')
    for o in parts:
        n=o.name.split('.')[0]; o['part']='head' if n in HEAD and not(n=='shell' and max(v.co.z for v in o.data.vertices)<1.5) else 'arms' if n in ARMS and not(n=='strap' and len(o.data.polygons)>200 and False) else 'body'
        transfer(o,body)
        if n=='strap' and not any(g.name.startswith(('wrist','lowerarm')) for g in o.vertex_groups): o['part']='body'
        if o['part']=='head' and n not in('face',):   # hard things on the head do not bend
            for g in list(o.vertex_groups): o.vertex_groups.remove(g)
            o.vertex_groups.new(name='head').add(list(range(len(o.data.vertices))),1,'REPLACE')
    print('dressed',len(parts),sum(len(o.data.polygons) for o in parts),round(time.time()-t0)); json.dump(dict(bones={n:[list(p.H(n)),list(p.T(n)),p.par[n]] for n in p.head},gun=[list(r) for r in gm]),open('/tmp/art/out/apex_pose.json','w')); bpy.ops.wm.save_as_mainfile(filepath='/tmp/art/out/apex.blend')
if __name__=='__main__': main()
