# Realistischer Film mit Blender (Cycles): Foto-Himmel, Foto-Oberflaechen, Nebel, echtes Licht. Das Modell schreibt nur eine kurze film.py mit film(), ding(), welt(), text(). Alles andere steht hier.
# Aufruf (macht das Werkzeug FilmRender): blender -b --factory-startup -P echtfilm.py -- film.py --aus ORDNER [--welten 1,3] [--bilder alle|0.3,0.7] [--klein .5] [--spp 44] [--nur-pruefen] [--material ORDNER] [--stopp DATEI]
# x = rechts, y = nach hinten (weg vom Zuschauer), z = oben, Meter. Das Hauptding schaut nach -y und faehrt nach -y. Laeuft mit Blender 4.2 bis 5.3.
import bpy, math, sys, os, json, random, time, re, traceback, numpy as np
from mathutils import Vector, Matrix, noise as rausch
HIER = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True; HIER in sys.path or sys.path.insert(0, HIER)
import echtding as ED
for q_ in (sys.stdout, sys.stderr):
    try: q_.reconfigure(encoding='utf-8', errors='replace')      # Umlaute in Dateinamen und Schildern
    except Exception: pass
D = bpy.data; C = bpy.context
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; opt = lambda n, s=None: A[A.index(n) + 1] if n in A else s
FILM = dict(breite=1080, hoehe=1080, dauer=10., fps=30, schlag=(0., .5), musik='', einblenden=0., ausblenden=0., korn=1., material=[]); WELTEN = []; TEXTE = []; MAT = [p for p in (opt('--material') or '').split(';') if p]; QUELLE = os.path.abspath(A[0]) if A else ''; PROJEKT = os.path.dirname(QUELLE)
class Halt(SystemExit): pass
def fehler(t): raise Halt('FEHLER ' + t)
# ---------- Was film.py benutzt ----------
def film(**w):
    fremd = [k for k in w if k not in FILM]; fremd and fehler('film(): %s gibt es nicht. Erlaubt: %s' % (', '.join(fremd), ', '.join(FILM))); FILM.update(w); FILM['breite'], FILM['hoehe'] = int(FILM['breite']) // 2 * 2, int(FILM['hoehe']) // 2 * 2
class Ding:      # wird erst geladen, wenn seine Szene gebaut wird
    ERLAUBT = ('vorn', 'gross', 'farbe', 'schild', 'felgen', 'speichen', 'raeder', 'art', 'ohne', 'lampen')
    def __init__(s, datei, **w):
        fremd = [k for k in w if k not in s.ERLAUBT]; fremd and fehler('ding(): %s gibt es nicht. Erlaubt: %s' % (', '.join(fremd), ', '.join(s.ERLAUBT))); farbe_pruefen(w.get('farbe'), 'ding(): farbe'); farbe_pruefen(w.get('felgen'), 'ding(): felgen'); s.datei = datei if os.path.isabs(datei) else os.path.join(PROJEKT, datei); s.w = w
        os.path.exists(s.datei) or fehler('ding("%s"): Die Datei gibt es nicht. Im Ordner liegen: %s' % (datei, ', '.join(f for f in os.listdir(PROJEKT) if re.search(r'\.(blend|glb|gltf|fbx|obj|stl)$', f, re.I)) or 'keine 3D-Modelle'))
    def bauen(s): return ED.ding_vorbereiten(s.datei, **s.w)
def ding(datei, **w): return Ding(datei, **w)
FARBREGLER = ('fels', 'wandFarbe', 'bodenFarbe', 'streifen', 'licht', 'spinde', 'glut', 'neon')      # True = Standardfarbe, False = ohne
def farbe_pruefen(f, wo):
    for x in (f if isinstance(f, (list, tuple)) and f and isinstance(f[0], str) else [f]):
        if x is not None and not (isinstance(x, str) and re.fullmatch(r'#?[0-9a-fA-F]{6}', x) or isinstance(x, (int, list, tuple))): fehler('%s="%s" ist keine Farbe. Schreib sie als "#rrggbb"' % (wo, x))
WREGLER = dict(ding=None, ort='strasse', ansicht='vorn', kasten=(.15, .25, .85, .95), zeit='gold', wetter='klar', licht=None, stimmung=None, wippen=None, augen=None, lampen=None, fahrt='still', weit=.12, tempo=None, vorne=1., helligkeit=0., farbtreue=.32, blitz=0., nah=None, dazu=None)
def welt(von, bis, ding=None, **w):
    fremd = [k for k in w if k not in WREGLER and k not in ('optionen',)]; o = w.pop('optionen', {}) if not isinstance(w.get('optionen'), str) else {}; o = dict(o)
    for k in fremd: o[k] = w.pop(k)      # alles Unbekannte sind Regler des Ortes, der Ort prueft sie
    q = dict(WREGLER); q.update({k: v for k, v in w.items() if k in WREGLER}); q.update(von=float(von), bis=float(bis), ding=ding, optionen=o, zeile=sys._getframe(1).f_lineno); wo = 'Zeile %d, welt(%s, %s): ' % (q['zeile'], von, bis)
    q['bis'] > q['von'] or fehler(wo + 'bis muss groesser sein als von'); q['ort'] in ORTE or fehler(wo + 'ort="%s" gibt es nicht. Erlaubt: %s' % (q['ort'], ', '.join(ORTE))); q['zeit'] in ZEIT or fehler(wo + 'zeit="%s" gibt es nicht. Erlaubt: %s' % (q['zeit'], ', '.join(ZEIT))); q['wetter'] in WETTER or fehler(wo + 'wetter="%s" gibt es nicht. Erlaubt: %s' % (q['wetter'], ', '.join(WETTER)))
    erl = ORTE[q['ort']][1]; [o.__setitem__(k, erl[k] if v is True else None) for k, v in list(o.items()) if k in FARBREGLER and k in erl and isinstance(v, bool)]; [farbe_pruefen(v, wo + k) for k, v in o.items() if k in FARBREGLER]; farbe_pruefen(None if q['lampen'] == 'aus' else q['lampen'], wo + 'lampen'); falsch = [k for k in o if k not in erl]; falsch and fehler(wo + 'ort "%s" kennt %s nicht. Regler: %s' % (q['ort'], ', '.join(falsch), ', '.join('%s=%r' % x for x in erl.items()) or 'keine')); winkel(q['ansicht'], wo); augen_lesen(q['augen'], wo); WELTEN.append(q); q['nr'] = len(WELTEN)
def text(t, kasten=(.02, .02, .6, .07), ab=0., bis=None, farbe='#ffffff', art='normal'): TEXTE.append(dict(t=t if isinstance(t, (list, tuple)) else [[t, farbe]], kasten=list(kasten), ab=ab, bis=bis, art=art, zeile=sys._getframe(1).f_lineno))
ANSICHT = {'vorn': 0, 'schraeg vorn': 32, 'seite': 90, 'schraeg hinten': 148, 'hinten': 180}
def winkel(a, wo=''):
    if isinstance(a, (int, float)): return float(a)
    t = str(a).lower().strip(); minus = 'links' in t or t.startswith('-'); k = re.sub(r'links|rechts|^-', '', t).strip(); k in ANSICHT or fehler(wo + 'ansicht="%s" gibt es nicht. Erlaubt: %s, mit "links" davor fuer die andere Seite, oder Grad' % (a, ', '.join(ANSICHT))); return -ANSICHT[k] if minus else ANSICHT[k]
# Augen-Worte -> Lampe: (offen, schraeg, Blick -1..1, eine Seite zu)
MIENEN = dict(offen=(1, 0, 0, 0), gross=(1.2, 0, 0, 0), halb=(.52, 0, 0, 0), schmal=(.32, 0, 0, 0), muede=(.42, -.3, 0, 0), zu=(0, 0, 0, 0), wuetend=(.80, .62, 0, 0), boese=(.66, .75, 0, 0), traurig=(.85, -.6, 0, 0), froh=(1.1, 0, 0, 0), links=(1, 0, -1, 0), rechts=(1, 0, 1, 0), oben=(1, 0, 0, 0), unten=(.8, 0, 0, 0), pupille=(1, 0, 0, 0), zwinkern=(1, 0, 0, 1))
def augen_lesen(a, wo=''):
    l = a if isinstance(a, (list, tuple)) else [[0, a or 'offen']]; aus = []
    for z, m in l:
        w = [x for x in re.split(r'[\s+,]+', str(m).lower()) if x]; f = [x for x in w if x not in MIENEN]; f and fehler(wo + 'augen "%s" gibt es nicht. Erlaubt: %s' % (f[0], ', '.join(MIENEN))); q = [MIENEN[x] for x in w] or [MIENEN['offen']]
        aus.append((float(z), (min(x[0] for x in q) if len(q) > 1 else q[0][0], sum(x[1] for x in q), max(-1, min(1, sum(x[2] for x in q))), max(x[3] for x in q)), 'wuetend' in w or 'boese' in w))
    return aus
def augen_wert(l, t, s):      # s = Seite im Bild: -1 links. Uebergang 0,07 s wie ein Lid
    i = max([0] + [k for k, x in enumerate(l) if x[0] <= t]); a = l[i][1]; b = l[i - 1][1] if i else a; u = min(1, max(0, (t - l[i][0]) / .07)) if i else 1; q = [x + (y - x) * u for x, y in zip(b, a)]; auf = q[0] * (1 - q[3] if s < 0 else 1); z = float(l[i][2]) if l[i][1][0] > .02 else float(l[i - 1][2]) if i else 0.; return (0 if auf < .02 else .25 + .75 * min(1, auf), q[2], min(1, auf) if auf > .02 else 0, q[1], z)
# ---------- Hilfen ----------
def S(): return C.scene
def neu(n, d=None): o = D.objects.new(n, d); S().collection.objects.link(o); return o
def netz(n, v, f, m=None, glatt=None, uv=None):
    d = D.meshes.new(n); d.from_pydata(v, [], f); d.validate()
    if uv: l = d.uv_layers.new(); [setattr(l.data[i], 'uv', uv[d.loops[i].vertex_index]) for i in range(len(d.loops))]
    if glatt: d.shade_smooth(); d.set_sharp_from_angle(angle=math.radians(glatt))
    if m: d.materials.append(m)
    return neu(n, d)
def kasten(n, x0, x1, y0, y1, z0, z1, m, fase=0):
    o = netz(n, [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m)
    if fase: b = o.modifiers.new('f', 'BEVEL'); b.width = fase; b.segments = 2
    return o
def rohr(n, a, b, r, m, seg=20):
    a, b = Vector(a), Vector(b); z = (b - a).normalized(); x = z.orthogonal().normalized(); y = z.cross(x); v = [tuple(p + (x * math.cos(w) + y * math.sin(w)) * r) for p in (a, b) for w in [2 * math.pi * k / seg for k in range(seg)]]
    return netz(n, v, [(k, (k + 1) % seg, seg + (k + 1) % seg, seg + k) for k in range(seg)] + [tuple(reversed(range(seg))), tuple(range(seg, 2 * seg))], m, 50)
class N(ED.Kn):
    def an(s, a, b): s.t.links.new(b, s.p.inputs[a])
def stoff(n, farbe=(.5, .5, .5), rau=.5, metall=0, lack=0, leucht=0, lf=None):
    m = D.materials.new(n); ED.setze(m, farbe=ED.hexe(farbe), rau=rau, metall=metall, lack=lack)
    if leucht: p = ED.shader(m); p.inputs['Emission Color'].default_value = (*ED.hexe(lf or farbe), 1); p.inputs['Emission Strength'].default_value = leucht
    return m
FEHLT = set(); FEHLT_WELT = set()
def material_da(n): return any(os.path.isdir(d) and any(f == n or f.startswith(n + '_') and not f.endswith('.txt') for f in os.listdir(d)) for d in [os.path.join(PROJEKT, 'material')] + MAT)
def material_datei(n, *endungen):
    for d in [os.path.join(PROJEKT, 'material')] + MAT:
        for e in endungen:
            p = os.path.join(d, n + e)
            if os.path.exists(p): return p
    FEHLT.add(n); FEHLT_WELT.add(n)
# Foto-Oberflaeche aus Poly Haven (gross = Meter je Kachel, wand = nach Flaechenrichtung). Fehlt die Datei, wird sie aus Rauschen gerechnet: ersatz = (dunkel, hell, Feinheit)
def foto(n, gross=2., ton=None, kraft=1., rau=None, hell=1., satt=1., wand=False, ersatz=((.10, .09, .08), (.30, .28, .25), 6.)):
    m = D.materials.new(n); k = N(m); co = k('NewGeometry'); pos = co.outputs['Position']; b = [material_datei(n, e + '.jpg', e + '.png') for e in ('_diff', '_nor', '_rough')]
    if b[0]:
        mp = k('Mapping', {'Vector': pos, 'Scale': (1 / gross,) * 3})
        def bild(p, farbig): i = D.images.load(p, check_existing=True); i.colorspace_settings.name = 'sRGB' if farbig else 'Non-Color'; return k('TexImage', {'Vector': mp.outputs[0]}, image=i, **({'projection': 'BOX', 'projection_blend': .15} if wand else {}))
        d = bild(b[0], True); f = d.outputs[0]; hoehe = d.outputs[0]
    else:
        n1 = k('TexNoise', {'Vector': pos, 'Scale': ersatz[2] / gross, 'Detail': 9., 'Roughness': .62}); r = k('ValToRGB', {'Fac': n1.outputs[0]}); r.color_ramp.elements[0].position = .34; r.color_ramp.elements[0].color = (*ersatz[0], 1); r.color_ramp.elements[1].position = .66; r.color_ramp.elements[1].color = (*ersatz[1], 1); f = r.outputs[0]; hoehe = n1.outputs[0]
    f = k('HueSaturation', {'Saturation': satt, 'Value': hell, 'Color': f}).outputs[0]; gr = k('TexNoise', {'Vector': pos, 'Scale': .35, 'Detail': 5.}); mr = k('MapRange', {'Value': gr.outputs[0], 'From Min': .3, 'From Max': .7, 'To Min': .72, 'To Max': 1.15}); f = k('MixRGB', {'Fac': 1., 'Color1': f, 'Color2': mr.outputs[0]}, blend_type='MULTIPLY').outputs[0]
    if ton: f = k('MixRGB', {'Fac': ton[3] if len(ton) > 3 else .6, 'Color1': f, 'Color2': (*ton[:3], 1)}, blend_type='MULTIPLY').outputs[0]
    k.an('Base Color', f)
    if b[2]: q = bild(b[2], False).outputs[0]
    else: q = k('MapRange', {'Value': hoehe, 'To Min': .55, 'To Max': .95}).outputs[0]
    if rau: q = k('MapRange', {'Value': q, 'To Min': rau[0], 'To Max': rau[1]}).outputs[0]
    k.an('Roughness', q); nm = k('NormalMap', {'Color': bild(b[1], False).outputs[0], 'Strength': kraft}) if b[1] and not wand else k('Bump', {'Height': hoehe, 'Strength': .5 * kraft, 'Distance': .02}); k.an('Normal', nm.outputs[0]); return m
def boden(m, z=0, x=60, y0=-60, y1=140, huegel=0, frei=2.4, wo=0):
    frei = max(frei, KAM); y0 = min(y0, Y0 - 30) if x > 20 else y0
    nx, ny = 60, 100; v = []; f = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            X = -x + 2 * x * i / nx; X = math.copysign(abs(X / x) ** 1.7 * x, X); Y = y0 + (y1 - y0) * j / ny; h = huegel * max(0, min(1, (abs(X) - frei) / 5)) * (rausch.noise((X * .09, Y * .09, 3)) + .35 * rausch.noise((X * .4, Y * .4, 7))); v.append((X, Y, z + h))
    return netz('Boden', v, [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)], m, 60)
