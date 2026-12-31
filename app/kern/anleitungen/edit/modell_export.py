# Macht aus einem 3D-Modell (.blend .dae .glb .gltf .fbx .obj .stl) eine .js-Datei fuer raumfilm.js. Nur CPU, stoert das Modell auf der Grafikkarte nicht.
# Aufruf: blender -b -P modell_export.py -- QUELLE ZIEL.js [--vorn -y] [--ohne REGEX] [--nur REGEX] [--dazu QUELLE2 --dazu-nur REGEX] [--fahrwerk REGEX] [--liste]
#   --liste zeigt nur die Teile (auch die von --dazu) und schreibt nichts. --vorn: wohin die Front in Blender zeigt (-y, y, x, -x), wird bei Fahrzeugen selbst erkannt
import bpy, sys, os, re, json, base64, numpy as np
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if len(a) < 1: print('FEHLER: QUELLE fehlt'); sys.exit(1)
def opt(n, s=None): return a[a.index(n) + 1] if n in a else s
MUSTER = dict(rad=r'wheel|tire|tyre|\brim|felge|reifen|hubcap|radkappe|\brad\b|low.profile', glas=r'glass|windshield|windscreen|window|scheibe|fenster|backlight$', licht=r'light|lamp|leuchte|scheinwerfer|signal',
  fahrwerk=r'engine|motor(?!rad)|transmission|gearbox|getriebe|exhaust|muffler|auspuff|suspension|strut|shock|spring|axle|achse|subframe|intake|header|radiator|kuehler|fueltank|driveshaft|halfshaft|lowerarm|(?<![a-z])hub(?!cap)|brake|steeringbox|tierod|swaybar',
  innen=r'seat|sitz|dash|steer(?!ingbox)|interior|console|doorpanel|headliner|shifter|pedal|carpet|gauge|belt|mats|intmirror|underbody|tubs')
if opt('--fahrwerk'): MUSTER['fahrwerk'] = opt('--fahrwerk')
def gruppe(n, m):
    for g in ('fahrwerk', 'innen', 'glas', 'licht', 'rad'):
        if re.search(MUSTER[g], n, re.I): return g
    if re.search(MUSTER['rad'], m, re.I) or re.search(r'bbs|rubber|gummi', m, re.I): return 'rad'
    return 'koerper'
def laden(p):
    vor = set(bpy.data.objects); e = os.path.splitext(p)[1].lower()
    if e == '.blend': bpy.ops.wm.open_mainfile(filepath=p); vor = set()
    elif e == '.dae': bpy.ops.wm.collada_import(filepath=p)
    elif e in ('.glb', '.gltf'): bpy.ops.import_scene.gltf(filepath=p)
    elif e == '.fbx': bpy.ops.import_scene.fbx(filepath=p)
    elif e == '.obj': bpy.ops.wm.obj_import(filepath=p)
    elif e == '.stl': bpy.ops.wm.stl_import(filepath=p)
    else: print('FEHLER: Dateiart', e); sys.exit(1)
    return [o for o in bpy.data.objects if o not in vor and o.type in ('MESH', 'CURVE', 'FONT', 'SURFACE')]
q = os.path.abspath(a[0]); 
if not q.lower().endswith('.blend'): bpy.ops.wm.read_factory_settings(use_empty=True)
l = [o for o in laden(q) if not o.hide_render and (not opt('--nur') or re.search(opt('--nur'), o.name, re.I)) and not (opt('--ohne') and re.search(opt('--ohne'), o.name, re.I))]
if opt('--dazu'): l += [o for o in laden(os.path.abspath(opt('--dazu'))) if re.search(opt('--dazu-nur', '.'), o.name, re.I)]
# Sehr schwere Modelle (ein BMW hatte 927.000 Dreiecke, davon 705.000 in den Raedern) ausduennen: --dreiecke 0 schaltet es ab
MAX = int(opt('--dreiecke', '260000')); dg = bpy.context.evaluated_depsgraph_get()
if MAX and '--liste' not in a:
    zahl = {}
    for o in l:
        try: e = o.evaluated_get(dg); m = e.to_mesh(); m.calc_loop_triangles(); zahl[o.name] = len(m.loop_triangles); e.to_mesh_clear()
        except Exception: pass
    alle = sum(zahl.values())
    if alle > MAX * 1.25:
        klein = sum(n for n in zahl.values() if n < 1500); rest = max(.03, (MAX - klein) / max(1, alle - klein))
        for o in l:
            if zahl.get(o.name, 0) >= 1500 and o.type == 'MESH':
                try: d = o.modifiers.new('ausduennen', 'DECIMATE'); d.ratio = max(rest, 1200 / zahl[o.name])
                except Exception: pass
        bpy.context.view_layer.update(); print('AUSGEDUENNT: %d Dreiecke auf rund %d' % (alle, MAX))
