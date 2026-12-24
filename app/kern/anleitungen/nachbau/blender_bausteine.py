# ===== Bausteine fuer den Nachbau einer Vorlage in Blender (4.2 bis 5.x). Einbinden mit exec(open(...).read()) =====
# Masse in Metern, Koordinaten wie in der Anleitung: x = rechts, y = oben, z = zum Betrachter (Heck bei +z). B() rechnet in Blender um.
import bpy, math, random
import numpy as np
from mathutils import Vector, Matrix
random.seed(7)
def B(x, y, z): return Vector((x, -z, y))
def klemm(x, a=0., b=1.): return max(a, min(b, x))
def leeren():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    if not s.world: s.world = bpy.data.worlds.new('W')
    return s
def lin(h): return tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255)) + (1.,)
def kurve(p):
    n = len(p); d = [(p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]) for i in range(n - 1)]
    m = [d[0]] + [0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) for i in range(1, n - 1)] + [d[-1]]
    def f(t):
        if t <= p[0][0]: return p[0][1]
        if t >= p[-1][0]: return p[-1][1]
        i = 0
        while t > p[i + 1][0]: i += 1
        h = p[i + 1][0] - p[i][0]; s = (t - p[i][0]) / h; a = s * s * (3 - 2 * s)
        return (1 - a) * p[i][1] + a * p[i + 1][1] + h * s * (1 - s) * ((1 - s) * m[i] - s * m[i + 1])
    return f