def licht(art, ort, watt, farbe=(1, 1, 1), gross=1., ziel=None, eltern=None, **w):
    d = D.lights.new('L', art); d.energy = watt; d.color = ED.hexe(farbe)
    if art == 'AREA': d.shape = 'RECTANGLE'; d.size, d.size_y = gross if isinstance(gross, tuple) else (gross, gross)
    elif art == 'SUN': d.angle = math.radians(gross)
    else: d.shadow_soft_size = gross
    [setattr(d, a, b) for a, b in w.items()]; o = neu('L', d); o.location = ort; o.visible_camera = False
    if ziel is not None: o.rotation_euler = (Vector(ziel) - Vector(ort)).to_track_quat('-Z', 'Y').to_euler()
    if eltern: o.parent = eltern
    return o
def kopie(o, ort, dreh=0, gross=1, kipp=(0, 0)): k = neu('K', o.data if hasattr(o, 'data') else o); k.location = ort; k.rotation_euler = (kipp[0], kipp[1], dreh); k.scale = (gross,) * 3 if not isinstance(gross, tuple) else gross; return k
def halme(n, m, hoch=.22, feld=3.):
    v = []; f = []
    for _ in range(n):
        x, y = random.uniform(-feld / 2, feld / 2), random.uniform(-feld / 2, feld / 2); h = hoch * random.uniform(.45, 1.3); a = random.uniform(0, 6.3); b = random.uniform(.003, .006); bx, by = math.cos(a) * b, math.sin(a) * b; nx, ny = random.gauss(0, .35) * h, random.gauss(0, .35) * h; i = len(v); v += [(x - bx, y - by, 0), (x + bx, y + by, 0), (x + bx * .8 + nx * .35, y + by * .8 + ny * .35, h * .55), (x - bx * .8 + nx * .35, y - by * .8 + ny * .35, h * .55), (x + nx, y + ny, h)]; f += [(i, i + 1, i + 2, i + 3), (i + 3, i + 2, i + 4)]
    d = D.meshes.new('Halme'); d.from_pydata(v, [], f); d.materials.append(m); d.shade_smooth(); return d
def halm_stoff(a, b): m = stoff('Halm', a, .55); k = N(m); g = k('ObjectInfo'); r = k('ValToRGB', {'Fac': g.outputs['Random']}); r.color_ramp.elements[0].color = (*a, 1); r.color_ramp.elements[1].color = (*b, 1); k.an('Base Color', r.outputs[0]); return m
def wiese(d, frei, x=15, feld=3., dicht=1.):
    y = Y0
    while y < 46:
        for s in (-1, 1):
            X = frei + feld / 2
            while X < x:
                if random.random() < dicht: o = neu('Wiese', d); o.location = (s * X, y, 0); o.rotation_euler = (0, 0, random.choice((0, 1, 2, 3)) * math.pi / 2); o.scale = (1, 1, random.uniform(.8, 1.25))
                X += feld
        y += feld
def kugel_netz(n, m, fein=1):
    import bmesh; b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=fein, radius=1); d = D.meshes.new(n); b.to_mesh(d); b.free(); d.materials.append(m); d.shade_smooth(); return d
def fels_netz(m, fein=5, zack=.45, saat=0):
    d = kugel_netz('Fels', m, fein); v = ED.ecken(type('x', (), {'data': d})); aus = []
    for p in v:
        p = Vector(p.tolist()); q = p * 1.1 + Vector((saat * 7.3,) * 3); h = 0; a = 1
        for _ in range(5): h += a * (1 - abs(rausch.noise(q)) * 2); q *= 2.1; a *= .5
        aus += list(p * (1 + zack * (h - .9) * .55))
    d.vertices.foreach_set('co', aus); d.update(); return d
def stamm_netz(m, h=13, r=.17, saat=0):
    v = []; f = []; s, k = 26, 44; b = .13 if h > 10 else .3
    for i in range(k + 1):
        z = h * i / k; R = r * (1 - .55 * z / h) * (1 + .9 * math.exp(-z * 3.2)); cx, cy = b * rausch.noise((saat, z * .16, 0)) * z / 4, b * rausch.noise((saat, z * .16, 9)) * z / 4
        for j in range(s): a = 2 * math.pi * j / s; q = 1 + .13 * rausch.noise((math.cos(a) * 2, math.sin(a) * 2, z * .8 + saat)) + .25 * math.exp(-z * 3) * math.sin(a * 5 + saat); v.append((cx + R * q * math.cos(a), cy + R * q * math.sin(a), z - .05))
    d = D.meshes.new('Stamm'); d.from_pydata(v, [], [(i * s + j, i * s + (j + 1) % s, (i + 1) * s + (j + 1) % s, (i + 1) * s + j) for i in range(k) for j in range(s)]); d.shade_smooth(); d.materials.append(m); return d
def tanne_netz(saat=0, schnee=0):      # Nadelbaum, 1 m hoch: Zweigkraenze aus vielen Nadeln. Ersatz fuer das Foto-Modell und Grundlage fuer Schnee
    R = random.Random(saat); v = []; f = []; mi = []
    def drei(a, b, c, m): i = len(v); v.extend((a, b, c)); f.append((i, i + 1, i + 2)); mi.append(m)
    for z in np.linspace(.10, .97, 26):
        n = int(5 + 7 * (1 - z)); L = .30 * (1 - z) ** .85 + .015
        for k in range(n):
            a = 2 * math.pi * (k + R.random() * .7) / n; l = L * R.uniform(.75, 1.15); e = Vector((math.cos(a) * l, math.sin(a) * l, z - l * .28)); s = Vector((0, 0, z)); q = Vector((-math.sin(a), math.cos(a), 0))
            for t in np.linspace(.12, 1, max(4, int(l * 62))):
                p = s.lerp(e, float(t)); w = .040 * (1.15 - t * .7) * (1 + .3 * R.random())
                for sg in (-1, 1): d_ = (q * sg + (e - s).normalized() * .75 + Vector((0, 0, R.uniform(-.25, .25)))).normalized() * w; drei(p + Vector((0, 0, .0035)), p - Vector((0, 0, .0035)), p + d_, 1 if schnee and R.random() < schnee else 0)
    d = D.meshes.new('Tanne'); d.from_pydata([tuple(p) for p in v], [], f); d.materials.append(halm_stoff((.018, .045, .018), (.040, .085, .030))); d.materials.append(stoff('Schneenadel', (.82, .86, .92), .8)); d.polygons.foreach_set('material_index', mi); d.update()
    st = stamm_netz(stoff('Rinde', (.05, .035, .025), .9), 1., .014, saat); o = neu('t', d); u = neu('s', st); [x.select_set(False) for x in D.objects]; o.select_set(True); u.select_set(True); C.view_layer.objects.active = o; bpy.ops.object.join(); D.objects.remove(o, do_unlink=True); return d
def tannen():
    p = material_datei('fir_sapling_medium', '/fir_sapling_medium_2k.gltf', '/fir_sapling_medium_1k.gltf')
    if p and WET['schnee'] == 0:
        vor = set(D.objects); bpy.ops.import_scene.gltf(filepath=p); l = [o for o in D.objects if o not in vor]; C.view_layer.update(); aus = []
        for o in l:
            if o.type == 'MESH': d = o.data.copy(); d.transform(o.matrix_world); v = np.array([x.co[:] for x in d.vertices]); h = float(np.ptp(v[:, 2])); d.transform(Matrix.Scale(1 / max(.1, h), 4) @ Matrix.Translation((-float(v[:, 0].mean()), -float(v[:, 1].mean()), -float(v[:, 2].min())))); aus.append(d)
        [D.objects.remove(o, do_unlink=True) for o in l]
        if aus: return aus
    return [tanne_netz(i, WET['schnee'] * .75) for i in range(3)]
def teilchen(n, m, r, x, y, z, fall, weit=.25, lang=1.8):      # Funken, Staub, Schnee, Regen: wandern mit der Zeit
    d = kugel_netz('Teilchen', m, 1)
    for _ in range(n):
        o = neu('Teilchen', d); s = r * random.uniform(.4, 1.6); o.scale = (s, s, s * lang); X, Y, Z, a, v = random.uniform(*x), random.uniform(*y), random.uniform(*z), random.uniform(0, 6), fall * random.uniform(.6, 1.4); o.visible_shadow = False
        for fr in range(F0 - 2, F1 + 4, 6): t = (fr - F0) / FPS; o.location = (X + weit * math.sin(a + t * 2.2), Y + weit * .8 * math.cos(a * 2 + t * 1.7), Z + v * t - .6 * (fall > 0)); o.keyframe_insert('location', frame=fr)
