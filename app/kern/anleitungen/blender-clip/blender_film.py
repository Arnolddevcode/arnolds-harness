# ===== Bausteine fuer Animationsfilme in Blender (4.2 und neuer). Achsen wie in Three.js: x rechts, y oben, z zum Betrachter. Zeiten in Sekunden. =====
# Vorher im eigenen Skript: ORDNER = r"..."  (Ordner dieser Datei)
import os, sys
exec(open(os.path.join(ORDNER, '..', 'nachbau', 'blender_bausteine.py'), encoding='utf8').read())
from mathutils import Quaternion, Euler
V = lambda *p: np.array(p[0] if len(p) == 1 else p, float)
KURVE = {'linear': lambda k: k, 'weich': lambda k: k * k * k * (k * (6 * k - 15) + 10), 'raus': lambda k: 1 - (1 - k) ** 3, 'rein': lambda k: k ** 3, 'hoch': lambda k: 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2, 'feder': lambda k: 1 - math.exp(-6 * k) * math.cos(10 * k) if k < 1 else 1.}
FILM = dict(fps=24, dauer=10.)
def film(sekunden=10., fps=24, breite=1280, hoehe=720):   # zuerst aufrufen: leert die Szene und stellt Laenge und Groesse ein
    leeren(); s = bpy.context.scene; FILM.update(fps=fps, dauer=float(sekunden)); s.render.fps = fps; s.frame_start = 1; s.frame_end = int(round(sekunden * fps)); s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = breite, hoehe, 100
def _bilder(): s = bpy.context.scene; return [(f, (f - 1) / FILM['fps']) for f in range(s.frame_start, s.frame_end + 1)]
def spur(punkte, kurve='weich'):   # [(t, wert), ...] -> Funktion von t. wert: Zahl oder (x, y, z). Dritter Eintrag je Punkt = eigene Kurve bis dorthin
    P = [(p[0], V(*p[1]) if isinstance(p[1], (tuple, list, np.ndarray)) else float(p[1]), KURVE[p[2] if len(p) > 2 else kurve]) for p in punkte]
    def f(t):
        if t <= P[0][0]: return P[0][1]
        for a, b in zip(P, P[1:]):
            if t < b[0]: return a[1] + (b[1] - a[1]) * b[2]((t - a[0]) / (b[0] - a[0]))
        return P[-1][1]
    return f
def _linear(o):   # gebackene Bewegung: zwischen den Bildern gerade, sonst eiern die Fuesse
    a = o.animation_data and o.animation_data.action
    if not a: return
    try: fc = list(a.fcurves)
    except Exception: fc = [c for l in a.layers for st in l.strips for b in st.channelbags for c in b.fcurves]
    for c in fc:
        for k in c.keyframe_points: k.interpolation = 'LINEAR'
def backen(o, ort=None, dreh=None, skala=None):   # ort(t) -> (x, y, z), dreh(t) -> Grad (x, y, z) in unseren Achsen, skala(t) -> Zahl oder (x, y, z)
    o.rotation_mode = 'XYZ'
    for f, t in _bilder():
        if ort: o.location = B(*ort(t)); o.keyframe_insert('location', frame=f)
        if dreh: d = dreh(t); o.rotation_euler = (math.radians(d[0]), math.radians(-d[2]), math.radians(d[1])); o.keyframe_insert('rotation_euler', frame=f)
        if skala: k = skala(t); k = (k, k, k) if np.isscalar(k) else k; o.scale = (k[0], k[2], k[1]); o.keyframe_insert('scale', frame=f)
    _linear(o); return o
def bewege(o, ort=None, dreh=None, skala=None, kurve='weich'):   # wie backen, aber mit Punktlisten [(t, wert), ...]
    return backen(o, *[spur(x, kurve) if x else None for x in (ort, dreh, skala)])
def huepfen(o, punkte, hoehe=1., radius=.3, stauchen=.3):   # Ball oder Figur springt von Punkt zu Punkt: [(t, x, z), ...]. Mit Dehnen in der Luft und Stauchen beim Aufkommen
    def lage(t):
        for a, b in zip(punkte, punkte[1:]):
            if t < b[0]: k = klemm((t - a[0]) / (b[0] - a[0])); return a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, 4 * k * (1 - k), k, b[0] - a[0]
        p = punkte[-1]; return p[1], p[2], 0., 0., .5
    def form(t): x, z, y, k, d = lage(t); nah = max(0, 1 - min(k, 1 - k) * d / .09) if punkte[0][0] < t < punkte[-1][0] + .12 else 0; s = 1 - stauchen * nah + .18 * stauchen / .3 * (1 - y) * (nah == 0) * (punkte[0][0] < t < punkte[-1][0]); return s
    return backen(o, lambda t: (lage(t)[0], radius * form(t) + hoehe * lage(t)[2], lage(t)[1]), None, lambda t: (form(t) ** -.5, form(t), form(t) ** -.5))