# ---------- Material ----------
def material(name, farbe=0x808080, metall=0., rau=.5, lack=0., leuchten=0., leuchtfarbe=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF')
    def setz(k, v):
        if k in b.inputs: b.inputs[k].default_value = v
    setz('Base Color', lin(farbe)); setz('Metallic', metall); setz('Roughness', rau); setz('Coat Weight', lack); setz('Coat Roughness', .04)
    if leuchten: setz('Emission Color', lin(leuchtfarbe if leuchtfarbe is not None else farbe)); setz('Emission Strength', leuchten)
    return m
def muster(m, art='ziegel', farben=(0x4a2820, 0x2e1a16), groesse=1., hoehe=.4):
    # art: 'ziegel' | 'rolltor' | 'beton' | 'nass' (nasser Asphalt mit Pfuetzen)
    t = m.node_tree; b = t.nodes.get('Principled BSDF'); k = t.nodes.new('ShaderNodeTexCoord'); N = t.nodes.new; L = t.links.new; bump = N('ShaderNodeBump'); bump.inputs['Strength'].default_value = hoehe; bump.inputs['Distance'].default_value = .03; L(bump.outputs[0], b.inputs['Normal'])
    ns = N('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 5 * groesse; ns.inputs['Detail'].default_value = 8; L(k.outputs['Object'], ns.inputs['Vector'])
    if art == 'ziegel':
        z = N('ShaderNodeTexBrick'); z.inputs['Color1'].default_value = lin(farben[0]); z.inputs['Color2'].default_value = lin(farben[1]); z.inputs['Mortar'].default_value = lin(0x14100e); z.inputs['Scale'].default_value = 1.6 * groesse; z.inputs['Mortar Size'].default_value = .012; L(k.outputs['UV'], z.inputs['Vector']); L(z.outputs['Color'], b.inputs['Base Color']); L(z.outputs['Fac'], bump.inputs['Height']); bump.invert = True
    elif art == 'rolltor':
        w = N('ShaderNodeTexWave'); w.bands_direction = 'Y'; w.wave_profile = 'SAW'; w.inputs['Scale'].default_value = 1.6 * groesse; L(k.outputs['UV'], w.inputs['Vector']); r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = lin(farben[1]); r.color_ramp.elements[1].color = lin(farben[0]); L(w.outputs['Color'], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color']); L(w.outputs['Color'], bump.inputs['Height'])
    elif art == 'nass':
        ns.inputs['Scale'].default_value = .55 * groesse; r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .42; r.color_ramp.elements[0].color = (.03, .03, .03, 1); r.color_ramp.elements[1].position = .62; r.color_ramp.elements[1].color = (.34, .34, .34, 1); L(ns.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Roughness']); f = N('ShaderNodeTexNoise'); f.inputs['Scale'].default_value = 42 * groesse; f.inputs['Detail'].default_value = 6; L(k.outputs['Object'], f.inputs['Vector']); mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L(f.outputs[0], mu.inputs[0]); L(r.outputs[0], mu.inputs[1]); L(mu.outputs[0], bump.inputs['Height'])
        if 'Specular IOR Level' in b.inputs: b.inputs['Specular IOR Level'].default_value = .8
    else: L(ns.outputs[0], bump.inputs['Height'])
    return m

# ---------- Netze ----------
def netz(name, punkte, flaechen, mat, glatt=True, eltern=None, uv=None):
    me = bpy.data.meshes.new(name); me.from_pydata([B(*p) for p in punkte], [], flaechen); me.update()
    if uv:
        l = me.uv_layers.new(name='UV')
        for f in me.polygons:
            for i in f.loop_indices: l.data[i].uv = uv[me.loops[i].vertex_index]
    if glatt: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(mat)
    if eltern: o.parent = eltern
    return o
def gitter(name, f, nu, nv, mat, eltern=None, **k):
    P = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; w = nu + 1
    return netz(name, P, [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(nv) for i in range(nu)], mat, eltern=eltern, uv=[(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)], **k)
def kasten(b, h, t, x, y, z, mat, name='Kasten', eltern=None, fase=.01):
    P = [(x + i * b / 2, y + j * h / 2, z + k * t / 2) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]; o = netz(name, P, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, glatt=False, eltern=eltern)
    if fase: m = o.modifiers.new('F', 'BEVEL'); m.width = fase; m.segments = 2
    return o
def wand(b, h, x, z, dreh, mat, y=0., name='Wand', eltern=None):   # steht auf y, dreh in Grad um die Hochachse; 0 = schaut nach +z. UV in Metern
    a = math.radians(dreh); c, s = math.cos(a), math.sin(a); P = [(x + u * c, y + v, z - u * s) for u, v in ((-b / 2, 0), (b / 2, 0), (b / 2, h), (-b / 2, h))]
    return netz(name, P, [(0, 1, 2, 3)], mat, glatt=False, eltern=eltern, uv=[(0, 0), (b, 0), (b, h), (0, h)])
def rohr(name, pkt, r, mat, zu=False, eltern=None):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 3; s = c.splines.new('POLY'); s.points.add(len(pkt) - 1)
    for i, p in enumerate(pkt): s.points[i].co = (*B(*p), 1)
    s.use_cyclic_u = zu; o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); c.materials.append(mat)
    if eltern: o.parent = eltern
    return o
def catmull(pkt, a):
    n = len(pkt) - 1; x = klemm(a) * n; i = min(int(x), n - 1); s = x - i; g = lambda k: np.array(pkt[max(0, min(n, k))], float); p0, p1, p2, p3 = g(i - 1), g(i), g(i + 1), g(i + 2)
    return .5 * (2 * p1 + (p2 - p0) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (3 * p1 - p0 - 3 * p2 + p3) * s ** 3)
# Koerper aus Querschnitten: schnitt(t) -> [(x, y), ...] rechte Haelfte von unten aussen bis oben Mitte. ort(u, t), u = -1 links unten .. 0 oben .. 1 rechts unten
def haut(name, schnitt, z0, z1, mat, nz=110, nu=24, nach=None, eltern=None):
    def ort(u, t):
        p = catmull(schnitt(t), 1 - abs(u)); q = (p[0] * (1 if u > 0 else -1 if u < 0 else 0), p[1], z0 + (z1 - z0) * t); return nach(*q) if nach else q
    return gitter(name, lambda a, b: ort(a * 2 - 1, b), 2 * nu, nz, mat, eltern=eltern), ort
def auf_haut(name, ort, ecken, mat, ab=.008, n=12, eltern=None):
    def f(a, b):
        m = lambda k: (1 - b) * ((1 - a) * ecken[0][k] + a * ecken[1][k]) + b * ((1 - a) * ecken[3][k] + a * ecken[2][k]); u, t = m(0), m(1); p = Vector(ort(u, t)); v = (Vector(ort(u + 1e-3, t)) - p).cross(Vector(ort(u, t + 1e-3)) - p).normalized()
        if v.dot(Vector((p.x, .4, 0))) < 0: v.negate()
        return tuple(p + v * ab)
    return gitter(name, f, n, n, mat, eltern=eltern)

# ---------- Rad und Sportwagen (wie in bausteine.js) ----------
def drehkoerper(name, prof, mat, n=64, eltern=None):   # prof: [(radius, z)], Achse z
    w = len(prof); P = [(r * math.cos(6.28319 * i / n), r * math.sin(6.28319 * i / n), z) for i in range(n) for r, z in prof]
    return netz(name, P, [(i * w + j, ((i + 1) % n) * w + j, ((i + 1) % n) * w + j + 1, i * w + j + 1) for i in range(n) for j in range(w - 1)], mat, eltern=eltern)
def rad(r=.36, b=.27, felge=0xb8bec6, speichen=10, akzent=0xff2a10):
    e = bpy.data.objects.new('Rad', None); bpy.context.collection.objects.link(e); F = material('Felge', felge, 1., .2); D = material('Reifen', 0x0b0c0e, 0, .8); h = b / 2; ri = r * .76
    drehkoerper('Reifen', [(ri, -h), (r * .93, -h), (r * .985, -h * .9), (r, -h * .7), (r, h * .7), (r * .985, h * .9), (r * .93, h), (ri * 1.02, h * .98)], D, eltern=e); drehkoerper('Horn', [(ri * 1.03, h * .96), (ri, h * .8), (ri * .95, h * .3), (ri * .95, -h)], F, eltern=e)
    drehkoerper('Scheibe', [(.001, -h * .1), (ri * .8, -h * .1), (ri * .8, -h * .2)], material('Bremse', 0x3a3c40, 1., .35), eltern=e); drehkoerper('Nabe', [(.001, h * .68), (ri * .15, h * .66), (ri * .2, h * .5), (ri * .2, 0)], F, eltern=e); rohr('Akzent', [(ri * .985 * math.cos(i / 40 * 6.28319), ri * .985 * math.sin(i / 40 * 6.28319), h * .92) for i in range(40)], .004, material('Akzent', akzent, leuchten=.5), True, e)
    for i in range(speichen):
        for v in (-.055, .055):
            a = i / speichen * 6.28319 + v; c, s = math.cos(a), math.sin(a); P = []
            for q, bz in ((ri * .12, .012), (ri * .97, .017)):
                for sx, z in ((-1, h * .42), (1, h * .42), (1, h * .62), (-1, h * .62)): P.append((-s * q + c * sx * bz, c * q + s * sx * bz, z + (q - ri * .5) * .07))
            o = netz('Speiche', P, [(3, 2, 6, 7), (0, 4, 5, 1), (0, 3, 7, 4), (1, 5, 6, 2)], F, glatt=False, eltern=e)
    return e
def sportwagen(L=4.5, W=1.96, H=1.24, r=.36, achseH=.95, radstand=2.68, farbe=0x1d4d86, licht=0xff7a12, akzent=0xff2a10, scheinwerfer=0xdff0ff, felge=0xb8bec6, speichen=10, lamellen=True, schild='GT 500'):
    g = bpy.data.objects.new('Auto', None); bpy.context.collection.objects.link(g); hw = W / 2; R = L / 2; zh = R - achseH; zv = zh - radstand; Ra = r + .055; T = lambda z: (R - z) / L; th, tv = T(zh), T(zv)
    lack = material('Lack', farbe, .5, .28, 1.); dunkel = material('Dunkel', 0x07080a, 0, .5); glas = material('Glas', 0x05070a, .2, .05, 1.); ML = material('Leuchte', licht, leuchten=14); MA = material('AkzentLinie', akzent, leuchten=9)
    tiefe = kurve([[.16, -.16], [.24, -.05], [.4, .02], [.56, .045], [.66, .01], [.7, -.035], [.84, -.045], [.9, .02], [.945, .06]]); vorn = kurve([[.16, -.1], [.26, .02], [.36, .05], [.46, .02], [.52, -.03]])
    bauch = kurve([[0, .93], [.08, .975], [th, 1], [.36, .935], [.52, .92], [.66, .95], [tv, .985], [.92, .93], [1, .78]]); sY = kurve([[0, .86], [.1, .9], [th, .93], [.38, .83], [.55, .79], [tv, .80], [.9, .68], [1, .52]]); mY = kurve([[0, .93], [.06, .955], [.2, .97], [.4, .93], [.55, .92], [.68, .87], [.85, .76], [.95, .64], [1, .5]]); sX = kurve([[0, .84], [th, .86], [.4, .8], [.6, .8], [tv, .84], [1, .66]])
    def unten(z):
        y = .17
        for a in (zh, zv):
            d = abs(z - a)
            if d < Ra: y = max(y, r + math.sqrt(Ra * Ra - d * d))
        return y
    def schnitt(t):
        yb = unten(R - L * t); w = bauch(t) * hw; ys = max(sY(t), yb + .1); ym = klemm(.56, yb + .04, ys - .05); return [(w * (.985 if yb > .2 else .93), yb), (w, ym), (w * .985, ym + (ys - ym) * .55), (sX(t) * hw, ys), (sX(t) * hw * .55, mY(t) - .008), (0, mY(t))]
    def enden(x, y, z):
        f = klemm((z - (R - .62)) / .62); v = klemm((-z - (R - .7)) / .7)
        if f > 0: z += -f * f * .3 * klemm(abs(x) / (hw * .945)) ** 4.5 + f * f * tiefe(klemm(y, .16, .945)) * .95
        if v > 0: z += v * v * .42 * klemm(abs(x) / (hw * .8)) ** 3.2 - v * v * vorn(klemm(y, .16, .52))
        return (x, y, z)
    _, ort = haut('Karosserie', schnitt, R, -R, lack, 170, 26, enden, g)
    hB = kurve([[.16, .8], [.3, .9], [.5, .925], [.7, .915], [.86, .86], [.945, .74]]); heck = lambda x, y, ab=0.: (x, y, R + tiefe(y) - .3 * klemm(abs(x) / (hB(y) * hw)) ** 4.5 + ab); bug = lambda x, y, ab=0.: (x, y, -(R + vorn(y) - .42 * klemm(abs(x) / (hw * .8)) ** 3.2) - ab)
    gitter('Heck', lambda a, b: heck((a * 2 - 1) * hB(.16 + .785 * b) * hw * 1.004, .16 + .785 * b), 48, 40, lack, g); gitter('HeckBand', lambda a, b: heck((a * 2 - 1) * hw * .86, .7 + .145 * b, .006), 30, 4, dunkel, g); gitter('Bug', lambda a, b: bug((a * 2 - 1) * hw * .79, .16 + .355 * b), 40, 16, lack, g); gitter('Grill', lambda a, b: bug((a * 2 - 1) * hw * .5, .2 + .17 * b, .008), 20, 6, dunkel, g)
    gitter('Diffusor', lambda a, b: heck((a * 2 - 1) * hw * .78, .17 + b * (.13 - .1 * abs((a * 2 - 1) * .78) ** 4), .012), 30, 5, dunkel, g); [kasten(.018, .13, .3, i * .16, .2, R - .1, dunkel, 'Finne', g, .002) for i in range(-3, 4)]
    def strecke(p, f, n=6, zu=True):
        q = []
        for i in range(len(p) if zu else len(p) - 1): a, b = p[i], p[(i + 1) % len(p)]; q += [f(a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n) for j in range(n)]
        return q if zu else q + [f(*p[-1])]
    for s in (-1, 1):
        h = [(s * a * hw, b) for a, b in ((.44, .775), (.5, .832), (.8, .828), (.855, .8), (.83, .712), (.5, .708))]; netz('LeuchteGlas', [heck(x, y, .012) for x, y in h], [tuple(range(6))], glas, eltern=g); rohr('Leuchte', strecke(h, lambda x, y: heck(x, y, .018)), .011, ML, True, g); rohr('Linie', strecke([(s * a * hw, b) for a, b in ((.2, .4), (.3, .315), (.7, .315), (.82, .2))], lambda x, y: heck(x, y, .03), zu=False), .008, MA, eltern=g)
        gitter('Scheinwerfer', lambda a, b: bug(s * hw * (.5 + .26 * a), .425 + .055 * b, .008), 10, 3, glas, g); gitter('Tagfahr', lambda a, b: bug(s * hw * (.52 + .23 * a), .467 + .009 * b, .012), 10, 1, material('Tagfahr', scheinwerfer, leuchten=6), g); e = drehkoerper('Endrohr', [(.05, -.08), (.055, .08), (.05, .08), (.045, -.08)], material('Rohr', 0x777b80, 1., .2), 28, g); e.location = B(s * hw * .52, .235, R - .06)
    kasten(.36, .115, .015, 0, .47, R + tiefe(.47) + .012, material('Schild', 0xaeb4ba, 0, .4), 'Schild', g, .004); tx = bpy.data.curves.new('Nr', 'FONT'); tx.body = schild; tx.size = .085; tx.align_x = 'CENTER'; tx.align_y = 'CENTER'; tx.extrude = .001; o = bpy.data.objects.new('Nr', tx); bpy.context.collection.objects.link(o); tx.materials.append(dunkel); o.location = B(0, .47, R + tiefe(.47) + .022); o.rotation_euler = (math.pi / 2, 0, 0); o.parent = g
    dach = kurve([[0, .93], [.12, 1.0], [.34, H - .03], [.5, H], [.62, H - .02], [.84, 1.03], [1, .9]]); fuss = kurve([[0, .5], [.2, .66], [.45, .74], [.7, .76], [1, .7]]); first = kurve([[0, .42], [.3, .52], [.5, .55], [.7, .53], [1, .55]]); zk0, zk1 = R - .22, zv + .52
    def ks(t): y = dach(t); return [(fuss(t) * hw + .02, .8), (fuss(t) * hw, .86 + (y - .86) * .12), (first(t) * hw + .05, .86 + (y - .86) * .72), (first(t) * hw * .8, y - .012), (first(t) * hw * .35, y - .001), (0, y)]
    _, ko = haut('Kabine', ks, zk0, zk1, lack, 60, 22, eltern=g)
    for s in (-1, 1): auf_haut('Seitenscheibe', ko, [[s * .84, .36], [s * .86, .86], [s * .5, .7], [s * .5, .4]], glas, eltern=g); auf_haut('Einlass', ort, [[s * .93, .6], [s * .8, .665], [s * .52, .655], [s * .6, .6]], dunkel, .006, eltern=g); auf_haut('Blinker', ort, [[s * .72, .055], [s * .72, .105], [s * .69, .105], [s * .69, .055]], ML, .01, eltern=g); [rohr('Fuge', [ort(s * u, t) for u in (.5, .56, .66, .78, .9, .97)], .004, dunkel, eltern=g) for t in (.36, .595)]
    auf_haut('Front', ko, [[-.36, .66], [.36, .66], [.42, .97], [-.42, .97]], glas, eltern=g); auf_haut('Heckscheibe', ko, [[-.3, .03], [.3, .03], [.34, .36], [-.34, .36]], glas, eltern=g)
    if lamellen: [rohr('Lamelle', [tuple(np.array(ko(u, .06 + i * .043)) + np.array((0, .022, 0))) for u in (-.29, -.15, 0, .15, .29)], .009, dunkel, eltern=g) for i in range(7)]
    for s in (-1, 1):
        kasten(.05, .07, radstand - 2 * Ra - .05, s * hw * .93, .175, (zh + zv) / 2, dunkel, 'Schweller', g); bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1, location=B(s * (hw + .06), .97, zv + .98)); q = bpy.context.object; q.scale = (.12, .06, .07); q.data.materials.append(lack); q.parent = g; [setattr(f, 'use_smooth', True) for f in q.data.polygons]; kasten(.16, .02, .05, s * (hw - .06), .91, zv + .97, dunkel, 'Spiegelarm', g, .004)
        for z in (zh, zv): b = .3 if z == zh else .25; e = rad(r, b, felge, speichen, akzent); e.parent = g; e.location = B(s * (hw * bauch(T(z)) - b / 2 - .012), r, z); e.rotation_euler = (0, 0, s * math.pi / 2)
    kasten(W * .7, .1, L * .8, 0, .2, 0, dunkel, 'Boden', g)
    masse = dict(leuchteL=heck(-.65 * hw, .77), leuchteR=heck(.65 * hw, .77), schild=(0, .47, R + .05), radHL=(-hw, r, zh), radVL=(-hw * .985, r, zv), radHR=(hw, r, zh), radVR=(hw * .985, r, zv), spiegelL=(-hw - .06, .97, zv + .98), spiegelR=(hw + .06, .97, zv + .98), dach=(0, H, (zk0 + zk1) / 2), heckLinks=(-hw * .95, .5, R - .25), heckRechts=(hw * .95, .5, R - .25), bug=(0, .5, -R)); return g, masse

# ---------- Kamera aus der Vorlage ----------
# punkte: [((x, y, z), u, v), ...] mit u, v aus ImageMeasure. Gibt die mittlere Abweichung in % der Bildbreite aus
def kamera_aus_punkten(punkte, breite=1280, hoehe=720, fov_von=18, fov_bis=75, blende=2.8, fokus=None):
    X = np.array([p[0] for p in punkte], float); UV = np.array([p[1:] for p in punkte], float); asp = breite / hoehe; mi = X.mean(0)
    def projiziere(p):
        c = X - p[:3]; a, b = p[3], p[4]; ca, sa, cb, sb = math.cos(a), math.sin(a), math.cos(b), math.sin(b); r = np.array([ca, 0, -sa]); v = np.array([-sa * cb, sb, -ca * cb]); o = np.cross(r, v); t = np.maximum(c @ v, .1); f = 1 / math.tan(math.radians(p[5]) / 2); return np.stack([(c @ r / t * f / asp + 1) / 2, (1 - c @ o / t * f) / 2], 1), c @ v
    def rest(p): q, t = projiziere(p); d = q - UV; d[:, 1] /= asp; d[t < .15] = 3; return np.concatenate([d.ravel(), [max(0, fov_von - p[5]) * .1, max(0, p[5] - fov_bis) * .1, max(0, .2 - p[1]), max(0, p[1] - 6)]])
    best = (1e9, None)
    for w in range(24):
        for ab in (5, 9, 15):
            for f in (30, 50):
                a = w / 24 * 2 * math.pi; p = np.array([mi[0] + math.sin(a) * ab, 1.4, mi[2] + math.cos(a) * ab, a, -.05, f]); r = rest(p); e = r @ r; l = 1e-2
                for _ in range(60):
                    J = np.stack([(rest(p + np.eye(6)[i] * (1e-2 if i == 5 else 1e-4)) - r) / (1e-2 if i == 5 else 1e-4) for i in range(6)], 1); A = J.T @ J; q = p + np.linalg.solve(A + np.diag(np.diag(A) * l + 1e-12), -J.T @ r); rq = rest(q); eq = rq @ rq
                    if eq < e: fertig = e - eq < 1e-12; p, r, e, l = q, rq, eq, max(1e-9, l / 4)
                    else: l *= 6; fertig = l > 1e8
                    if fertig: break
                if e < best[0]: best = (e, p)
    p = best[1]; d = rest(p)[:-4].reshape(-1, 2); ein = 100 * np.linalg.norm(d, axis=1); c = bpy.data.cameras.new('Kamera'); o = bpy.data.objects.new('Kamera', c); bpy.context.collection.objects.link(o); c.sensor_fit = 'VERTICAL'; c.angle = math.radians(p[5]); o.location = B(*p[:3]); a, b = p[3], p[4]; v = B(-math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)); o.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler(); c.clip_end = 500
    c.dof.use_dof = blende > 0; c.dof.aperture_fstop = max(blende, .1); c.dof.focus_distance = fokus or float(np.linalg.norm(p[:3] - mi)); s = bpy.context.scene; s.camera = o; s.render.resolution_x, s.render.resolution_y = breite, hoehe
    print('KAMERA Fehler %.2f %% der Bildbreite, einzeln %s, Ort %s, fov %.1f' % (ein.mean(), [round(float(x), 1) for x in ein], [round(float(x), 2) for x in p[:3]], p[5])); return o

def _bild(kamera):   # Ort, Blickachsen und Bildmass der Kamera in unseren Achsen (y oben)
    bpy.context.view_layer.update(); m = kamera.matrix_world; z = lambda v: np.array([v[0], v[2], -v[1]]); s = bpy.context.scene.render; h = math.tan(kamera.data.angle / 2)
    return z(m.translation), z(m.col[0]), z(m.col[1]), -z(m.col[2]), h * s.resolution_x / s.resolution_y, h
def im_bild(kamera, punkt):   # wo landet ein Punkt (x, y, z) im Bild: (u, v)
    o, r, h, v, a, b = _bild(kamera); d = np.array(punkt, float) - o; t = max(d @ v, 1e-6); return (d @ r / t / a + 1) / 2, (1 - d @ h / t / b) / 2
def ort_im_bild(kamera, u, v, abstand=15., boden=None, wand=None):   # umgekehrt: Ort zu u, v auf dem Boden, in diesem Abstand oder auf einer Wand (punkt, normale). None = trifft nicht
    o, r, h, w, a, b = _bild(kamera); d = w + r * (u * 2 - 1) * a + h * (1 - v * 2) * b; d /= np.linalg.norm(d)
    k = (np.array(wand[0], float) - o) @ np.array(wand[1], float) / (d @ np.array(wand[1], float) or 1e-9) if wand else (boden - o[1]) / (d[1] or 1e-9) if boden is not None else abstand
    return o + d * k if 0 < k < 5000 else None
def flucht_drehung(kamera, u):   # Drehung in Grad (wie dreh bei wand, neon) fuer Strasse und Haeuser entlang z, damit ihre Fluchtlinien bei u zusammenlaufen
    o, r, h, w, a, b = _bild(kamera); d = w + r * (u * 2 - 1) * a; d = d - h * (d[1] / (h[1] or 1e-9)); return math.degrees(math.atan2(-d[0], -d[2]))
def einpassen(kamera, ding, box, abstand=15., boden=None, wand=None):   # setzt ein Ding dahin, wo die Vorlage es zeigt: box = (u0, v0, u1, v1) aus ImageMeasure. Rechnet Ort und Groesse aus
    u0, v0, u1, v1 = box; su, sv = (u0 + u1) / 2, v1 if boden is not None else (v0 + v1) / 2; z = dict(abstand=abstand, boden=boden, wand=wand); start = ort_im_bild(kamera, su, sv, **z)
    if start is None: print('EINPASSEN', ding.name, 'trifft nicht'); return None
    teile = [x for x in [ding, *ding.children_recursive] if x.type in ('MESH', 'FONT', 'CURVE')]; ort = [B(*start)]
    def hin(): bpy.context.view_layer.update(); ding.location = ding.parent.matrix_world.inverted() @ ort[0] if ding.parent else ort[0]; bpy.context.view_layer.update()      # auch in einer gedrehten Gruppe
    hin()
    def ecken(x): return [x.matrix_world @ c for c in ([v.co for v in x.data.vertices[::max(1, len(x.data.vertices) // 400)]] if x.type == 'MESH' else [Vector(c) for c in x.bound_box])]
    def lage():
        bpy.context.view_layer.update()
        if boden is not None: ort[0].z += boden - min(g.z for x in teile for g in ecken(x)); hin()      # Unterkante auf den Boden
        P = [im_bild_schnell(g) for x in teile for g in ecken(x)]
        P = np.array(P); return (*P.min(0), *P.max(0))
    o, r, h, w, a, b = _bild(kamera)
    def im_bild_schnell(g): d = np.array([g[0], g[2], -g[1]]) - o; t = max(d @ w, 1e-6); return (d @ r / t / a + 1) / 2, (1 - d @ h / t / b) / 2
    for _ in range(12):
        l = lage(); k = klemm(math.sqrt((u1 - u0) * (v1 - v0) / max(1e-9, (l[2] - l[0]) * (l[3] - l[1]))), .2, 5); ding.scale = ding.scale * k; l = lage()
        ist = ort_im_bild(kamera, (l[0] + l[2]) / 2, l[3] if boden is not None else (l[1] + l[3]) / 2, **z)
        if ist is None: break
        if boden is None: ort[0] = ort[0] + B(*(start - ist)); hin(); continue
        f = np.array([o[0], boden, o[2]]); p, q, c = start - f, ist - f, np.array([ort[0][0], ort[0][2], -ort[0][1]]) - f      # nahe am Horizont in kleinen Schritten
        n = klemm(np.linalg.norm(p) / np.linalg.norm(q), .7, 1.4); g = math.atan2(p[0], p[2]) - math.atan2(q[0], q[2]); ort[0] = B(f[0] + n * (c[0] * math.cos(g) + c[2] * math.sin(g)), ort[0][2], f[2] + n * (c[2] * math.cos(g) - c[0] * math.sin(g))); hin()
    l = lage(); print('EINPASSEN %s: Ort %s, Massstab %.3f, Abweichung %.2f %%, zu breit %.2f' % (ding.name, [round(float(x), 2) for x in (ort[0][0], ort[0][2], -ort[0][1])], ding.scale[0], 100 * math.hypot((l[0] + l[2]) / 2 - su, (l[3] if boden is not None else (l[1] + l[3]) / 2) - sv), (l[2] - l[0]) / (l[3] - l[1]) / ((u1 - u0) / (v1 - v0)))); return ding

# ---------- Licht, Leuchtschrift, Boden, Ausgabe ----------
def licht(farbe, watt, x, y, z, groesse=.6, ziel=None):
    l = bpy.data.lights.new('Licht', 'AREA' if ziel else 'POINT'); l.energy = watt; l.color = lin(farbe)[:3]
    if ziel: l.size = groesse
    else: l.shadow_soft_size = groesse / 2
    o = bpy.data.objects.new('Licht', l); bpy.context.collection.objects.link(o); o.location = B(x, y, z); o.visible_camera = False; o.visible_glossy = bool(ziel)   # die Lampe selbst soll man nicht als Kugel sehen
    if ziel: o.rotation_euler = (B(*ziel) - o.location).to_track_quat('-Z', 'Y').to_euler()
    return o
def neon(text, x, y, z, dreh=0., hoehe=.5, farbe=0xff3a1c, grund=0x2a0703, staerke=10., breite=None):   # Leuchtschild mit Kasten; dreh in Grad, 0 = schaut nach +z
    e = bpy.data.objects.new('Neon', None); bpy.context.collection.objects.link(e); c = bpy.data.curves.new('Neon', 'FONT'); c.body = text; c.size = hoehe; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.fill_mode = 'NONE'; c.bevel_depth = hoehe * .035; o = bpy.data.objects.new('NeonText', c); bpy.context.collection.objects.link(o); c.materials.append(material('Neon', farbe, leuchten=staerke)); o.rotation_euler = (math.pi / 2, 0, 0); o.location = B(0, 0, .06); o.parent = e
    b = breite or max(hoehe * .75 * len(text), hoehe) + hoehe * .5; kasten(b, hoehe * 1.5, .08, 0, 0, 0, material('NeonGrund', grund, leuchten=.6, leuchtfarbe=farbe), 'NeonKasten', e); e.location = B(x, y, z); e.rotation_euler = (0, 0, math.radians(dreh)); return e
def nasser_boden(groesse=80, farbe=0x0b0e12):
    h = groesse / 2; m = muster(material('Nass', farbe, 0, .2), 'nass'); return netz('Boden', [(-h, 0, h), (h, 0, h), (h, 0, -h), (-h, 0, -h)], [(0, 1, 2, 3)], m, glatt=False)
def himmel(farbe=0x05080f, staerke=.6):
    w = bpy.context.scene.world; w.use_nodes = True; b = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value = lin(farbe); b.inputs[1].default_value = staerke
def dunst(dichte=.006, groesse=60):   # leichter Nebel, macht Lichter weich. Kostet Renderzeit
    m = bpy.data.materials.new('Dunst'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); v = t.nodes.new('ShaderNodeVolumePrincipled'); v.inputs['Density'].default_value = dichte; a = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(v.outputs[0], a.inputs['Volume']); return kasten(groesse, 14, groesse, 0, 7, -groesse * .3, m, 'Dunst', fase=0)
def gluehen(staerke=.35):   # Schein um helle Lichter. Je nach Blender-Version anders, darum abgesichert
    s = bpy.context.scene
    try:
        if hasattr(s, 'compositing_node_group'):
            t = bpy.data.node_groups.new('Bild', 'CompositorNodeTree'); s.compositing_node_group = t; t.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor'); aus = t.nodes.new('NodeGroupOutput')
        else: s.use_nodes = True; t = s.node_tree; t.nodes.clear(); aus = t.nodes.new('CompositorNodeComposite')
        r = t.nodes.new('CompositorNodeRLayers'); g = t.nodes.new('CompositorNodeGlare')
        if 'Type' in g.inputs: g.inputs['Type'].default_value = 'Bloom'; g.inputs['Threshold'].default_value = 1.2; g.inputs['Strength'].default_value = staerke
        else: g.glare_type = 'BLOOM'; g.threshold = 1.2; g.mix = staerke - 1
        t.links.new(r.outputs['Image'], g.inputs['Image']); t.links.new(g.outputs['Image'], aus.inputs[0]); return True
    except Exception as e: print('Gluehen nicht verfuegbar:', e); return False
def _motor(s, proben, schnell):
    for v in ('AgX', 'Filmic'):
        try: s.view_settings.view_transform = v; break
        except Exception: pass
    if schnell:
        for e in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
            try: s.render.engine = e; break
            except Exception: pass
        try: s.eevee.use_raytracing = True
        except Exception: pass
    else:
        s.render.engine = 'CYCLES'; s.cycles.samples = proben; s.cycles.use_denoising = True; s.cycles.max_bounces = 6; p = bpy.context.preferences.addons['cycles'].preferences
        for a in ('OPTIX', 'CUDA', 'HIP'):
            try:
                p.compute_device_type = a; p.get_devices(); d = [x for x in p.devices if x.type == a]
                if d: [setattr(x, 'use', x.type == a) for x in p.devices]; s.cycles.device = 'GPU'; break
            except Exception: pass
# ---------- Haeuserfront mit Laeden, Tueren, Fenstern, Rohren, Gehweg ----------
def leere(name, x=0., y=0., z=0., dreh=0.):   # Gruppe zum gemeinsamen Drehen und Verschieben: strasse = leere('Strasse', dreh=flucht_drehung(kamera, u))
    e = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(e); e.location = B(x, y, z); e.rotation_euler = (0, 0, math.radians(dreh)); return e
def fassade(z0=12., z1=-45., hoehe=12., seite=1, x=0., farbe=(0x4a2e26, 0x33201b), gehweg=1.4, licht=.2, saat=3, eltern=None):
    # laeuft entlang z, Vorderkante bei x, seite 1 schaut nach +x (linke Strassenseite), -1 nach -x (rechte). licht: Anteil beleuchteter Fenster
    R = random.Random(saat); M = lambda n, c, m=0., r=.8: material('F' + n, c, m, r)
    W = [muster(M('Wand%d' % i, 0x4a2e26), 'ziegel', f) for i, f in enumerate([farbe, (farbe[1], 0x1d1411), (0x4c4038, 0x352c27)])]; T = [muster(M('Tor%d' % i, 0x523a2c, .3, .5), 'rolltor', f) for i, f in enumerate([(0x523a2c, 0x1d1410), (0x3a3e42, 0x141618), (0x462c24, 0x180e0b)])]
    putz, dunkel, metall, holz, stein, glas = M('Putz', 0x3a332e), M('Dunkel', 0x15110f), M('Metall', 0x3c4146, .7, .4), M('Holz', 0x2b1a12), M('Stein', 0x2a2c2f, 0, .5), M('Glas', 0x0a0e13, .4, .06)
    an = [material('FAn%d' % i, c, leuchten=.5) for i, c in enumerate((0xffb765, 0xffd9a0, 0xbfe3ff))]; stoff = [M('Stoff%d' % i, c) for i, c in enumerate((0x4a1713, 0x1d2a33, 0x2c2620))]
    def k(b, h, tief, z, y, m, dx=0.): return kasten(tief, h, b, x + seite * (dx + tief / 2), y, z, m, 'Haus', eltern, fase=0)
    def flaeche(b, h, z, y, m, dx): xx = x + seite * dx; s = seite * b / 2; return netz('Haus', [(xx, y - h / 2, z + s), (xx, y - h / 2, z - s), (xx, y + h / 2, z - s), (xx, y + h / 2, z + s)], [(0, 1, 2, 3)], m, glatt=False, eltern=eltern, uv=[(0, 0), (b, 0), (b, h), (0, h)])
    def fenster(b, h, z, y): k(b + .2, h + .2, .07, z, y, putz); k(b, h, .09, z, y, R.choice(an) if R.random() < licht else glas); k(.05, h, .11, z, y, dunkel); k(b, .05, .11, z, y + h * .15, dunkel); k(b + .35, .09, .2, z, y - h / 2 - .1, stein)
    z = z0
    while z > z1:
        b = min(R.uniform(3, 5), max(2, z - z1)); m = z - b / 2; H = hoehe * R.uniform(.85, 1.15); art = R.random(); k(b, H, .5, m, H / 2, dunkel, -.52); flaeche(b, H, m, H / 2, R.choice(W), 0)
        k(.4, 3.5, .16, z, 1.75, putz); k(b, .28, .26, m, 3.55, stein); k(b, .3, .22, m, H - .2, stein)
        if art < .5: k(b - .7, 2.95, .07, m, 1.48, dunkel); flaeche(b - .95, 2.75, m, 1.38, R.choice(T), .1); k(b - .8, .35, .24, m, 2.92, metall)
        elif art < .75:
            s = R.choice((1, -1)); q = m + s * b * .22; k(1.25, 2.6, .06, q, 1.3, dunkel); k(1, 2.1, .09, q, 1.05, holz); k(1, .32, .1, q, 2.32, an[0]); fenster(b * .36, 1.4, m - s * b * .22, 1.65)
        else:
            k(b - .7, 2.5, .06, m, 1.5, dunkel); k(b - .95, 2.1, .08, m, 1.55, R.choice(an[:2]) if R.random() < licht * 2 else glas)
            for i in (1, 2): k(.06, 2.1, .12, m - b / 2 + .47 + (b - .95) * i / 3, 1.55, dunkel)
        if R.random() < .45: netz('Markise', [(x + seite * .05, 3.2, m - b / 2 + .3), (x + seite * .05, 3.2, m + b / 2 - .3), (x + seite * 1.1, 2.8, m + b / 2 - .3), (x + seite * 1.1, 2.8, m - b / 2 + .3)], [(0, 1, 2, 3)], R.choice(stoff), glatt=False, eltern=eltern)
        y = 5.
        while y < H - 1.2:
            n = max(1, round(b / 1.9)); [fenster(.95, 1.45, z - b * (i + .5) / n, y) for i in range(n)]; y += 2.9
        if R.random() < .7: rohr('Rohr', [(x + seite * .13, 0, z - .35), (x + seite * .13, H * .5, z - .35), (x + seite * .13, H, z - .35)], .055, metall, eltern=eltern)
        if R.random() < .4: k(.85, .6, .42, m + R.uniform(-.6, .6), 4.05, metall)
        if R.random() < .35: k(.1, 1.1, .75, z - b * .8, R.uniform(3.9, 4.6), dunkel, .1)
        z -= b
    if gehweg: k(z0 - z1, .15, gehweg, (z0 + z1) / 2, .075, M('Gehweg', 0x23272c, 0, .3)); k(z0 - z1, .17, .16, (z0 + z1) / 2, .085, stein, gehweg)
def hochhaus(x, z, b=12., h=60., farben=(0x9fd8ff, 0xffd9a0, 0xdff4ff), dichte=.35, staerke=1.2, saat=2, eltern=None):   # Hochhaus in der Ferne mit beleuchteten Fenstern
    R = np.random.default_rng(saat); nx, ny = max(6, int(b * 1.6)), max(10, int(h * .7)); an = R.random((ny, nx)) < dichte; c = np.array([lin(f)[:3] for f in farben])[R.integers(0, len(farben), (ny, nx))] * (R.uniform(.25, 1, (ny, nx)) * an)[..., None]
    p = np.zeros((ny * 8, nx * 8, 4), np.float32); p[..., 3] = 1; p[..., :3] = np.repeat(np.repeat(c, 8, 0), 8, 1); y, q = np.ogrid[:ny * 8, :nx * 8]; p[..., :3] *= ((y % 8 > 1) & (y % 8 < 6) & (q % 8 > 1) & (q % 8 < 7))[..., None]
    im = bpy.data.images.new('Hochhaus', nx * 8, ny * 8, float_buffer=True); im.pixels.foreach_set(p.ravel()); im.pack(); m = material('Hochhaus', 0x05080d, 0, .4, leuchten=staerke); t = m.node_tree; i = t.nodes.new('ShaderNodeTexImage'); i.image = im; i.interpolation = 'Closest'; t.links.new(i.outputs[0], t.nodes.get('Principled BSDF').inputs['Emission Color'])
    for dx, dz, d in ((0, b / 2, 0), (b / 2, 0, 90), (-b / 2, 0, -90)): o = wand(b, h, x + dx, z + dz, d, m, name='Hochhaus', eltern=eltern); u = o.data.uv_layers.active.data; [setattr(u[k], 'uv', v) for k, v in enumerate(((0, 0), (1, 0), (1, 1), (0, 1)))]
def fernlichter(zahl=40, von=-38., bis=-80., breite=5., hoehe=5., farben=(0xffb060, 0xffd9a8, 0xff5a30, 0xa8dcff), saat=5, eltern=None):   # unscharfe Lichter am Ende der Strasse
    R = random.Random(saat); m = [material('Fern%d' % i, c, leuchten=R.uniform(6, 20)) for i, c in enumerate(farben)]
    for i in range(zahl): q = R.uniform(.08, .22); kasten(q, q, q, R.uniform(-breite / 2, breite / 2), .5 + hoehe * R.random() ** 1.7, R.uniform(von, bis), R.choice(m), 'Fern', eltern, fase=0)

# ---------- Lichtstaerken ausrechnen statt raten ----------
def licht_einstellen(soll, fuellen=True, proben=48, fest=()):
    # soll: Farbtabelle aus ImageMeasure. Aufrufen, wenn Szene, Kamera und Lichter stehen, direkt vor rendern(). Rendert jedes Licht einzeln winzig und sucht die Staerken, die der Tabelle
    # am naechsten kommen. Dauert etwa 20 bis 60 s. fest: Lichter, die so bleiben sollen
    import tempfile, os
    s = bpy.context.scene; zy, zx, P = len(soll), len(soll[0]), 10; w, h = zx * P, zy * P; S = np.array([[int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)] for r in soll for c in r]); tmp = tempfile.mkdtemp(); alt = (s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage, s.render.use_compositing)
    zusatz = []
    if fuellen:
        q = s.camera.matrix_world.to_quaternion()
        for n, v in (('links', (-1, .5, .2)), ('rechts', (1, .5, .2)), ('oben', (0, 1, -.1)), ('vorn', (0, .4, 1)), ('hinten', (0, .5, -1))):
            for m, c in (('kuehl', 0x6fa8ff), ('warm', 0xffa468)):
                l = bpy.data.lights.new('Fuell ' + n + ' ' + m, 'SUN'); l.energy = .1; l.angle = .3; l.color = lin(c)[:3]; o = bpy.data.objects.new(l.name, l); bpy.context.collection.objects.link(o); d = q @ Vector((v[0], 0, v[2])); d.z = v[1]; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); zusatz.append(o)
    L = [o for o in s.objects if o.type == 'LIGHT' and not o.hide_render and o.name not in fest and o not in fest]; bg = s.world and s.world.use_nodes and s.world.node_tree.nodes.get('Background'); wk = bg.inputs[1].default_value if bg else 0; n = len(L) + (1 if bg else 0); _motor(s, proben, False)
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage, s.render.use_compositing = w, h, 100, False; s.render.image_settings.file_format = 'OPEN_EXR'
    def bild(k):
        for i, o in enumerate(L): o.hide_render = i != k
        if bg: bg.inputs[1].default_value = wk if k == len(L) else 0
        s.render.filepath = os.path.join(tmp, 'l%d.exr' % (k + 1)); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(s.render.filepath); a = np.empty(w * h * im.channels, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return np.minimum(a.reshape(h, w, -1)[:, :, :3], 60)
    grund = bild(-1); teil = np.stack([np.maximum(bild(k) - grund, 0) for k in range(n)]); s.render.image_settings.file_format = 'PNG'; F = np.array([o in zusatz for o in L] + ([False] if bg else [])); nr = [0]
    def rest(V):   # viele Vorschlaege auf einmal als ein hohes Bild durch die Farbanpassung von Blender
        V = np.atleast_2d(V); a = np.ones((len(V) * h, w, 4), np.float32); a[:, :, :3] = np.concatenate([grund + np.tensordot(np.exp(v), teil, 1) for v in V]); im = bpy.data.images.new('L', w, len(V) * h, float_buffer=True); im.pixels.foreach_set(a.ravel()); nr[0] += 1; f = os.path.join(tmp, 'p%d.png' % nr[0]); im.save_render(f, scene=s); bpy.data.images.remove(im)
        im = bpy.data.images.load(f); b = np.empty(w * h * len(V) * im.channels, np.float32); im.pixels.foreach_get(b); bpy.data.images.remove(im); b = b.reshape(len(V), zy, P, zx, P, -1)[..., :3].mean((2, 4))[:, ::-1].reshape(len(V), -1, 3); return np.concatenate([(b - S).reshape(len(V), -1), np.where(F, .004 * np.exp(V), .02 * V)], 1)
    v = np.zeros(n); r = rest(v)[0]; l = .01; m = zx * zy * 3; proz = lambda r: 100 * math.sqrt((r[:m] ** 2).mean()); vorher = proz(r)
    for _ in range(25):
        J = (rest(v + np.eye(n) * .05) - r) / .05; A = J @ J.T; u = np.clip(v + np.clip(np.linalg.solve(A + np.diag(np.diag(A) * l + 1e-6), -J @ r), -1.5, 1.5), math.log(.01), np.array([math.log(15)] * len(L) + ([math.log(5)] if bg else []))); ru = rest(u)[0]
        if ru @ ru < r @ r: fertig = r @ r - ru @ ru < 1e-6; v, r, l = u, ru, max(1e-5, l / 4)
        else: l *= 8; fertig = l > 1e5
        if fertig: break
    f = np.exp(v)
    for i, o in enumerate(L):
        o.hide_render = False; o.data.energy *= float(f[i])
        if o in zusatz and o.data.energy < .012: bpy.data.objects.remove(o)
    if bg: bg.inputs[1].default_value = wk * float(f[-1])
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage, s.render.use_compositing = alt
    print('LICHT Abweichung %.1f %% -> %.1f %%' % (vorher, proz(r)), {o.name: float('%.3g' % o.data.energy) for o in s.objects if o.type == 'LIGHT'}, 'Himmel mal %.2f' % (f[-1] if bg else 1))

def rendern(pfad, proben=96, belichtung=0., schnell=False):   # schnell=True: EEVEE zum Pruefen der Lage, sonst Cycles
    s = bpy.context.scene; s.render.filepath = pfad; s.render.image_settings.file_format = 'PNG'; s.view_settings.exposure = belichtung
    _motor(s, proben, schnell)
    bpy.ops.render.render(write_still=True); print('GERENDERT', pfad)