# ---------- Himmel, Zeit, Wetter ----------
def sonne_im_foto(bild, p):      # Spalte der hellsten Stelle 0..1, einmal je Foto gerechnet und danebengelegt
    z = p + '.sonne.txt'
    try: return float(open(z).read())
    except Exception: pass
    w, h = bild.size; a = np.empty(w * h * bild.channels, np.float32); bild.pixels.foreach_get(a); a = a.reshape(h, w, bild.channels)[h // 2:, :, :3].sum(2); s = max(1, w // 256); f = a[:h // 2 // s * s, :w // s * s].reshape(-1, s, w // s, s).mean((1, 3)); u = float((f.max(0).argmax() + .5) / f.shape[1])
    try: open(z, 'w').write('%.4f' % u)
    except Exception: pass
    return u
def himmel(liste, ziel, staerke=1., ton=None, satt=1., hoehe=6.):      # liste: [(Foto, Stelle der Sonne 0..1)], ziel: Grad nach links vom Blick
    w = D.worlds.new('W'); S().world = w; w.use_nodes = True; t = w.node_tree; ne = lambda a, **k: (lambda n: ([setattr(n, x, y) for x, y in k.items()], n)[1])(t.nodes.new('ShaderNode' + a)); f = None
    for n, u in liste:
        p = material_datei(n, '_4k.hdr', '_2k.hdr', '.hdr', '_4k.exr')
        if p: foto_ = D.images.load(p, check_existing=True); u = sonne_im_foto(foto_, p) if u is None else u; c = ne('TexCoord'); m = ne('Mapping'); m.inputs['Rotation'].default_value = (0, 0, math.radians((.5 - u) * 360 - 90 - ziel)); t.links.new(c.outputs['Generated'], m.inputs[0]); e = ne('TexEnvironment'); e.image = foto_; t.links.new(m.outputs[0], e.inputs[0]); f = e.outputs[0]; break
    if f is None:      # kein Foto da: Himmel rechnen, Sonne als Lampe
        e = ne('TexSky')
        for a in ('MULTIPLE_SCATTERING', 'NISHITA', 'HOSEK_WILKIE'):
            try: e.sky_type = a; break
            except Exception: pass
        for a, b in (('sun_disc', False), ('sun_elevation', math.radians(max(.5, hoehe))), ('sun_rotation', math.radians(-ziel)), ('air_density', 1.4)):
            try: setattr(e, a, b)
            except Exception: pass
        f = e.outputs[0]; staerke *= .12 if hoehe > 0 else .01; r = math.radians(ziel); h = math.radians(max(2, hoehe)); q = Vector((-math.sin(r) * math.cos(h), math.cos(r) * math.cos(h), math.sin(h))) * 50; licht('SUN', tuple(q), 3.2 if hoehe > 0 else .15, (1, .93, .84) if hoehe > 20 else (1, .62, .34), 1.2, (0, 0, 0))
    h = ne('HueSaturation'); h.inputs['Saturation'].default_value = satt; t.links.new(f, h.inputs['Color']); q = h.outputs[0]
    if ton: x = ne('MixRGB', blend_type='MULTIPLY'); x.inputs[0].default_value = 1; x.inputs[2].default_value = (*ton, 1); t.links.new(q, x.inputs[1]); q = x.outputs[0]
    b = t.nodes.get('Background') or ne('Background'); t.links.new(q, b.inputs[0]); b.inputs[1].default_value = staerke; o = t.nodes.get('World Output') or ne('OutputWorld'); t.links.new(b.outputs[0], o.inputs[0])
def leer(farbe, st=1): w = D.worlds.new('W'); S().world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (*farbe, 1); b.inputs[1].default_value = st
# nebel: Farbe, Beginn, Tiefe, Staerke. vorne: Licht von vorn auf das Hauptding. bel: Belichtung
ZEIT = dict(
    morgen=dict(h=[('misty_pines', .5), ('goegap_road', .59)], ton=(1., 1., 1.02), st=1., satt=.95, hoehe=9, nebel=((.76, .80, .84), 8, 90, .55), vorne=(170, (.96, .97, 1)), bel=-.05),
    mittag=dict(h=[('kloofendal_48d_partly_cloudy_puresky', None), ('clarens_midday', None)], ton=None, st=1., satt=1., hoehe=48, nebel=((.70, .80, .92), 25, 320, .35), vorne=(150, (1, 1, 1)), bel=-.3),
    gold=dict(h=[('goegap_road', .59), ('kiara_8_sunset', .62)], ton=(1.12, .95, .78), st=1., satt=1.05, hoehe=6, nebel=((1., .66, .34), 10, 95, .52), vorne=(330, (1, .82, .62)), bel=0.),
    abend=dict(h=[('the_sky_is_on_fire', .65), ('kiara_8_sunset', .62)], ton=(1.1, .98, .92), st=1.1, satt=1.12, hoehe=2, nebel=((.9, .45, .28), 25, 260, .35), vorne=(230, (1, .74, .58)), bel=0.),
    daemmerung=dict(h=[('the_sky_is_on_fire', .65)], ton=(.42, .52, .95), st=.42, satt=.7, hoehe=-1, nebel=((.10, .15, .30), 8, 110, .55), vorne=(90, (.62, .74, 1)), bel=.35),
    nacht=dict(h=[('moonless_golf', .5)], ton=(.45, .62, 1.25), st=.9, satt=.5, hoehe=-9, nebel=((.016, .032, .075), 4, 46, .72), vorne=(40, (.55, .7, 1)), bel=.55))
WETTER = dict(klar=dict(nebel=0., nass=0., schnee=0.), nebel=dict(nebel=1., nass=0., schnee=0.), regen=dict(nebel=.45, nass=1., schnee=0.), schnee=dict(nebel=.5, nass=0., schnee=1.))
def tageslicht(staerke=1., h=None, **w):      # Himmel und Nebel nach Zeit und Wetter; h: Fotos, die der Ort lieber hat
    z = ZEIT[Q['zeit']]; hell = Q['zeit'] not in ('nacht', 'daemmerung'); li = Q['licht']; ziel = (.5 - (li[0] if li else .3)) * 39.6 + AZ; f = h or z['h']
    if (WET['nebel'] >= 1 or WET['schnee']) and hell and Q['zeit'] in ('morgen', 'mittag'): f = [('misty_pines', .5)] + list(f)
    himmel(f, ziel, z['st'] * staerke * w.get('st', 1), w.get('ton', z['ton']), w.get('satt', z['satt'] * (.7 if WET['nebel'] >= 1 or WET['nass'] else 1)), z['hoehe'])
    if Q['zeit'] == 'nacht': licht('SUN', (0, 0, 9), 1.1, (.45, .62, 1), 2, tuple(Matrix.Rotation(math.radians(AZ), 3, 'Z') @ Vector((6, -9, 0)))); licht('SUN', (0, 0, 9), .5, (.5, .65, 1), 3, tuple(Matrix.Rotation(math.radians(AZ), 3, 'Z') @ Vector((-7, 6, 0))))
    f_, a, t, k = w.get('nebel') or z['nebel']; W_ = WET['nebel']; G = dict(nebel=(f_, a * (1 - .5 * W_), t * (1 - .45 * W_), min(.9, k + (.88 - k) * W_)), vorne=w.get('vorne') or z['vorne'], bel=w.get('bel', z['bel'])); return G
def grund(n, gross, ersatz, **w):      # Boden nach Wetter: Schnee deckt zu, Regen macht nass
    if WET['schnee']: m = D.materials.new('Schnee'); k = N(m); g = k('NewGeometry'); a = k('TexNoise', {'Vector': g.outputs['Position'], 'Scale': 1.6, 'Detail': 8.}); b = k('TexNoise', {'Vector': g.outputs['Position'], 'Scale': 60., 'Detail': 3.}); k.an('Base Color', k.farbe(a.outputs[0], (.62, .70, .82), (.86, .89, .94))); ED.setze(m, rau=.75); k.p.inputs['Subsurface Weight'].default_value = .1; k.an('Normal', k('Bump', {'Height': k.r('ADD', a.outputs[0], k.r('MULTIPLY', b.outputs[0], .12)), 'Strength': .55, 'Distance': .12}).outputs[0]); return m
    if WET['nass']: w['rau'] = (.02, .42); w['hell'] = w.get('hell', 1) * .62
    return foto(n, gross, ersatz=ersatz, **w)
def asphalt(nass=False):
    m = D.materials.new('Asphalt'); k = N(m); g = k('NewGeometry').outputs['Position']; n1 = k('TexNoise', {'Vector': g, 'Scale': 140., 'Detail': 3.}); n2 = k('TexNoise', {'Vector': g, 'Scale': 1.1, 'Detail': 7.}); r = k('ValToRGB', {'Fac': n1.outputs[0]}); r.color_ramp.elements[0].position = .32; r.color_ramp.elements[0].color = (.022, .021, .020, 1); r.color_ramp.elements[1].position = .72; r.color_ramp.elements[1].color = (.125, .118, .108, 1); mr = k('MapRange', {'Value': n2.outputs[0], 'From Min': .3, 'From Max': .7, 'To Min': .65, 'To Max': 1.25})
    k.an('Base Color', k('MixRGB', {'Fac': 1., 'Color1': r.outputs[0], 'Color2': mr.outputs[0]}, blend_type='MULTIPLY').outputs[0]); k.an('Roughness', k('MapRange', {'Value': n2.outputs[0], 'From Min': .38, 'From Max': .62, 'To Min': .03 if nass else .45, 'To Max': .38 if nass else .85}).outputs[0]); k.an('Normal', k('Bump', {'Height': n1.outputs[0], 'Strength': .18 if nass else .45, 'Distance': .006}).outputs[0]); return m
def fahrbahn(b=3.4, mitte=True, rand=True, nass=False):
    netz('Strasse', [(-b, Y0 - 40, .0), (b, Y0 - 40, .0), (b, 160, .0), (-b, 160, .0)], [(0, 1, 2, 3)], asphalt(nass)); li = foto('concrete_floor_worn_001', .7, hell=1.9, ersatz=((.45, .44, .42), (.72, .71, .69), 9.))
    if mitte: [netz('Linie', [(-.06, y, .004), (.06, y, .004), (.06, y + 2.6, .004), (-.06, y + 2.6, .004)], [(0, 1, 2, 3)], li) for y in range(int(Y0) - 20, 150, 6)]
    if rand: [netz('Rand', [(s * (b - .28) - .06, Y0 - 40, .004), (s * (b - .28) + .06, Y0 - 40, .004), (s * (b - .28) + .06, 160, .004), (s * (b - .28) - .06, 160, .004)], [(0, 1, 2, 3)], li) for s in (-1, 1)]
def haus(x, y, w, b, ma, dach, warm):
    e = neu('Haus', None); e.location = (x, y, 0); e.rotation_euler = (0, 0, w); t = [kasten('Mauer', -b / 2, b / 2, -3, 3, -.2, 3.1, ma), netz('Giebel', [(-b / 2, -3, 3.1), (-b / 2, 3, 3.1), (-b / 2, 0, 5.4), (b / 2, -3, 3.1), (b / 2, 3, 3.1), (b / 2, 0, 5.4)], [(0, 2, 1), (3, 4, 5)], ma)]
    for s in (-1, 1): t.append(netz('Dach', [(-b / 2 - .4, s * 3.5, 2.75), (b / 2 + .4, s * 3.5, 2.75), (b / 2 + .4, 0, 5.52), (-b / 2 - .4, 0, 5.52), (-b / 2 - .4, s * 3.5, 2.9), (b / 2 + .4, s * 3.5, 2.9), (b / 2 + .4, 0, 5.68), (-b / 2 - .4, 0, 5.68)], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (0, 3, 7, 4), (1, 2, 6, 5)], dach))
    for q in (-b * .28, b * .28): t += [kasten('F', q - .45, q + .45, -3.03, -2.97, 1, 2.2, warm), kasten('K', q - .52, q + .52, -3.07, -3.0, .92, 1.0, dach), kasten('K', q - .03, q + .03, -3.06, -3.0, 1, 2.2, dach), kasten('K', q - .45, q + .45, -3.06, -3.0, 1.57, 1.63, dach)]
    t.append(kasten('Tuer', -.5, .5, -3.05, -2.98, 0, 2.1, dach)); sx = -1 if x > 0 else 1; [t.append(kasten('SF', sx * b / 2 - .03, sx * b / 2 + .03, q * 2 - .45, q * 2 + .45, 1, 2.2, warm)) for q in (-.6, .6)]
    for o in t: o.parent = e
kamseite = lambda s: KAM > 0 and s == (1 if AZ > 0 else -1)      # auf dieser Seite steht die Kamera: dort kein Gelaender, kein Zaun
def zaun(x, m):
    for s in (-1, 1):
        if kamseite(s): continue
        for y in range(int(Y0) - 6, 60, 3): kasten('Pfosten', s * x - .06, s * x + .06, y - .06, y + .06, -.1, 1.1 + random.uniform(-.06, .06), m, .01)
        for z in (.45, .85): kasten('Latte', s * x - .025, s * x + .025, Y0 - 8, 60, z, z + .1, m)
def laternen(x, abstand=10, hoch=2.6, farbe=(1, .62, .28), watt=70, y1=40):
    lm = stoff('Laterne', (.02, .02, .022), .4, .8); gl = stoff('Glueh', farbe, leucht=30)
    for s in (-1, 1):
        for y in np.arange(Y0, y1, abstand): rohr('LP', (s * x, y, 0), (s * x, y, hoch - .1), .035 * hoch / 2.6, lm); kasten('LK', s * x - .11, s * x + .11, y - .11, y + .11, hoch + .18, hoch + .22, lm, .01); kasten('LG', s * x - .06, s * x + .06, y - .06, y + .06, hoch - .08, hoch + .16, gl); licht('POINT', (s * x, y, hoch), watt, farbe, .08)
def berge(m, abstand=130, hoch=60, wo=(-1, 1), saat=1):      # Bergkette aus einem gefalteten Netz
    nx, ny = 120, 26; v = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            X = -260 + 520 * i / nx; Y = abstand + 110 * j / ny; q = 1 - abs(rausch.noise((X * .012 + saat * 9, Y * .012, saat))) * 2; h = hoch * (.45 * q + .55 * (1 - abs(rausch.noise((X * .03, Y * .03, saat + 4))) * 1.6)) * math.sin(math.pi * min(1, j / ny * 1.25)) ** .7; v.append((X, Y, max(-2, h * (.35 + .65 * min(1, abs(X) / 60)) + 4 * rausch.noise((X * .15, Y * .15, 2)))))
    o = netz('Berge', v, [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)], m, 40); o.rotation_euler = (0, 0, math.radians(AZ)); o.location = (0, -WEG / 2, 0); return o      # immer im Blick der Kamera
def berg_stoff(schnee=.4):
    m = D.materials.new('Berg'); k = N(m); g = k('NewGeometry'); n = k('TexNoise', {'Vector': g.outputs['Position'], 'Scale': .08, 'Detail': 12., 'Roughness': .65}); f = k('ValToRGB', {'Fac': n.outputs[0]}); f.color_ramp.elements[0].position = .35; f.color_ramp.elements[0].color = (.035, .033, .032, 1); f.color_ramp.elements[1].position = .7; f.color_ramp.elements[1].color = (.17, .155, .14, 1); z = k('SeparateXYZ', {0: g.outputs['Normal']}); p = k('SeparateXYZ', {0: g.outputs['Position']}); a = k.r('MULTIPLY', k.rand(.62 - .35 * WET['schnee'], z.outputs[2], .25), k.rand(60 * (1 - max(schnee, WET['schnee'])), p.outputs[2], 14.)); k.an('Base Color', k.farbe(a, f.outputs[0], (.80, .85, .92))); ED.setze(m, rau=.9); k.an('Normal', k('Bump', {'Height': n.outputs[0], 'Strength': .8, 'Distance': 2.5}).outputs[0]); return m
def fassaden(hoch=26, neon=None, x=9.5, dicht=.42, warm=(1, .62, .28)):      # Haeuserzeilen einer Stadt mit gerechneten Fenstern
    m = D.materials.new('Fassade'); k = N(m); g = k('TexCoord').outputs['Object']; s = k('SeparateXYZ', {0: g}); h = k.r('ADD', s.outputs[0], s.outputs[1]); u, v = k.r('MULTIPLY', h, 1 / 1.7), k.r('MULTIPLY', s.outputs[2], 1 / 3.1); fu, fv = k.r('FRACT', u), k.r('FRACT', v); fe = k.r('MULTIPLY', k.r('MULTIPLY', k.rand(.24, fu, .02), k.rand(fu, .78, .02)), k.r('MULTIPLY', k.rand(.28, fv, .02), k.rand(fv, .80, .02))); zelle = k('CombineXYZ', {0: k.r('FLOOR', u), 1: k.r('FLOOR', v), 2: k('ObjectInfo').outputs['Random']}); z = k('TexWhiteNoise', {'Vector': zelle.outputs[0]}, noise_dimensions='3D'); an = k.r('MULTIPLY', fe, k.r('LESS_THAN', z.outputs[0], dicht if Q['zeit'] in ('nacht', 'daemmerung', 'abend') else .05)); n = k('TexNoise', {'Vector': g, 'Scale': 3., 'Detail': 8.}); w = k.farbe(n.outputs[0], (.055, .048, .044), (.17, .14, .12)); k.an('Base Color', k.farbe(fe, w, (.012, .015, .02))); k.an('Roughness', k.r('MULTIPLY_ADD', fe, -.72, .8)); k.an('Emission Color', k.farbe(k('SeparateColor', {0: z.outputs[1]}).outputs[1], warm, (.62, .80, 1))); k.an('Emission Strength', k.r('MULTIPLY', an, 3.2)); k.an('Normal', k('Bump', {'Height': k.r('SUBTRACT', 1., fe), 'Strength': .6, 'Distance': .12}).outputs[0])
    for s_ in (-1, 1):
        y = Y0 - 10
        while y < 130: b = random.uniform(9, 17); H = hoch * random.uniform(.55, 1.25); o = kasten('Haus', -5, 5, -b / 2, b / 2, 0, H, m); o.location = (s_ * (x + 5 + random.uniform(0, 1.2)), y + b / 2, 0); y += b + random.uniform(0, .6)
    geh = foto('concrete_floor_worn_001', 1.8, hell=.8, rau=(.05, .5) if WET['nass'] else None, ersatz=((.12, .12, .12), (.24, .235, .23), 8.)); [kasten('Gehweg', *sorted((s_ * 4.6, s_ * (x + 1))), Y0 - 40, 160, 0, .14, geh, .02) for s_ in (-1, 1)]
    for i, f in enumerate(neon or []):
        for y in np.arange(Y0 + i * 3.1, 60, 3.4 * max(2, len(neon))):
            s_ = 1 if (int(y) + i) % 2 else -1; m_ = stoff('Neon', f, leucht=14); r = random.uniform(.5, 1.2); z = random.uniform(2.6, 6.2); X = s_ * (x - .25)
            [kasten('Neon', *sorted((X, X - s_ * .05)), y - r + .02, y + r - .02, z + d, z + d + .05, m_) for d in (0, r * .8)]; [kasten('Neon', *sorted((X, X - s_ * .05)), y + e - .025, y + e + .025, z, z + r * .8, m_) for e in (-r, r)]; licht('POINT', (X - s_ * .8, y, z), 120, f, .5)
# ---------- Orte: jeder kennt seine Regler und gibt Nebel, Licht von vorn, Belichtung und Tempo zurueck ----------
def ort_strasse(o):
    G = tageslicht(); nass = o['nass'] or WET['nass'] > 0; boden(grund('leafy_grass', 3., ((.05, .07, .02), (.16, .20, .07), 14.), ton=(1.1, .95, .6, .6), hell=.9), z=-.03, huegel=.9, frei=4); fahrbahn(nass=nass); wiese(halme(2600, halm_stoff((.34, .30, .08), (.20, .24, .06)) if Q['zeit'] in ('gold', 'abend') else halm_stoff((.10, .20, .05), (.20, .30, .08)), .36), 3.7, 19) if not WET['schnee'] else None
    ma = foto('castle_brick_01', 2.2, (1, .9, .75, .4), hell=1.05, wand=True, ersatz=((.12, .10, .08), (.34, .29, .23), 9.)); dach = foto('weathered_brown_planks', 1.3, (.7, .5, .4, .6), hell=.6, wand=True, ersatz=((.05, .035, .025), (.16, .11, .08), 7.)); warm = stoff('Fenster', (1, .55, .18), leucht=7 if Q['zeit'] in ('gold', 'abend', 'nacht', 'daemmerung') else .6)
    if o['haeuser']:
        for i, y in enumerate(np.arange(Y0, 42, 11.)): haus((-1 if i % 2 else 1) * random.uniform(9.5, 14), y, (-1 if i % 2 == 0 else 1) * random.uniform(.18, .30), random.choice((7, 8, 9)), ma, dach, warm)
    o['zaun'] and zaun(4.6, dach); o['laternen'] and laternen(4.1, 12, 4.4, watt=260)
    if o['ferne'] in ('berge', 'huegel'): berge(berg_stoff(.45 if o['ferne'] == 'berge' else 0), 120, 62 if o['ferne'] == 'berge' else 20)
    if o['ferne'] == 'wald': t = tannen(); [kopie(random.choice(t), ((-1 if i % 2 else 1) * random.uniform(12, 45), random.uniform(Y0, 110), -.1), random.uniform(0, 6), random.uniform(6, 13)) for i in range(130)]
    return dict(G, tempo=11)
