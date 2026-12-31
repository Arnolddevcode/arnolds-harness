# Macht ein beliebiges 3D-Modell filmfertig fuer echtfilm.py: Front nach -y, Boden z = 0, Meter. Fahrzeuge bekommen drehbare Raeder um ihre gemessene Achse (fehlende werden in die
# Radkaesten gebaut), Scheinwerfer, die wirklich leuchten, guten Lack, dunkles Glas und ein Kennzeichen. Alles wird am Modell gemessen, keine Zahl gilt nur fuer ein bestimmtes Auto.
# Geprueft am 31.12.2026 an 17 fremden Autos: 15 davon waren nur Karosserie ohne Raeder, die meisten ein einziges Netz.
import bpy, os, re, math, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
D = bpy.data
VORN = r'head.?li?g?ht|hd.?light|hood|bonnet|grill|windshield|windscreen|motorhaube|front(?!.*(wheel|tire|seat|left|right))|bumper.?f'; HINTEN = r'tail|rear.?l|back.?l|brake.?l|bbrake|bback|trunk|tailgate|exhaust|kofferraum|heck|bumper.?r|stop.?l'
REIFEN = r'tire|tyre|reifen|gummi|pneu|rubber(?!.*(trim|seal))'; FELGE = r'\brim|_rim|wheel(?!.?arch|.?well)|felge|alloy|spoke|\bdisc|disk|rotor|\bhub|lug|_nut|bbs|gloss_black'; SATTEL = r'calip|sattel|arch|well|liner|fender|suspension'
GLAS = r'glass|window|windscreen|windshield|scheibe|lunas|vidrio'; LAMPE = r'head.?li?g?ht|hd.?light|light|lamp|luces|leuchte|scheinwerfer|reflector|(?<![a-z])led(?![a-z])|drl|optic'
KEINE_LAMPE = r'tail|rear|back|brake|stop|signal|orange|amber|red(?![a-z])|rojo|fog|bumper.?light|int.?light|interior|goback|side|plate|blink|indicator'; AUTO = r'hood|bonnet|bumper|door|trunk|head.?light|windshield|wheel|tire|tyre|fender|car.?paint|(?<![a-z])lights?(?![a-z])|chassis|exhaust'
LACK = r'paint|lack|car.?body|bodycolou?r|karosserie|exterior.?colou?r|(?<![a-z])body(?![a-z])'
def melden(*a): print('DING', *a, flush=True)
def szene(): return bpy.context.scene
def ding_neu(n, d=None, eltern=None): o = D.objects.new(n, d); szene().collection.objects.link(o); o.parent = eltern; return o
def hexe(h):      # '#d9a441' oder 0xd9a441 oder (r, g, b) -> lineare Farbe
    if isinstance(h, (tuple, list)): return tuple(float(x) for x in h[:3])
    if isinstance(h, str): h = int(h.lstrip('#'), 16)
    return tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255))
def shader(m):
    m.use_nodes = True; return next((k for k in m.node_tree.nodes if k.type == 'BSDF_PRINCIPLED'), None)
def setze(m, **w):
    p = shader(m)
    if not p: return m
    for n, v in w.items():
        q = p.inputs.get({'farbe': 'Base Color', 'metall': 'Metallic', 'rau': 'Roughness', 'lack': 'Coat Weight', 'durch': 'Transmission Weight', 'alpha': 'Alpha', 'leucht': 'Emission Strength', 'ior': 'IOR'}[n])
        if q is None: continue
        for l in list(q.links): m.node_tree.links.remove(l)
        q.default_value = (*v, 1) if n == 'farbe' else v
    return m
def stoff_neu(n, farbe, metall=0., rau=.5, lack=0.): m = D.materials.new(n); return setze(m, farbe=farbe, metall=metall, rau=rau, lack=lack)
def netz_neu(n, v, f, m, winkel=32, eltern=None):
    d = D.meshes.new(n); d.from_pydata(v, [], f); d.validate(); d.shade_smooth(); d.set_sharp_from_angle(angle=math.radians(winkel)); d.materials.append(m); return ding_neu(n, d, eltern)
def ecken(o): a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def flaechen(o):
    d = o.data; n = len(d.polygons); c = np.empty(n * 3, np.float32); d.polygons.foreach_get('center', c); a = np.empty(n, np.float32); d.polygons.foreach_get('area', a); r = np.empty(n * 3, np.float32); d.polygons.foreach_get('normal', r); m = np.empty(n, np.int32); d.polygons.foreach_get('material_index', m)
    return c.reshape(-1, 3), a, r.reshape(-1, 3), np.minimum(m, max(0, len(d.materials) - 1))
def namen(o): return [(s.name if s else '') for s in o.data.materials] or ['']
def laden(p):
    vor = set(D.objects); e = os.path.splitext(p)[1].lower()
    if not os.path.exists(p): raise SystemExit('FEHLER ding("%s"): Datei nicht gefunden' % p)
    if e == '.blend':
        with D.libraries.load(p) as (q, z): z.objects = q.objects
        for o in z.objects:
            if o and o.name not in szene().collection.objects: szene().collection.objects.link(o)
    elif e in ('.glb', '.gltf'): bpy.ops.import_scene.gltf(filepath=p)
    elif e == '.fbx': bpy.ops.import_scene.fbx(filepath=p)
    elif e == '.obj': bpy.ops.wm.obj_import(filepath=p)
    elif e == '.stl': bpy.ops.wm.stl_import(filepath=p)
    elif e == '.dae' and hasattr(bpy.ops.wm, 'collada_import'): bpy.ops.wm.collada_import(filepath=p)
    else: raise SystemExit('FEHLER ding("%s"): Dateiart %s geht nicht. Erlaubt: .blend .glb .gltf .fbx .obj .stl' % (p, e))
    return [o for o in D.objects if o not in vor]