def leuchten_spur(mat, punkte, kurve='weich'):   # Leuchtstaerke eines Materials ueber die Zeit: [(t, staerke), ...]
    b = mat.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength']; f = spur(punkte, kurve)
    for i, t in _bilder(): b.default_value = f(t); b.keyframe_insert('default_value', frame=i)
def licht_spur(l, punkte, kurve='weich'):
    f = spur(punkte, kurve)
    for i, t in _bilder(): l.data.energy = f(t); l.data.keyframe_insert('energy', frame=i)

# ---------- Kamera ----------
def kamera_fahrt(punkte, fokus=None, blende=2.8, hand=.012):
    # punkte: [(t, (x, y, z) Ort, (x, y, z) Blickziel, Brennweite in mm), ...]. Gleicher Ort in zwei Punkten = steht still. Schnitt: zwei Punkte im Abstand 0.001. fokus: Objekt oder Figur, hand: leichtes Atmen
    c = bpy.data.cameras.new('Kamera'); o = bpy.data.objects.new('Kamera', c); bpy.context.collection.objects.link(o); bpy.context.scene.camera = o; c.sensor_width = 36; c.dof.use_dof = blende > 0; c.dof.aperture_fstop = max(.1, blende); c.clip_end = 500; o.rotation_mode = 'QUATERNION'
    P, Z, F = spur([(p[0], p[1]) for p in punkte]), spur([(p[0], p[2]) for p in punkte]), spur([(p[0], p[3] if len(p) > 3 else 35.) for p in punkte]); alt = None
    for f, t in _bilder():
        w = hand * V(math.sin(t * 1.1) + .5 * math.sin(t * 2.3 + 1), math.sin(t * 1.4 + 2) + .4 * math.sin(t * 2.9), 0); p, z = P(t) + w, Z(t) + w * .4; o.location = B(*p); q = (B(*z) - B(*p)).to_track_quat('-Z', 'Y')
        if alt and alt.dot(q) < 0: q.negate()
        o.rotation_quaternion = alt = q; c.lens = F(t); n = fokus.wo(t) if hasattr(fokus, 'wo') else None; bpy.context.scene.frame_set(f) if fokus is not None and n is None else None; n = V(fokus.matrix_world.translation.x, fokus.matrix_world.translation.z, -fokus.matrix_world.translation.y) if fokus is not None and n is None else (n if n is not None else z)
        c.dof.focus_distance = max(.2, float(np.linalg.norm(p - n))); o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f); c.keyframe_insert('lens', frame=f); c.dof.keyframe_insert('focus_distance', frame=f)
    _linear(o); return o