def ort_stadt(o):
    neon = [ED.hexe(f) for f in o['neon']] if o['neon'] else None; G = tageslicht(nebel=((.03, .035, .06), 10, 120, .6) if Q['zeit'] == 'nacht' else None); nass = o['nass'] or WET['nass'] > 0; boden(stoff('Grund', (.03, .03, .03), .8), z=-.05); fahrbahn(4.4, nass=nass); fassaden(o['hoch'], neon); laternen(5.1, 14, 5.2, (1, .70, .40), 420, 70); return dict(G, tempo=8, vorne=(120, (.8, .86, 1)) if Q['zeit'] == 'nacht' else G['vorne'], bel=.2 if Q['zeit'] == 'nacht' else G['bel'])
def ort_dorf(o):
    G = tageslicht(); boden(grund('cobblestone_floor_03', 2.6, ((.08, .07, .06), (.27, .25, .22), 12.), hell=.95), huegel=.15, frei=5); ma = foto('castle_brick_01', 2.2, (1, .92, .8, .4), hell=1.1, wand=True, ersatz=((.12, .10, .08), (.34, .29, .23), 9.)); putz = foto('painted_plaster_wall', 2.6, hell=1.1, wand=True, ersatz=((.35, .31, .25), (.62, .57, .48), 6.)); dach = foto('weathered_brown_planks', 1.3, (.7, .5, .4, .6), hell=.6, wand=True, ersatz=((.05, .035, .025), (.16, .11, .08), 7.)); warm = stoff('Fenster', (1, .55, .18), leucht=7 if Q['zeit'] != 'mittag' else .6)
    for s in (-1, 1):
        for i, y in enumerate(np.arange(Y0, 60, 9.4)): haus(s * random.uniform(8.6, 10), y + (4 if s > 0 else 0), math.pi / 2 * s + random.uniform(-.08, .08), random.choice((7, 8)), ma if (i + (s > 0)) % 2 else putz, dach, warm)
    laternen(4.6, 11, 3.2, watt=130); return dict(G, tempo=7)
def ort_wald(o):
    dunkel = Q['zeit'] in ('nacht', 'daemmerung'); G = tageslicht(h=None if dunkel or Q['zeit'] in ('gold', 'abend') else [('misty_pines', .5)]); G['nebel'] = (*G['nebel'][:2], 58, max(.6, G['nebel'][3])); d = o['dicht']; boden(grund('brown_mud_leaves_01' if dunkel or o['art'] == 'laub' else 'forrest_ground_01', 2.7, ((.035, .028, .018), (.14, .11, .07), 12.), ton=(.55, .68, .9, .5) if dunkel else (.8, 1., .75, .5), hell=.8 if dunkel else 1.), huegel=.8, frei=FREI + .5)
    if not WET['schnee']: wiese(halme(1700 if dunkel else 3000, halm_stoff((.05, .08, .05), (.09, .10, .06)) if dunkel else halm_stoff((.10, .26, .04), (.20, .34, .07)), .28), FREI, 15, dicht=.75 if dunkel else 1)
    st = [stamm_netz(foto('bark_willow', 1.1, hell=.75, satt=.7, wand=True, ersatz=((.035, .025, .018), (.14, .105, .08), 16.)), 16, .2, i) for i in range(5)]; [kopie(st[i % 5], ((-1 if i % 2 else 1) * random.uniform(FREI + 1.3, 20), random.uniform(Y0 - 4, 60), 0), random.uniform(0, 6), random.uniform(.75, 1.3), (random.gauss(0, .02), random.gauss(0, .02))) for i in range(int(80 * d))]; t = tannen()
    if o['art'] == 'nadel': [kopie(random.choice(t), ((-1 if i % 2 else 1) * random.uniform(FREI + 1.6, 16), random.uniform(Y0 - 4, 48), -.05), random.uniform(0, 6), random.uniform(1.6, 8.5)) for i in range(int(52 * d))]
    else:
        b = halme(420, halm_stoff((.14, .24, .05), (.30, .26, .06)), .5, 1.1); [kopie(type('x', (), {'data': b}), ((-1 if i % 2 else 1) * random.uniform(FREI + .8, 10), random.uniform(Y0, 40), 0), random.uniform(0, 6), random.uniform(.8, 1.9)) for i in range(int(130 * d))]
    return dict(G, tempo=8)
def ort_feld(o):
    if o['brand']: G = tageslicht(h=[('kiara_8_sunset', .62)], ton=(1.25, .95, .45), satt=1.25, nebel=((.95, .60, .10), 5, 55, .8), vorne=(330, (1, .62, .30)), bel=-.1)
    else: G = tageslicht()
    boden(grund('burned_ground_01' if o['brand'] else 'forrest_ground_01', 3.2, ((.03, .026, .02), (.16, .13, .09), 10.), hell=1.5 if o['brand'] else 1.1, satt=1.1), huegel=.8, frei=FREI + .5); gr = {'gold': ((.55, .40, .08), (.42, .24, .05)), 'gruen': ((.12, .28, .05), (.24, .38, .09))}['gold' if o['brand'] or o['gras'] == 'gold' else 'gruen']; WET['schnee'] or wiese(halme(2600, halm_stoff(*gr), .36), FREI, 15, dicht=.9)
    if o['brand']:
        st = [stamm_netz(stoff('Kohle', (.018, .013, .010), .9), 9, .13, i) for i in range(4)]; [kopie(st[i % 4], (random.choice((-1, 1)) * random.uniform(FREI + 1.6, 15), random.uniform(Y0, 50), 0), random.uniform(0, 6), random.uniform(.7, 1.25), (random.gauss(0, .05), random.gauss(0, .05))) for i in range(34)]; teilchen(320, stoff('Funke', (1, .42, .06), leucht=60), .012, (-6, 6), (Y0, 8), (0, 4.5), .9); [licht('POINT', (s * random.uniform(3.5, 9), y, .5), 420, (1, .33, .05), .5) for s in (-1, 1) for y in np.arange(Y0 + 4, 18, 12)]
    if o['baeume'] and not o['brand']: t = tannen(); [kopie(random.choice(t), ((-1 if i % 2 else 1) * random.uniform(14, 60), random.uniform(Y0, 110), -.1), random.uniform(0, 6), random.uniform(5, 12)) for i in range(60)]
    if o['ferne'] in ('berge', 'huegel'): berge(berg_stoff(.4 if o['ferne'] == 'berge' else 0), 130, 58 if o['ferne'] == 'berge' else 18)
    return dict(G, tempo=9)
def ort_berge(o):
    G = tageslicht(); boden(grund('rock_3' if not o['schnee'] else 'rock_3', 4., ((.05, .048, .045), (.21, .195, .18), 9.), hell=.8), z=-.04, huegel=1.6, frei=4.2); fahrbahn(3.4, nass=WET['nass'] > 0); s = .85 if o['schnee'] else .35; berge(berg_stoff(s), 75, 85, saat=2); berge(berg_stoff(s), 150, 130, saat=5); fm = [fels_netz(foto('rock_3', 3.4, hell=.8, wand=True, ersatz=((.05, .048, .045), (.21, .195, .18), 7.)), 5, .7, i) for i in range(4)]
    for i in range(90): q = random.uniform(.15, 1.5); kopie(fm[i % 4], ((-1 if i % 2 else 1) * (4.2 + q + random.uniform(0, 14)), random.uniform(Y0, 60), q * .2), random.uniform(0, 6), (q, q * random.uniform(.8, 1.3), q * random.uniform(.7, 1.4)))
    return dict(G, tempo=11)
def ort_wueste(o):
    G = tageslicht(); m = D.materials.new('Sand'); k = N(m); g = k('NewGeometry').outputs['Position']; w = k('TexWave', {'Vector': g, 'Scale': 1.1, 'Distortion': 7., 'Detail': 4., 'Detail Scale': .7}); n = k('TexNoise', {'Vector': g, 'Scale': .5, 'Detail': 9.}); f = k('TexNoise', {'Vector': g, 'Scale': 260.}); k.an('Base Color', k.farbe(n.outputs[0], (.46, .27, .12), (.74, .50, .27))); ED.setze(m, rau=.92); k.an('Normal', k('Bump', {'Height': k.r('ADD', k.r('MULTIPLY', w.outputs[1], .5), k.r('MULTIPLY', f.outputs[0], .12)), 'Strength': .5, 'Distance': .05}).outputs[0]); v = []; nx, ny = 150, 170; y0 = Y0 - 20
    for j in range(ny + 1):
        for i in range(nx + 1): X = -110 + 220 * i / nx; Y = y0 + (260 - y0) * j / ny; a = max(0, min(1, (abs(X) - max(FREI + 1, KAM)) / 16)); v.append((X, Y, a * (5.5 * (1 - abs(rausch.noise((X * .022, Y * .03, 5))) * 2.2) + 1.2 * rausch.noise((X * .1, Y * .1, 2))) - .02 + .05 * rausch.noise((X * .6, Y * .6, 1)) * (a > 0)))
    netz('Duenen', v, [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)], m, 60)
    if o['felsen']: fm = [fels_netz(foto('rock_3', 5., (1, .62, .4, .8), hell=1.1, wand=True, ersatz=((.20, .10, .05), (.46, .27, .15), 6.)), 5, .8, i) for i in range(3)]; [kopie(fm[i % 3], ((-1 if i % 2 else 1) * random.uniform(16, 70), random.uniform(0, 150), 0), random.uniform(0, 6), (lambda q: (q, q, q * random.uniform(1., 2.4)))(random.uniform(2, 9))) for i in range(18)]
    if o['staub']: teilchen(160, stoff('Staub', (.8, .55, .3), leucht=.5), .008, (-6, 6), (Y0, 8), (0, 2.5), .1, .6, 1)
    return dict(G, tempo=12)
def fensterwand(L, B, H, wa, ra, hh, farbe, watt, x0, x1, u, h):      # Rueckwand mit einem Fenster von x0 bis x1
    kasten('Wand', -B, x0, L, L + .3, 0, H, wa); kasten('Wand', x1, B, L, L + .3, 0, H, wa); kasten('Wand', x0, x1, L, L + .3, 0, u, wa); kasten('Wand', x0, x1, L, L + .3, h, H, wa); kasten('Himmel', x0 - 1, x1 + 1, L + 1, L + 1.05, u - 1, h + 1, hh); [kasten('Sprosse', q - .03, q + .03, L + .08, L + .16, u, h, ra, .006) for q in (x0, (x0 + x1) / 2, x1)]; [kasten('Sprosse', x0, x1, L + .08, L + .16, q - .026, q + .026, ra, .006) for q in (u, u + (h - u) * .33, u + (h - u) * .66, h)]; kasten('Sims', x0 - .1, x1 + .1, L - .14, L + .05, u - .06, u, ra, .01); licht('AREA', ((x0 + x1) / 2, L + .7, (u + h) / 2 + .4), watt, farbe, (x1 - x0 + .2, h - u + .2), (-.6 * (1 if x0 > 0 else -1), -1.5, .3))
WANDFOTO = dict(tapete=('decrepit_wallpaper', 2.9, ((.20, .18, .14), (.42, .38, .30), 5.)), putz=('painted_plaster_wall', 3., ((.35, .33, .29), (.60, .57, .52), 5.)), beton=('concrete_floor_worn_001', 2.6, ((.14, .14, .14), (.32, .32, .31), 6.)), holz=('weathered_brown_planks', 1.8, ((.07, .045, .03), (.24, .165, .11), 6.)), ziegel=('castle_brick_01', 2.2, ((.12, .07, .05), (.36, .22, .16), 9.)), fliesen=('large_floor_tiles_02', 2.4, ((.30, .30, .30), (.55, .55, .54), 4.)))
def wandstoff(art, farbe, wand=True, **w): n, g, e = WANDFOTO.get(art) or fehler('wand="%s" gibt es nicht. Erlaubt: %s' % (art, ', '.join(WANDFOTO))); return foto(n, g, (*[min(1, x * 1.6 + .1) for x in ED.hexe(farbe)], .8) if farbe else None, satt=.45 if farbe else 1, wand=wand, ersatz=e, **w)
def ort_raum(o):
    kalt = Q['zeit'] in ('nacht', 'daemmerung', 'morgen'); fa = (.80, .91, 1) if kalt or Q['zeit'] == 'mittag' else (1, .78, .52); st = .12 if Q['zeit'] == 'nacht' else 1; leer((.02, .025, .03), 1); B, H = max(o['breite'] / 2, FREI + 1.2), o['hoch']; L = o['tiefe']; wa, be, de = wandstoff(o['wand'], o['wandFarbe'], hell=1.1), wandstoff(o['boden'], o['bodenFarbe'], False, hell=.85, rau=(.12, .7)), wandstoff('putz', None, hell=.75); ra = stoff('Rahmen', (.05, .055, .06), .6); hh = stoff('Hell', fa, leucht=16 * st); boden(be, x=B + 1.3, y0=Y0 - 10, y1=L + 2)
    kasten('Links', -B - .2, -B, Y0 - 10, L, 0, H, wa); kasten('Decke', -B, B, Y0 - 10, L, H, H + .2, de); re = (Q['licht'] or (.8, .4))[0] > .5; x0, x1 = (B * .42, B * .88) if re else (-B * .88, -B * .42)
    if o['fenster']: fensterwand(L, B, H, wa, ra, hh, fa, 1500 * st, x0, x1, 1., H - .65)
    else: kasten('Wand', -B, B, L, L + .3, 0, H, wa)
    y = Y0 - 10; u, h = 1., H - .65
    for a in (np.arange(Y0 - 4, L - 3, 5.) if o['fenster'] > 1 else []):
        b = a + 1.5; kasten('Wand', B, B + .3, y, a, 0, H, wa); kasten('Wand', B, B + .3, a, b, 0, u, wa); kasten('Wand', B, B + .3, a, b, h, H, wa); y = b; [kasten('Sprosse', B + .08, B + .16, q - .035, q + .035, u, h, ra, .006) for q in (a, (a + b) / 2, b)]; [kasten('Sprosse', B + .08, B + .16, a, b, q - .03, q + .03, ra, .006) for q in (u, u + (h - u) * .36, u + (h - u) * .68, h)]; kasten('Himmel', B + 1.2, B + 1.25, a - 1, b + 1, u - 1, h + 1, hh); licht('AREA', (B + .8, (a + b) / 2, (u + h) / 2 + .3), 380 * st, fa, (1.6, 2.2), (0, (a + b) / 2 - .6, .2))
    kasten('Wand', B, B + .3, y, L, 0, H, wa); tx = -B * .72 if re else B * .5; kasten('Tuer', tx - .5, tx + .5, L - .04, L + .02, 0, 2.15, wandstoff('holz', None), .01); kasten('TuerR', tx - .6, tx + .6, L - .06, L - .03, 0, 2.25, ra, .01); [kasten('Leiste', *sorted((s * B, s * (B - .025))), Y0 - 10, L, 0, .12, ra, .004) for s in (-1, 1)]
    if o['schmutz']:
        fe = [fels_netz(foto('concrete_floor_worn_001', .8, hell=.8, wand=True, ersatz=((.14, .14, .14), (.32, .32, .31), 9.)), 3, .7, i) for i in range(3)]; [kopie(fe[i % 3], (random.choice((-1, 1)) * random.uniform(FREI, B - .2), random.uniform(Y0, L - .4), g * .3), random.uniform(0, 6), g) for i in range(int(170 * o['schmutz'])) for g in [random.uniform(.012, .085) * random.uniform(.5, 1)]]
        for i in range(int(16 * o['schmutz'])): q = kasten('Brett', -.07, .07, -random.uniform(.5, 1.1), .6, 0, .025, wandstoff('holz', None), .004); q.location = (random.choice((-1, 1)) * random.uniform(FREI + .3, B - .3), random.uniform(Y0, L - .8), .02); q.rotation_euler = (random.uniform(-.05, .08), random.uniform(-.1, .1), random.uniform(0, 6))
    if o['lampe']: licht('AREA', (0, 0, H - .1), 160, (1, .82, .6), (1.2, 1.2), (0, 0, 0)); kasten('Lampe', -.5, .5, -.5, .5, H - .06, H - .02, stoff('Lampe', (1, .85, .65), leucht=9))
    st = kugel_netz('Staub', stoff('Staub', (.8, .9, 1), leucht=1.6)); [setattr(kopie(st, (random.uniform(-B + .5, B - .5), random.uniform(Y0, L - 1), random.uniform(.3, 3)), 0, random.uniform(.0012, .0032)), 'visible_shadow', False) for _ in range(260)]
    return dict(nebel=((.46, .55, .62) if fa[0] < 1 else (.62, .50, .36), 5, 15, .36), vorne=(70 if st == 1 else 45, (.75, .85, 1)), bel=0, tempo=1.6, innen=True)
