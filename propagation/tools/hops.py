"""Trace an HF signal through the modeled ionosphere along a great-circle path.

Proof of concept for the K1KFX globe. One contact in, one JSON file out.
  - Ionosphere: PyIRI (U.S. Naval Research Laboratory; International Reference Ionosphere) for the date, UT and path.
  - Rays: 2-D ray tracing in a spherical earth (no magnetic field, no collisions),
    refractive index n^2 = 1 - 80.6 Ne / f^2.
  - Losses: free-space spreading, D-layer absorption (George-Bradley / ITU-style formula,
    driven by the sun's angle), ground reflection (Fresnel, sea vs land).
Usage: python3 hops.py contact.json out.json
"""
import json, sys, math
import numpy as np
import PyIRI, PyIRI.main_library as ml
from shapely.geometry import shape, Point
from shapely.prepared import prep

RE = 6371.0

# ── geometry ──────────────────────────────────────────────────────────────
def to_vec(lat, lon):
    la, lo = math.radians(lat), math.radians(lon)
    return np.array([math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la)])

def to_ll(v):
    v = v / np.linalg.norm(v)
    return math.degrees(math.asin(v[2])), math.degrees(math.atan2(v[1], v[0]))

class GreatCircle:
    def __init__(self, a, b):
        self.a, self.b = to_vec(*a), to_vec(*b)
        self.ang = math.acos(np.clip(self.a @ self.b, -1, 1))  # radians
        self.dist = self.ang * RE
        # unit vector 90 deg ahead of a, in the plane of the path
        w = self.b - self.a * (self.a @ self.b)
        self.u = w / np.linalg.norm(w)
    def at(self, s_km):
        t = s_km / RE
        return to_ll(self.a * math.cos(t) + self.u * math.sin(t))

# ── land / sea ────────────────────────────────────────────────────────────
_land = None
def is_land(lat, lon):
    global _land
    if _land is None:
        import os; g = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'land.geojson')))
        _land = prep(shape(g['geometry'] if 'geometry' in g else g['features'][0]['geometry']))
    return _land.contains(Point(lon, lat))

# ── ionosphere along the path ─────────────────────────────────────────────
def ionosphere(gc, when, f107, s_grid, h_grid):
    pts = [gc.at(s) for s in s_grid]
    lat = np.array([p[0] for p in pts]); lon = np.array([p[1] for p in pts])
    ut = when['hour'] + when['minute'] / 60
    F2, F1, E, Es, sun, mag, EDP = ml.IRI_density_1day(
        when['year'], when['month'], when['day'], np.array([ut]), lon, lat, h_grid, f107,
        PyIRI.coeff_dir, ccir_or_ursi=0)
    ne = np.asarray(EDP)[0]                     # [N_h, N_s], electrons per m^3
    sza = np.array([solar_zenith(la, lo, when, sun) for la, lo in zip(lat, lon)])
    ne = ne + d_layer(h_grid, sza)               # IRI-lite has no D region; add a simple one
    layers = dict(
        lat=lat, lon=lon, sza=sza,
        foE=np.asarray(E['fo'])[0], hmE=np.asarray(E['hm'])[0],
        foF1=np.asarray(F1['fo'])[0] * (np.asarray(F1['P'])[0] > 0.5), hmF1=np.asarray(F1['hm'])[0],
        foF2=np.asarray(F2['fo'])[0], hmF2=np.asarray(F2['hm'])[0])
    sunll = (float(np.ravel(sun['lat'])[0]), float(np.ravel(sun['lon'])[0]))
    return ne, layers, sunll

def solar_zenith(lat, lon, when, sun):
    slat, slon = float(np.ravel(sun['lat'])[0]), float(np.ravel(sun['lon'])[0])
    return math.degrees(math.acos(np.clip(to_vec(lat, lon) @ to_vec(slat, slon), -1, 1)))

def d_layer(h, sza):
    """Daytime D layer for the picture: Chapman-shaped, peak near 80 km, gone at night."""
    c = np.clip(np.cos(np.radians(sza)), 0, None)
    peak = 2e9 * c[None, :] ** 1.5
    z = (h[:, None] - 78) / 8.0
    return peak * np.exp(0.5 * (1 - z - np.exp(-z)))

