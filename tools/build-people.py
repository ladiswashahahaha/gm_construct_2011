"""Builds assets/people/* from the CC0 MakeHuman base mesh.
Usage: python3 -I tools/build-people.py <path to makehuman/data> <output dir>"""
import sys, json, os, numpy as np
from PIL import Image, ImageFilter
D, OUT = sys.argv[1], sys.argv[2]
V, VT, F, g = [], [], {}, None
for l in open(D + '/3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f': F.setdefault(g, []).append([[int(a) - 1 for a in q.split('/')[:2]] for q in p[1:]])
V, VT = np.array(V), np.array(VT); N = len(V)
def quads(names): return np.array([f if len(f) == 4 else f + [f[-1]] for n in names for f in F[n]])
cache = {}
def target(p):
    if p not in cache:
        d = np.zeros((N, 3))
        for l in open(f'{D}/targets/{p}.target'):
            q = l.split()
            if len(q) == 4 and l[0] != '#': d[int(q[0])] = [float(x) for x in q[1:]]
        cache[p] = d
    return cache[p]
both = lambda n, w: {n.replace('*', 'l'): w, n.replace('*', 'r'): w}
M, X = 'macrodetails/', 'expression/units/caucasian/'
def macro(race, sex, age='young', mus='average', wei='average', prop=1): 
    t = {f'{M}{race}-{sex}-{age}': 1, f'{M}universal-{sex}-{age}-{mus}muscle-{wei}weight': 1}
    t[f'{M}proportions/{sex}-{age}-{mus}muscle-{wei}weight-idealproportions'] = prop * .6
    return t
VAR = [
    dict(name='avg', h=1.78, t={**macro('caucasian', 'male'), 'head/head-oval': .5, 'nose/nose-hump-incr': .4, **both('cheek/*-cheek-bones-incr', .3)}),
    dict(name='heavy', h=1.80, t={**macro('caucasian', 'male', wei='max', prop=.3), 'head/head-round': .7, 'head/head-fat-incr': .7, 'neck/neck-double-incr': .6, 'chin/chin-width-incr': .4}),
    dict(name='thin', h=1.74, t={**macro('asian', 'male', mus='min', wei='min', prop=.5), 'head/head-invertedtriangular': .3}),
    dict(name='dark', h=1.83, t={**macro('african', 'male', mus='max'), 'head/head-square': .3}),
    dict(name='woman', h=1.67, t={**macro('caucasian', 'female'), 'head/head-oval': .4}),
    dict(name='suit', h=1.93, t={**macro('caucasian', 'male', 'old', wei='min', prop=1), 'head/head-rectangular': .6, 'head/head-scale-vert-incr': .5, 'head/head-age-incr': .3, **both('cheek/*-cheek-inner-decr', .6), **both('cheek/*-cheek-bones-incr', .8), 'forehead/forehead-scale-vert-incr': .5, 'neck/neck-scale-vert-incr': .4}),
]
def shape(t):
    v = V.copy()
    for k, w in t.items(): v += target(k) * w
    return v
grin = {X + 'mouth-corner-puller': 1.0, X + 'mouth-retraction': .5, X + 'mouth-open': .55, 'mouth/mouth-scale-horiz-incr': 1.6, 'mouth/mouth-angles-up': 1.0, **both('eyes/*-eye-scale-incr', 1.0), **both('eyes/*-eye-height2-incr', 1.0), X + 'eye-left-opened-up': 1.2, X + 'eye-right-opened-up': 1.2, X + 'eyebrows-left-up': 1.0, X + 'eyebrows-right-up': 1.0}
scream = {X + 'mouth-open': 1.3, X + 'mouth-depression': .4, 'mouth/mouth-scale-vert-incr': .8, X + 'eye-left-opened-up': 1, X + 'eye-right-opened-up': 1, X + 'eyebrows-left-inner-up': 1, X + 'eyebrows-right-inner-up': 1}
MORPH = [sum(target(k) * w for k, w in m.items()) for m in (grin, scream)]
J = lambda v, n: v[np.unique(np.array([[a for a, _ in f] for f in F['joint-' + n]]))].mean(0)

# ---- my small skeleton ----
FING = [f'f{i}{s}{S}' for S in 'LR' for i in range(1, 6) for s in 'ab']
BONES = ['hips', 'torso', 'head', 'jaw'] + [b + S for S in 'LR' for b in ('uarm', 'farm', 'hand', 'thigh', 'shin', 'foot')] + FING
BI = {b: i for i, b in enumerate(BONES)}
PAR = {'torso': 'hips', 'head': 'torso', 'jaw': 'head', **{k: v for S in 'LR' for k, v in {'uarm' + S: 'torso', 'farm' + S: 'uarm' + S, 'hand' + S: 'farm' + S, 'thigh' + S: 'hips', 'shin' + S: 'thigh' + S, 'foot' + S: 'shin' + S, **{f'f{i}a{S}': 'hand' + S for i in range(1, 6)}, **{f'f{i}b{S}': f'f{i}a{S}' for i in range(1, 6)}}.items()}}
def bmap(n):
    S = n[-1] if n[-2:] in ('.L', '.R') else ''; b = n[:-2] if S else n
    if b in ('root', 'pelvis', 'spine05'): return {'hips': 1}
    if b.startswith('spine') or b in ('clavicle', 'breast'): return {'torso': 1}
    if b == 'shoulder01': return {'torso': .55, 'uarm' + S: .45}
    if b == 'neck01': return {'torso': .75, 'head': .25}
    if b == 'neck02': return {'torso': .4, 'head': .6}
    if b == 'jaw' or b.startswith('tongue') or b in ('oris06', 'oris07', 'special04'): return {'jaw': 1}
    for k, v in dict(upperarm='uarm', lowerarm='farm', upperleg='thigh', lowerleg='shin', foot='foot', toe='foot', wrist='hand', metacarpal='hand').items():
        if b.startswith(k): return {v + S: 1}
    if b.startswith('finger'): return {f'f{b[6]}{"a" if b[8] == "1" else "b"}{S}': 1}
    return {'head': 1}
W = np.zeros((N, len(BONES)))
for n, l in json.load(open(D + '/rigs/default_weights.mhw'))['weights'].items():
    for i, w in l:
        for b, k in bmap(n).items(): W[int(i), BI[b]] += w * k
for n, b in (('helper-upper-teeth', 'head'), ('helper-l-eye', 'head'), ('helper-r-eye', 'head'), ('helper-lower-teeth', 'jaw'), ('helper-tongue', 'jaw')):
    i = np.unique(quads([n])[:, :, 0]); W[i] = 0; W[i, BI[b]] = 1
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
o = np.argsort(-W, 1)[:, :4]; W4 = np.take_along_axis(W, o, 1); W4 /= np.maximum(W4.sum(1, keepdims=True), 1e-6)

def align(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); c = np.cross(a, b); d = a @ b
    K = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]]); return np.eye(3) + K + K @ K / (1 + d)