def ort_flur(o):
    if o['art'] == 'gelb':      # endlose leere Raeume mit gelber Tapete und Neonlicht
        leer((.5, .45, .15), .05); m = D.materials.new('Tapete'); k = N(m); g = k('NewGeometry').outputs['Position']; se = k('SeparateXYZ', {'Vector': g}); su = k.r('ADD', se.outputs[0], se.outputs[1]); mu = k.r('MULTIPLY', k.r('SINE', k.r('MULTIPLY', su, 42.)), k.r('SINE', k.r('MULTIPLY', se.outputs[2], 21.))); r = k('MapRange', {'Value': mu, 'From Min': -1., 'To Min': .70, 'To Max': 1.10}); fl = k('TexNoise', {'Vector': g, 'Scale': .9, 'Detail': 8., 'Roughness': .65}); fr = k('ValToRGB', {'Fac': fl.outputs[0]}); fr.color_ramp.elements[0].position = .32; fr.color_ramp.elements[0].color = (.27, .21, .045, 1); fr.color_ramp.elements[1].position = .56; fr.color_ramp.elements[1].color = (.72, .62, .17, 1); k.an('Base Color', k('MixRGB', {'Fac': 1., 'Color1': fr.outputs[0], 'Color2': r.outputs[0]}, blend_type='MULTIPLY').outputs[0]); ED.setze(m, rau=.75); ta = m
        m = D.materials.new('Teppich'); k = N(m); g = k('NewGeometry').outputs['Position']; a = k('TexNoise', {'Vector': g, 'Scale': 190., 'Detail': 2.}); b = k('TexNoise', {'Vector': g, 'Scale': .8, 'Detail': 7.}); r = k('ValToRGB', {'Fac': b.outputs[0]}); r.color_ramp.elements[0].position = .35; r.color_ramp.elements[0].color = (.085, .062, .016, 1); r.color_ramp.elements[1].position = .65; r.color_ramp.elements[1].color = (.36, .30, .10, 1); mr = k('MapRange', {'Value': a.outputs[0], 'From Min': .3, 'From Max': .7, 'To Min': .55, 'To Max': 1.3}); k.an('Base Color', k('MixRGB', {'Fac': 1., 'Color1': r.outputs[0], 'Color2': mr.outputs[0]}, blend_type='MULTIPLY').outputs[0]); ED.setze(m, rau=.95); k.an('Normal', k('Bump', {'Height': a.outputs[0], 'Strength': .9, 'Distance': .012}).outputs[0]); boden(m, x=16, y0=Y0 - 10, y1=60); H = 3.05; B = max(3.6, FREI + 1); y0 = Y0 - 10
        pa = foto('painted_plaster_wall', 1.4, (1, .95, .6, .8), hell=1.25, satt=.3, wand=True, ersatz=((.45, .43, .30), (.66, .63, .45), 8.)); le = stoff('Leuchte', (1, .97, .78), leucht=11); sch = stoff('Schiene', (.55, .52, .34), .5); fu = stoff('Leiste', (.42, .35, .12), .6); y = y0; s = 1; teile = [(-B, 26, .4, 26.2), (-3, 40, B + .1, 40.2)]
        for s in (-1, 1):
            y = y0
            while y < 40: e = min(40, y + random.uniform(8, 17)); teile.append((*sorted((s * B, s * (B + .15))), y, e)); z = e + random.uniform(3, 4.2); teile += [(*sorted((s * B, s * (B + 6))), e, e + .15), (*sorted((s * B, s * (B + 6))), z - .15, z), (*sorted((s * (B + 5.8), s * (B + 6))), e, z)]; y = z
        for w in teile: x0, x1, a, b = w if w[2] != 26 and abs(w[1]) != 26 and abs(w[1]) != 40 else (w[0], w[2], w[1], w[3]); kasten('Wand', x0, x1, a, b, 0, H, ta); kasten('Leiste', x0 - .012, x1 + .012, a - .012, b + .012, 0, .11, fu)
        kasten('Decke', -14, 14, y0, 60, H, H + .1, pa); [kasten('Schiene', x - .012, x + .012, y0, 60, H - .012, H + .004, sch) for x in [i * .61 for i in range(-22, 23)]]; [kasten('Schiene', -14, 14, j * .61 - .012, j * .61 + .012, H - .012, H + .004, sch) for j in range(int(y0 / .61), 98)]
        for y in range(int(y0) + 2, 58, 4):
            for x in (-1.83, 1.22): Y = round(y / .61) * .61; kasten('Panel', x + .02, x + .59, Y + .02, Y + 1.2, H - .02, H - .006, le); licht('AREA', (x + .3, Y + .6, H - .04), 34, (1, .95, .70), (.6, 1.2), (x + .3, Y + .6, 0))
        return dict(nebel=((.62, .55, .16), 8, 50, .5), vorne=(26, (1, .95, .7)), bel=0, tempo=4.2, innen=True)
    blau = Q['zeit'] in ('nacht', 'daemmerung'); lf = (.62, .88, 1) if blau else (1, .95, .86); leer((.10, .22, .32) if blau else (.4, .38, .35), .12); boden(wandstoff('fliesen', '#9fc4d8' if blau else None, False, hell=.8, rau=(.05, .32)), x=6, y0=Y0 - 10, y1=44); wa = wandstoff('putz', o['wandFarbe'] or ('#8fb8d0' if blau else None), hell=.9); B, H = max(3.1, FREI + 1), 3.2; f = ED.hexe(o['spinde'] or '#406c80'); bl = stoff('Spind', f, .33, .35, .4); du = stoff('Dunkel', (.012, .016, .02), .5); ch = stoff('Griff', (.55, .6, .64), .22, 1); ra = stoff('Rahmen', (.08, .11, .13), .5, .4); y0 = Y0 - 10
    for s in (-1, 1): kasten('Wand', *sorted((s * B, s * (B + .2))), y0, 44, 0, 2.15, wa); kasten('Wand', *sorted((s * B, s * (B + .2))), y0, 44, 2.95, H, wa); kasten('Himmel', *sorted((s * (B + .5), s * (B + .55))), y0, 44, 1.6, 3.4, stoff('Aussen', (.35, .72, .95) if blau else (.95, .9, .8), leucht=3.2)); [kasten('Fr', *sorted((s * (B + .02), s * (B + .12))), y - .035, y + .035, 2.15, 2.95, ra, .005) for y in np.arange(y0, 44, 1.3)]; [kasten('Fr', *sorted((s * (B - .02), s * (B + .14))), y0, 44, z, z + .06, ra, .005) for z in (2.12, 2.93)]
    kasten('Decke', -B, B, y0, 44, H, H + .1, wa); kasten('Ende', -B, B, 36, 36.2, 0, H, wa); [kasten('Tuer', x0, x1, 35.93, 36, 0, 2.2, du, .01) for x0, x1 in ((-1.1, -.03), (.03, 1.1))]; kasten('Notausgang', -.35, .35, 35.7, 35.76, 2.42, 2.62, stoff('Exit', (.05, .9, .35), leucht=9))
    if o['spinde'] is not None:
        t = [kasten('Sp', 0, .36, 0, .30, .08, 1.92, bl, .006), kasten('Sp', .345, .372, .014, .286, .10, 1.90, bl, .008)] + [kasten('L', .372, .376, .07, .23, z, z + .016, du) for z in (1.62, 1.66, 1.70, 1.74, .30, .34, .38)] + [kasten('G', .372, .40, .225, .25, 1.0, 1.15, ch, .006), kasten('N', .372, .377, .09, .21, 1.80, 1.85, ch)]; [q.select_set(False) for q in D.objects]; [q.select_set(True) for q in t]; C.view_layer.objects.active = t[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); q = C.view_layer.objects.active; d = q.data; q.location = (0, 0, -90)
        for s in (-1, 1):
            for i in range(int(y0 / .302), 118):
                if i % 14 in (12, 13): continue
                k = neu('Spind', d); k.location = (-s * B if s > 0 else B, i * .302 + (0 if s > 0 else .302), 0); k.rotation_euler = (0, 0, 0 if s > 0 else math.pi)
            kasten('Sockel', *sorted((s * B, s * (B - .34))), y0, 36, 0, .08, du)
    elif o['tueren']: tu = wandstoff('holz', None, hell=.8); [(kasten('Tuer', *sorted((s * B, s * (B - .05))), y, y + 1., 0, 2.08, tu, .01), kasten('Klinke', *sorted((s * (B - .05), s * (B - .10))), y + .86, y + .92, 1., 1.03, ch, .004)) for s in (-1, 1) for y in np.arange(y0 + 1, 34, 4.2)]
    le = stoff('Leuchte', (.72, .92, 1) if blau else (1, .95, .86), leucht=13); [(kasten('Panel', -.62, .62, y, y + .36, H - .04, H - .01, le), licht('AREA', (0, y + .18, H - .06), 62, lf, (1.2, .36), (0, y + .18, 0))) for i, y in enumerate(np.arange(y0 + 2, 36, 5)) if i % 5 != 3]
    return dict(nebel=((.12, .34, .46) if blau else (.5, .47, .42), 6, 44, .6 if blau else .3), vorne=(32, (.65, .88, 1) if blau else (1, .95, .88)), bel=0, tempo=4, innen=True)
def ort_halle(o):
    leer((.05, .06, .08), .2); B, H = max(8.5, FREI + 4), 3.6; y0 = Y0 - 10; be = foto('concrete_floor_worn_001', 3., hell=.7, rau=(.03, .35) if o['nass'] or WET['nass'] else (.12, .6), ersatz=((.10, .10, .10), (.24, .24, .235), 6.)); boden(be, x=B + 1, y0=y0, y1=62); wa = wandstoff(o['wand'], o['wandFarbe']); de = wandstoff('beton', None, hell=.6); kasten('Decke', -B, B, y0, 60, H, H + .3, de); [kasten('Wand', *sorted((s * B, s * (B + .3))), y0, 60, 0, H, wa) for s in (-1, 1)]; kasten('Ende', -B, B, 58, 58.3, 0, H, wa); f = ED.hexe(o['licht'] or '#dcebff'); st = stoff('Streifen', ED.hexe(o['streifen'] or '#d9a020'), .6); le = stoff('Roehre', f, leucht=26)
    for y in np.arange(y0 + 3, 56, 7.): [(kasten('Saeule', s * 4.6 - .3, s * 4.6 + .3, y - .3, y + .3, 0, H, de, .02), kasten('Band', s * 4.6 - .305, s * 4.6 + .305, y - .305, y + .305, .5, .95, st, .02)) for s in (-1, 1)]; kasten('Traeger', -B, B, y - .2, y + .2, H - .42, H, de, .02)
    for y in np.arange(y0 + 1, 56, 3.5): [(kasten('Roehre', x - .035, x + .035, y - .7, y + .7, H - .5, H - .44, le), licht('AREA', (x, y, H - .52), 58, f, (.12, 1.4), (x, y, 0))) for x in (-2.3, 2.3)]
    [netz('Parkstrich', [(s * 4.9, y - .05, .004), (s * B, y - .05, .004), (s * B, y + .05, .004), (s * 4.9, y + .05, .004)], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], stoff('Weiss', (.7, .7, .68), .6)) for s in (-1, 1) for y in np.arange(y0, 56, 2.6)]
    return dict(nebel=(tuple(x * .28 for x in f), 7, 60, .5), vorne=(45, f), bel=.1, tempo=4, innen=True)