# ── ray tracing (vectorised over many take-off angles) ────────────────────
class Medium:
    def __init__(self, s_grid, h_grid, ne, f_mhz):
        self.s0, self.ds = s_grid[0], s_grid[1] - s_grid[0]
        self.h0, self.dh = h_grid[0], h_grid[1] - h_grid[0]
        X = 80.6 * ne / (f_mhz * 1e6) ** 2
        self.X = X
        self.dXdh, self.dXds = np.gradient(X, self.dh, self.ds)
        self.nh, self.ns = X.shape
    def _bil(self, G, h, s):
        fi = np.clip((h - self.h0) / self.dh, 0, self.nh - 1.001)
        fj = np.clip((s - self.s0) / self.ds, 0, self.ns - 1.001)
        i, j = fi.astype(int), fj.astype(int); a, b = fi - i, fj - j
        return (G[i, j] * (1 - a) * (1 - b) + G[i + 1, j] * a * (1 - b)
                + G[i, j + 1] * (1 - a) * b + G[i + 1, j + 1] * a * b)
    def eval(self, r, th):
        h, s = r - RE, th * RE
        below = h < self.h0
        n2 = 1 - np.where(below, 0, self._bil(self.X, h, s))
        dn2dr = -np.where(below, 0, self._bil(self.dXdh, h, s))
        dn2dth = -np.where(below, 0, self._bil(self.dXds, h, s)) * RE
        return n2, dn2dr, dn2dth

def trace(med, elevs, s_end, max_hops=8, step=2.0, record=False, stop_after_hops=None, h_top=900):
    el = np.radians(np.asarray(elevs, float))
    M = len(el)
    y = np.stack([np.full(M, RE), np.zeros(M), np.sin(el), RE * np.cos(el)])  # r, th, pr, pth
    alive = np.ones(M, bool); escaped = np.zeros(M, bool)
    land = np.full((M, max_hops), np.nan); apex = np.zeros((M, max_hops)); nh = np.zeros(M, int)
    plen = np.zeros(M)
    tracks = [[(0.0, 0.0)] for _ in range(M)] if record else None
    def f(y):
        r, th, pr, pth = y
        n2, gr, gt = med.eval(r, th)
        return np.stack([pr, pth / r ** 2, pth ** 2 / r ** 3 + 0.5 * gr, 0.5 * gt])
    k = 0
    while alive.any() and k < 40000:
        k += 1
        a = alive
        ya = y[:, a]
        k1 = f(ya); k2 = f(ya + step / 2 * k1); k3 = f(ya + step / 2 * k2); k4 = f(ya + step * k3)
        yn = ya + step / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
        plen[a] += step  # group path: d(tau) = ds / n
        y[:, a] = yn
        idx = np.where(a)[0]
        h = y[0, idx] - RE
        hop_i = np.minimum(nh[idx], max_hops - 1)
        apex[idx, hop_i] = np.maximum(apex[idx, hop_i], h)
        hit = (h <= 0) & (y[2, idx] < 0)
        for m in idx[hit]:
            # ground: mirror the ray, note where it landed
            y[0, m] = RE + (RE - y[0, m]); y[2, m] = -y[2, m]
            if nh[m] < max_hops:
                land[m, nh[m]] = y[1, m] * RE
            nh[m] += 1
            if nh[m] >= max_hops or (stop_after_hops and nh[m] >= stop_after_hops):
                alive[m] = False
        esc = h > h_top
        escaped[idx[esc]] = True; alive[idx[esc]] = False
        alive[idx[y[1, idx] * RE > s_end]] = False
        if record and k % 5 == 0:
            for m in idx:
                tracks[m].append((float(y[1, m] * RE), float(max(y[0, m] - RE, 0))))
    if record:
        for m in range(M):
            tracks[m].append((float(y[1, m] * RE), float(max(y[0, m] - RE, 0))))
    return dict(land=land, apex=apex, escaped=escaped, nhops=nh, tracks=tracks, plen=plen)

# ── losses ────────────────────────────────────────────────────────────────
def fresnel_loss_db(graze_deg, f_mhz, sea):
    er, sig = (80.0, 5.0) if sea else (15.0, 0.005)
    lam = 300.0 / f_mhz
    ec = complex(er, -60 * lam * sig)
    p = math.radians(max(graze_deg, 0.5)); s, c = math.sin(p), math.cos(p)
    root = np.sqrt(ec - c * c)
    rv = (ec * s - root) / (ec * s + root); rh = (s - root) / (s + root)
    return -10 * math.log10((abs(rv) ** 2 + abs(rh) ** 2) / 2)

def d_absorption_db(sza_up, sza_down, elev_deg, f_mhz, r12, h=110.0):
    # angle of incidence at the absorbing height, from the take-off angle
    cos_i = math.cos(math.radians(elev_deg)) * RE / (RE + h)
    sec_i = 1 / math.sqrt(1 - cos_i ** 2)
    def I(chi):
        return 0.0 if chi >= 102 else (1 + 0.0037 * r12) * max(math.cos(math.radians(0.881 * chi)), 0) ** 1.3
    return 677.2 * sec_i * (I(sza_up) + I(sza_down)) / 2 / ((f_mhz + 1.2) ** 1.98 + 10.2)