DOWN = np.array([0, -1., 0])
BODYV = np.unique(quads(['body'])[:, :, 0])
def rest(v, h):
    """arms-down rest pose in metres, feet on y=0. Returns verts and joint positions."""
    v = v.copy(); lo, hi = v[BODYV, 1].min(), v[BODYV, 1].max(); s = h / (hi - lo); off = np.array([0, -lo, 0]); f = lambda p: (p + off) * s
    j, R, P, Q = {}, {}, {}, {}
    pel = f(J(v, 'pelvis')); j['hips'] = pel; j['torso'] = pel + [0, .1 * h / 1.8, 0]; j['head'] = f(J(v, 'neck')) * .35 + f(J(v, 'head')) * .65; j['jaw'] = f(J(v, 'jaw'))
    for b in ('hips', 'torso', 'head', 'jaw'): R[b] = np.eye(3); P[b] = Q[b] = j[b]
    for S, s_ in (('L', 'l'), ('R', 'r')):
        a = {k: f(J(v, f'{s_}-{n}')) for k, n in dict(sh='shoulder', el='elbow', wr='hand', hip='upper-leg', kn='knee', an='ankle').items()}
        fg = {(i, k): f(J(v, f'{s_}-finger-{i}-{k}')) for i in range(1, 6) for k in (1, 2)}
        Ru, Rf, Rh = align(a['el'] - a['sh'], DOWN), align(a['wr'] - a['el'], DOWN), align(fg[3, 1] - a['wr'], DOWN)
        e = a['sh'] + DOWN * np.linalg.norm(a['el'] - a['sh']); w = e + DOWN * np.linalg.norm(a['wr'] - a['el'])
        for b, r, p, q in (('uarm', Ru, a['sh'], a['sh']), ('farm', Rf, a['el'], e), ('hand', Rh, a['wr'], w)): R[b + S], P[b + S], Q[b + S] = r, p, q
        for i in range(1, 6):
            for k, t in ((1, 'a'), (2, 'b')): b = f'f{i}{t}{S}'; R[b], P[b], Q[b] = Rh, fg[i, k], w + Rh @ (fg[i, k] - a['wr'])
        for b, p in (('thigh', 'hip'), ('shin', 'kn'), ('foot', 'an')): R[b + S], P[b + S], Q[b + S] = np.eye(3), a[p], a[p]
    x = f(v); out = np.zeros_like(x); lin = np.zeros((N, 3, 3))
    for i, b in enumerate(BONES):
        w = W[:, i:i + 1]
        if w.max() == 0: continue
        out += w * ((x - P[b]) @ R[b].T + Q[b]); lin += w[:, :, None] * R[b]
    z = W.sum(1) < 1e-6; out[z] = x[z]
    return out, {b: Q[b] for b in BONES}, s, lin