dg = bpy.context.evaluated_depsgraph_get(); T = []; ids = {}
for k, o in enumerate(l):
    e = o.evaluated_get(dg)
    try: m = e.to_mesh()
    except Exception: continue
    if not m: continue
    m.calc_loop_triangles(); n = len(m.loop_triangles)
    if not n: continue
    M = np.array(e.matrix_world); v = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', v); v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    vi = np.empty(n * 3, np.int32); m.loop_triangles.foreach_get('vertices', vi); li = np.empty(n * 3, np.int32); m.loop_triangles.foreach_get('loops', li); no = np.empty(len(m.loops) * 3, np.float32); m.corner_normals.foreach_get('vector', no)
    no = no.reshape(-1, 3) @ np.linalg.inv(M[:3, :3]); no /= np.maximum(1e-9, np.linalg.norm(no, axis=1, keepdims=True)); mi = np.empty(n, np.int32); m.loop_triangles.foreach_get('material_index', mi)
    na = [(s.name if s else '-') for s in o.data.materials] or ['-']; i = np.array([ids.setdefault((k, na[min(j, len(na) - 1)]), len(ids) + 1) for j in range(max(1, mi.max() + 1))])[mi]
    T.append([o.name, gruppe(o.name, ' '.join(na)), v[vi], no[li], np.repeat(i, 3)]); e.to_mesh_clear()
if not T: print('FEHLER: keine Teile gefunden'); sys.exit(1)
# Wo ist vorn? Raten kostete das Modell am 27.12.2026 sechs Minuten Nachrechnen: Bei Fahrzeugen verraten es die Teilenamen und die lange Achse
def vorn_finden():
    alle = np.concatenate([t[2] for t in T]); g = alle.max(0) - alle.min(0); ax = 0 if g[0] > g[1] else 1; m = (alle.max(0) + alle.min(0)) / 2
    if sum(t[1] == 'rad' for t in T) < 2 or max(g[0], g[1]) < 1.25 * min(g[0], g[1]): return None, ''
    V = r'head.?light|bumper.?(f|front)|hood|bonnet|grille|grill|windshield|windscreen|foglight|motorhaube'; H = r'tail.?light|bumper.?(r|rear)|trunk|tailgate|boot(?!h)|backlight|exhaust|kofferraum|heck'
    v = [(t[0], (t[2].max(0) + t[2].min(0))[ax] / 2 - m[ax]) for t in T if re.search(V + r'(?![a-z])', t[0], re.I)]; h = [(t[0], (t[2].max(0) + t[2].min(0))[ax] / 2 - m[ax]) for t in T if re.search(H + r'(?![a-z])', t[0], re.I)]
    if not v and not h: return ('?' + 'xy'[ax]), ''
    d = (np.mean([x for _, x in v]) if v else 0) - (np.mean([x for _, x in h]) if h else 0); return ('' if d > 0 else '-') + 'xy'[ax], ', '.join(n for n, _ in (v[:3] + h[:3]))
vorn = opt('--vorn', '-y'); gefunden, woran = vorn_finden()
if gefunden and woran:
    print('VORN: %s, erkannt an %s%s. Geprueft, bitte nicht nachrechnen.' % (gefunden, woran, '' if gefunden == vorn or '--vorn' not in a else ' (dein --vorn %s war falsch und wurde ersetzt)' % vorn)); vorn = gefunden