def ort_hoehle(o):
    gl = ED.hexe(o['glut']) if o['glut'] else None; G = tageslicht(h=[('kiara_8_sunset', .62)], st=.55 if gl else .8, ton=(1.5, .58, .16) if gl else None, satt=1.2 if gl else 1, nebel=((.80, .26, .05), 6, 60, .85) if gl else None, vorne=(95, (1, .5, .25)) if gl else None, bel=.1) if o['offen'] else (leer((.02, .025, .035), 1), dict(nebel=((.04, .055, .08), 4, 40, .7), vorne=(60, (.7, .82, 1)), bel=.4))[1]
    m = grund('burned_ground_01', 2.6, ((.02, .016, .014), (.12, .085, .065), 10.), ton=(.75, .6, .55, .5), hell=1.)
    if gl: k = N(m); g = k('NewGeometry').outputs['Position']; wz = k('TexNoise', {'Vector': g, 'Scale': 1.3, 'Detail': 7.}); mx = k('MixRGB', {'Fac': .55, 'Color1': g, 'Color2': wz.outputs['Color']}, blend_type='ADD'); v = k('TexVoronoi', {'Vector': mx.outputs[0], 'Scale': .62}, feature='DISTANCE_TO_EDGE'); r = k('ValToRGB', {'Fac': v.outputs[0]}); r.color_ramp.elements[0].position = 0; r.color_ramp.elements[0].color = (*gl, 1); r.color_ramp.elements[1].position = .022; r.color_ramp.elements[1].color = (0, 0, 0, 1); e = r.color_ramp.elements.new(.008); e.color = (*[x * .55 for x in gl], 1); sx = k('SeparateXYZ', {'Vector': g}); fe = k('MapRange', {'Value': k.r('ABSOLUTE', sx.outputs[0]), 'From Min': 1.2, 'From Max': 2.6}); k.an('Emission Color', r.outputs[0]); k.an('Emission Strength', k.r('MULTIPLY', fe.outputs[0], 17.))
    boden(m, huegel=.5, frei=FREI + .4); fm = [fels_netz(foto('rock_3', 3.4, (*[min(1, x * 1.5) for x in ED.hexe(o['fels'])], .8) if o['fels'] else ((.55, .42, .38, .8) if gl else None), hell=.75, wand=True, ersatz=((.05, .045, .04), (.20, .17, .15), 7.)), 5, .75, i) for i in range(5)]; n = int((60 - Y0) / 1.1)
    for i in range(n): s = -1 if i % 2 else 1; q = random.uniform(1.4, 4.6); kopie(fm[i % 5], (s * (FREI + 1.5 + q * .95 + random.uniform(0, 5 if o['offen'] else 1.5)), Y0 - 6 + i * 1.1, q * random.uniform(-.1, .35)), random.uniform(0, 6), (q, q * random.uniform(.8, 1.3), q * random.uniform(.9, 2.2)))
    if not o['offen']: [kopie(fm[i % 5], (random.uniform(-6, 6), Y0 - 4 + i * 1.0, 6.2 + random.uniform(-.5, 1.4)), random.uniform(0, 6), (random.uniform(2.4, 4), random.uniform(2.4, 4), random.uniform(1., 1.9))) for i in range(int((50 - Y0) / 1.0))]; kopie(fm[0], (0, 58, 4), 0, 14); [licht('POINT', (s * (FREI + 1), y, 1.6), 210, gl or (1, .62, .30), .3) for s in (-1, 1) for y in np.arange(Y0, 40, 7)]
    [kopie(fm[i % 5], (random.choice((-1, 1)) * random.uniform(FREI, 5), random.uniform(Y0 - 4, 30), q * .2), random.uniform(0, 6), q) for i in range(160) for q in [random.uniform(.05, .35)]]
    if gl: teilchen(380, stoff('Funke', (1, .36, .05), leucht=70), .012, (-6, 6), (Y0, 8), (0, 6), .9); [licht('POINT', (s * random.uniform(2.6, 4.5), y, .35), 260, gl, .4) for s in (-1, 1) for y in np.arange(Y0, 20, 6)]
    return dict(G, tempo=7)
def ort_meer(o):
    G = tageslicht(); we = stoff('Meer', (.012, .026, .038), .07); k = N(we); g = k('NewGeometry').outputs['Position']; a = k('TexNoise', {'Vector': g, 'Scale': .9, 'Detail': 9., 'Roughness': .6}); k.an('Normal', k('Bump', {'Height': a.outputs[0], 'Strength': .55 * o['wellen'], 'Distance': .35}).outputs[0]); netz('Meer', [(-900, -300, -1), (900, -300, -1), (900, 1500, -1), (-900, 1500, -1)], [(0, 1, 2, 3)], we)
    if o['steg']:
        pl = foto('weathered_brown_planks', 1.9, (1, .85, .7, .4), hell=.95 if not WET['nass'] else .6, rau=(.05, .45) if WET['nass'] else None, wand=True, ersatz=((.07, .045, .03), (.26, .18, .12), 6.)); B = max(3.3, FREI + .7); y0 = Y0 - 12; [kasten('Planke', -B + random.uniform(-.04, .04), B + random.uniform(-.04, .04), y, y + .152, -.05, random.uniform(-.004, .004), pl, .005) for y in np.arange(y0, 18.4, .165)]
        for s in [q for q in (-1, 1) if not kamseite(q)]: [kasten('Pf', s * (B - .15) - .06, s * (B - .15) + .06, y - .06, y + .06, -1.2, 1.12, pl, .012) for y in np.arange(y0, 19, 2)]; [kasten('Gel', s * (B - .15) - .07, s * (B - .15) + .07, y0, 18.6, z, z + d, pl, .01) for z, d in ((1.1, .05), (.6, .035))]
        [kasten('Gel', -B, B, 18.3, 18.42, z, z + d, pl, .01) for z, d in ((1.1, .05), (.6, .035))]; o['laternen'] and laternen(B - .35, 10, 2.6, watt=60, y1=18)
    else:      # Strand: nasser Sand, links Land, rechts Wasser
        m = foto('sand_01', 3., rau=(.12, .8), ersatz=((.30, .22, .14), (.55, .43, .29), 10.)); v = []; nx, ny = 60, 60; [v.append((X, Y, (.0 if X < 4 else -(X - 4) * .09) + max(0, -X - 6) * .10 + .03 * rausch.noise((X * .5, Y * .5, 1)))) for j in range(ny + 1) for i in range(nx + 1) for X, Y in [(-40 + 62 * i / nx, Y0 - 20 + (200 - Y0) * j / ny)]]; netz('Strand', v, [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)], m, 60)
    o['inseln'] and berge(berg_stoff(0), 420, 46, saat=7); return dict(G, tempo=6)
def ort_buehne(o):
    leer((.004, .004, .006), 1); m = stoff('Buehne', (.012, .012, .014), .10, 0, .5); k = N(m); a = k('TexNoise', {'Vector': k('NewGeometry').outputs['Position'], 'Scale': 2.2, 'Detail': 8.}); k.an('Roughness', k('MapRange', {'Value': a.outputs[0], 'To Min': .04, 'To Max': .28}).outputs[0]); boden(m, x=40, y0=-40, y1=60); f = [ED.hexe(x) for x in (o['licht'] if isinstance(o['licht'], (list, tuple)) else [o['licht'] or '#8fb6ff', '#ffb070'])]; r = Matrix.Rotation(math.radians(AZ), 3, 'Z')
    for i, x in enumerate(np.linspace(-6, 6, 7)): c = f[i % len(f)]; p = r @ Vector((x, 9, 3.4)); q = rohr('Roehre', tuple(p + Vector((0, 0, -3.2))), tuple(p + Vector((0, 0, 3.2))), .035, stoff('Roehre', c, leucht=22)); licht('AREA', tuple(p), 260, c, (.3, 6), (0, 0, .6))
    licht('AREA', tuple(r @ Vector((0, 1, 6))), 420, (1, 1, 1), (5, 2.2), (0, 0, .5)); return dict(nebel=(tuple(x * .10 for x in f[0]), 5, 40, .55), vorne=(70, (1, .97, .93)), bel=.15, tempo=0)
ORTE = dict(strasse=(ort_strasse, dict(ferne='berge', haeuser=True, zaun=True, laternen=False, nass=False)), stadt=(ort_stadt, dict(neon=None, hoch=26, nass=False)), dorf=(ort_dorf, {}), wald=(ort_wald, dict(art='nadel', dicht=1.)), feld=(ort_feld, dict(gras='gold', brand=False, baeume=True, ferne=None)), berge=(ort_berge, dict(schnee=True)), wueste=(ort_wueste, dict(felsen=True, staub=True)),
    raum=(ort_raum, dict(breite=7.4, tiefe=7.2, hoch=3.7, wand='tapete', wandFarbe=None, boden='beton', bodenFarbe=None, fenster=2, schmutz=1., lampe=False)), flur=(ort_flur, dict(art='schule', spinde='#406c80', tueren=True, wandFarbe=None)), halle=(ort_halle, dict(wand='beton', wandFarbe=None, licht=None, streifen=None, nass=True)), hoehle=(ort_hoehle, dict(glut='#ff8a1c', offen=True, fels=None)), meer=(ort_meer, dict(steg=True, laternen=True, wellen=1., inseln=False)), buehne=(ort_buehne, dict(licht=None)))
class Dazu:      # S in welt(..., dazu=lambda S: ...): eigene Dinge in Metern, x rechts, y nach hinten, z oben
    def stoff(s, art='holz', farbe=None, leucht=0):
        if leucht: return stoff('Eigen', ED.hexe(farbe or '#ffffff'), leucht=leucht)
        if art in WANDFOTO: return wandstoff(art, farbe)
        return stoff('Eigen', ED.hexe(farbe or '#808080'), {'metall': .25, 'lack': .3, 'glas': .03, 'matt': .85}.get(art, .55), 1 if art == 'metall' else 0, 1 if art == 'lack' else 0)
    def kasten(s, x, y, z, b, t, h, m=None): return kasten('Eigen', x - b / 2, x + b / 2, y - t / 2, y + t / 2, z, z + h, m or s.stoff(), min(b, t, h) * .04)
    def kugel(s, x, y, z, r, m=None): return kopie(kugel_netz('Eigen', m or s.stoff('matt'), 4), (x, y, z), 0, r)
    def rohr(s, a, b, r, m=None): return rohr('Eigen', a, b, r, m or s.stoff('metall'))
    def licht(s, x, y, z, watt=100, farbe='#ffffff'): return licht('POINT', (x, y, z), watt, farbe, .15)
    def modell(s, datei, x, y, dreh=0, gross=None):
        d = ED.ding_vorbereiten(datei if os.path.isabs(datei) else os.path.join(PROJEKT, datei), gross=gross, lampen='keine'); w = d['wagen']; w.name = 'EigenModell'; w.location = (x, y, 0); w.rotation_euler = (0, 0, math.radians(dreh))
        for q in d['raeder']: p = q['o'].location.copy(); q['o'].parent = w; q['o'].location = p
        return w
# ---------- Eine Welt bauen ----------
def rechner(s, g):      # Grafikkarte: OptiX, CUDA, HIP, sonst Prozessor
    s.render.engine = 'CYCLES'; cy = s.cycles; cy.device = 'CPU'; an = 'Prozessor'; p = C.preferences.addons['cycles'].preferences
    for a in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try:
            p.compute_device_type = a; p.get_devices(); d = [x for x in p.devices if x.type == a]
            if d: [setattr(x, 'use', x.type == a) for x in p.devices]; cy.device = 'GPU'; an = a; break
        except Exception: pass
    cy.samples = g; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; cy.use_denoising = True
    try: cy.denoiser = 'OPTIX' if an == 'OPTIX' else 'OPENIMAGEDENOISE'
    except Exception: pass
    cy.max_bounces = 6; cy.diffuse_bounces = 3; cy.glossy_bounces = 3; cy.transmission_bounces = 5; cy.transparent_max_bounces = 16; cy.sample_clamp_indirect = 4; cy.caustics_reflective = cy.caustics_refractive = False; cy.use_light_tree = True; s.render.use_persistent_data = True; s.render.use_motion_blur = True; s.render.motion_blur_shutter = .38; return an
def luft(f, a, tief, k):      # Nebel ueber die Entfernung und Schein, fuer Blender 4 und 5
    s = S(); s.view_layers[0].use_pass_mist = True; mi = s.world.mist_settings; mi.start = a; mi.depth = tief; mi.falloff = 'QUADRATIC' if tief > 50 else 'LINEAR'
    if hasattr(s, 'compositing_node_group'): t = D.node_groups.new('Bild', 'CompositorNodeTree'); s.compositing_node_group = t; t.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor'); aus = t.nodes.new('NodeGroupOutput')
    else: s.use_nodes = True; t = s.node_tree; t.nodes.clear(); aus = t.nodes.new('CompositorNodeComposite')
    def kn(*namen):
        for n in namen:
            try: return t.nodes.new(n)
            except Exception: pass
        raise RuntimeError('Knoten fehlt: ' + namen[0])
    r = t.nodes.new('CompositorNodeRLayers'); m = kn('CompositorNodeMath', 'ShaderNodeMath'); m.operation = 'MULTIPLY'; m.inputs[1].default_value = k; m.use_clamp = True; t.links.new(r.outputs['Mist'], m.inputs[0]); x = kn('CompositorNodeMixRGB', 'ShaderNodeMix')
    if x.bl_idname == 'ShaderNodeMix': x.data_type = 'RGBA'; e, a_, b_, o_ = x.inputs[0], x.inputs[6], x.inputs[7], x.outputs[2]
    else: e, a_, b_, o_ = x.inputs[0], x.inputs[1], x.inputs[2], x.outputs[0]
    b_.default_value = (*f, 1); t.links.new(m.outputs[0], e); t.links.new(r.outputs['Image'], a_); g = t.nodes.new('CompositorNodeGlare')
    try:
        if 'Type' in g.inputs: g.inputs['Type'].default_value = 'Bloom'
        else: g.glare_type = 'BLOOM'
    except Exception:
        try: g.glare_type = 'FOG_GLOW'
        except Exception: pass
    for n, w in (('Strength', .35), ('Threshold', 1.2)):
        if n in g.inputs: g.inputs[n].default_value = w
    t.links.new(o_, g.inputs['Image']); t.links.new(g.outputs['Image'], aus.inputs[0])