# ---------- Figuren ----------
def _kugel(r, mat, name='Kugel', skala=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=32, ring_count=20); o = bpy.context.object; o.name = name; o.data.materials.append(mat); bpy.ops.object.shade_smooth(); o.scale = (skala[0], skala[2], skala[1]); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return o
def _klotz(b, h, t, mat, rund=.3, name='Klotz'):   # abgerundeter Kasten, Ursprung in der Mitte
    o = kasten(b, h, t, 0, 0, 0, mat, name, fase=0); m = o.modifiers.new('R', 'BEVEL'); m.width = min(b, h, t) * rund; m.segments = 6; [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return o
def _glied(l, r0, r1, mat, name='Glied'):   # Kapsel vom Ursprung nach unten (-y)
    prof = [(math.sin(a) * r0, math.cos(a) * r0) for a in np.linspace(0, math.pi / 2, 7)] + [(math.sin(a) * r1, -l + math.cos(a) * r1) for a in np.linspace(math.pi / 2, math.pi, 7)]
    return gitter(name, lambda u, v: (lambda p: (p[0] * math.cos(u * 6.2832), p[1], p[0] * math.sin(u * 6.2832)))(prof[min(len(prof) - 1, int(round(v * (len(prof) - 1))))]), 24, len(prof) - 1, mat)
class Figur:
    # art: 'roboter' oder 'mensch'. hoehe in m. Reihenfolge der Befehle egal, am Ende .fertig() aufrufen. Blickrichtung 0 = nach +z (zum Betrachter), 90 = nach +x (rechts), -90 = links
    def __init__(s, art='roboter', hoehe=1.2, farbe=0xe8793a, akzent=0x37e0ff, haut=0xe9b48c, haare=0x3a2418, hose=0x2e4a6b, ort=(0, 0), blick=0, name='Figur'):
        s.art, s.H, s.name = art, hoehe, name; h = hoehe; ro = art == 'roboter'; s.bein = h * (.36 if ro else .45); s.arm = h * (.33 if ro else .36); s.hb = h * (.09 if ro else .062); s.sb = h * (.2 if ro else .135); s.rumpf = h * (.29 if ro else .3); s.kopfh = h * (.29 if ro else .22); s.sohle = h * .045
        s.wege = [(0., 0., V(ort[0], 0, ort[1]), V(ort[0], 0, ort[1]))]; s.blicke = [(0., blick)]; s.neig = [(0., 0.)]; s.hock = [(0., 0.)]; s.schau = []; s.haende = {-1: [], 1: []}; s.halten = []; s.spruenge = []; s.aeug = [(0., 1.)]; s.teile = {}; s.blinzeln = [1.1 + i * 2.7 + .9 * math.sin(i * 5) for i in range(60)]
        a, d, m = material(name + 'Farbe', farbe, 0 if not ro else .25, .35, .5), material(name + 'Dunkel', 0x24272e, .5, .4), material(name + 'Licht', akzent, 0, .3, leuchten=6.); s.licht = m; T = s.teile
        if ro:
            T['rumpf'] = _klotz(h * .34, s.rumpf, h * .25, a, .34, name + 'Rumpf'); s._an('rumpf', _kugel(h * .045, m, 'Brust', (1, 1, .5)), (0, h * .03, h * .125)); s._an('rumpf', _klotz(h * .2, h * .035, h * .02, d, .4), (0, -h * .07, h * .125)); T['kopf'] = _klotz(h * .4, s.kopfh, h * .3, a, .3, name + 'Kopf'); s._an('kopf', _klotz(h * .32, s.kopfh * .66, h * .03, material(name + 'Schirm', 0x0b0f16, .2, .12, 1.), .5), (0, 0, h * .142))
            for i in (-1, 1): T['auge%d' % i] = _kugel(h * .036, m, 'Auge', (1, 1.25, .35)); s._an('kopf', _kugel(h * .045, d, 'Ohr', (.55, 1, 1)), (i * h * .205, 0, 0))
            T['antenne'] = _glied(h * .1, h * .009, h * .009, d); T['antennenkugel'] = _kugel(h * .028, m)
        else:
            hm, haar, ho, schuh, weiss, pup = material(name + 'Haut', haut, 0, .55), material(name + 'Haar', haare, 0, .6), material(name + 'Hose', hose, 0, .8), material(name + 'Schuh', 0x2a2320, 0, .5), material(name + 'Weiss', 0xffffff, 0, .2, 1.), material(name + 'Pupille', 0x1b1512, 0, .15, 1.); a = material(name + 'Pulli', farbe, 0, .85)
            T['rumpf'] = gitter(name + 'Rumpf', lambda u, v: (lambda w, r: (math.cos(w) * r[0], (v - .5) * s.rumpf, math.sin(w) * r[1]))(u * 6.2832, [(q * h * .118, q * h * .085) for q in [.0 if v < .01 or v > .99 else (.82 + .3 * math.sin(v * 2.3)) * min(1, (1 - v) * 7) ** .5 * min(1, v * 9) ** .4]][0]), 32, 24, a); T['huefte'] = _kugel(h * .085, ho, 'Huefte', (1.15, .8, .9)); s._an('rumpf', _glied(h * .06, h * .036, h * .036, hm, 'Hals'), (0, s.rumpf * .5 + h * .03, 0))
            T['kopf'] = _kugel(s.kopfh * .5, hm, name + 'Kopf', (.88, 1, .92)); r = s.kopfh * .5; s._an('kopf', _kugel(r * 1.07, haar, 'Haar', (.9, .8, .95)), (0, r * .32, -r * .16)); s._an('kopf', _kugel(r * .13, hm, 'Nase'), (0, -r * .12, r * .92)); mund = _kugel(r * .2, material(name + 'Mund', 0x9c3b34, 0, .5), 'Mund', (1.2, .28, .3)); s._an('kopf', mund, (0, -r * .47, r * .8))
            for i in (-1, 1): T['auge%d' % i] = _kugel(r * .19, weiss, 'Auge', (.85, 1.1, .5)); q = _kugel(r * .1, pup, 'Pupille', (1, 1.15, .5)); q.parent = T['auge%d' % i]; q.location = B(0, 0, r * .075); s._an('kopf', _kugel(r * .17, hm, 'Ohr', (.5, 1, .8)), (i * r * .88, -r * .05, 0)); s._an('kopf', _klotz(r * .36, r * .07, r * .08, haar, .4), (i * r * .36, r * .36, r * .84))
            d, a2 = ho, hm
        g = h * (.034 if ro else .036)
        for i in (-1, 1):
            T['oarm%d' % i] = _glied(s.arm * .5, g, g * .9, d if ro else a); T['uarm%d' % i] = _glied(s.arm * .5, g * .95, g * (1.25 if ro else .75), a); T['ober%d' % i] = _glied(s.bein * .5, g * (1.1 if ro else 1.6), g * (1 if ro else 1.25), d); T['unter%d' % i] = _glied(s.bein * .5, g * (1.1 if ro else 1.25), g * (1.5 if ro else 1.), a if ro else d); T['fuss%d' % i] = _klotz(h * (.12 if ro else .075), s.sohle * 1.4, h * (.19 if ro else .16), d if ro else schuh, .45)
            T['hand%d' % i] = _kugel(h * (.042 if ro else .033), d if ro else hm, 'Hand', (1, 1.1, .8)); [s._an('hand%d' % i, _kugel(h * .015, d if ro else hm, 'Finger', (1, 2, 1)), (x * h * .024, -h * .042, h * .008)) for x in (-1, 0, 1)]
    def _an(s, teil, o, p): o.parent = s.teile[teil]; o.location = B(*p)
    # ---- Befehle ----
    def geht(s, t0, t1, nach, blick=None):   # nach = (x, z). Dreht sich beim Losgehen in Laufrichtung. Normales Tempo: etwa Koerpergroesse pro Sekunde
        a = s.wege[-1][3]; b = V(nach[0], 0, nach[1]); s.wege.append((t0, t1, a, b)); r = math.degrees(math.atan2(b[0] - a[0], b[2] - a[2])); s.dreht(max(0, t0 - .25), t0 + .15, r)
        if blick is not None: s.dreht(t1 - .1, t1 + .35, blick)
        return s
    def dreht(s, t0, t1, grad): l = s.blicke[-1][1]; g = l + (grad - l + 180) % 360 - 180; s.blicke += [(max(t0, s.blicke[-1][0] + .001), l), (max(t1, s.blicke[-1][0] + .01), g)]; return s
    def beugt(s, t0, t1, grad=35, hocke=0.): s.neig += [(t0, s.neig[-1][1]), (t1, grad)]; s.hock += [(t0, s.hock[-1][1]), (t1, hocke)]; return s   # grad nach vorn, hocke 0..1 in die Knie. Aufrichten: beugt(t0, t1, 0, 0)
    def schaut(s, t0, ziel, t1=None): s.schau.append((t0, t1 or 1e9, ziel)); return s   # ziel: (x, y, z), Objekt, andere Figur oder None = geradeaus
    def hand(s, seite, t0, t1, ziel, lokal=False): s.haende[seite].append((t0, t1, ziel, lokal)); return s   # seite -1 links, 1 rechts. ziel (x, y, z); lokal: von der Schulter aus (rechts, hoch, vorn) in Armlaengen
    def zeigt(s, t0, t1, ziel, seite=1): return s.hand(seite, t0, t1, ziel)
    def winkt(s, t0, t1, seite=1): return s.hand(seite, t0, t1, lambda t: (seite * (.45 + .28 * math.sin(t * 11)), .85, .15), True)
    def greift(s, t, o, bis=None, breite=.16): s.halten.append((t, bis or 1e9, o, breite)); return s   # ab t haelt die Figur o mit beiden Haenden. Vorher hinbeugen: o liegt am Boden -> beugt(t - .8, t, 55, .6)
    def springt(s, t0, t1, hoehe=.35): s.spruenge.append((t0, t1, hoehe)); return s
    def freut(s, t0, t1):   # huepft, Arme hoch (wenn die Haende frei sind), Augen lachen
        n = max(1, int((t1 - t0) / .55)); d = (t1 - t0) / n
        for i in range(n): s.springt(t0 + i * d, t0 + (i + 1) * d, .2 * s.H)
        for i in (-1, 1): s.hand(i, t0, t1, lambda t, i=i: (i * (.45 + .12 * math.sin(t * 12)), .85, .1), True)
        s.schau.append((t0 + .1, t1 + .4, None)); s.aeug += [(t0, 1.), (t0 + .15, .4), (t1, .4), (t1 + .2, 1.)]; return s      # schaut dabei geradeaus
    # ---- Berechnung ----
    def wo(s, t):   # Koerpermitte zur Zeit t, z.B. als Kameraziel
        p, *_ = s._weg(t); return p + V(0, s.bein + s.rumpf * .8, 0)
    def _weg(s, t):
        p, akt = s.wege[0][3], None
        for w in s.wege[1:]:
            if t >= w[0]: k = klemm((t - w[0]) / (w[1] - w[0])); e = min(.25, .3 / max(.3, w[1] - w[0])); v = 1 / (1 - e); g = v * k * k / (2 * e) if k < e else v * (k - e / 2) if k < 1 - e else 1 - v * (1 - k) ** 2 / (2 * e); p = w[2] + (w[3] - w[2]) * g; akt = (w, g) if k < 1 else None
        return p, akt
    def _fuesse(s, t):   # Fuss steht fest, waehrend der Koerper darueber zieht, dann schwingt er im Bogen zum naechsten Punkt
        p, akt = s._weg(t); y = math.radians(spur(s.blicke)(t)); r = {}
        if not akt: return {i: (p + V(math.cos(y) * i * s.hb, 0, -math.sin(y) * i * s.hb), 0., 0.) for i in (-1, 1)}, 0., 0.
        w, g = akt; D = np.linalg.norm(w[3] - w[2]); u = (w[3] - w[2]) / max(D, 1e-6); q = V(u[2], 0, -u[0]); n = max(1, round(D / (s.bein * .86))); L = D / n * 2; d = g * D
        for i in (-1, 1):
            f = d / L + (0 if i > 0 else .5); c = math.floor(f); a = f - c; steh = lambda c: min(D, max(0., (c + (.3 if i > 0 else -.2)) * L)); x0, x1 = steh(c), steh(c + 1)
            if a < .6: x, h, k = x0, 0., 0.
            else: k = (a - .6) / .4; x = x0 + (x1 - x0) * KURVE['weich'](k); h = math.sin(k * math.pi) * s.bein * .2 * (abs(x1 - x0) > .01)
            r[i] = (w[2] + u * x + q * i * s.hb + V(0, h, 0), 28 * math.sin(k * math.pi * 2) * (h > 0) * -1, 0.)
        tempo = klemm(4 * g * (1 - g) * 4); return r, tempo, d / L * 2 * math.pi
    def _gelenk(s, a, b, l, pol):   # zwei gleich lange Glieder von a nach b, Knie oder Ellbogen Richtung pol
        v = b - a; d = np.linalg.norm(v); v = v / max(d, 1e-6); d = min(d, l * .999); b = a + v * d; p = pol - v * (pol @ v); p = p / max(np.linalg.norm(p), 1e-6); return a + v * d / 2 + p * math.sqrt(max(0, (l / 2) ** 2 - (d / 2) ** 2)), b
    def _setz(s, n, p, x, y, z, f): o = s.teile[n]; m = Matrix((B(*x), -B(*z), B(*y))).transposed(); q = m.to_quaternion(); o.rotation_mode = 'QUATERNION'; a = s.alt.get(n); q = -q if a is not None and a.dot(q) < 0 else q; s.alt[n] = q; o.location = B(*p); o.rotation_quaternion = q; o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
    def _strecke(s, n, a, b, vorn, f): y = (a - b) / max(np.linalg.norm(a - b), 1e-6); z = vorn - y * (vorn @ y); z = z / max(np.linalg.norm(z), 1e-6); s._setz(n, a, np.cross(y, z), y, z, f)
    def fertig(s):
        s.alt = {}; gier, neig, hock, aeug = spur(s.blicke), spur(s.neig), spur(s.hock), spur(sorted(s.aeug)); ant, antv, vor, va = V(0, 0, 0), V(0, 0, 0), None, V(0, 0, 0); jetzt = {}; kopf_alt = None; h = s.H; obj = {o.name: V(o.location.x, o.location.z, -o.location.y) for *_, o, _ in s.halten}; dt = 1 / FILM['fps']
        def rot(v, achse, w): c, n = math.cos(w), math.sin(w); return v * c + np.cross(achse, v) * n + achse * (achse @ v) * (1 - c)
        for f, t in _bilder():
            p, _ = s._weg(t); fu, tempo, ph = s._fuesse(t); y = math.radians(gier(t)); vorn, re = V(math.sin(y), 0, math.cos(y)), V(-math.cos(y), 0, math.sin(y)) * -1; hopp, stau = 0., 0.
            for a, b, hh in s.spruenge:
                if a <= t <= b: k = (t - a) / (b - a); q = klemm((k - .22) / .6); hopp = 4 * q * (1 - q) * hh; stau = max(stau, .3 * math.sin(klemm(k / .22) * math.pi) if k < .22 else .3 * math.sin(klemm((k - .82) / .18) * math.pi) if k > .82 else 0)
            ho = klemm(hock(t) + stau); atm = math.sin(t * 2.2) * .004 * h; huefte = p + V(0, s.sohle + s.bein * (.965 - .42 * ho) + hopp + tempo * s.bein * .035 * math.cos(2 * ph) - tempo * s.bein * .03, 0) + re * tempo * .012 * h * math.sin(ph) - vorn * ho * .07 * h
            if tempo and hopp == 0:      # Huefte nur so hoch, dass der stehende Fuss den Boden erreicht
                w_ = max([0.] + [math.hypot(*(fu[i][0] - p - re * i * s.hb)[[0, 2]]) for i in (-1, 1) if fu[i][0][1] < 1e-6]); huefte[1] = min(huefte[1], s.sohle + math.sqrt(max(.2, .985 - (w_ / s.bein) ** 2)) * s.bein)
            ne = math.radians(neig(t) + tempo * 5); hoch = rot(V(0, 1, 0), re, ne); bv = rot(vorn, re, ne); br = rot(re, hoch, tempo * .12 * math.sin(ph)); bv = np.cross(br, hoch); s._setz('rumpf', huefte + hoch * (s.rumpf * .5 + h * .02), br, hoch, bv, f)
            if 'huefte' in s.teile: s._setz('huefte', huefte + hoch * .02 * h, re, hoch, np.cross(re, hoch), f)
            hals = huefte + hoch * (s.rumpf + h * .035 + atm); km = hals + hoch * s.kopfh * (.55 if s.art == 'roboter' else .6); ziel = None
            for a, b, z in s.schau:
                if a <= t < b: ziel = z
            kv = rot(vorn, re, ne * .35)
            if ziel is not None:
                z = ziel.wo(t) + V(0, .3 * h, 0) if hasattr(ziel, 'wo') else jetzt.get(ziel.name, obj.get(ziel.name, V(ziel.location.x, ziel.location.z, -ziel.location.y))) if hasattr(ziel, 'location') else V(*ziel); d = z - km; d = d / max(np.linalg.norm(d), 1e-6); g = math.atan2(d @ re, d @ vorn); g = klemm(g, -1.15, 1.15); n = klemm(math.asin(klemm(d[1], -1, 1)), -.95, .7); kv = rot(vorn, V(0, 1, 0), g) * math.cos(n) + V(0, math.sin(n), 0)
            kopf_alt = kv if kopf_alt is None else kopf_alt + (kv - kopf_alt) * (1 - math.exp(-dt * 9)); kv = kopf_alt / np.linalg.norm(kopf_alt); kr = np.cross(V(0, 1, 0), kv); kr = kr / np.linalg.norm(kr); kh = np.cross(kv, kr); s._setz('kopf', km, kr, kh, kv, f)
            zu = max([0] + [1 - abs(t - b) / .09 for b in s.blinzeln if abs(t - b) < .09]); au = max(.08, aeug(t) * (1 - zu)); r = s.kopfh * .5
            for i in (-1, 1): n = 'auge%d' % i; o = s.teile[n]; s._setz(n, km + kr * i * (h * .078 if s.art == 'roboter' else r * .36) + kh * (0 if s.art == 'roboter' else r * .08) + kv * (h * .163 if s.art == 'roboter' else r * .8), kr, kh, kv, f); o.scale = (1, 1, au); o.keyframe_insert('scale', frame=f)
            if 'antenne' in s.teile:      # wippt nur bei Beschleunigung nach
                spitze = km + kh * s.kopfh * .5; v = V(0, 0, 0) if vor is None else (spitze - vor) / dt; b_ = (v - va) / dt if vor is not None else V(0, 0, 0); vor, va = spitze, v; antv = antv + (-ant * 260 - antv * 8 - np.clip(b_, -40, 40) * 2.2) * dt; ant = np.clip(ant + antv * dt, -.7, .7); a = kh + ant; a = a / np.linalg.norm(a); s._strecke('antenne', spitze + a * h * .1, spitze, kv, f); s._setz('antennenkugel', spitze + a * h * .115, kr, kh, kv, f)
            for i in (-1, 1):
                hu = huefte + re * i * s.hb; fp, fw, _ = fu[i]; kn = fp + V(0, s.sohle + hopp, 0); fv = vorn if tempo == 0 else V(*((lambda u: u / max(np.linalg.norm(u), 1e-6))(s._weg(t)[1][0][3] - s._weg(t)[1][0][2]) if s._weg(t)[1] else vorn)); k, kn = s._gelenk(hu, kn, s.bein, fv); s._strecke('ober%d' % i, hu, k, fv, f); s._strecke('unter%d' % i, k, kn, fv, f); fr = V(fv[2], 0, -fv[0]); w = math.radians(fw + (35 if hopp > .02 else 0)); z = rot(fv, fr, w); s._setz('fuss%d' % i, kn + z * h * .035 - V(0, s.sohle * .3, 0), fr, np.cross(z, fr), z, f)
                sch = huefte + hoch * s.rumpf * (.86 if s.art == 'roboter' else .84) + br * i * s.sb; ruhe = sch - V(0, 1, 0) * s.arm * .93 + br * i * s.arm * .16 + bv * s.arm * (.1 + .42 * tempo * -i * math.sin(ph)); hz = ruhe; pol = -bv * .8 - V(0, .35, 0) + br * i * .55
                def misch(z, a, b, hz, d=.38): k = KURVE['weich'](klemm((t - a) / d)) * (1 - KURVE['weich'](klemm((t - b) / d))); return hz + (z - hz) * k
                for a, b, z, lok in s.haende[i]:
                    if a <= t <= b + .38: q = z(t) if callable(z) else z; q = V(*q); hz = misch(sch + (br * q[0] + V(0, 1, 0) * q[1] + bv * q[2]) * s.arm if lok else q, a, b, hz)
                for a, b, o, br_ in s.halten:
                    if a - .55 <= t < b + .38: vorne = huefte + hoch * s.rumpf * .52 + bv * h * .3; hochz = KURVE['weich'](klemm((t - a) / .7)); c = obj[o.name] if t < a else obj[o.name] + (vorne - obj[o.name]) * hochz if t < b else obj[o.name]; hz = misch(c + br * i * br_, a - .55, b, hz, .5)
                e, hand = s._gelenk(sch, hz, s.arm, pol); s._strecke('oarm%d' % i, sch, e, bv, f); s._strecke('uarm%d' % i, e, hand, bv, f); u = (hand - e) / max(np.linalg.norm(hand - e), 1e-6); s._setz('hand%d' % i, hand + u * h * .02, *(lambda yy, zz: (np.cross(yy, zz), yy, zz))(-u, (lambda q: q / max(np.linalg.norm(q), 1e-6))(bv - u * (bv @ u))), f); s.hp = {**getattr(s, 'hp', {}), i: hand}
            for a, b, o, br_ in s.halten:
                if a <= t < b: k = KURVE['weich'](klemm((t - a) / .25)); m = (s.hp[-1] + s.hp[1]) / 2 + bv * h * .03; ab = obj[o.name] + (m - obj[o.name]) * k; jetzt[o.name] = ab; o.location = B(*ab); o.rotation_mode = 'XYZ'; o.rotation_euler.z = y * k; o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f)
                elif t < a: o.keyframe_insert('location', frame=f)
        for o in list(s.teile.values()) + [x[2] for x in s.halten]: _linear(o)
        return s