def normals(v, q):
    n = np.zeros_like(v); a, b, c, d = (v[q[:, k]] for k in range(4)); fn = np.cross(c - a, d - b)
    for k in range(4): np.add.at(n, q[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def smoother(q):
    e = np.unique(np.sort(np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]]), 1), axis=0); e = e[e[:, 0] != e[:, 1]]; deg = np.zeros(N); np.add.at(deg, e.ravel(), 1)
    def run(v, n, mask=None, k=.5):
        for _ in range(n):
            a = np.zeros_like(v); np.add.at(a, e[:, 0], v[e[:, 1]]); np.add.at(a, e[:, 1], v[e[:, 0]]); t = np.where(deg[:, None] > 0, a / np.maximum(deg, 1)[:, None], v)
            v = v + (t - v) * (k if mask is None else k * mask[:, None])
        return v
    return run

R0, J0, _, _ = rest(shape(VAR[0]['t']), VAR[0]['h'])
body, tights = quads(['body']), quads(['helper-tights'])
ARM = W[:, [BI[b] for b in BONES if b[:4] in ('uarm', 'farm', 'hand') or b[0] == 'f' and b[1].isdigit()]].sum(1)
def fsel(q, f): return q[np.array([f(q[:, k, 0]) for k in range(4)]).all(0)]
y, elbowY, wristY, hipY, ankY, kneeY = R0[:, 1], J0['farmL'][1], J0['handL'][1], J0['thighL'][1], J0['footL'][1], J0['shinL'][1]
shY = J0['uarmL'][1]; neckY = J0['head'][1]
arm = ARM > .5; sl = shY - (shY - elbowY) * .72
fa = W[:, BI['farmL']] + W[:, BI['farmR']]; hd = ARM - fa - W[:, BI['uarmL']] - W[:, BI['uarmR']]
legs = ~arm
tops = {'tee': fsel(tights, lambda i: np.where(arm[i], y[i] > sl, (y[i] > hipY - .06) & (y[i] < neckY - .034))), 'long': fsel(tights, lambda i: np.where(arm[i], y[i] > wristY + .012, (y[i] > hipY - .06) & (y[i] < neckY - .034)))}
tops['jacket'] = fsel(tights, lambda i: np.where(arm[i], y[i] > wristY + .012, (y[i] > hipY - .17) & (y[i] < neckY - .036)))
pants = fsel(tights, lambda i: legs[i] & (y[i] < hipY + .16) & (y[i] > ankY - .035))
foot = fsel(body, lambda i: legs[i] & (y[i] < ankY + .045))
show = lambda cut: fsel(body, lambda i: np.where(arm[i], y[i] < cut, y[i] > neckY - .11))
eyeL = J0['head'] * 0 + rest(shape(VAR[0]['t']), VAR[0]['h'])[0][np.unique(quads(['helper-l-eye'])[:, :, 0])].mean(0)
headv = W[:, BI['head']] + W[:, BI['jaw']] > .8
def scalp(i):
    p = R0[i]; dy = p[:, 1] - eyeL[1]; back = eyeL[2] - p[:, 2]
    line = np.interp(back, [-.02, .015, .05, .075, .1, .16, .22], [.075, .068, .055, .012, -.02, -.055, -.065]); return headv[i] & (dy > line)