def abtrennen(o, maske, name):      # Flaechen in ein eigenes Netz legen, mit denselben Stoffen
    import bmesh
    if not maske.any(): return None
    if maske.all(): return o
    q = o.data.copy(); n = ding_neu(name, q); n.matrix_world = o.matrix_world.copy()
    for d, weg in ((q, ~maske), (o.data, maske)):
        b = bmesh.new(); b.from_mesh(d); b.faces.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.faces[i] for i in np.nonzero(weg)[0]], context='FACES'); b.to_mesh(d); b.free()
    return n
def baum_aus(T):
    V, F, n = [], [], 0
    for o in T: v = ecken(o); V.append(v); F += [tuple(i + n for i in p.vertices) for p in o.data.polygons]; n += len(v)
    return BVHTree.FromPolygons([tuple(p) for p in np.concatenate(V)], F)
# ---------- Raeder ----------
def dreh(n, prof, m, eltern, seg=96):      # Profil (r, x) um die x-Achse
    v = [(x, r * math.cos(a), r * math.sin(a)) for r, x in prof for a in [2 * math.pi * k / seg for k in range(seg)]]; k = len(prof); return netz_neu(n, v, [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(k - 1) for j in range(seg)], m, eltern=eltern)
def rad_bauen(e, R, B, s, felge, speichen):      # e = leeres Objekt in der Radmitte, B = halbe Breite, s = Aussenseite (+1 rechts)
    gu = D.materials.get('Gummi') or stoff_neu('Gummi', (.012, .012, .013), 0, .82); ra = D.materials.get('Felgenrand') or stoff_neu('Felgenrand', (.55, .56, .57), 1, .16); du = D.materials.get('Trommel') or stoff_neu('Trommel', (.02, .02, .022), .6, .5); ei = D.materials.get('Bremse') or stoff_neu('Bremse', (.30, .31, .32), 1, .34); P = lambda l: [(r * R, x * B * s) for r, x in l]
    dreh('Reifen', P([(.70, -.9), (.75, -1), (.86, -1.04), (.95, -.95), (.985, -.8), (.998, -.7), (1, -.45), (.978, -.44), (.978, -.36), (1, -.35), (1, -.06), (.978, -.05), (.978, .05), (1, .06), (1, .35), (.978, .36), (.978, .44), (1, .45), (.998, .7), (.985, .8), (.95, .95), (.86, 1.04), (.75, 1), (.70, .9)]), gu, e, 128)
    dreh('Rand', P([(.67, .8), (.705, .95), (.73, .97), (.735, .92), (.715, .88), (.69, .7), (.675, .42), (.665, .36)]), ra, e, 128); dreh('Bett', P([(.665, .36), (.65, -.85), (.2, -.85)]), du, e); dreh('Scheibe', P([(.2, .0), (.54, .0), (.54, -.12), (.2, -.12)]), ei, e)
    for k in range(speichen):
        w = 2 * math.pi * k / speichen
        for v in (-.11, .11):
            a, b = Vector((s * B * .55, .15 * R * math.cos(w), .15 * R * math.sin(w))), Vector((s * B * .74, .69 * R * math.cos(w + v), .69 * R * math.sin(w + v))); z = (b - a).normalized(); x = Vector((1, 0, 0)); x = (x - z * x.dot(z)).normalized(); y = z.cross(x); g = .070 * R * 10 / max(6, speichen)
            netz_neu('Speiche', [tuple(p + x * .0095 * i + y * g / 2 * j * q) for p, q in ((a, 1.3), (b, .8)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], felge, eltern=e)
    dreh('Nabe', P([(.0, .72), (.1, .72), (.13, .68), (.20, .58), (.22, .42), (.22, .2)]), felge, e); dreh('Kappe', P([(.0, .76), (.06, .755), (.072, .72)]), ra, e)
def kaesten_suchen(baum, W, L, z0, H):      # Radkaesten: von unten nach oben tasten. Wo es an der Seite tief hineingeht, sitzt ein Rad
    aus = {}
    for s in (-1, 1):
        ys = np.arange(-L / 2, L / 2, .02); best = None
        for d in (.05, .08, .12, .16):
            h = np.array([(lambda t: t[0].z if t[0] else z0 + H)(baum.ray_cast(Vector((s * (W / 2 - d), y, z0 - 1)), Vector((0, 0, 1)))) for y in ys]) - z0; mi = h[int(len(h) * .42):int(len(h) * .60)]; schw = float(np.median(mi))
            for vorn in (True, False):
                ber = (ys < -.05 * L) & (ys > -.46 * L) if vorn else (ys > .05 * L) & (ys < .46 * L); hoch = (h > schw + .10 * (H / 1.35)) & ber; i = 0; l = []
                while i < len(h):
                    if hoch[i]:
                        j = i
                        while j + 1 < len(h) and hoch[j + 1]: j += 1
                        br = ys[j] - ys[i] + .02
                        if .42 < br < 1.05: l.append((br, (ys[i] + ys[j]) / 2, float(np.percentile(h[i:j + 1], 80))))
                        i = j
                    i += 1
                if l: q = max(l, key=lambda t: t[2] - abs(abs(t[1]) - .30 * L) * .6); aus.setdefault((s, vorn), []).append(q)
    R = {k: tuple(np.median(np.array(v), 0)) for k, v in aus.items()}; return R
# ---------- Lampen ----------
class Kn:      # kleine Knotenhilfe
    def __init__(s, m): m.use_nodes = True; s.m = m; s.t = m.node_tree; s.p = shader(m)
    def __call__(s, art, ein=None, **w):
        k = s.t.nodes.new('ShaderNode' + art); [setattr(k, a, b) for a, b in w.items()]
        for a, b in (ein or {}).items():
            if isinstance(b, bpy.types.NodeSocket): s.t.links.new(b, k.inputs[a])
            else: k.inputs[a].default_value = b
        return k
    def r(s, art, a, b=0., c=None, k=False): return s('Math', {0: a, 1: b, **({2: c} if c is not None else {})}, operation=art, use_clamp=k).outputs[0]
    def farbe(s, f, a, b):
        x = s('Mix', data_type='RGBA'); s.t.links.new(f, x.inputs[0]) if isinstance(f, bpy.types.NodeSocket) else setattr(x.inputs[0], 'default_value', f)
        for i, q in ((6, a), (7, b)):
            if isinstance(q, bpy.types.NodeSocket): s.t.links.new(q, x.inputs[i])
            else: x.inputs[i].default_value = (*q[:3], 1)
        return x.outputs[2]
    def rand(s, a, b, weich): return s.r('MULTIPLY_ADD', s.r('SUBTRACT', b, a), 1 / weich, .5, k=True)      # 1, wo a < b
def lampen_suchen(T, W, L, H, muster=LAMPE, ohne=KEINE_LAMPE):      # Bereich je Seite: Stoffe, die nach Scheinwerfer heissen, vorn sitzen und auf passender Hoehe
    C, A, N = [], [], []; led = []
    for o in T:
        c, a, r, mi = flaechen(o); ns = namen(o)
        for i, n in enumerate(ns):
            t = o.name + ' ' + n if not re.search(r'^(body|hood|trunk|static)', o.name, re.I) else n; m = o.data.materials[i] if len(o.data.materials) else None; p = shader(m) if m else None
            eigen = bool(p and not p.inputs['Emission Strength'].is_linked and p.inputs['Emission Strength'].default_value > .5 and (p.inputs['Emission Color'].is_linked or sum(p.inputs['Emission Color'].default_value[:3]) > .05))
            if not (eigen or re.search(muster, t, re.I) and not re.search(ohne, t, re.I)): continue
            w = (mi == i) & (c[:, 1] < -.27 * L) & (c[:, 2] > .26 * H) & (c[:, 2] < .72 * H) & (np.abs(c[:, 0]) > .17 * W)
            if not w.any(): continue
            C.append(c[w]); A.append(a[w]); N.append(np.full(w.sum(), eigen))
            if eigen: led.append(m)
    if not C: return {}, led
    C, A = np.concatenate(C), np.concatenate(A); aus = {}
    for s in (-1, 1):
        w = np.sign(C[:, 0]) == s
        if w.sum() < 3: continue
        c, a = C[w], A[w]; o = np.argsort(c[:, 2]); z = c[o, 2]; gr = np.concatenate([[0], np.cumsum(np.diff(z) > .045)]); k = max(set(gr), key=lambda g: a[o][gr == g].sum() * (1 + z[gr == g].mean())); q = o[gr == k]; c, a = c[q], a[q]
        # Ausreisser weg: gewichtete Raender
        def g(v, f): i = np.argsort(v); u = np.cumsum(a[i]) / a.sum(); return float(v[i][min(len(v) - 1, np.searchsorted(u, f))])
        x = np.abs(c[:, 0]); aus[s] = dict(x=(g(x, .01), g(x, .99)), z=(g(c[:, 2], .01), g(c[:, 2], .99)), y=g(c[:, 1], .3))
    if len(aus) == 1: s = next(iter(aus)); aus[-s] = dict(aus[s])
    if aus:      # beide Seiten gleich gross, sonst schielt es
        for k in ('x', 'z'): m = tuple((aus[-1][k][i] + aus[1][k][i]) / 2 for i in (0, 1)); aus[-1][k] = aus[1][k] = m
        b, h = aus[1]['x'][1] - aus[1]['x'][0], aus[1]['z'][1] - aus[1]['z'][0]
        if b < .05 or h < .02 or b > .6 * W or h > .45 * H: return {}, led
    return aus, led
def lampen_raten(baum, W, L, H):      # Kein Stoff verraet die Lampen: uebliche Stelle, auf die Karosserie gelegt
    x0, x1, z0, z1 = .27 * W, .44 * W, .44 * H, .54 * H; t = [baum.ray_cast(Vector((s * x, -L, z)), Vector((0, 1, 0)))[0] for s in (-1, 1) for x in (x0, x1) for z in (z0, z1)]
    if any(p is None for p in t): return {}
    return {s: dict(x=(x0, x1), z=(z0, z1), y=float(np.mean([p.y for p in t])), geraten=True) for s in (-1, 1)}
def lampe_licht(m, wagen, b, werte, bilder, farbe, kern, w, led=False, zorn=None):      # Licht in einen vorhandenen Stoff legen. werte(seite, bild) -> (hell, blick -1..1, lid 0..1, schraeg, zorn 0..1). zorn = (farbe, kern) fuer den boesen Blick
    k = Kn(m)
    if not k.p: return
    t = k('TexCoord'); t.object = wagen; p = k('SeparateXYZ', {0: t.outputs['Object']}); re_ = k.r('GREATER_THAN', p.outputs[0], 0.); ax = k.r('ABSOLUTE', p.outputs[0]); hw, hh = (b['x'][1] - b['x'][0]) / 2, (b['z'][1] - b['z'][0]) / 2
    u = k.r('MULTIPLY_ADD', ax, 1 / hw, -(b['x'][0] + hw) / hw); v = k.r('MULTIPLY_ADD', p.outputs[2], 1 / hh, -(b['z'][0] + hh) / hh)
    def seite(i):
        q = []
        for s in (-1, 1):
            n = k('Value')
            for f in bilder: n.outputs[0].default_value = i(s, werte(s, f)); n.outputs[0].keyframe_insert('default_value', frame=f)
            q.append(n.outputs[0])
        return k.r('ADD', k.r('MULTIPLY', q[1], re_), k.r('MULTIPLY', q[0], k.r('SUBTRACT', 1., re_)))
    hell = seite(lambda s, q: q[0]); vorn = k.rand(p.outputs[1], -.2, .05); gebiet = k.r('MULTIPLY', vorn, k.r('MULTIPLY', k.rand(k.r('ABSOLUTE', u), 1.12, .12), k.rand(k.r('ABSOLUTE', v), 1.25, .15)))
    if zorn: z = seite(lambda s, q: q[4]); farbe, kern = k.farbe(z, farbe, zorn[0]), k.farbe(z, kern, zorn[1])
    if led: st = k.r('MULTIPLY', k.r('MULTIPLY', hell, gebiet), float(w)); f = farbe
    else:
        blick = seite(lambda s, q: q[1] * .42 * s); lid = seite(lambda s, q: -1.3 + 2.7 * q[2]); schr = seite(lambda s, q: q[3]); kante = k.r('MULTIPLY_ADD', u, schr, lid); du = k.r('SUBTRACT', u, blick); r2 = k.r('ADD', k.r('MULTIPLY', k.r('MULTIPLY', du, du), 2.2), k.r('MULTIPLY', k.r('MULTIPLY', v, v), 1.4)); ke = k.r('EXPONENT', k.r('MULTIPLY', r2, -1.5))
        ril = k.r('MULTIPLY_ADD', k.r('ABSOLUTE', k.r('SINE', k.r('MULTIPLY', ax, math.pi / .0098))), .5, .5); st = k.r('MULTIPLY', k.r('MULTIPLY', k.r('MULTIPLY_ADD', ke, 1.25, .14), ril), k.r('MULTIPLY', k.r('MULTIPLY', gebiet, k.rand(v, kante, .14)), k.r('MULTIPLY', hell, float(w)))); f = k.farbe(k.r('MULTIPLY', ke, 1.15, k=True), farbe, kern)
    k.t.links.new(f, k.p.inputs['Emission Color']) if isinstance(f, bpy.types.NodeSocket) else setattr(k.p.inputs['Emission Color'], 'default_value', (*f, 1)); k.t.links.new(st, k.p.inputs['Emission Strength']); m.cycles.emission_sampling = 'NONE'
def ruecklicht(m, wagen, L, w):      # Rueckleuchten gluehen rot, nur hinten
    k = Kn(m)
    if not k.p: return
    t = k('TexCoord'); t.object = wagen; y = k('SeparateXYZ', {0: t.outputs['Object']}).outputs[1]; k.p.inputs['Emission Color'].default_value = (1, .035, .015, 1); [k.t.links.remove(l) for l in list(k.p.inputs['Emission Color'].links)]; k.t.links.new(k.r('MULTIPLY', k.rand(.25 * L, y, .05), float(w)), k.p.inputs['Emission Strength']); m.cycles.emission_sampling = 'NONE'
# ---------- Kennzeichen ----------
def kennzeichen(text, wagen, ort, neig=0., eu=True):
    halt = ding_neu('SCHILD', None, wagen); halt.location = ort; halt.rotation_euler = (neig, 0, 0); S_, W_, B_, H_ = stoff_neu('SchildSchwarz', (.012, .012, .014), 0, .4), stoff_neu('SchildWeiss', (.80, .80, .77), 0, .32, .3), stoff_neu('SchildBlau', (.004, .035, .30), 0, .35, .3), stoff_neu('SchildHell', (.85, .85, .85), 0, .4)
    def platte(x0, x1, z0, z1, y, m): netz_neu('Schild', [(x, yy, z) for z in (z0, z1) for x, yy in ((x0, y), (x1, y), (x1, y + .006), (x0, y + .006))], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m, eltern=halt)
    platte(-.266, .266, -.062, .062, .006, S_); platte(-.260, .260, -.055, .055, 0, S_); platte(-.257, .257, -.052, .052, -.0008, W_)
    if eu: platte(-.257, -.213, -.052, .052, -.0014, B_)
    def schrift(t, gr, x, z, m, breite):
        c = D.curves.new('SchildText', 'FONT'); c.body = t; c.size = gr; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = .0012; F = os.path.join(os.environ.get('WINDIR', r'C:\Windows'), 'Fonts')
        if os.path.exists(os.path.join(F, 'arialbd.ttf')): c.font = D.fonts.load(os.path.join(F, 'arialbd.ttf'), check_existing=True)
        if any(ord(q) > 0x2000 for q in t) and os.path.exists(os.path.join(F, 'seguisym.ttf')):      # Zeichen wie ⟪ ⟫ fehlen in Arial
            c.font_bold = D.fonts.load(os.path.join(F, 'seguisym.ttf'), check_existing=True)
            for i, q in enumerate(t):
                if ord(q) > 0x2000: c.body_format[i].use_bold = True
        c.materials.append(m); o = ding_neu('SchildText', c, halt); o.rotation_euler = (math.pi / 2, 0, 0); bpy.context.view_layer.update(); f = min(1, breite / max(.001, o.dimensions.x)); o.scale = (f,) * 3; o.location = (x, -.0024, z)
    schrift(text, .112 if len(text) < 9 else .098, .022 if eu else 0, .002, S_, .43 if eu else .48)
    if eu: schrift('D', .030, -.235, -.034, H_, .03)
def schild_platz(baum, W, L, H, vorhanden=None):      # flachste, vorderste Stelle in der Mitte der Front
    if vorhanden is not None: return Vector((0, vorhanden[1] - .012, vorhanden[2])), 0.
    best = None
    for z in np.arange(.16 * H, .56 * H, .02):
        t = [baum.ray_cast(Vector((x, -L, z + dz)), Vector((0, 1, 0))) for x in (-.26, -.13, 0, .13, .26) for dz in (-.065, -.03, .03, .065)]
        if any(q[0] is None for q in t): continue
        y = np.array([q[0].y for q in t]); n = np.mean([abs(q[1].y) for q in t]); note = (y.max() - y.min()) * 2.2 + (y.min() + L / 2) * 1.2 + (1 - n) * .25 + abs(z / H - .34) * .35
        if best is None or note < best[0]: best = (note, z, float(y.min()))
    return (Vector((0, best[2] - .014, best[1])), 0.) if best else (Vector((0, -L / 2 - .02, .34 * H)), 0.)
# ---------- Alles zusammen ----------
def ding_vorbereiten(datei, vorn=None, gross=None, farbe=None, schild=None, felgen=None, speichen=10, raeder='auto', art=None, ohne=r'floor|ground|studio|backdrop|cyclorama|boden|kulisse|shadow.?plane|secret', lampen='auto'):
    alt = laden(datei); S = szene(); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); T = []
    for o in alt:
        if o.type not in ('MESH', 'CURVE', 'FONT', 'SURFACE') or o.hide_render or ohne and re.search(ohne, o.name, re.I): continue
        try: d = D.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        except Exception: continue
        if not d or not len(d.polygons): continue
        d.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0: d.flip_normals()
        n = ding_neu(o.name, d); T.append(n)
    for o in alt: D.objects.remove(o, do_unlink=True)
    if not T: raise SystemExit('FEHLER ding("%s"): keine Flaechen gefunden' % datei)
    # jedes Netz braucht eigene Stoffe, sonst faerbt eine Aenderung zwei Autos
    def ausmass(): K = np.concatenate([ecken(o) for o in T]); return K, np.ptp(K, 0), (K.max(0) + K.min(0)) / 2
    def fort(o): T.remove(o); D.objects.remove(o, do_unlink=True)
    K, g, mi = ausmass()
    for o in list(T):      # Schattenplatte oder Studioboden: hauchduenn, unten, fast so gross wie alles
        v = ecken(o); q = np.ptp(v, 0)
        if len(T) > 1 and q[2] < .03 * g[2] and q[0] > .6 * g[0] and q[1] > .6 * g[1] and v[:, 2].mean() < mi[2] - .3 * g[2]: fort(o)
    for o in list(T): v = ecken(o); q = np.ptp(v, 0); len(T) > 8 and q[2] < .012 * g[2] and max(q[0], q[1]) > .06 * g.max() and v[:, 2].mean() < mi[2] - .45 * g[2] and re.search('plane|shadow', o.name, re.I) and fort(o)
    for o in list(T): len(T) > 1 and all(re.search('shadow|schatten', n, re.I) for n in namen(o)) and fort(o)      # gemalter Bodenschatten aus Spielen
    K, g, mi = ausmass(); ar = {o: float(flaechen(o)[1].sum()) for o in T}; gross_ = [o for o in T if ar[o] > .3 * sum(ar.values())]
    if gross_:      # Haube oder Tuer liegt unter dem Wagen: falsch zusammengesetztes Modell
        u, h_ = (lambda v: (v[:, 2].min(), np.ptp(v[:, 2])))(np.concatenate([ecken(o) for o in gross_])); lose = [o for o in T if o not in gross_ and re.search(r'hood|door|trunk|haube|tuer', o.name, re.I) and float(np.median(ecken(o)[:, 2])) < u + .30 * h_ - (0 if re.search('door|tuer', o.name, re.I) else 0) and ecken(o)[:, 2].min() < u - .08 * h_]
        if lose: melden('ACHTUNG, das Modell ist falsch zusammengesetzt: %s liegen unter dem Wagen und wurden weggelassen. Besser ein anderes Modell nehmen' % ', '.join(o.name for o in lose)); [fort(o) for o in lose]; K, g, mi = ausmass()
    lang = 0 if g[0] > g[1] else 1; worte = [(o, i, n) for o in T for i, n in enumerate(namen(o))]; form = 1.7 < g[lang] / g[1 - lang] < 3.3 and .16 < g[2] / g[lang] < .5 and any(re.search(GLAS + '|' + LACK + '|' + LAMPE, n + ' ' + o.name, re.I) for o, _, n in worte); fahr = art == 'fahrzeug' or art is None and max(g[0], g[1]) > 1.25 * min(g[0], g[1]) and (form or any(re.search(AUTO, o.name + ' ' + n, re.I) for o, _, n in worte))
    if vorn is None and fahr:      # Namen von Teilen und Stoffen verraten, wo vorn ist
        v, h = [], []
        for o in T:
            c, a, _, idx = flaechen(o); ns = namen(o)
            for i, n in enumerate(ns):
                w = idx == i
                if not w.any(): continue
                y = float((c[w, lang] * a[w]).sum() / max(1e-9, a[w].sum()) - mi[lang]) / g[lang]; ein = len(ns) > 1 and np.ptp(c[w, lang]) < .5 * g[lang]
                for wort, ganz in ((n, True), (o.name, len(ns) < 6 or bool(re.search(r'^(hood|trunk|bonnet)', o.name, re.I)))):
                    if ganz and re.search(HINTEN, wort, re.I): h.append(y)
                    elif ganz and re.search(VORN, wort, re.I): v.append(y)
        # Aussenspiegel: die breitesten Punkte oberhalb der Guertellinie, immer vor der Wagenmitte. Sicherer als Namen (ein Supra stand verkehrt herum)
        q = K - mi; b = q[(q[:, 2] > .02 * g[2]) & (q[:, 2] < .34 * g[2])]; sp = []
        for s in (-1, 1): w = b[b[:, 1 - lang] * s > 0]; m = np.abs(w[:, 1 - lang]).max() if len(w) else 0; sp.append(float(np.median(w[np.abs(w[:, 1 - lang]) > m - .03 * g[1 - lang]][:, lang])) / g[lang] if len(w) else 0.)
        spiegel = sp[0] if abs(sp[0] - sp[1]) < .05 and .015 < abs(sp[0]) < .30 else 0.; na = (np.mean(v) if v else 0) - (np.mean(h) if h else 0) if v or h else 0.; info_vorn = 'Spiegel %.2f, Namen %.2f' % (spiegel, na)
        if spiegel and (abs(na) < .25 or spiegel * na > 0): vorn = ('' if spiegel > 0 else '-') + 'xy'[lang]
        elif v or h: vorn = ('' if (np.mean(v) if v else 0) - (np.mean(h) if h else 0) > 0 else '-') + 'xy'[lang]
        else: vorn = '-' + 'xy'[lang]; melden('UNSICHER: Wo vorn ist, verraet das Modell nicht. Angenommen %s. Zeigt das Bild das Heck, dann ding(..., vorn="%s")' % (vorn, vorn[1:]))
    M = {'-y': Matrix(), 'y': Matrix.Rotation(math.pi, 4, 'Z'), 'x': Matrix.Rotation(-math.pi / 2, 4, 'Z'), '-x': Matrix.Rotation(math.pi / 2, 4, 'Z')}[vorn or '-y']; mass = 1.
    if fahr and (form or art == 'fahrzeug'): Lr = g[lang]; mass = 1. if 1.4 < Lr < 16 and gross is None else (gross or 4.5) / Lr
    elif gross: mass = gross / g[2]
    elif not .08 < g.max() < 25: mass = 1.7 / g[2]
    M = Matrix.Scale(mass, 4) @ M @ Matrix.Translation(-Vector(mi.tolist()))
    for o in T: o.data.transform(M)
    K = np.concatenate([ecken(o) for o in T]); W, L, H = np.ptp(K, 0); z0 = float(K[:, 2].min()); info = dict(art='fahrzeug' if fahr else 'ding', vorn=vorn); fahr and 'info_vorn' in dir() and info.update(woran=info_vorn); RAD = []; wagen = ding_neu('WAGEN')
    if fahr:
        # 1. vorhandene Reifen
        ganz = {}
        for muster in (REIFEN, r'wheel(?!.?arch|.?well)|felge|\brim'):
            P = [c[(idx == i)] for o in T for c, _, _, idx in [flaechen(o)] for i, n in enumerate(namen(o)) if re.search(muster, n, re.I) or re.search(muster, o.name, re.I) and not re.search(SATTEL + '|steer', o.name + n, re.I)]
            if not P: continue
            P = np.concatenate(P)
            for s in (-1, 1):
                for v_ in (True, False):
                    q = P[(np.sign(P[:, 0]) == s) & ((P[:, 1] < 0) == v_) & (np.abs(P[:, 0]) > .28 * W) & (P[:, 2] < z0 + .62 * H)]
                    if len(q) < 40: continue
                    lo, hi = np.percentile(q, .5, 0), np.percentile(q, 99.5, 0); R = (hi[2] - lo[2]) / 2
                    if .035 * L < R < .22 * L and abs((hi[1] - lo[1]) / 2 / R - 1) < .14 and .03 * W < hi[0] - lo[0] < .40 * W: ganz.setdefault((s, v_), (float((lo[1] + hi[1]) / 2), float((lo[2] + hi[2]) / 2), float(R), float(lo[0]), float(hi[0])))
            if len(ganz) == 4: break
        neu_ = raeder == 'neu' or len(ganz) < 4; baum = baum_aus(T)
        if neu_ and raeder != 'neu' and art != 'fahrzeug' and not form and not kaesten_suchen(baum, W, L, z0, H):      # Katapult, Kinderwagen, Spielzeug: ohne erkennbare Radkaesten keine Autoreifen
            fahr = False; info.update(art='ding'); melden('Als Ding ohne drehbare Raeder behandelt. Ist es ein Fahrzeug: ding(..., art="fahrzeug")')
    if fahr:
        if not neu_:
            breite = float(np.median([q[4] - q[3] for q in ganz.values()])); R_ = float(np.median([q[2] for q in ganz.values()]))
            if raeder == 'auto' and form and breite < .40 * R_: neu_ = True; melden('Reifen im Modell sind viel zu schmal (%.0f cm), neue eingesetzt' % (breite * 100))
        def ausschneiden(orte, alles):      # Radteile aus der Karosserie loesen
            for (s, v_), (y, z, R, x0, x1) in orte.items():
                e = ding_neu('RAD_%d' % len(RAD)); bpy.context.view_layer.update(); e.location = ((x0 + x1) / 2, y, z); teile = []
                for o in list(T):
                    v = ecken(o)
                    if not len(v): continue
                    r = np.hypot(v[:, 1] - y, v[:, 2] - z); drin = (r < R * 1.03) & (v[:, 0] > x0 - .07) & (v[:, 0] < x1 + .05)
                    if not drin.any(): continue
                    f = np.array([all(drin[j] for j in p.vertices) for p in o.data.polygons]); idx = flaechen(o)[3]; ns = namen(o); gut = np.array([bool(re.search(REIFEN + '|' + FELGE, n, re.I)) and not re.search(SATTEL, n, re.I) for n in ns])
                    maske = f if (f.all() or not form and re.search('wheel', o.name, re.I)) and not re.search(SATTEL, o.name + ' '.join(ns), re.I) else f & (gut[idx] | (bool(re.search(REIFEN + '|' + FELGE, o.name, re.I)) and not re.search(SATTEL, o.name, re.I)))
                    if not maske.any(): continue
                    n = abtrennen(o, maske, 'Radteil'); teile.append(n)
                    if n is o: T.remove(o)
                for n in teile:
                    if alles: D.objects.remove(n, do_unlink=True)
                    else: n.data.transform(Matrix.Translation(-e.location)); n.parent = e
                yield (s, v_), e, (y, z, R, x0, x1)
        if not neu_:
            for (s, v_), e, (y, z, R, x0, x1) in ausschneiden(ganz, False):
                P = np.concatenate([ecken(o)[np.unique([j for p, ok in zip(o.data.polygons, [re.search(REIFEN, namen(o)[min(p.material_index, len(namen(o)) - 1)] + o.name, re.I) for p in o.data.polygons]) if ok for j in p.vertices]).astype(int)] for o in e.children] or [np.zeros((1, 3))]); a = Vector((1, 0, 0))
                if len(P) > 60:
                    w, vek = np.linalg.eigh(np.cov((P - P.mean(0)).T)); a = Vector((vek[:, 0] * np.sign(vek[0, 0])).tolist())      # die echte Achse: ein M5 stand 1,15 Grad schief, das Rad eierte
                    if a.x < .97: a = Vector((1, 0, 0))
                RAD.append(dict(o=e, achse=a, R=R, vorn=v_, s=s))
            info['raeder'] = 'aus dem Modell'
        else:
            orte = dict(ganz) if len(ganz) == 4 else {}
            if orte: [None for _ in ausschneiden(orte, True)]; [D.objects.remove(o) for o in list(D.objects) if o.name.startswith('RAD_') and not o.children]; R_ = float(np.median([q[2] for q in orte.values()])); bod = float(np.median([q[1] - q[2] for q in orte.values()]))
            else:
                k = kaesten_suchen(baum, W, L, z0, H); vo, hi = [k[q] for q in k if q[1]], [k[q] for q in k if not q[1]]
                if vo and hi: yv, yh = float(np.mean([q[1] for q in vo])), float(np.mean([q[1] for q in hi])); br = float(np.median([q[0] for q in vo + hi])); ob = float(np.median([q[2] for q in vo + hi])); R_ = min(.40, max(.27, br / 2 * .92)); info['raeder'] = 'neu, in die Radkaesten gesetzt'
                else: yv, yh, R_, ob = -.30 * L, .30 * L, .0745 * L, None; info['raeder'] = 'neu, Radkaesten nicht gefunden, uebliche Stellen'; melden('UNSICHER: keine Radkaesten gefunden, Raeder an ueblichen Stellen')
                bod = z0 + (ob - 2 * R_ * 1.03 if ob else -.12); bod = min(bod, z0 - .06) if ob else bod
                orte = {(s, v_): (yv if v_ else yh, bod + R_, R_, 0, 0) for s in (-1, 1) for v_ in (True, False)}
            farb = [n for o in T for n in namen(o) if re.search(LACK, n, re.I)]
            for o in list(T) if not ganz else []:
                c, _, _, idx = flaechen(o); ns = namen(o); weg = np.zeros(len(c), bool); kein = np.array([bool(re.search(LACK + '|' + GLAS + '|' + LAMPE, n, re.I)) for n in ns])
                for (s, v_), (y, z, R, *_r) in orte.items(): weg |= (np.hypot(c[:, 1] - y, c[:, 2] - z) < R_ * .93) & (c[:, 0] * s > W / 2 - R_ * .95) & ~kein[idx]
                if farb and weg.any() and not weg.all(): abtrennen(o, weg, 'weg'); [D.objects.remove(q, do_unlink=True) for q in list(D.objects) if q.name.startswith('weg')]
            fe = stoff_neu('Felge', hexe(felgen or '#8d9096'), 1, .28, .3); B = max(.095, R_ * .33)
            for (s, v_), (y, z, R, *_r) in orte.items():
                aussen = [abs(t[0].x) for q in (-.9, .9) for t in [baum.ray_cast(Vector((s * W, y + q * R_ * 1.18, bod + R_ * 1.25)), Vector((-s, 0, 0)))] if t[0]]; x = (float(np.median(aussen)) if aussen else W / 2) - .025 - B; e = ding_neu('RAD_%d' % len(RAD)); e.location = (s * x, y, bod + R_); rad_bauen(e, R_, B, s, fe, speichen); RAD.append(dict(o=e, achse=Vector((1, 0, 0)), R=R_, vorn=v_, s=s))
                kh = dreh('Radhaus', [(R_ * 1.16, -s * B * 1.3), (0, -s * B * 1.3)], D.materials.get('Radhaus') or stoff_neu('Radhaus', (.004, .004, .004), 0, .9), wagen); kh.location = e.location + Vector((0, 0, .03))
            info.setdefault('raeder', 'neu')
        boden = float(np.median([q['o'].location.z - q['R'] for q in RAD]))
    else: boden = z0
    for o in T: o.data.transform(Matrix.Translation((0, 0, -boden))); o.parent = wagen
    for q in RAD: q['o'].location.z -= boden
    for o in wagen.children:
        if o.name.startswith('Radhaus'): o.location.z -= boden
    K = np.concatenate([ecken(o) for o in T]) if T else K; W, L, H = np.ptp(K, 0); H = float(K[:, 2].max()); info['raeder_zahl'] = len(RAD)
    # ---------- Stoffe: Lack, Glas ----------
    fl = {}
    for o in T:
        c, a, _, idx = flaechen(o)
        for i, m in enumerate(o.data.materials):
            if m: fl[m] = fl.get(m, 0) + float(a[idx == i].sum())
    if fahr and fl:
        weiss = [m for m in fl if (lambda p: p and not p.inputs['Base Color'].is_linked and min(p.inputs['Base Color'].default_value[:3]) > .7)(shader(m))]
        if len(weiss) > .6 * len(fl):      # Export ohne Farben: nach dem Namen faerben, sonst ist das ganze Auto weiss
            for m in weiss:
                for wort, f in ((r'tire|tyre|rubber|gummi|trim|plastic|black|grill|underbody|under|interior|engine|cabin|carbon|seat|leather|carpet|mottled|dash|alcantara', dict(farbe=(.016, .016, .018), rau=.55, metall=0.)), (r'chrome|mirror|exhaust|steel|alum|silver|metal|disc', dict(farbe=(.62, .63, .65), rau=.2, metall=1.)), (r'orange|amber', dict(farbe=(.8, .25, .02), rau=.2)), (r'red|tail|brake|rojo|stop', dict(farbe=(.45, .01, .01), rau=.2)), (LAMPE, dict(farbe=(.55, .57, .6), rau=.15, metall=.6))):
                    if re.search(wort, m.name, re.I): setze(m, **f); break
            info['farben'] = 'keine im Modell, nach Namen gesetzt'; farbe = farbe if farbe is not None else '#2b4a6b'
        glas = [m for m in fl if re.search(GLAS, re.sub(r'(?i)gloss', '', m.name), re.I) and not re.search(r'light|lamp|red|orange|amber|tail|signal|plate', m.name, re.I)]
        for m in glas:
            p = shader(m)
            if p and not p.inputs['Alpha'].is_linked: setze(m, farbe=(.012, .014, .016), metall=0., rau=.03, alpha=.62 if len(T) > 60 else .93, durch=0., lack=0.)
        kand = [m for m in fl if m not in glas and not re.search(LAMPE + '|' + REIFEN + '|carbon|chrome|black|interior|trim|plastic|engine|grill', m.name, re.I)]; lack = [m for m in kand if re.search(LACK, m.name, re.I)] or sorted(kand, key=lambda m: -fl[m])[:1]
        if lack:
            haupt = max(lack, key=lambda m: fl[m]); p = shader(haupt); lack = [m for m in lack if m is haupt or farbe is not None and re.search(LACK, m.name, re.I) and fl[m] > .12 * fl[haupt]]
            for m in lack:
                q = shader(m)
                if not q: continue
                if farbe is not None: setze(m, farbe=hexe(farbe))
                setze(m, lack=1.); q.inputs['Coat Roughness'].default_value = .03
                if not q.inputs['Roughness'].is_linked: q.inputs['Roughness'].default_value = min(.42, max(.26, q.inputs['Roughness'].default_value))
                if not q.inputs['Metallic'].is_linked and not q.inputs['Base Color'].is_linked: q.inputs['Metallic'].default_value = max(.35, min(.75, q.inputs['Metallic'].default_value))
            info['lack'] = haupt.name
    # ---------- Lampen ----------
    LA = {}; led = []
    if fahr:
        baum = baum_aus(T); LA, led = lampen_suchen(T, W, L, H)
        if isinstance(lampen, (list, tuple)): x, z, b, h = lampen; LA = {s: dict(x=(x - b / 2, x + b / 2), z=(z - h / 2, z + h / 2), y=-L / 2 + .1) for s in (-1, 1)}
        if not LA and lampen != 'keine': LA, led = lampen_suchen(T, W, L, H, GLAS, KEINE_LAMPE + '|screen')      # dunkles Glas ganz vorn auf Scheinwerferhoehe
        if not LA and lampen != 'keine': LA = lampen_raten(baum, W, L, H); LA and melden('UNSICHER: Kein Stoff heisst nach Scheinwerfer, Lampen an die uebliche Stelle gelegt. Falsch? ding(..., lampen=(x, z, breite, hoehe)) in Metern: x von der Mitte, z vom Boden')
    LS = [] if not LA else list({m: m in led for o in T for m in o.data.materials if m and (m in led or re.search(LAMPE + '|' + GLAS, m.name, re.I) and not re.search(KEINE_LAMPE, m.name, re.I))}.items())
    if LA and (LA[1].get('geraten') or isinstance(lampen, (list, tuple))):      # eigene Lampenflaeche, auf die Karosserie gelegt
        m = stoff_neu('Lampe', (.05, .052, .055), .3, .12, .5); LS = [(m, False)]
        for s in (-1, 1):
            b = LA[s]; v = [[baum.ray_cast(Vector((s * (b['x'][0] + (b['x'][1] - b['x'][0]) * i / 24), -L, b['z'][0] + (b['z'][1] - b['z'][0]) * j / 10)), Vector((0, 1, 0))) for i in range(25)] for j in range(11)]; P_ = [tuple(q[0] + q[1] * .004) if q[0] else None for z_ in v for q in z_]
            if None not in P_: T.append(netz_neu('Lampe', P_, [(j * 25 + i, j * 25 + i + 1, (j + 1) * 25 + i + 1, (j + 1) * 25 + i)[::s] for j in range(10) for i in range(24)], m, eltern=wagen))
    RL = [] if not fahr else [m for m in fl if re.search(r'(tail|rear|back|brake).{0,3}(li?g?ht|lamp|led|glass)|light.{0,3}red|red.{0,3}light|led.{0,2}rojo', m.name, re.I) and not re.search('go.?back|reverse|chrome|plastic', m.name, re.I)]
    info['lampen'] = {('rechts' if s > 0 else 'links'): [round(float(q), 2) for q in (*b['x'], *b['z'])] for s, b in LA.items()}
    # ---------- Kennzeichen: ein vorhandenes vorn verschwindet, das neue kommt an seine Stelle ----------
    if schild and fahr:
        platz = None
        for o in list(T):
            c, a, _, idx = flaechen(o)
            for i, n in enumerate(namen(o)):
                if re.search(r'plate(?!.*(red|glass|chrome))|kennzeichen', n, re.I):
                    w = (idx == i) & (c[:, 1] < -.36 * L) & (np.abs(c[:, 0]) < .4)
                    if w.sum() and .2 < np.ptp(c[w, 0]) + .1 < .75 and np.ptp(c[w, 2]) < .2: platz = (0, float(c[w, 1].min()), float(c[w, 2].mean()))
        ort, ne = schild_platz(baum, W, L, H, platz); kennzeichen(str(schild), wagen, ort, ne); info['schild'] = [round(q, 2) for q in ort]
    P = K[np.unique(np.concatenate([np.argsort(K @ np.array(r))[-3:] for r in [(math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)) for a in np.arange(0, 6.28, .26) for b in (-1.4, -.9, -.4, 0, .4, .9, 1.4)]]))]
    for q in RAD: c = q['o'].location; P = np.concatenate([P, [(c.x + q['s'] * .1, c.y + q['R'] * math.cos(a), c.z + q['R'] * math.sin(a)) for a in np.arange(0, 6.28, .5)]])
    melden(os.path.basename(datei), info, 'Laenge %.2f Breite %.2f Hoehe %.2f m' % (L, W, H))
    return dict(wagen=wagen, raeder=RAD, teile=T, W=float(W), L=float(L), H=float(max(H, P[:, 2].max())), punkte=P, lampen=LA, stoffe=LS, hinten=RL, fahrzeug=fahr, info=info)