# ---------- Kulissen ----------
def raum(b=8., t=6., h=3.4, wand_farbe=0x8a7b68, boden_farbe=0x6b4a33, fenster=True):   # Zimmer oder Werkstatt: Rueckwand bei z = -t/2, offen zum Betrachter. Boden aus Dielen, Fenster mit Tageslicht links
    m = muster(material('WandR', wand_farbe, 0, .9), 'beton'); d = [material('Diele%d' % i, c, 0, .55) for i, c in enumerate((boden_farbe, int(boden_farbe * 1), 0x5e4230, 0x75523a))]; n = int(t / .22)
    for i in range(n): kasten(b, .05, .21, 0, -.025, -t / 2 + (i + .5) * t / n, d[i % 4], 'Diele', fase=.004)
    wand(b, h, 0, -t / 2, 0, m); wand(t, h, b / 2, 0, -90, m); kasten(b, .16, .05, 0, .08, -t / 2 + .02, material('Leiste', 0xd9cfbf), 'Leiste'); links = -b / 2
    if fenster:
        w, u, o = 1.7, 1., 2.6; wand(t / 2 - w / 2, h, links, -t / 4 - w / 4, 90, m); wand(t / 2 - w / 2, h, links, t / 4 + w / 4, 90, m); wand(w, u, links, 0, 90, m); wand(w, h - o, links, 0, 90, m, y=o); r = material('Rahmen', 0xe8e2d6, 0, .5); [kasten(.08, .07, w, links, y, 0, r) for y in (u, (u + o) / 2, o)]; [kasten(.08, o - u, .07, links, (u + o) / 2, z, r) for z in (-w / 2, 0, w / 2)]
        l = licht(0xffe0b0, 900, links - 1.6, 3.4, .6, 2.2, (0, .3, 0)); l.name = 'Sonne'; licht(0xbcd6ff, 120, links + .3, 1.9, 0, 1.6, (1, 1, 0)).name = 'Himmel'
    else: wand(t, h, links, 0, 90, m)
    himmel(0x9db8d8, .35)