def bauen(q):
    global Q, F0, F1, FPS, Y0, FREI, AZ, WET, WEG, KAM
    bpy.ops.wm.read_factory_settings(use_empty=True); FEHLT_WELT.clear(); s = S(); Q = q; FPS = FILM['fps']; F0, F1 = round(q['von'] * FPS), round(q['bis'] * FPS); random.seed(q['nr'] * 77); WET = dict(WETTER[q['wetter']]); az = winkel(q['ansicht'])
    try: C.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    except Exception: pass
    s.render.fps = FPS; s.render.resolution_x, s.render.resolution_y = FILM['breite'], FILM['hoehe']; s.frame_start, s.frame_end = F0, F1
    dg = q['ding'].bauen() if q['ding'] else None; W, L, H = (dg['W'], dg['L'], dg['H']) if dg else (1, 1, 1.6); fahr = bool(dg and dg['fahrzeug'])
    innen = q['ort'] in ('raum', 'flur', 'halle'); ding_dreh = az if innen and abs(az) > 25 and abs(az) < 155 or q['ort'] == 'buehne' else 0; AZ = 0 if ding_dreh else az; quer = (W * abs(math.cos(math.radians(ding_dreh))) + L * abs(math.sin(math.radians(ding_dreh)))) if ding_dreh else W; FREI = max(1.2, quer / 2 + .78)
    tempo = q['tempo'] if q['tempo'] is not None else {'strasse': 11, 'stadt': 8, 'dorf': 7, 'wald': 8, 'feld': 9, 'berge': 11, 'wueste': 12, 'raum': 1.6, 'flur': 4, 'halle': 4, 'hoehle': 7, 'meer': 6, 'buehne': 0}[q['ort']]
    if not fahr or ding_dreh: tempo = 0 if q['tempo'] is None or ding_dreh else q['tempo']
    if innen: tempo = min(tempo, 4.5)
    schlag = FILM['schlag'][1] or .5; wi = q['wippen'] or {}; P = float(wi.get('zeit') or 2 * schlag); PH = float(wi.get('phase') or 0); wx = min(.10, float(wi.get('x', .05 if q['wippen'] else 0))); HUB = wx * W * .62 if fahr else wx * W * 1.6; KIPP = math.radians(min(1.7, float(wi.get('dreh', 0)) * .25) if fahr else float(wi.get('dreh', 0))); schau = math.radians(ding_dreh); RAD = []
    # ---- Kamera: Abstand und Verschiebung so rechnen, dass das Hauptding im gemessenen Kasten steht ----
    B_, H_ = FILM['breite'], FILM['hoehe']; mx = max(B_, H_); linse = 50.; fx, fy = linse / 36 * mx / B_, linse / 36 * mx / H_; pts = (np.array(dg['punkte']) if dg else np.array([(x, y, z) for x in (-.4, .4) for y in (-.3, .3) for z in (0, 1.7)])).astype(float); Rz = lambda a: np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]]); pts = pts @ Rz(schau).T; k0, k1, k2, k3 = [float(x) for x in q['kasten']]; kb, kh = max(.08, k2 - k0), max(.08, k3 - k1); r = math.radians(AZ); hoch = .68 * H if H < 2.2 else .55 * H; ziel = .45 * H
    def projekt(d, p=pts):
        auge = np.array([math.sin(r) * d, -math.cos(r) * d, hoch]); v = np.array([0, 0, ziel]) - auge; v /= np.linalg.norm(v); re = np.cross(v, [0, 0, 1]); re /= np.linalg.norm(re); ob = np.cross(re, v); q_ = p - auge; t = np.maximum(.05, q_ @ v); return .5 + fx * (q_ @ re) / t, .5 - fy * (q_ @ ob) / t, (q_ @ v).min()
    nah_ = float(q['nah'] or (1.35 if k0 < .035 and k2 > .92 and kh > .6 else 1)); soll = math.sqrt(min(1, kb) * min(1, kh)) * nah_; lo, hi = .3, 400.; zoom = {'ran': 1, 'weg': 1}.get(q['fahrt'], 0) * max(.05, min(.3, q['weit'])); eng = 1 - zoom / 2 - .018      # eng: so nah kommt die Kamera hoechstens, auch dann muss alles im Bild bleiben      # Kasten geht ueber die ganze Breite: Nahaufnahme, das Ding darf hinausragen
    for _ in range(60):
        d = math.sqrt(lo * hi); x, y, nah = projekt(d); b, h = np.ptp(x), np.ptp(y); x2, _, nah2 = projekt(d * eng); zu = nah < .25 or nah2 < .2 or np.ptp(x2) > (.93 - 2 * HUB * fx / max(.4, nah2)) * nah_ ** 1.6 or math.sqrt(b * h) > soll or b > (.80 - 2 * HUB * fx / max(.5, nah)) * nah_ ** 1.6 or h > .82 * nah_; lo, hi = (d, hi) if zu else (lo, d)
    d = hi; x, y, nah = projekt(d); x2, _, nah2 = projekt(d * eng); mitte = lambda v: (v.min() + v.max()) / 2; hb, hh = np.ptp(x2) / 2 + HUB * fx / max(.4, nah2), np.ptp(y) / 2; cx = min(max((k0 + k2) / 2, hb + .02), .98 - hb) if hb < .48 else .5; cy = min(max((k1 + k3) / 2, hh + .08), .91 - hh) if hh < .41 else .5
    KAM = abs(math.sin(r)) * d + 1.6 if abs(math.sin(r)) > .3 else 0; WEG = tempo * (q['bis'] - q['von']); Y0 = -WEG - 12 - 60 * abs(math.sin(r / 2));      # KAM: so weit steht die Kamera seitlich, dort muss es frei und flach sein
    vor = set(D.objects); reg = dict(ORTE[q['ort']][1]); reg.update(q['optionen']); G = ORTE[q['ort']][0](reg)
    if q['wetter'] == 'schnee' and not innen: teilchen(700, stoff('Flocke', (.95, .97, 1), leucht=.8), .010, (-7, 7), (Y0, 8), (0, 6), -1.1, .4, 1)
    if q['wetter'] == 'regen' and not innen: teilchen(500, stoff('Tropfen', (.7, .8, .95), .1, leucht=.5), .0035, (-6, 6), (Y0, 6), (0, 9), -9, .02, 60)
    if q['dazu']: q['dazu'](Dazu())
    kulisse = [o for o in D.objects if o not in vor and o.type == 'MESH']; fahrt = neu('FAHRT'); lenk = neu('LENK'); lenk.parent = fahrt; feder = neu('FEDER'); feder.parent = lenk; feder.location = (0, 0, .32 if fahr else 0); C.view_layer.update()
    if dg:
        w = dg['wagen']; w.parent = feder; w.location = (0, 0, -.32 if fahr else 0); lenk_dreh = schau
        for z in dg['raeder']: st = neu('STEUER'); st.parent = lenk; st.location = z['o'].location; z['o'].parent = st; z['o'].location = (0, 0, 0); z['o'].rotation_mode = 'AXIS_ANGLE'; RAD.append((z['o'], st, z['achse'], z['R'], z['vorn']))
    EIN = min(math.radians(4), 2.8 * HUB * (2 * math.pi / P) ** 2 / max(tempo, 5.5) ** 2) if tempo else 0
    cd = D.cameras.new('K'); cam = neu('K', cd); cam.parent = fahrt; s.camera = cam; cd.sensor_width = 36; cd.lens = linse; cd.shift_x = (mitte(x) - cx) * B_ / mx; cd.shift_y = (cy - mitte(y)) * H_ / mx; cd.clip_end = 3000; cd.dof.use_dof = True; cd.dof.aperture_fstop = (4.8 if innen else 3.4) * max(1, 1 / max(.4, min(2, d / 5)))
    ran = {'ran': -1, 'weg': 1}.get(q['fahrt'], 0) * max(.05, min(.3, q['weit'])) * d; seit = {'links': -1, 'rechts': 1}.get(q['fahrt'], 0) * .06 * d; auf = (q['fahrt'] == 'hoch') * .08 * d; s1, s0 = schlag, FILM['schlag'][0]
    for fr in range(F0 - 2, F1 + 3):
        t = (fr - F0) / FPS; tg = fr / FPS; u = max(0, min(1, (fr - F0) / max(1, F1 - F0))); w = 2 * math.pi * (tg / P + PH); x_ = HUB * math.sin(w); vx = HUB * math.cos(w) * 2 * math.pi / P; gier = math.atan2(vx, max(tempo, 5.5)) if fahr and tempo else 0; sch = (tg - s0) / s1; stoss = math.exp(-(sch - math.floor(sch)) * 5) if q['wippen'] else 0
        fahrt.location = (0, -tempo * t, 0); fahrt.keyframe_insert('location', frame=fr); lenk.location = (x_, 0, 0); lenk.rotation_euler = (0, 0, gier + schau); lenk.keyframe_insert('location', frame=fr); lenk.keyframe_insert('rotation_euler', frame=fr); ruettel = 1 if tempo else 0
        feder.rotation_euler = (math.radians((.35 * stoss if fahr else 0) + .12 * ruettel * rausch.noise((tg * 5, 1, q['nr']))), KIPP * math.cos(w) if fahr else KIPP * math.sin(w), 0); feder.location = (0, 0, (.32 - .010 * stoss if fahr else 0) + .005 * ruettel * rausch.noise((tg * 7, 5, q['nr']))); feder.keyframe_insert('rotation_euler', frame=fr); feder.keyframe_insert('location', frame=fr)
        for o, st, a, ra, vorn in RAD: o.rotation_axis_angle = (tempo * t / ra, *a); o.keyframe_insert('rotation_axis_angle', frame=fr); st.rotation_euler = (0, 0, -EIN * math.sin(w) if vorn else 0); st.keyframe_insert('rotation_euler', frame=fr)
        e = d + ran * (u - .5) - .016 * d * stoss; wk = lambda i: rausch.noise((tg * 1.3, i, q['nr'])) * .0024 * d; p = Vector((math.sin(r) * e + math.cos(r) * (wk(1) + seit * (u - .5)), -math.cos(r) * e + math.sin(r) * (wk(1) + seit * (u - .5)), hoch + wk(2) + auf * (u - .5))); cam.location = p; cam.rotation_euler = (Vector((0, 0, ziel)) - p).to_track_quat('-Z', 'Y').to_euler(); cam.keyframe_insert('location', frame=fr); cam.keyframe_insert('rotation_euler', frame=fr); cd.dof.focus_distance = max(.2, float(projekt(e)[2])); cd.dof.keyframe_insert('focus_distance', frame=fr)
    # ---- Licht von vorn, Scheinwerfer ----
    vw, vf = G['vorne']; vw *= q['vorne'] * max(.25, (d / 5.2) ** 1.2); M = Matrix.Rotation(r, 3, 'Z'); f = d / 5.2
    VL = []
    for p, a, g_ in (((-1.6, -7.6, 2.5), .62, (2.6, 1.6)), ((2.6, -5.2, 1.7), .38, (1.2, 2.2))): VL.append(licht('AREA', tuple(M @ (Vector(p) * f)), vw * a, vf, (g_[0] * f, g_[1] * f), (0, 0, ziel), fahrt))
    au = augen_lesen(q['augen']); zorn = any(x[2] for x in au); LA = dg['lampen'] if dg else {}; ton = ED.hexe(q['lampen']) if q['lampen'] and q['lampen'] != 'aus' else (1, .80, .52); kern = tuple(x + (1 - x) * (.45 if q['lampen'] else .85) for x in ton); gelb = ((1, .47, 0), (1, .71, .45)) if zorn and not q['lampen'] else None
    if LA and q['lampen'] != 'aus':
        bi = range(F0 - 1, F1 + 2); wert = lambda s_, fr: augen_wert(au, fr / FPS, s_)
        hat_led = any(x[1] for x in dg['stoffe'])      # eigene LED-Streifen: die uebrige Lampe glimmt dann nur, sonst ueberstrahlt alles
        for m, led in dg['stoffe']: ED.lampe_licht(m, dg['wagen'], LA[1], wert, bi, ton, kern, 3.6 if led else 3.2 if hat_led else 10, led, gelb)
        if Q['zeit'] in ('nacht', 'daemmerung', 'abend') or innen: [ED.ruecklicht(m, dg['wagen'], L, 5 if Q['zeit'] == 'nacht' or innen else 3) for m in dg['hinten'] if m not in [x[0] for x in dg['stoffe']]]
        for o in dg['teile']:
            if any(m in [x[0] for x in dg['stoffe']] for m in o.data.materials): o.visible_diffuse = len(o.data.polygons) > 60000 or len(dg['teile']) < 12
        for s_ in (-1, 1):
            b = LA[s_]; o = Vector((s_ * (b['x'][0] + b['x'][1]) / 2, b['y'] - .12, (b['z'][0] + b['z'][1]) / 2)); l = licht('SPOT', tuple(o), 1, kern, .06, tuple(o + Vector((s_ * .3, -6, -.75))), None, spot_size=math.radians(150), spot_blend=1.); l.parent = dg['wagen']
            for fr in bi: l.data.energy = 42 * max(.004, wert(s_, fr)[0]); l.data.keyframe_insert('energy', frame=fr)
    f, a, tief, k = G['nebel']; luft(f, d + a * .8, tief, k); an = rechner(s, int(opt('--spp', '44'))); s.view_settings.view_transform = 'AgX'
    try: s.view_settings.look = 'AgX - Medium High Contrast'
    except Exception: pass
    s.view_settings.exposure = G['bel'] + q['helligkeit']; i = s.render.image_settings
    try: i.media_type = 'IMAGE'
    except Exception: pass
    i.file_format = 'JPEG'; i.quality = 96; C.view_layer.update(); return dict(dg=dg, kulisse=kulisse, cam=cam, lenk=lenk, RAD=RAD, d=d, LA=LA, vorne=VL, ton=ton, zorn=bool(gelb), au=au, tempo=tempo, geraet=an, innen=innen, nah=nah_, pts=pts, hoch=hoch, schau=schau)
# ---------- Pruefen ohne Rendern ----------
def bild_punkt(cam, p):
    from bpy_extras.object_utils import world_to_camera_view as w; q = w(S(), cam, p); return q.x, 1 - q.y, q.z
