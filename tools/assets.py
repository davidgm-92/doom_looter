# Only run inside tools/host.py's disposable scene via MCP.
import bpy, math, os, random
from math import sin,cos,pi
from mathutils import Vector,Euler
random.seed(72)
r=random.uniform
V,F,C=[],[],[]
def part(p,verts,faces,col,rot=(0,0,0)):
    i=len(V)
    V.extend(Vector(p)+Euler(rot).to_matrix()@Vector(v) for v in verts)
    for f in faces:
        F.append(tuple(i+k for k in f))
        C.append(tuple((int(col[k:k+2],16)/255)**2.2 for k in (0,2,4))+(1,))
def box(x,y,z,w,d,h,c,rx=0,ry=0,rz=0):
    part((x,y,z),[(a*w/2,b*d/2,f*h/2) for f in [-1,1] for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],c,(rx,ry,rz))
def ring(x,y,z,w,d,h,c,n=10,t=1,rx=0,ry=0,rz=0):
    part((x,y,z),[(cos(a*2*pi/n)*w*s,sin(a*2*pi/n)*d*s,k*h/2) for k,s in [(-1,1),(1,t)] for a in range(n)],[tuple(reversed(range(n))),tuple(range(n,n*2))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],c,(rx,ry,rz))
def save(name,bevel=.012):
    if globals().get("CAST_ONLY") and name not in ("viajero","stalker","muslo","espinilla","bota"):
        V.clear(); F.clear(); C.clear()
        return
    m=bpy.data.meshes.new(name)
    m.from_pydata(V,[],F)
    m.update()
    colors=m.color_attributes.new(name="Color",type="FLOAT_COLOR",domain="CORNER")
    for p,c in zip(m.polygons,C):
        for i in p.loop_indices:colors.data[i].color=c
    o=bpy.data.objects.new(name,m)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active=o
    if bevel:
        b=o.modifiers.new("Edges","BEVEL")
        b.width=bevel
        b.use_clamp_overlap=False
        b.segments=1
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+".glb"),use_selection=True,export_apply=True,export_vertex_color="ACTIVE",export_materials="NONE")
    print(name,len(F))
    bpy.data.objects.remove(o,do_unlink=True)
    V.clear();F.clear();C.clear()
coal='202326';steel='626461';trim='b3ab8e';black='101418';rust='994529';gold='f6aa39'
# Logging station. Front towards -Y.
box(0,0,.24,7.3,5.4,.48,'494746')
box(0,0,1.8,7,5,2.9,'392f2a')
for i in range(16):
    z=.5+i*.173
    for s in [-1,1]:
        box(0,2.51*s,z,7,.1,.162,random.choice(['765644','856353','745747','6b5144']))
        box(s*3.51,0,z,.1,5,.162,random.choice(['805947','775345','674738']))
for s in [-1,1]:
    for j in [-1,1]:box(s*3.5,2.5*j,1.8,.22,.22,2.91,'493a31')
    part((3.5*s,0,0),[(0,-2.62,3.15),(0,2.62,3.15),(0,0,4.96)],[(0,1,2) if s==1 else (2,1,0)],'5c4639')
    box(0,s*1.52,3.94,8,3.7,.17,'303739',-s*.59)
    for k in range(39):
        box(k*.205-3.9,s*1.52,4.02,.04,3.7,.055,random.choice(['454849','5d4b44','434747']),-s*.59)
    box(0,s*3.06,2.9,8,.15,.25,'42362d')
    for j in [-1,1]:box(j*3.96,s*1.52,3.93,.15,3.8,.24,'53443b',-s*.59)
box(0,0,4.99,8.05,.24,.14,steel)
for k in range(10):box(2,.65,4.25+.14*k,.68,.62,.135,random.choice(['754333','864f3b']))
box(2,.65,5.65,.85,.77,.15,coal)
for x,y,a in [(-2,-2.59,0),(2,-2.59,0),(3.59,1,pi/2),(3.59,-1,pi/2)]:
    def wall(dx,dz,w,h,c,depth=.07,off=.04,tilt=0):
        box(x+cos(a)*dx+sin(a)*off,y+sin(a)*dx-cos(a)*off,1.85+dz,w,depth,h,c,0,tilt,a)
    wall(0,0,1.54,1.56,trim)
    wall(0,0,1.32,1.36,'263035',off=.1)
    for s in [-1,1]:
        for j in [-1,1]: wall(s*.32,j*.33,.56,.58,random.choice(['c1753f','e29a50','372f2b']),off=.11)
    wall(0,-.8,1.7,.13,trim,.27)
    wall(.04,-.2,1.9,.21,'544438',off=.18,tilt=r(-.45,.42))