hair = fsel(body, scalp)
eyes = quads(['helper-l-eye', 'helper-r-eye']); mouth = quads(['helper-upper-teeth', 'helper-lower-teeth', 'helper-tongue'])

# ---- generated UVs per corner ----
def cyl(p, c): return .5 + np.arctan2(p[:, 0] - c[0], p[:, 2] - c[1]) / (2 * np.pi)
def fixseam(u): 
    m = u.max(1) - u.min(1) > .5; u[m] = np.where(u[m] < .5, u[m] + 1, u[m]); return u
def uv_top(q):
    i = q[:, :, 0]; a = ARM[i].mean(1) > .5; u, v = np.zeros(i.shape), np.zeros(i.shape); y0, y1 = hipY - .18, neckY
    for k in range(4):
        p = R0[i[:, k]]; left = p[:, 0] > 0; ax = np.where(left, J0['uarmL'][0], J0['uarmR'][0]); az = J0['uarmL'][2]
        t = (p[:, 1] - y0) / (y1 - y0); u[:, k] = np.where(a, .5 + np.arctan2(p[:, 0] - ax, p[:, 2] - az) / (2 * np.pi), cyl(p, (0, J0['torso'][2]))); v[:, k] = np.where(a, .76 + .23 * np.clip((p[:, 1] - wristY) / (shY + .06 - wristY), 0, 1), .74 * np.clip(t, 0, 1))
    return fixseam(u), v
def uv_leg(q):
    i = q[:, :, 0]; u, v = np.zeros(i.shape), np.zeros(i.shape); L = R0[i][:, :, 0].mean(1) > 0
    for k in range(4): p = R0[i[:, k]]; cx = np.where(L, J0['thighL'][0], J0['thighR'][0]); u[:, k] = .5 + np.arctan2(p[:, 0] - cx, p[:, 2] - J0['thighL'][2]) / (2 * np.pi); v[:, k] = p[:, 1] / 1.1
    return fixseam(u), v
def uv_own(q): return VT[q[:, :, 1], 0], VT[q[:, :, 1], 1]
def uv_eye(q):
    i = q[:, :, 0]; u, v = np.zeros(i.shape), np.zeros(i.shape); cs = {s: R0[np.unique(quads([f'helper-{s}-eye'])[:, :, 0])].mean(0) for s in 'lr'}
    for k in range(4): p = R0[i[:, k]]; c = np.where(p[:, :1] > 0, cs['l'], cs['r']); d = p - c; d /= np.linalg.norm(d, axis=1, keepdims=True); th = np.arccos(np.clip(d[:, 2], -1, 1)) / np.pi; m = np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6); u[:, k], v[:, k] = .5 + th * d[:, 0] / m, .5 + th * d[:, 1] / m
    return u, v
def uv_mouth(q): t = np.isin(q[:, 0, 0], np.unique(quads(['helper-tongue'])[:, :, 0])); return np.repeat(np.where(t, .75, .25)[:, None], 4, 1), np.full((len(q), 4), .5)