def tisch(x, z, b=1.6, t=.7, h=.8, farbe=0x7a5234): m = material('Tisch', farbe, 0, .5); kasten(b, .06, t, x, h - .03, z, m, 'Tisch'); [kasten(.07, h - .06, .07, x + i * (b / 2 - .08), (h - .06) / 2, z + j * (t / 2 - .08), m, 'Bein') for i in (-1, 1) for j in (-1, 1)]
def regal(x, z, b=1.4, h=2., t=.35, dreh=0, saat=1):   # mit Kisten, Dosen und Buechern
    R = random.Random(saat); e = leere('Regal', x, 0, z, dreh); m = material('Regal', 0x5d4029, 0, .6); [kasten(.04, h, t, i * b / 2, h / 2, 0, m, eltern=e) for i in (-1, 1)]; F = [material('Ding%d' % i, c, 0, .5) for i, c in enumerate((0xc4512d, 0x2f6f73, 0xd9a441, 0x8c8f94, 0x3f4a63))]
    for k in range(4):
        y = .1 + k * (h - .15) / 3; kasten(b, .04, t, 0, y, 0, m, eltern=e); xx = -b / 2 + .08
        while k < 3 and xx < b / 2 - .15: w = R.uniform(.05, .24); hh = R.uniform(.12, .34); kasten(w, hh, t * R.uniform(.45, .8), xx + w / 2, y + .02 + hh / 2, 0, R.choice(F), eltern=e, fase=.008); xx += w + R.uniform(.01, .07)