box(0,-2.59,1.55,1.35,.2,2.42,coal)
for i in range(6):box(i*.19-.48,-2.72,1.5,.18,.1,2.28,'48524a')
box(0,-2.78,1.95,.77,.05,.6,black)
box(.39,-2.85,1.42,.09,.13,.09,trim)
for i in range(3):box(0,-3.3-.36*i,.34-.13*i,2,.8,.19,'756352')
for s in [-1,1]:box(s*1.04,-3.52,1.55,.14,.15,2.4,'524037')
box(0,-3.1,2.91,2.73,1.6,.19,steel,.22)
box(.83,-2.78,2.38,.22,.2,.34,gold)
save("refugio",.009)
# Derelict estate car
box(0,0,.67,2,4.5,.63,'964933')
box(0,0,.42,2.05,4.6,.18,steel)
box(0,.27,1.22,1.85,2.82,.64,'243338')
box(0,.35,1.57,1.88,2.51,.13,'ac5e42')
for s in [-1,1]:
    box(0,2.3*s,.64,1,.1,.3,coal)
    box(0,2.37*s,.54,.48,.04,.16,trim)
    box(0,1.52*s+.31,1.24,1.8,.1,.77,'364443',s*.69)
    for j in [-1,1]:
        box(s*.73,j*2.28,.78,.42,.09,.19,trim if j==-1 else 'a12515')
        box(s*.9,j*1.52+.31,1.24,.11,.14,.77,rust,j*.69)
        for radius,depth,c in [(.42,1,black),(.25,1.17,steel),(.13,1.19,'463836')]:
            ring(depth*s,j*1.44,.42,radius,radius,.34 if depth==1 else .04,c,14,1,0,pi/2)
        box(s*1.01,j*.56,.74,.03,1.07,.42,'803f31')
        box(s*1.04,j*.56+.29,.87,.04,.21,.045,trim)
    box(s*.92,.17,1.22,.1,.14,.65,rust)
    box(s*1.05,-.91,1.11,.26,.12,.17,coal)
    box(s*.95,0,.98,.12,4.4,.06,trim)
for i in range(20):box(r(-.78,.78),r(-2.16,-1.7),.99,.18,.09,.02,'62392a',rz=r(0,2))
save("familiar",.009)
# Linked legs, authored from the top joint down. Mirror the outside pocket in Three.
def tube(a,b,w,d,color,t=1,n=10):
    v=Vector(b)-Vector(a)
    center=(Vector(a)+Vector(b))*.5
    ring(*center,w,d,v.length,color,n,t,*v.to_track_quat('Z','Y').to_euler())

def profile(levels,colors,n=12):
    # Connected tailored sections with elliptical rings (height, half width, depth, Y offset).
    vs=[(cos(i*2*pi/n)*w,sin(i*2*pi/n)*d+y,z) for z,w,d,y in levels for i in range(n)]
    part((0,0,0),vs,[tuple(reversed(range(n)))],colors[0])
    for j,c in enumerate(colors):
        a=j*n
        part((0,0,0),vs[a:a+2*n],[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],c)
    part((0,0,0),vs[-n:],[tuple(range(n))],colors[-1])