elif gefunden and vorn[-1] != gefunden[-1]: vorn = '-' + gefunden[-1]; print('VORN: das Modell liegt laengs auf %s, nehme %s. Sieh dir ein Bild von vorn an, wenn es verkehrt herum ist --vorn %s' % (gefunden[-1], vorn, gefunden[-1]))
f = {'-y': lambda p: np.stack([-p[:, 1], p[:, 2], -p[:, 0]], 1), 'y': lambda p: np.stack([p[:, 1], p[:, 2], p[:, 0]], 1), 'x': lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1), '-x': lambda p: np.stack([-p[:, 0], p[:, 2], p[:, 1]], 1)}[vorn]
for t in T: t[2] = f(t[2]); t[3] = f(t[3])
# Felgenteile ohne sprechenden Namen: was mittig in einem Reifen sitzt, gehoert zum Rad
bb = lambda p: (p.min(0), p.max(0)); reifen = [bb(t[2]) for t in T if t[1] == 'rad' and .4 < (t[2].max(0) - t[2].min(0))[1] < 1.2]
for t in T:
    if t[1] == 'koerper':
        lo, hi = bb(t[2])
        if any(abs((lo + hi) / 2 - (u + o) / 2)[:2].max() < .04 and (hi - lo)[:2].max() <= (o - u)[:2].max() * 1.02 and abs(((lo + hi) / 2 - (u + o) / 2)[2]) < .2 for u, o in reifen): t[1] = 'rad'