PARTS = {'skin_tee': (show(sl + .05), uv_own, 'body'), 'skin_long': (show(wristY + .04), uv_own, 'body'), 'eyes': (eyes, uv_eye, 'body'), 'mouth': (mouth, uv_mouth, 'body'), 'hair': (hair, uv_own, 'body'), 'tee': (tops['tee'], uv_top, 'top'), 'long': (tops['long'], uv_top, 'top'), 'jacket': (tops['jacket'], uv_top, 'jacket'), 'pants': (pants, uv_leg, 'pants'), 'shoes': (foot, uv_own, 'shoes')}
sB, sT, sF = smoother(body[:, :, 0]), smoother(tights[:, :, 0]), smoother(foot[:, :, 0])
rng = np.random.default_rng(3); PH = rng.uniform(0, 6.28, (9, 1)); DR = rng.normal(0, 1, (9, 3)) * [18, 26, 18]
def wrinkle(p): return sum(np.sin(p @ DR[i] + PH[i] + 2 * np.sin(p[:, 1] * 17 + i)) for i in range(9)) / 9
def layers(v):
    """clothes are the body's loose helper shell, smoothed and pushed out"""
    n = normals(v, tights[:, :, 0]); wr = wrinkle(v); L = {'body': v}
    t = sT(v + n * .006, 4); n2 = normals(t, tights[:, :, 0]); low = np.clip((shY - .1 - v[:, 1]) / .45, 0, 1); L['top'] = t + n2 * (.007 + .010 * np.where(arm, .55, low) + .0055 * wr)[:, None]
    t = sT(v + n * .012, 12); n2 = normals(t, tights[:, :, 0]); L['jacket'] = t + n2 * (.015 + .012 * np.where(arm, .4, low) + .003 * wr)[:, None]
    t = sT(v + n * .004, 3); n2 = normals(t, tights[:, :, 0]); lo = np.clip((kneeY + .2 - v[:, 1]) / .5, 0, 1); L['pants'] = t + n2 * (.004 + .012 * np.clip((hipY + .02 - v[:, 1]) / .2, 0, 1) + .010 * lo + .006 * wr * np.clip((hipY - v[:, 1]) / .1, 0, 1))[:, None]
    m = np.clip((ankY + .06 - v[:, 1]) / .05, 0, 1); t = sF(v, 22, m); n2 = normals(t, foot[:, :, 0]); s = t + n2 * .013; s[:, 1] = np.maximum(s[:, 1], 0); L['shoes'] = s
    return L

meta = {'bones': BONES, 'parent': PAR, 'parts': {}, 'variants': [], 'scale': 32767 / 2.2}; blob = bytearray()
def put(a): 
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
order = {}
for name, (q, uvf, lay) in PARTS.items():
    u, w = uvf(q); key = np.stack([q[:, :, 0].ravel(), np.round(u.ravel() * 16384), np.round(w.ravel() * 16384)], 1).astype(np.int64); uq, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1, 4)
    tri = np.concatenate([inv[:, [0, 1, 2]], inv[:, [0, 2, 3]]]); tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]; vi = uq[:, 0]; assert len(vi) < 65536
    w8 = np.round(W4[vi] * 255).astype('i4'); w8[:, 0] += 255 - w8.sum(1)
    meta['parts'][name] = dict(n=len(vi), i=int(tri.size), index=put(tri.astype('<u2')), uv=put((uq[:, 1:] / 16384).astype('<f4')), joints=put(o[vi].astype('u1')), weights=put(w8.astype('u1'))); order[name] = (vi, lay)
    print(name, len(vi), len(tri))