# Leg segments, 0.39 m between consecutive pivots.
ring(0,0,-.17,.102,.107,.416,'464a42',10,1.31)
ring(0,0,-.3,.114,.122,.073,'343732',10,1.03)
box(.11,.006,-.177,.07,.159,.18,'595949')
box(.12,.006,-.121,.074,.17,.059,'72705b')
box(.161,.006,-.143,.016,.044,.054,'272c29')
ring(0,0,-.36,.108,.107,.105,'292e2d')
save('muslo',.006)
ring(0,.01,-.183,.082,.084,.368,'3d443d',10,1.29)
ring(0,.01,-.251,.095,.102,.053,'535449',10,1.12)
ring(0,.01,-.12,.107,.112,.042,'262928')
box(0,-.085,-.024,.173,.092,.182,'242929')
box(0,-.132,-.023,.131,.035,.126,'484c47')
for s in [-1,1]:box(s*.059,-.151,-.025,.01,.01,.066,steel)
ring(0,0,-.332,.096,.103,.107,'342e29',10,1.05)
save('espinilla',.007)
box(0,-.036,-.104,.193,.342,.052,'181c1d')
box(0,-.056,-.056,.186,.298,.092,'493c2e')
box(0,-.145,-.057,.196,.137,.091,'292728')
ring(0,.014,-.006,.095,.108,.152,'3b332a',10,.95)
for i in range(3):box(0,-.095,-.024+i*.036,.125,.022,.012,'8c7855')
for i in range(6):box(0,.094-i*.055,-.133,.176,.03,.014,coal)
save('bota',.005)