def pruefen(q, b):      # Kippen der Raeder, Hauptding im Bild, nichts dazwischen oder im Weg, Boden. Gibt Meldungen und die Spur je Bild
    M = []; dg = b['dg']; cam = b['cam']; spur = {}; k = []; wag = dg and dg['wagen']; P = [Vector(p) for p in (dg['punkte'][::6] if dg else [])]; s = S(); weg = set(); verdeckt = {}; name = 'Welt %d (Zeile %d)' % (q['nr'], q['zeile'])
    kul = []
    for o in b['kulisse']:
        c = [o.matrix_world @ Vector(e) for e in o.bound_box]; lo, hi = Vector([min(p[i] for p in c) for i in range(3)]), Vector([max(p[i] for p in c) for i in range(3)])
        if max(hi - lo) < 14 and hi.z > .10 and hi.z > -.5: kul.append((o, lo, hi, (lo + hi) / 2, (hi - lo).length / 2))
    eier = {o: [] for o, *_ in b['RAD']}
    for fr in range(F0, F1):
        s.frame_set(fr); e = {}
        if not dg: spur[fr] = e; continue
        W_ = wag.matrix_world; xy = [bild_punkt(cam, W_ @ p) for p in P]; x, y = [p[0] for p in xy], [p[1] for p in xy]; e['k'] = [round(v, 4) for v in (min(x), min(y), max(x), max(y))]
        for s_ in ((-1, 1) if b['LA'] else ()):
            l = b['LA'][s_]; c = Vector((s_ * (l['x'][0] + l['x'][1]) / 2, l['y'], (l['z'][0] + l['z'][1]) / 2)); hw, hh = (l['x'][1] - l['x'][0]) / 2, (l['z'][1] - l['z'][0]) / 2; vorn = ((W_.to_3x3() @ Vector((0, -1, 0))).dot((cam.matrix_world.translation - W_ @ c).normalized())) > .12
            if vorn: e['L' if s_ < 0 else 'R'] = [round(v, 5) for p in (c, c + Vector((hw, 0, 0)), c + Vector((0, 0, hh))) for v in bild_punkt(cam, W_ @ p)[:2]]
        if b['zorn'] and b['LA'] and max(augen_wert(b['au'], fr / FPS, s_)[4] for s_ in (-1, 1)) > .5: e['z'] = 1
        spur[fr] = e
        for o, st, a, ra, vorn in b['RAD']: v = b['lenk'].matrix_world.to_3x3().inverted() @ (o.matrix_world.to_3x3() @ a); eier[o].append((math.degrees(math.asin(max(-1, min(1, v.z)))), math.degrees(math.asin(max(-1, min(1, v.y))))))
        if (fr - F0) % 5 == 0:      # freie Sicht: Was ganz nah an der Kamera oder in der Fahrspur steht, kommt weg, ebenso alles, was ein Sehstrahl zum Hauptding trifft
            K = cam.matrix_world.inverted(); vor = W_.translation; auge = cam.matrix_world.translation
            for o, lo, hi, m, r in kul:
                if o in weg: continue
                t = -(K @ m).z
                if -r < t < 1.2 + r and (m - auge).length < r + .45: weg.add(o); o.hide_set(True); continue
                if not b['innen'] and lo.x < dg['W'] / 2 + .05 and hi.x > -dg['W'] / 2 - .05 and abs(m.y - vor.y) < dg['L'] / 2 + r and hi.z > .12 and lo.z < dg['H'] - .1 and abs(m.x) - r < dg['W'] / 2: weg.add(o); o.hide_set(True)
            klein_ = {z[0] for z in kul}; dgr = C.evaluated_depsgraph_get()
            for p in P[::2] + [Vector((0, 0, dg['H'] / 2))]:
                p = W_ @ p; ri = p - auge; la = ri.length; ri /= la
                for _ in range(8):
                    t_, wo_, _n, _i, o, _m = s.ray_cast(dgr, auge + ri * .05, ri, distance=la - .25); o = o and D.objects.get(o.name)
                    if not t_ or o not in klein_: 
                        if t_ and o in b['kulisse'] and max(o.dimensions) > 14 and not o.name.startswith(('Boden', 'Meer', 'Duenen', 'Strand', 'Strasse')): verdeckt[o.name] = verdeckt.get(o.name, 0) + 1
                        break
                    weg.add(o); o.hide_set(True); dgr = C.evaluated_depsgraph_get()
    for o in weg: o.hide_render = True
    if weg: M.append('INFO %s: %d Dinge der Kulisse ausgeblendet, sie standen vor der Kamera oder im Weg' % (name, len(weg)))
    if sum(verdeckt.values()) > 4 * max(1, (F1 - F0) // 5): M.append('ACHTUNG %s: %s steht zwischen Kamera und Hauptding. Raum groesser (breite=, tiefe=) oder ansicht="vorn"' % (name, max(verdeckt, key=verdeckt.get)))
    for o, l in eier.items():
        a = max(x[0] for x in l) - min(x[0] for x in l); ruck = max([abs(x[1] - y[1]) for x, y in zip(l, l[1:])] or [0])
        if a > .3 or ruck > 2: M.append('FEHLER %s: Rad %s eiert (kippt %.1f Grad, Ruck %.1f)' % (name, o.name, a, ruck))
    if dg and spur:
        K = np.array([e['k'] for e in spur.values() if 'k' in e]); l, r_ = float(K[:, 0].min()), float(K[:, 2].max()); gr = float(np.median((K[:, 2] - K[:, 0]))), float(np.median(K[:, 3] - K[:, 1]))
        if (l < -.005 or r_ > 1.005) and b['nah'] <= 1.05: M.append('FEHLER %s: das Hauptding ragt seitlich aus dem Bild (%.2f bis %.2f). wippen x kleiner oder kasten schmaler' % (name, l, r_))
        if gr[0] * gr[1] < .012: M.append('ACHTUNG %s: das Hauptding ist winzig (%.0f %% breit). kasten groesser' % (name, gr[0] * 100))
        z = min((wag.matrix_world @ Vector(p)).z for p in dg['punkte']); s.frame_set(F0)
        if dg['fahrzeug'] and abs(min(q_['o'].matrix_world.translation.z - q_['R'] for q_ in dg['raeder'])) > .03: M.append('FEHLER %s: die Raeder stehen nicht auf dem Boden' % name)
    return M, spur
# ---------- Belichtung an die Vorlage anpassen ----------
def belichten(q, aus, b, spur):
    s = S(); r = s.render; alt = (r.resolution_x, r.resolution_y, s.cycles.samples, r.filepath, r.use_motion_blur, s.view_settings.exposure); B_, H_ = 96, max(32, round(96 * alt[1] / alt[0])); r.resolution_x, r.resolution_y = B_, H_; s.cycles.samples = 14; r.use_motion_blur = False; mitte = (F0 + F1) // 2; s.frame_set(mitte); weit, mehr = 0., 1.; hell = np.array((.3, .59, .11))
    def messen():
        r.filepath = os.path.join(aus, '.mess%d.jpg' % q['nr']); bpy.ops.render.render(write_still=True); i = D.images.load(r.filepath); p = (np.array(i.pixels[:], np.float32).reshape(H_, B_, i.channels)[::-1, :, :3] @ hell) * 255; D.images.remove(i); return p
    if q['stimmung']:
        ziel = [float(np.dot([q['stimmung'][j][k] for j in range(3)], hell)) for k in (3, 4)]
        for _ in range(2): s.view_settings.exposure = alt[5] + weit; p = messen(); ist = np.percentile(p, (50, 75)); weit = max(-1.2, min(1.3, weit + .5 * float(np.mean([math.log2((z + 14) / (i + 14)) for z, i in zip(ziel, ist)]))))
    s.view_settings.exposure = alt[5] + weit; k = (spur.get(mitte) or {}).get('k')
    if k and b['vorne']:      # Hauptding im Dunkeln verschwunden: Licht von vorn anheben, hoechstens siebenfach
        for _ in range(2):
            p = messen(); x0, y0, x1, y1 = [max(0, min(1, v)) for v in k]; f = p[int((y0 + (y1 - y0) * .15) * H_):max(int((y0 + (y1 - y0) * .15) * H_) + 2, int(y1 * H_)), int((x0 + (x1 - x0) * .12) * B_):max(int((x0 + (x1 - x0) * .12) * B_) + 2, int((x0 + (x1 - x0) * .88) * B_))]; w = float(np.percentile(f, 50)) if f.size else 99
            if w > 42: break
            neu_ = min(7., mehr * min(4., (56 / max(6., w)) ** 1.5)); [setattr(l.data, 'energy', l.data.energy * neu_ / mehr) for l in b['vorne']]; mehr = neu_
    os.path.exists(r.filepath) and os.remove(r.filepath); r.resolution_x, r.resolution_y, s.cycles.samples, r.filepath, r.use_motion_blur = alt[:5]; return '%.3f %.3f' % (weit, mehr)
def fingerabdruck(q, klein=None, spp=None):      # aendert sich an der Szene, am Modell oder am Baukasten etwas, gelten alte Bilder nicht mehr
    import hashlib; d = q['ding']; z = lambda p: [os.path.getsize(p), int(os.path.getmtime(p))] if os.path.exists(p) else 0; k = {a: b for a, b in q.items() if a not in ('ding', 'zeile', 'dazu', 'farbtreue', 'blitz')}
    k.update(film=[FILM[a] for a in ('breite', 'hoehe', 'fps', 'schlag')], d=[d.datei, d.w, z(d.datei)] if d else 0, kit=[hashlib.sha1(open(os.path.join(HIER, f), 'rb').read()).hexdigest() for f in ('echtfilm.py', 'echtding.py')], quelle=open(QUELLE, encoding='utf-8').read() if q['dazu'] else '', klein=klein or opt('--klein', '1'), spp=spp or opt('--spp', '44')); return hashlib.sha1(json.dumps(k, sort_keys=True, default=json_gut).encode()).hexdigest()
def gueltig(q, aus, klein=None, spp=None):      # Bilder dieser Szene stimmen noch: nichts geaendert, und kein Material, das damals fehlte, ist inzwischen da
    p = os.path.join(aus, 'stand%d.txt' % q['nr']); f = os.path.join(aus, 'fehlt%d.txt' % q['nr'])
    return os.path.exists(p) and open(p).read() == fingerabdruck(q, klein, spp) and not (os.path.exists(f) and any(material_da(n) for n in open(f).read().split()))
def alt_weg(q, aus):
    p = os.path.join(aus, 'stand%d.txt' % q['nr']); neu_ = fingerabdruck(q)
    if not gueltig(q, aus) or '--neu' in A: [os.remove(os.path.join(aus, f)) for f in os.listdir(aus) if f.startswith('w%02d_b' % q['nr']) or f in ('spur%d.json' % q['nr'], 'belichtung%d.txt' % q['nr'], 'fehlt%d.txt' % q['nr'])]; open(p, 'w').write(neu_)
def aufschriften():      # Namen und Schriften gegenpruefen. Am 31.12.2026 stand "Passat" ueber dem BMW, beide Autos hatten dasselbe Kennzeichen, und zwei Schriften lagen uebereinander
    M = []; D_ = list({id(q['ding']): q['ding'] for q in WELTEN if q['ding']}.values()); W_ = {id(d): set(re.findall(r'[a-z0-9]{3,}', os.path.splitext(os.path.basename(d.datei))[0].lower())) for d in D_}; sch = [d.w.get('schild') for d in D_ if d.w.get('schild')]
    if len(sch) > 1 and len(set(sch)) < len(sch): M.append('ACHTUNG: zwei verschiedene Fahrzeuge haben dasselbe Kennzeichen "%s". Hat der Nutzer mehrere Namen genannt, bekommt jedes seinen eigenen' % sch[0])
    for i, t in enumerate(TEXTE):
        s = ''.join(str(x[0]) for x in t['t']); b = t['bis'] if t['bis'] is not None else 1e9; w = set(re.findall(r'[a-z0-9]{3,}', s.lower()))
        for q in WELTEN:
            if not q['ding'] or min(b, q['bis']) - max(t['ab'], q['von']) < .3: continue
            eigen = W_[id(q['ding'])]; fremd = set().union(*[W_[id(d)] for d in D_ if d is not q['ding']] or [set()]) - eigen
            if w & fremd and not w & eigen: M.append('ACHTUNG Zeile %d: ueber der Szene mit %s steht "%s". Falscher Name' % (t['zeile'], os.path.basename(q['ding'].datei), s.strip()))
        for u in TEXTE[i + 1:]:
            c = u['bis'] if u['bis'] is not None else 1e9; k, l = t['kasten'], u['kasten']; ix, iy = min(k[2], l[2]) - max(k[0], l[0]), min(k[3], l[3]) - max(k[1], l[1])
            if min(b, c) - max(t['ab'], u['ab']) > .2 and ix > .02 and iy > .01 and ix * iy > .35 * min((k[2] - k[0]) * (k[3] - k[1]), (l[2] - l[0]) * (l[3] - l[1])): M.append('FEHLER Zeile %d und %d: zwei Schriften liegen uebereinander' % (t['zeile'], u['zeile']))
    return list(dict.fromkeys(M))
def json_gut(o): return o.tolist() if hasattr(o, 'tolist') else str(o)
def los():
    aus = os.path.abspath(opt('--aus', os.path.join(PROJEKT, 'bilder'))); os.makedirs(aus, exist_ok=True); wahl = [int(x) for x in opt('--welten', '').split(',') if x] or [q['nr'] for q in WELTEN]; stopp = opt('--stopp'); kl = float(opt('--klein', '1')); nur = '--nur-pruefen' in A; halt = lambda: bool(stopp and os.path.exists(stopp))
    WELTEN or fehler('In film.py steht keine welt(...)')
    for a, b in zip(WELTEN, WELTEN[1:]): abs(a['bis'] - b['von']) < .02 or print('PRUEF ACHTUNG Zeile %d: zwischen %.2f und %.2f s ist eine Luecke oder Ueberschneidung' % (b['zeile'], a['bis'], b['von']))
    FILM['dauer'] = max(q['bis'] for q in WELTEN) if abs(FILM['dauer'] - max(q['bis'] for q in WELTEN)) > .3 and '--dauer-lassen' not in A else FILM['dauer']
    bi = opt('--bilder', 'alle'); liste = lambda q: (lambda a, b: list(range(a, b)) if bi == 'alle' else sorted({a + round((b - a - 1) * float(x)) for x in bi.split(',')}))(round(q['von'] * FILM['fps']), round(q['bis'] * FILM['fps'])); datei = lambda q, fr: os.path.join(aus, 'w%02d_b%05d.jpg' % (q['nr'], fr))
    stimmt = lambda q: gueltig(q, aus); haupt = os.path.join(PROJEKT, 'bilder')
    offen_ = lambda q: 0 if q['nr'] not in wahl else sum(not os.path.exists(datei(q, fr)) for fr in liste(q)) if stimmt(q) else len(liste(q))
    print('FILM ' + json.dumps(dict({k: v for k, v in FILM.items() if k != 'material'}, texte=[dict(t, bis=t['bis'] if t['bis'] is not None else FILM['dauer']) for t in TEXTE], welten=[dict(nr=q['nr'], von=q['von'], bis=q['bis'], zeile=q['zeile'], ort=q['ort'], stimmung=q['stimmung'], farbtreue=q['farbtreue'], blitz=q['blitz'], wippt=bool(q['wippen']), offen=offen_(q), voll=gueltig(q, haupt, '1', '44'), probe=gueltig(q, os.path.join(haupt, 'probe'), '0.5', '24')) for q in WELTEN]), default=json_gut), flush=True)
    [print('PRUEF ' + m, flush=True) for m in aufschriften()]
    if '--nur-lesen' in A: return
    for q in [q for q in WELTEN if q['nr'] in wahl]:
        if halt(): break
        t0 = time.time(); alt_weg(q, aus) if not nur else None; offen = [fr for fr in liste(q) if not os.path.exists(datei(q, fr))]
        if not nur and not offen and os.path.exists(os.path.join(aus, 'spur%d.json' % q['nr'])): print('FERTIG %d' % q['nr'], flush=True); continue
        b = bauen(q); FEHLT_WELT and open(os.path.join(aus, 'fehlt%d.txt' % q['nr']), 'w').write(' '.join(sorted(FEHLT_WELT))); M, spur = pruefen(q, b); [print('PRUEF ' + m, flush=True) for m in M]; print('WELT %d %s, %s, Tempo %.1f m/s, Kamera %.1f m, %s, gebaut in %.1f s' % (q['nr'], q['ort'], q['zeit'], b['tempo'], b['d'], b['geraet'], time.time() - t0), flush=True)
        json.dump(dict(spur=spur, ton='#%02x%02x%02x' % tuple(int(255 * max(0, min(1, x)) ** (1 / 2.2)) for x in b['ton'])), open(os.path.join(aus, 'spur%d.json' % q['nr']), 'w'))
        if nur: continue
        if bi == 'alle' and any(m.startswith('FEHLER') for m in M): print('PRUEF FEHLER Welt %d wird erst gerendert, wenn der Fehler oben behoben ist' % q['nr'], flush=True); continue
        s = S(); bd = os.path.join(aus, 'belichtung%d.txt' % q['nr'])
        if os.path.exists(bd): x = [float(v) for v in open(bd).read().split()]; s.view_settings.exposure += x[0]; [setattr(l.data, 'energy', l.data.energy * x[1]) for l in b['vorne']]
        else: x = belichten(q, aus, b, spur); open(bd, 'w').write(x)
        s.render.resolution_x, s.render.resolution_y = round(FILM['breite'] * kl), round(FILM['hoehe'] * kl)
        for fr in offen:
            if halt(): print('ANGEHALTEN', flush=True); return
            t1 = time.time(); s.frame_set(fr); r = datei(q, fr); s.render.filepath = r + '.tmp.jpg'; bpy.ops.render.render(write_still=True); os.replace(r + '.tmp.jpg', r); print('BILD %d %d %.2f' % (q['nr'], fr, time.time() - t1), flush=True)
        print('FERTIG %d' % q['nr'], flush=True)
    if FEHLT: print('MATERIAL fehlt (gerechneter Ersatz benutzt): ' + ', '.join(sorted(FEHLT)), flush=True)
if __name__ == '__main__' and A:
    try:
        code = open(QUELLE, encoding='utf-8-sig').read(); raum = dict(film=film, ding=ding, welt=welt, text=text, math=math, random=random, __name__='film', __file__=QUELLE); exec(compile(code, QUELLE, 'exec'), raum); los()
    except Halt as e: print(e, flush=True); sys.stdout.flush(); os._exit(3)
    except Exception as e:
        z = [f for f in traceback.extract_tb(e.__traceback__) if os.path.abspath(f.filename) == QUELLE]; print('FEHLER %s%s: %s' % ('film.py Zeile %d (%s), ' % (z[-1].lineno, (z[-1].line or '').strip()[:80]) if z else '', type(e).__name__, e), flush=True); traceback.print_exc(); sys.stdout.flush(); os._exit(3)