for spec in VAR:
    v, j, s, lin = rest(shape(spec['t']), spec['h']); L = layers(v); e = {'name': spec['name'], 'height': spec['h'], 'joints': {b: [round(float(x), 4) for x in j[b]] for b in BONES}, 'pos': {}, 'nrm': {}, 'morph': {}}
    nn = {'body': normals(v, body[:, :, 0]) , 'top': normals(L['top'], tights[:, :, 0]), 'jacket': normals(L['jacket'], tights[:, :, 0]), 'pants': normals(L['pants'], tights[:, :, 0]), 'shoes': normals(L['shoes'], foot[:, :, 0])}
    for h in ('helper-l-eye', 'helper-r-eye', 'helper-upper-teeth', 'helper-lower-teeth', 'helper-tongue'): qq = quads([h])[:, :, 0]; k = np.unique(qq); nn['body'][k] = normals(v, qq)[k]
    for name, (vi, lay) in order.items():
        e['pos'][name] = put(np.round(L[lay][vi] * meta['scale']).astype('<i2')); e['nrm'][name] = put(np.round(nn[lay][vi] * 127).astype('i1'))
        if name in ('skin_tee', 'skin_long', 'hair', 'mouth', 'eyes'): e['morph'][name] = [put(np.round(m[vi] * s * meta['scale']).astype('<i2')) for m in MORPH]
    meta['variants'].append(e)
open(OUT + '/people.bin', 'wb').write(blob); json.dump(meta, open(OUT + '/people.json', 'w'), separators=(',', ':')); print('bytes', len(blob))