for enemy in [False,True]:
    coat,fold,light=('9c3632','592327','c25640') if enemy else ('d77d21','87451c','f2a335')
    canvas='504b41' if enemy else '53604b'
    web='403734' if enemy else '4a4332'
    olive='625646' if enemy else '707557'
    # Windbreaker hem, waist, chest, shoulder and collar.
    profile([(.797,.252,.183,0),(.856,.291,.204,0),(.995,.245,.18,0),(1.095,.272,.193,0),
             (1.29,.306,.199,-.011),(1.39,.286,.167,0),(1.46,.167,.148,0)],
            [fold,coat,fold,coat,coat,light])
    ring(0,0,.948,.291,.211,.092,'2b2924',12,.99)
    box(0,-.213,.95,.103,.034,.067,'958569')
    box(0,-.233,.95,.069,.014,.038,coal)
    box(0,-.206,1.228,.022,.02,.305,'513c25')
    box(0,-.223,1.332,.027,.014,.051,trim)
    # Framed canvas pack, compression webbing, top flap and rolled mat.
    box(0,.217,1.18,.498,.227,.612,'343b34')
    box(0,.315,1.206,.472,.214,.52,canvas)
    box(0,.415,1.17,.41,.122,.302,olive)
    box(0,.43,1.32,.42,.12,.105,canvas)
    box(0,.491,1.19,.318,.017,.024,web)
    box(0,.499,1.27,.125,.011,.041,light)
    for s in [-1,1]:
        box(s*.151,.472,1.19,.043,.051,.451,web)
        box(s*.151,.506,1.272,.057,.024,.054,'9e947a')
        box(s*.151,.521,1.272,.036,.009,.031,coal)
        box(s*.244,.302,1.114,.088,.181,.305,'383e30')
        box(s*.247,.302,1.24,.099,.19,.073,olive)
        box(s*.24,.404,1.214,.044,.042,.053,web)
    if not enemy:
        ring(0,.328,1.502,.103,.107,.63,olive,14,1,0,pi/2)
        for s in [-1,1]:
            for i,c in enumerate(['384332','7b805f','515b45','8d8a6b','444635']):
                ring(s*(.313+.004*i),.328,1.502,.1-i*.019,.1-i*.019,.012,c,12,1,0,pi/2)
            ring(s*.184,.328,1.502,.115,.118,.053,web,12,1,0,pi/2)
        ring(-.289,.32,1.14,.056,.056,.248,'84897d')
        ring(-.289,.32,1.28,.045,.045,.042,coal)
        ring(-.289,.32,1.138,.061,.061,.084,web)
    else:
        box(0,.355,1.475,.439,.176,.177,'473f37')
        box(.185,.389,1.54,.103,.112,.244,coal)
        ring(.185,.387,1.781,.011,.011,.29,black)
        box(0,.486,1.064,.19,.015,.04,coat)

    for s in [-1,1]:
        # Shoulder straps, clamps, pockets and side webbing.
        box(s*.165,-.17,1.241,.077,.072,.44,web,0,s*.14)
        box(s*.174,-.208,1.291,.092,.031,.087,steel)
        box(s*.174,-.229,1.291,.057,.019,.058,'292922')
        box(s*.174,-.239,1.284,.072,.016,.015,trim)
        box(s*.183,.007,1.401,.092,.331,.056,web)
        for j in [0,1]:
            x=s*(.085+j*.121)
            box(x,-.207,1.091,.108,.115,.176,canvas)
            box(x,-.237,1.139,.116,.085,.063,olive)
            box(x,-.278,1.096,.038,.015,.102,web)
            box(x,-.291,1.078,.031,.011,.021,trim)
        box(.268*s,.005,.914,.109,.191,.17,canvas)
        box(.271*s,.005,.969,.119,.205,.065,olive)
        # Sleeve tapers to a cuff, elbow guard and three padded knuckles.
        shoulder=(s*.278,0,1.344)
        elbow=(s*.353,-.139,1.047)
        wrist=(s*.237,-.369,1.151) if s<0 else (.222,-.265,1.168)
        tube(shoulder,elbow,.123,.122,coat,.8)
        tube((s*.277,0,1.395),(s*.307,-.049,1.29),.088,.095,light,1.46)
        tube((s*.299,-.046,1.278),(s*.313,-.072,1.225),.125,.123,fold,.99)
        tube((s*.317,-.085,1.214),(s*.33,-.107,1.167),.113,.113,coat,.95)
        tube((s*.34,-.123,1.097),elbow,.105,.106,fold)
        box(s*.374,-.115,1.065,.164,.153,.143,'383633',-.31)
        tube(elbow,wrist,.106,.104,coat,.78)
        if s>0:
            tube((.274,-.22,1.132),wrist,.094,.092,fold,.91)
            tube(wrist,(.181,-.262,1.245),.08,.081,'282927')
            box(.176,-.268,1.253,.134,.112,.14,'312f28')
            for j in range(3):box(.151,-.323,1.213+j*.044,.106,.039,.037,'202420')
            box(.116,-.285,1.299,.054,.068,.065,'514c3b')
            continue
        tube((s*.268,-.31,1.125),wrist,.094,.093,fold,.95)
        tube(wrist,(s*.208,-.42,1.178),.084,.083,'282927')
        box(s*.21,-.46,1.167,.137,.144,.146,'342f27')
        for j in range(3):box(s*.222,-.521,1.125+j*.043,.126,.055,.038,'242724')
        box(s*.165,-.481,1.223,.066,.094,.06,'534b3a',.19)
        # Sleeve insignia and contrast bands.
        box(s*.424,-.072,1.258,.019,.145,.143,'363a32',-.32)
        box(s*.437,-.072,1.259,.012,.126,.119,'ad472f' if enemy else '504930',-.32)
        for j in [-1,1]:box(s*.444,-.073+j*.021,1.255,.008,.016,.076,trim,j*.59)
        box(s*.438,-.07,1.155,.017,.098,.018,trim,-.35)

    # Neck gaiter and hood. Stalkers use a contrasting ribbed helmet.
    ring(0,0,1.415,.27,.249,.108,fold,12,1.05)
    ring(0,-.014,1.466,.275,.233,.056,'73322a' if enemy else 'bc621a',12,.86)
    if not enemy:
        profile([(1.437,.202,.191,.015),(1.503,.242,.245,.022),(1.676,.251,.273,.015),
                 (1.796,.231,.244,.011),(1.871,.179,.201,.02),(1.92,.092,.124,.006),(1.931,.033,.049,0)],
                [fold,coat,coat,light,coat,light],14)
        for s in [-1,1]:
            tube((s*.206,.135,1.56),(s*.171,.14,1.792),.009,.009,fold)
            tube((s*.171,.14,1.792),(s*.095,.093,1.902),.008,.008,fold)
            box(s*.222,-.066,1.638,.056,.103,.119,fold)
            box(s*.253,-.066,1.656,.01,.069,.022,trim)
            tube((s*.167,-.188,1.452),(s*.127,-.237,1.326),.012,.012,'d8ba75')
        ring(0,-.189,1.666,.217,.227,.119,fold,14,.91,pi/2)
        ring(0,-.215,1.665,.213,.226,.103,light,14,.96,pi/2)
    else:
        ring(0,.01,1.62,.212,.218,.314,'373735')
        profile([(1.686,.257,.268,0),(1.774,.266,.269,.006),(1.879,.21,.214,.006),
                 (1.926,.125,.152,0),(1.943,.07,.073,0)],['292c2d','51564c','616759','454d48'])
        ring(0,.006,1.77,.274,.28,.053,coat,14,.99)
        for s in [-1,1]:
            box(.234*s,.01,1.645,.069,.18,.19,'363c37')
            box(.271*s,.01,1.641,.031,.107,.126,steel)
            box(.118*s,-.165,1.838,.062,.091,.029,trim,.44)
        box(0,-.207,1.78,.417,.212,.044,'282d2c',-.07)
    ring(0,-.237,1.65,.192,.208,.105,'1c2322',14,.93,pi/2)
    for s in [-1,1]:
        if not enemy:
            for y,w,c in [(-.283,.09,'564e3d'),(-.3,.084,'898375'),(-.313,.074,'151d1c'),(-.32,.064,'304e53'),(-.325,.056,'162c35')]:
                ring(s*.089,y,1.69,w,w,.023,c,16,1,pi/2)
            box(s*.089-.011,-.339,1.714,.062,.006,.014,'90c8c0',0,-.33)
            box(s*.089+.023,-.34,1.685,.018,.006,.011,'496e73',0,-.33)
            for i in range(6):
                a=i*pi/3
                ring(s*.089+cos(a)*.081,-.316,1.69+sin(a)*.081,.005,.005,.009,coal,6,1,pi/2)
        else:
            box(s*.089,-.278,1.692,.201,.075,.121,black,0,s*.05,s*.27)
            box(s*.089,-.316,1.693,.172,.028,.074,'ab371f',0,s*.05,s*.27)
            box(s*.089,-.333,1.705,.152,.014,.021,'ffbb64',0,s*.05,s*.27)
        # Mask filters, ribs and central intake.
        for j in range(6):
            ring(s*(.111+j*.009),-.282-j*.015,1.551,.063,.063,.026,steel if j%2 else coal,12,1,pi/2,0,s*.53)
        ring(s*.163,-.373,1.551,.046,.046,.016,black,12,1,pi/2,0,s*.53)
    for j,c in enumerate(['3e403c','161b19','74746a','292e2b']):
        ring(0,-.303-j*.026,1.578,.071-j*.007,.067-j*.007,.032,c,10,1,pi/2)
    for j in [-1,0,1]:box(0,-.4,1.578+j*.018,.061,.009,.008,black)
    save('stalker' if enemy else 'viajero',.003)