def rnd(x, n=0):
    x = float(x)
    return None if not math.isfinite(x) else (round(x, n) if n else round(x))

# ── main ──────────────────────────────────────────────────────────────────
def run(c):
    a, b = (c['my_lat'], c['my_lon']), (c['lat'], c['lon'])
    gc = GreatCircle(a, b)
    D = gc.dist
    f = c['freq_mhz']
    when = c['when']
    s_grid = np.arange(-300, D * 1.25 + 1, 50.0)
    h_grid = np.arange(50, 902, 2.0)
    ne, L, sun = ionosphere(gc, when, c['f107'], s_grid, h_grid)
    r12 = float(np.ravel(ml.F107_2_R12(c['f107']))[0]) if hasattr(ml, 'F107_2_R12') else 60
    med = Medium(s_grid, h_grid, ne, f)
    s_end = s_grid[-1] - 60

    def sza_at(s):
        return float(np.interp(s, s_grid, L['sza']))

    # 1) scan take-off angles and find the ones that land on the far station
    elevs = np.arange(0.5, 40.01, 0.1)
    sc = trace(med, elevs, s_end)
    modes = []
    for k in range(1, 9):
        lk = sc['land'][:, k - 1] - D
        for i in range(len(elevs) - 1):
            if np.isfinite(lk[i]) and np.isfinite(lk[i + 1]) and lk[i] * lk[i + 1] < 0:
                modes.append((k, float(elevs[i]), float(elevs[i + 1]), float(lk[i]), float(lk[i + 1])))
    # refine each crossing by bisection, and keep it only if the ray really lands on the far station.
    # K1KFX change: bisect inside the scan pair that is already known to straddle the far station.
    # The original re-bracketed at +/-0.1 deg around a guess, which misses on long, jumpy paths.
    def kth_land(e, k):
        t = trace(med, [e], s_end)
        x = t['land'][0][k - 1]
        return (x - D) if np.isfinite(x) else np.nan
    best = {}
    for k, lo, hi, flo, fhi in modes:
        if k in best:
            continue
        for _ in range(10):
            mid = (lo + hi) / 2; fm = kth_land(mid, k)
            if not np.isfinite(fm):
                break
            if fm * flo > 0: lo, flo = mid, fm
            else: hi, fhi = mid, fm
        e = (lo + hi) / 2
        if abs(kth_land(e, k)) < 100:
            best[k] = e
    out_modes = []
    if best:
        ks = sorted(best)
        tr = trace(med, [best[k] for k in ks], s_end, record=True)
        for j, k in enumerate(ks):
            e = best[k]
            track = tr['tracks'][j]
            lands = [x for x in tr['land'][j][:k] if np.isfinite(x)]
            if len(lands) < k:
                continue
            hops, starts = [], [0.0] + lands[:-1]
            absorb = refl = 0.0
            for hi, (s0, s1) in enumerate(zip(starts, lands)):
                la, lo = gc.at(s1)
                last = hi == k - 1
                sea = not is_land(la, lo)
                # where the ray passes 110 km on the way up and down (approx: 1/10 and 9/10 of the hop)
                up, dn = s0 + (s1 - s0) * 0.12, s1 - (s1 - s0) * 0.12
                ab = d_absorption_db(sza_at(up), sza_at(dn), e, f, r12)
                rl = 0.0 if last else fresnel_loss_db(e, f, sea)
                absorb += ab; refl += rl
                hops.append(dict(hop=hi + 1, from_km=round(s0), to_km=round(s1), len_km=round(s1 - s0),
                                 apex_km=round(float(tr['apex'][j][hi])),
                                 lands_on=('far station' if last else ('sea' if sea else 'land')),
                                 lat=round(la, 3), lng=round(lo, 3),
                                 d_layer_db=round(ab, 1), ground_db=round(rl, 1),
                                 sun_up=bool(sza_at(up) < 90), sun_down=bool(sza_at(dn) < 90)))
            plen = float(tr['plen'][j])
            spread = 32.45 + 20 * math.log10(f) + 20 * math.log10(plen)
            path = []
            for s, h in track:
                if s > D + 1:
                    break
                la, lo = gc.at(s)
                path.append([round(la, 3), round(lo, 3), round(h, 1)])
            # what happened along the way: where it bent back, where it skimmed past the ground
            events = []
            hs = [h for _, h in track]
            for q in range(1, len(track) - 1):
                sq, hq = track[q]
                if sq > D: break
                if hs[q] >= hs[q - 1] and hs[q] > hs[q + 1] and hq > 60:
                    la, lo = gc.at(sq)
                    events.append(dict(kind='bent back', km=round(sq), height_km=round(hq), lat=round(la, 3), lng=round(lo, 3),
                                       sunlit=bool(sza_at(sq) < 90)))
                elif hs[q] <= hs[q - 1] and hs[q] < hs[q + 1] and 2 < hq < 120:
                    la, lo = gc.at(sq)
                    events.append(dict(kind='skimmed past', km=round(sq), height_km=round(hq), lat=round(la, 3), lng=round(lo, 3),
                                       over=('land' if is_land(la, lo) else 'sea')))
            for hh in hops[:-1]:
                events.append(dict(kind='touched down', km=hh['from_km'] + hh['len_km'], height_km=0, lat=hh['lat'], lng=hh['lng'],
                                   over=hh['lands_on']))
            events.sort(key=lambda ev: ev['km'])
            out_modes.append(dict(hops=k, sky_bounces=sum(1 for ev in events if ev['kind'] == 'bent back'), events=events, elev_deg=round(e, 1), path_km=round(plen),
                                  loss_db=dict(spreading=round(spread, 1), d_layer=round(absorb, 1),
                                               ground=round(refl, 1), total=round(spread + absorb + refl, 1)),
                                  hop_list=hops, path=path))
    out_modes.sort(key=lambda m: m['loss_db']['total'])

    # 2) a fan of rays from home: which bend back, which punch through
    fan_el = [3, 6, 9, 12, 15, 20, 25, 30, 40, 55]
    ft = trace(med, fan_el, s_end, record=True, stop_after_hops=1)
    fan = []
    for j, e in enumerate(fan_el):
        path = []
        for s, h in ft['tracks'][j]:
            la, lo = gc.at(s)
            path.append([round(la, 3), round(lo, 3), round(h, 1)])
        fan.append(dict(elev_deg=e, escaped=bool(ft['escaped'][j]),
                        lands_km=None if (ft['escaped'][j] or not np.isfinite(ft['land'][j][0])) else round(float(ft['land'][j][0])), path=path))

    # 3) the ionosphere along the path, for labels and the layer curtain
    keep = (s_grid >= 0) & (s_grid <= D)
    step = max(1, int(round(200 / 50)))
    idx = np.where(keep)[0][::step]
    hi = np.arange(0, len(h_grid), 5)
    fp = 8.98e-6 * np.sqrt(np.clip(ne, 0, None))     # plasma frequency, MHz
    layers = [dict(km=round(float(s_grid[i])), lat=rnd(L['lat'][i], 2), lng=rnd(L['lon'][i], 2),
                   sun_deg=round(90 - float(L['sza'][i]), 1),
                   foE=rnd(L['foE'][i], 2), hmE=rnd(L['hmE'][i]),
                   foF1=rnd(L['foF1'][i], 2), hmF1=rnd(L['hmF1'][i]),
                   foF2=rnd(L['foF2'][i], 2), hmF2=rnd(L['hmF2'][i]),
                   fp_mhz=[round(float(fp[k, i]), 2) for k in hi])
              for i in idx]
    return dict(
        v=1, model='PyIRI ' + PyIRI.__version__ + ' + 2-D ray trace',
        contact=dict(call=c['call'], band=c['band'], mode=c['mode'], freq_mhz=f, utc=c['utc'],
                     from_=dict(lat=a[0], lng=a[1], name=c['my_name']), to=dict(lat=b[0], lng=b[1], name=c['name']),
                     ground_km=round(D)),
        f107=c['f107'], r12=round(r12), sun=dict(lat=round(sun[0], 2), lng=round(sun[1], 2)),
        heights_km=[float(h_grid[k]) for k in hi], modes=out_modes, fan=fan, ionosphere=layers)

if __name__ == '__main__':
    c = json.load(open(sys.argv[1]))
    res = run(c)
    s = json.dumps(res, separators=(',', ':')).replace('"from_"', '"from"')
    import os
    os.makedirs(os.path.dirname(os.path.abspath(sys.argv[2])), exist_ok=True)
    open(sys.argv[2], 'w').write(s)
    print(len(s), 'bytes')
    for m in res['modes']:
        print(m['hops'], 'ground hops', m['sky_bounces'], 'sky bounces  elev', m['elev_deg'], ' loss', m['loss_db'])
        for ev in m['events']: print('     ', ev)
        for h in m['hop_list']:
            print('   ', h)
    for r in res['fan']:
        print('fan', r['elev_deg'], 'escaped' if r['escaped'] else r['lands_km'])