def kiste(x, z, g=.5, y=0., dreh=0, farbe=0x9a6b3c): e = leere('Kiste', x, y, z, dreh); m, n = material('KisteH', farbe, 0, .7), material('KisteD', 0x6e4a28, 0, .7); kasten(g, g, g, 0, g / 2, 0, m, eltern=e); [kasten(g * 1.03, g * .13, g * 1.03, 0, yy, 0, n, eltern=e) for yy in (g * .07, g * .93)]; return e
def lampe(x, y, z, farbe=0xffc27a, watt=90): kasten(.015, 1.2, .015, x, y + .7, z, material('Kabel', 0x111111), fase=0); o = drehkoerper('Schirm', [(.03, .16), (.06, .14), (.2, .0)], material('Schirm', 0x2f4d45, .3, .4)); o.location = B(x, y, z); o.rotation_euler = (0, 0, 0); k = _kugel(.06, material('Birne', farbe, leuchten=12)); k.location = B(x, y - .0, z); return licht(farbe, watt, x, y - .12, z, .2)
def draussen(b=40., wiese=0x6fa84a, himmel_farbe=0x7fb4e8, baeume=14, saat=4):   # Wiese mit Huegeln, Baeumen, Wolken und Sonne. Freie Mitte: |x| < 5, z > -5
    R = random.Random(saat); m = material('Wiese', wiese, 0, .95); f = lambda x, z: .9 * math.sin(x * .21 + 1) * math.cos(z * .17) * klemm((max(abs(x) - 4, -z - 5, 0)) / 9) * 1.6; gitter('Wiese', lambda u, v: ((u - .5) * b * 2, f((u - .5) * b * 2, 8 - v * b * 1.6), 8 - v * b * 1.6), 90, 80, m)
    [setattr(_kugel(9, material('Huegel%d' % i, c, 0, 1), 'Huegel', (2.4, .62, 1)), 'location', B(x, -2.2, z)) for i, (c, x, z) in enumerate(((0x7fb35c, -22, -44), (0x93bf74, 8, -56), (0x86b868, 32, -46)))]; st, lb = material('Stamm', 0x6b4a30, 0, .9), [material('Laub%d' % i, c, 0, .9) for i, c in enumerate((0x4f8a3a, 0x65a046, 0x3f7a3c, 0x7fae4a))]
    for i in range(baeume):
        x = R.choice((-1, 1)) * R.uniform(5.5, 17); z = R.uniform(-24, 1); y = f(x, z); g = R.uniform(.8, 1.4); s = _glied(1.5 * g, .1 * g, .16 * g, st); s.location = B(x, y + 1.5 * g, z)
        for k in range(5): o = _kugel(R.uniform(.55, .85) * g, R.choice(lb), 'Laub', (1, .85, 1)); o.location = B(x + R.uniform(-.55, .55) * g, y + (1.7 + R.uniform(0, 1.)) * g, z + R.uniform(-.5, .5) * g)
    for i in range(260):   # Grasbueschel und Blumen vorn
        x, z = R.uniform(-8, 8), R.uniform(-7, 4); netz('Gras', [(x - .03, f(x, z), z), (x + .03, f(x, z), z), (x + R.uniform(-.05, .05), f(x, z) + R.uniform(.1, .22), z)], [(0, 1, 2)], lb[i % 4]) if i % 9 else setattr(_kugel(.035, material('Blume%d' % (i % 3), (0xffe06b, 0xffffff, 0xff8fa8)[i % 3])), 'location', B(x, f(x, z) + .14, z))
    w = material('Wolke', 0xffffff, 0, 1, leuchten=.25)
    for i in range(6): x, y, z = R.uniform(-30, 30), R.uniform(11, 17), R.uniform(-50, -34); [setattr(_kugel(R.uniform(1.2, 2.4), w, 'Wolke', (1.3, .7, 1)), 'location', B(x + k * 1.7 - 3, y + R.uniform(-.3, .5), z)) for k in range(4)]
    l = bpy.data.lights.new('Sonne', 'SUN'); l.energy = 4; l.angle = .03; l.color = lin(0xfff0d0)[:3]; o = bpy.data.objects.new('Sonne', l); bpy.context.collection.objects.link(o); o.rotation_euler = (math.radians(48), 0, math.radians(-38)); himmel(himmel_farbe, .9)