box(.192,-.558,1.298,.105,.424,.109,'383a3b')
box(.192,-.441,1.21,.096,.112,.206,'52362b',-.22)
box(.192,-.556,1.351,.106,.424,.034,'878c88')
save('m1911',.007)
box(.193,-.52,1.18,.059,.19,.068,coal)
ring(.193,-.728,1.18,.024,.061,.302,trim,4,.03,pi/2)
save('hoja',.004)
box(0,0,.353,1.16,.83,.68,'515441')
box(0,0,.678,1.22,.89,.147,'777558')
for s in [-1,1]:
    box(.404*s,0,.388,.092,.922,.734,coal)
    box(0,s*.434,.397,.355,.04,.19,gold)
    box(0,s*.457,.41,.263,.03,.063,coal)
box(0,0,.765,.275,.08,.04,gold)
box(0,0,.765,.08,.275,.04,gold)
save("caja")
# Serrated boughs
ring(0,0,3.45,.184,.191,6.9,'473830',8,.16)
for k in range(13):
    radius=1.57-k*.097
    z=1.33+k*.446
    for i in range(9):
        a=(i+k*.6)*2*pi/9
        length=radius*r(.65,1.09)
        def pt(l,o,h):return (length*l*cos(a)-o*sin(a),length*l*sin(a)+o*cos(a),z+h)
        part((0,0,0),[pt(0,0,.77),pt(.48,-radius*.34,0),pt(1,0,r(-.48,-.14)),pt(.48,radius*.34,0),pt(.47,0,.22),pt(.25,0,-.06)],[(0,1,4),(4,1,2),(4,2,3),(4,3,0),(0,3,5),(5,3,2),(5,2,1),(5,1,0)],random.choice(['293e36','384f40','34473a','283b35','495944'] if k<9 else ['455b48','53614c','385246']))
save('abeto',0)
os.environ["UMBRIA_DONE"]="1"