# ---- skin masks baked in UV space ----
S = 1024; lips = np.linalg.norm(sum(target('mouth/mouth-' + k) for k in ('upperlip-volume-incr', 'lowerlip-volume-incr')), axis=1); lips = np.clip(lips / lips.max() * 2.2, 0, 1)
nb = normals(R0, body[:, :, 0]); sm = sB(R0, 6); cav = np.clip(((sm - R0) * nb).sum(1) * 260, -1, 1)
ears = np.clip(np.linalg.norm(target('ears/l-ear-scale-incr') + target('ears/r-ear-scale-incr'), axis=1) * 8, 0, 1); cheek = np.linalg.norm(target('cheek/l-cheek-volume-incr') + target('cheek/r-cheek-volume-incr'), axis=1); cheek /= cheek.max()
A = np.concatenate([R0, nb, lips[:, None], cav[:, None], ears[:, None], cheek[:, None], headv[:, None].astype(float)], 1)
img = np.zeros((S, S, A.shape[1]), 'f4'); cov = np.zeros((S, S), bool)
for q in body:
    for t in ((0, 1, 2), (0, 2, 3)):
        a = A[q[list(t), 0]]; p = VT[q[list(t), 1]] * [S, -S] + [0, S]; x0, y0 = np.maximum(np.floor(p.min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(p.max(0)).astype(int) + 1, S - 1)
        if x1 <= x0 or y1 <= y0: continue
        d = (p[1, 0] - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (p[1, 1] - p[0, 1])
        if abs(d) < 1e-9: continue
        X_, Y_ = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); b1 = ((X_ - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (Y_ - p[0, 1])) / d; b2 = ((p[1, 0] - p[0, 0]) * (Y_ - p[0, 1]) - (X_ - p[0, 0]) * (p[1, 1] - p[0, 1])) / d
        m = (b1 > -.06) & (b2 > -.06) & (b1 + b2 < 1.06); r = a[0] + b1[..., None] * (a[1] - a[0]) + b2[..., None] * (a[2] - a[0]); img[y0:y1 + 1, x0:x1 + 1][m] = r[m]; cov[y0:y1 + 1, x0:x1 + 1][m] = True
P, lipm, cv, er, ck, hm = img[..., :3], img[..., 6], img[..., 7], img[..., 8], img[..., 9], img[..., 10] > .5
ax, dy, dz = np.abs(P[..., 0]), P[..., 1] - eyeL[1], P[..., 2] - eyeL[2]; ex = abs(eyeL[0])
rn = rng.random((S, S)); nz = np.asarray(Image.fromarray((rn * 255).astype('u1')).filter(ImageFilter.GaussianBlur(1)), 'f4') / 255; nz = (nz - nz.mean()) / nz.std(); big = np.asarray(Image.fromarray((rng.random((64, 64)) * 255).astype('u1')).resize((S, S), 3), 'f4') / 255
arc = .0235 - ((ax - ex - .002) / .03) ** 2 * .010 + np.where(ax < ex, -.001, 0); brow = np.exp(-((dy - arc) / .0036) ** 2) * (np.clip((ax - .011) / .006, 0, 1) * np.clip((ex + .027 - ax) / .012, 0, 1)) * hm * (dz > -.045); brow = np.clip(brow * (1.15 + .35 * nz), 0, 1)
stub = hm * np.clip((-.047 - dy) / .012, 0, 1) * np.clip((dy + .15) / .03, 0, 1) * np.clip((dz + .085) / .02, 0, 1); stub = np.clip(stub * (1 - lipm * 1.5), 0, 1) * np.clip(.55 + .5 * nz, 0, 1)
lid = np.exp(-(((ax - ex) / .021) ** 2 + ((dy - .001) / .0125) ** 2) ** 2) * hm * (dz > -.03); nose = np.exp(-(ax / .016) ** 2 - ((dy + .042) / .016) ** 2) * hm * (dz > 0)
red = np.clip(  .5 * er + .32 * ck * hm + .4 * nose + .35 * lid + .07 * (big - .5) + .5 * np.clip(-cv, 0, 1) * ~hm, 0, 1)
shade = np.clip(.80 + .16 * cv + .018 * nz + .03 * (big - .5) - .13 * lid, 0, 1)
def fill(a):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')); out = np.asarray(im, 'f4').copy(); c = cov.astype('f4')
    for r in (2, 6, 20): b = np.asarray(Image.fromarray((out * c).astype('u1')).filter(ImageFilter.GaussianBlur(r)), 'f4'); w = np.asarray(Image.fromarray((c * 255).astype('u1')).filter(ImageFilter.GaussianBlur(r)), 'f4') / 255; k = (c == 0) & (w > .02); out[k] = (b / np.maximum(w, .02))[k]; c[k] = 1
    return Image.fromarray(np.clip(out, 0, 255).astype('u1'))
Image.merge('RGB', [fill(shade), fill(red), fill(np.clip(lipm, 0, 1))]).save(OUT + '/skin_a.png'); Image.merge('RGB', [fill(brow), fill(stub), fill(lid)]).save(OUT + '/skin_b.png')
h = np.asarray(fill(np.clip(.5 + .11 * nz, 0, 1)), 'f4') / 255; gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, -1, 0) - np.roll(h, 1, 0); n = np.stack([-gx * .8, gy * .8, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); Image.fromarray(((n * .5 + .5) * 255).astype('u1')).save(OUT + '/skin_n.jpg', quality=85)

# ---- fabric folds, tiling ----
S = 512; yy, xx = np.meshgrid(np.arange(S) / S * 2 * np.pi, np.arange(S) / S * 2 * np.pi, indexing='ij'); r = np.random.default_rng(11); hgt = np.zeros((S, S))
wx = sum(r.normal() * np.sin(a * xx + b * yy + r.uniform(0, 6)) for a in range(-2, 3) for b in range(-2, 3)) * .22; wy = sum(r.normal() * np.sin(a * xx + b * yy + r.uniform(0, 6)) for a in range(-2, 3) for b in range(-2, 3)) * .22
for a, b, k in [(2, 5, 1), (-3, 4, .9), (1, 7, .7), (-5, 6, .5), (6, 3, .45), (3, -9, .35), (8, 9, .2), (-11, 8, .15)]: q = np.sin(a * (xx + wx) + b * (yy + wy) + r.uniform(0, 6)); hgt += k * (1 - np.abs(q)) ** 2.2
gx, gy = np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1), np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0); n = np.stack([-gx * 5, gy * 5, np.ones_like(hgt)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
Image.fromarray(((n * .5 + .5) * 255).astype('u1')).save(OUT + '/folds_n.jpg', quality=86)