# ---------- Ausgabe ----------
def film_rendern(pfad, vorschau=False, proben=24, belichtung=0.):   # vorschau: ein Drittel Groesse, halbe Bildrate, unter 1 min. Danach mit VideoView ansehen
    s = bpy.context.scene; r = s.render; _motor(s, 16, True); s.view_settings.exposure = belichtung; alt = (r.resolution_x, r.resolution_y, s.frame_step, r.fps, r.use_motion_blur)
    try: s.eevee.taa_render_samples = 12 if vorschau else proben; s.eevee.use_raytracing = not vorschau; s.eevee.use_shadows = True
    except Exception: pass
    r.use_motion_blur = not vorschau; r.motion_blur_shutter = .4
    if vorschau: r.resolution_x, r.resolution_y, s.frame_step, r.fps = int(r.resolution_x * .34) // 2 * 2, int(r.resolution_y * .34) // 2 * 2, 2, max(1, r.fps // 2)      # H.264 braucht gerade Zahlen
    i = r.image_settings
    try: i.media_type = 'VIDEO'
    except Exception: pass
    i.file_format = 'FFMPEG'; f = r.ffmpeg; f.format = 'MPEG4'; f.codec = 'H264'; f.constant_rate_factor = 'MEDIUM' if vorschau else 'HIGH'; f.ffmpeg_preset = 'GOOD'; f.gopsize = 24; r.filepath = pfad; r.use_file_extension = False; bpy.ops.render.render(animation=True); r.resolution_x, r.resolution_y, s.frame_step, r.fps, r.use_motion_blur = alt; print('FILM', pfad)
def bild_rendern(pfad, t): bpy.context.scene.frame_set(int(t * FILM['fps']) + 1); bpy.context.scene.render.image_settings.__setattr__('media_type', 'IMAGE') if hasattr(bpy.context.scene.render.image_settings, 'media_type') else None; rendern(pfad, schnell=True)