if '--liste' in a:
    g = {}
    for t in T: g.setdefault((re.sub(r'[._ ]?\d+$', '', t[0]), t[1]), []).append(t)
    for (n, gr), l in g.items():
        p = np.concatenate([t[2] for t in l]); print('TEIL | %s%s | %s | %d Dreiecke | x %.2f..%.2f y %.2f..%.2f z %.2f..%.2f' % (n, ' (%d Stueck)' % len(l) if len(l) > 1 else '', gr, len(p) // 3, *[w for i in range(3) for w in (p[:, i].min(), p[:, i].max())]))
    sys.exit(0)
T = [t for t in T if t[1] != 'innen']; K = np.concatenate([t[2] for t in T if t[1] != 'fahrwerk'] or [t[2] for t in T]); mitte = np.array([(K[:, 0].min() + K[:, 0].max()) / 2, K[:, 1].min(), (K[:, 2].min() + K[:, 2].max()) / 2]); 
for t in T: t[2] = t[2] - mitte
K = K - mitte; mass = float(max(abs(t[2]).max() for t in T)) * 1.0001; teile = []; b = bytearray(); start = 0
for na, g, p, n, i in T:
    r = np.zeros(len(p), np.dtype([('p', '<i2', 3), ('n', 'i1', 3), ('x', 'i1'), ('i', '<u2')])); r['p'] = np.round(p / mass * 32767); r['n'] = np.round(np.clip(n, -1, 1) * 127); r['i'] = i; b += r.tobytes(); teile.append(dict(name=na, gruppe=g, start=start, anzahl=len(p))); start += len(p)
# Welche Farbe kommt an diesem Eingang an? Rechnet einfache Knoten nach: Bild = Mittelwert, Mischen und Malnehmen wie im Shader. Vorher zaehlte nur ein Bild, und schwarzes Carbon wurde weiss (30.12.2026)
def rechne(s, tiefe=0):
    d = [float(x) for x in s.default_value[:3]] if hasattr(s.default_value, '__len__') else [float(s.default_value)] * 3
    if not s.is_linked or tiefe > 7: return d
    q = s.links[0].from_node; E = [i for i in q.inputs if i.enabled] if hasattr(q, 'inputs') else []
    if q.type == 'TEX_IMAGE':
        if q.image and q.image.size[0]:
            try: px = np.array(q.image.pixels[:], np.float32).reshape(-1, q.image.channels)[::97]; px = px[px[:, 3] > .3] if q.image.channels > 3 and (px[:, 3] > .3).any() else px; return [float(x) for x in px[:, :3].mean(0)]
            except Exception: pass
        return d
    if q.type in ('VERTEX_COLOR', 'ATTRIBUTE'): return [1., 1., 1.]
    if q.type == 'RGB': return [float(x) for x in q.outputs[0].default_value[:3]]
    if q.type in ('MIX', 'MIX_RGB'):
        f = [i for i in E if i.name in ('Factor', 'Fac')]; fa = rechne(f[0], tiefe + 1)[0] if f else .5; R_ = [i for i in E if i.name in ('A', 'B', 'Color1', 'Color2')]
        if len(R_) >= 2:
            A, B_ = rechne(R_[0], tiefe + 1), rechne(R_[1], tiefe + 1); m = {'MULTIPLY': lambda x, y: x * y, 'ADD': lambda x, y: x + y, 'SCREEN': lambda x, y: 1 - (1 - x) * (1 - y), 'DARKEN': min, 'LIGHTEN': max, 'SUBTRACT': lambda x, y: x - y}.get(getattr(q, 'blend_type', 'MIX'), lambda x, y: y)
            return [x + (m(x, y) - x) * min(1, max(0, fa)) for x, y in zip(A, B_)]
    n = next((i for i in E if i.type == 'RGBA'), None); return rechne(n, tiefe + 1) if n else d
# Farbe je Material fuer flachfilm.js (Comic-Look): Grundfarbe des Shaders, bei einer Textur ihr Mittelwert
def farbe(n):
    m = bpy.data.materials.get(n); c = [.6, .6, .62]; leuchtet = False; mehr = {}
    if m and m.use_nodes and m.node_tree:
        for k in m.node_tree.nodes:
            if k.type not in ('BSDF_PRINCIPLED', 'EMISSION', 'BSDF_DIFFUSE'): continue
            e = k.inputs.get('Base Color') or k.inputs.get('Color'); leuchtet = leuchtet or k.type == 'EMISSION'
            if not e: continue
            c = [float(x) for x in e.default_value[:3]]
            c = rechne(e)
            if k.type == 'BSDF_PRINCIPLED':
                w = lambda *N: next((float(k.inputs[x].default_value) for x in N if x in k.inputs and not k.inputs[x].is_linked), None)
                mehr = {a_: round(v, 2) for a_, v in (('metall', w('Metallic')), ('rau', w('Roughness'))) if v is not None}
                if (w('Transmission Weight', 'Transmission') or 0) > .5 or (w('Alpha') if w('Alpha') is not None else 1) < .5: mehr['gruppe'] = 'glas'
                break
    elif m: c = [float(x) for x in m.diffuse_color[:3]]
    return dict(name=n, farbe=[round(max(0, min(1, x)), 3) for x in c], **({'emissiv': True} if leuchtet else {}), **mehr)
materialien = [None] * len(ids)
for (_, n), i in ids.items(): materialien[i - 1] = farbe(n)
# Viele Modelle nennen ihre Teile nur "Object_101", dann verraet das Material, was Scheibe und was Lampe ist (30.12.2026: weisse Scheiben am BMW)
for m in materialien:
    if m and re.search(r'window|windscreen|windshield|scheibe|(?<!fibre)(?<!fiber)glass(?!.*(light|lamp))', re.sub(r'(?i)gloss', '', m['name']), re.I) and not re.search(r'red|orange|light|lamp', m['name'], re.I): m['gruppe'] = 'glas'
    elif m and re.search(r'(?<![a-z])(head|tail|fog|brake)?.?(light|lamp)|leuchte|scheinwerfer|red_?glass|orange_?glass', m['name'], re.I): m['gruppe'] = 'licht'
ziel = os.path.abspath(a[1]); name = 'MODELL_' + re.sub(r'\W', '_', os.path.splitext(os.path.basename(ziel))[0]).upper()
open(ziel, 'w', encoding='utf8').write('window.%s=%s;' % (name, json.dumps(dict(teile=teile, mass=mass, box=[round(float(x), 3) for x in (*K.min(0), *K.max(0))], materialien=materialien, b64=base64.b64encode(bytes(b)).decode()))))
z = {}
for t in teile: z[t['gruppe']] = z.get(t['gruppe'], 0) + 1
s = K.max(0) - K.min(0); print('FERTIG %s als window.%s: Laenge %.2f, Hoehe %.2f, Breite %.2f. Front bei +x, Boden y=0, Mitte bei 0. Teile: %s. %.1f MB' % (ziel, name, s[0], s[1], s[2], ', '.join('%s %d' % k for k in z.items()), os.path.getsize(ziel) / 1e6))
