"""The Libeccio, an original carbine. Forward is -Y, origin at the top of the grip."""
from shapes import *
def build():
    M=dict(steel=mat('g_steel',(.045,.048,.052),.42,.85),body=mat('g_body',(.055,.058,.06),.5,.6),poly=mat('g_poly',(.075,.078,.066),.72),tan=mat('g_tan',(.20,.165,.115),.7),rubber=mat('g_rubber',(.02,.02,.021),.9),dark=mat('g_dark',(.006,.006,.007),.9),brass=mat('g_brass',(.5,.33,.1),.35,1))
    o=[]; A=o.append; P=lambda x,f,u:(x,-f,u)
    A(slab('upper',[(-.105,.004),(.118,.004),(.118,.05),(.108,.056),(-.095,.056),(-.105,.046)],.039,M['body'],.004,3))
    A(slab('lower',[(-.098,.006),(-.098,-.022),(-.05,-.034),(.036,-.034),(.044,-.066),(.116,-.07),(.118,.006)],.033,M['body'],.0035,3))
    A(slab('grip',[(-.05,-.028),(-.004,-.028),(-.01,-.05),(-.02,-.085),(-.029,-.128),(-.072,-.122),(-.064,-.085),(-.053,-.055)],.031,M['poly'],.009,4))
    for i in range(7): A(box('gripline',P(0,-.0295-.0038*i,-.052-.0095*i),(.0322,.030,.0028),M['rubber'],.001,1))
    A(tube('guard',[P(0,.038,-.034),P(0,.034,-.058),P(0,.008,-.064),P(0,-.014,-.05)],.0032,M['body']))
    A(tube('trigger',[P(0,.014,-.033),P(0,.0165,-.043),P(0,.013,-.053)],.0032,M['steel'],6))
    mg=[(.05,-.05),(.11,-.054),(.113,-.10),(.121,-.15),(.134,-.198),(.078,-.212),(.064,-.16),(.055,-.10)]
    A(slab('mag',mg,.0235,M['tan'],.004,3))
    for i in range(3): A(slab('rib',[(.058+.004*i+.0035*i*i,-.085-.035*i),(.110+.003*i+.003*i*i,-.088-.035*i),(.111+.003*i+.003*i*i,-.096-.035*i),(.059+.004*i+.0035*i*i,-.093-.035*i)],.0262,M['tan'],.0012,1))
    A(slab('magbase',[(.074,-.208),(.137,-.194),(.140,-.204),(.077,-.219)],.0285,M['rubber'],.002,2))
    # handguard: an eight-sided tube with slots
    bm=bmesh.new(); ring=[(.011,.026),(.021,.016),(.021,-.012),(.012,-.024)]; prof=ring+[(-a,b) for a,b in ring[::-1]]
    rows=[[bm.verts.new((a,-f,.028+b)) for a,b in prof] for f in(.118,.405)]
    n=len(prof); bm.faces.new(rows[0]); bm.faces.new(rows[1][::-1])
    for i in range(n): bm.faces.new((rows[0][i],rows[0][(i+1)%n],rows[1][(i+1)%n],rows[1][i]))
    A(link('guardtube',bm,M['tan'],.0025,2,angle=20))
    for k in range(6):
        f=.145+k*.043
        for s in(-1,1): A(box('slot',P(s*.0208,f+.011,.030),(.0016,.030,.0085),M['dark'],.0006,1)); A(box('slot2',P(s*.0168,f+.011,.0093),(.002,.030,.006),M['dark'],.0005,1,Matrix.Rotation(s*math.radians(-52),3,'Y')))
    A(box('railbase',P(0,.15,.0575),(.0155,.51,.005),M['body'],.001,1))
    for i in range(50): A(box('tooth',P(0,-.098+i*.0101,.0625),(.0212,.0055,.0062),M['body'],.0011,1))
    A(cyl('barrel',P(0,.40,.028),P(0,.50,.028),.0088,M['steel'])); A(cyl('gas',P(0,.404,.028),P(0,.425,.028),.0145,M['steel'],bevel=.001))
    A(cyl('brake',P(0,.488,.028),P(0,.556,.028),.0130,M['steel'],24,bevel=.0015,seg=2)); A(cyl('bore',P(0,.553,.028),P(0,.5575,.028),.0052,M['dark'],14))
    for i in range(3):
        A(box('port',P(0,.508+i*.014,.028),(.0268,.0062,.0085),M['dark'],.0012,1)); 
    A(cyl('tubeS',P(0,-.10,.030),P(0,-.262,.030),.0140,M['steel'],20,bevel=.001)); A(cyl('ringS',P(0,-.101,.030),P(0,-.112,.030),.0185,M['steel'],20,bevel=.0015))
    A(slab('stock',[(-.168,.050),(-.300,.053),(-.306,-.072),(-.288,-.082),(-.262,-.046),(-.214,-.006),(-.168,.004)],.034,M['poly'],.007,4))
    A(slab('stockcut',[(-.222,.006),(-.276,.006),(-.286,-.048),(-.268,-.036)],.0352,M['dark'],.002,2))
    A(slab('pad',[(-.299,.055),(-.314,.052),(-.319,-.072),(-.305,-.079)],.036,M['rubber'],.004,3))
    A(box('cheek',P(0,-.235,.0555),(.028,.11,.010),M['poly'],.004,3))
    A(box('port1',P(-.0192,.028,.030),(.0022,.062,.0165),M['dark'],.001,1)); A(box('bolt',P(-.0195,.018,.030),(.0026,.036,.0125),M['steel'],.001,2)); A(box('cover',P(-.0215,.030,.0165),(.0028,.062,.009),M['body'],.001,1))
    A(slab('deflect',[(-.022,.018),(-.012,.018),(-.012,.046),(-.018,.046)],.010,M['body'],.002,2,x=-.0205))
    A(box('charge',P(.0235,.088,.041),(.014,.013,.0085),M['steel'],.002,2)); A(box('chargeslot',P(.0196,.055,.041),(.0015,.09,.0045),M['dark']))
    for f,u,r in((-.083,-.008,.0042),(.103,-.006,.0042),(.003,-.016,.003),(.026,-.016,.003)): A(cyl('pin',P(-.0178,f,u),P(.0178,f,u),r,M['steel'],14,bevel=.0006))
    for s in(-1,1): A(box('select',P(s*.0185,-.026,-.012),(.0035,.021,.006),M['steel'],.0012,2,Matrix.Rotation(math.radians(-22),3,'X'))); A(box('catch',P(s*.0178,.062,-.018),(.0038,.016,.022),M['steel'],.0014,2))
    # holographic sight, line of sight at u=.108
    A(box('sbase',P(0,.022,.071),(.034,.092,.014),M['body'],.002,2)); A(box('smount',P(-.0205,.02,.069),(.008,.030,.011),M['steel'],.0018,2))
    bm=bmesh.new(); out=[(-.0265,.078),(.0265,.078),(.0265,.126),(.0215,.1315),(-.0215,.1315),(-.0265,.126)]; inn=[(-.0222,.083),(.0222,.083),(.0222,.1235),(.0185,.1275),(-.0185,.1275),(-.0222,.1235)]
    R=[[bm.verts.new((x,-f,u)) for x,u in pts] for f in(.032,.066) for pts in(out,inn)]
    for i in range(6):
        j=(i+1)%6
        for a,b in((0,2),(3,1),(1,0),(2,3)): bm.faces.new((R[a][i],R[a][j],R[b][j],R[b][i]))
    A(link('hood',bm,M['body'],.0011,2)); A(box('hump',P(0,-.006,.084),(.03,.032,.015),M['body'],.004,3))
    for s in(-1,1): A(cyl('knob',P(s*.0262,.048,.091),P(s*.031,.048,.091),.0062,M['steel'],14,bevel=.0008))
    # weapon light on the right, sling loop, folded rear sight
    A(cyl('light',P(-.034,.315,.036),P(-.034,.398,.036),.0118,M['body'],20,bevel=.001)); A(cyl('lighthead',P(-.034,.388,.036),P(-.034,.418,.036),.0148,M['body'],22,bevel=.0015)); A(cyl('lens',P(-.034,.4175,.036),P(-.034,.4192,.036),.0122,M['dark'],18)); A(box('lightmount',P(-.026,.352,.036),(.010,.030,.014),M['steel'],.0015,2))
    A(box('rear',P(0,-.078,.070),(.026,.030,.011),M['body'],.002,2)); A(tube('loop',[P(0,-.262,-.052),P(.0,-.258,-.066),P(0,-.245,-.06),P(0,-.248,-.044)],.0018,M['steel'],6,True))
    g=join(o,'gun')
    gl=mat('g_glass',(.1,.14,.15),.05); glass=box('glass',P(0,.05,.1055),(.045,.0012,.043),gl)
    return g,glass,M
if __name__=='__main__':
    from human import reset,studio,look,shot
    reset(); g,gl,M=build(); print('gun tris',sum(len(p.vertices)-2 for p in g.data.polygons)); bpy.data.objects.remove(gl)
    c=studio(40,(1300,760)); 
    for l in bpy.data.lights: l.energy*=.09
    for n in('k','r'): bpy.data.objects[n].location*=.5
    look(c,(-.75,-.95,.38),(0,-.12,-.01),50); shot('/tmp/art/out/gun1.png')
