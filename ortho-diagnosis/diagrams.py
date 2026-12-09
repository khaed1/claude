"""Schematic SVG diagrams for the orthodontic diagnosis guide.

All diagrams are schematic (geometric), built from the defining norms,
not traced from real radiographs or casts.
"""
import math

STROKE = "#1f2d3d"
ACCENT = "#c0392b"
BLUE = "#2468a8"
GREY = "#8a97a6"


def _pt(p):
    return f"{p[0]:.1f},{p[1]:.1f}"


def _rot(v, deg):
    a = math.radians(deg)
    return (v[0] * math.cos(a) - v[1] * math.sin(a), v[0] * math.sin(a) + v[1] * math.cos(a))


def _unit(v):
    n = math.hypot(*v)
    return (v[0] / n, v[1] / n)


def _add(p, v, k=1.0):
    return (p[0] + v[0] * k, p[1] + v[1] * k)


def _angle_between(u, v):
    u, v = _unit(u), _unit(v)
    return math.degrees(math.acos(max(-1, min(1, u[0] * v[0] + u[1] * v[1]))))


def _down_rot(base, deg):
    """Rotate unit vector `base` by deg so that the result points downwards (y>0 in SVG)."""
    a, b = _rot(base, deg), _rot(base, -deg)
    return a if a[1] > b[1] else b


def _perp_foot(p, a, d):
    """Foot of perpendicular from p onto the line through a with unit direction d."""
    t = (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]
    return _add(a, d, t)


def _dot(p, label, dx=6, dy=-6, color=STROKE, anchor="start"):
    return (f'<circle cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="3.2" fill="{color}"/>'
            f'<text x="{p[0]+dx:.1f}" y="{p[1]+dy:.1f}" font-size="12" font-weight="700" '
            f'fill="{color}" text-anchor="{anchor}">{label}</text>')


def _line(a, b, color=STROKE, w=1.6, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}" '
            f'stroke="{color}" stroke-width="{w}"{d}/>')


def _arc(c, r, d1, d2, color=ACCENT):
    """Arc centred on c from direction d1 to direction d2 (unit vectors), short way."""
    p1 = _add(c, d1, r)
    p2 = _add(c, d2, r)
    cross = d1[0] * d2[1] - d1[1] * d2[0]
    sweep = 1 if cross > 0 else 0
    return (f'<path d="M{_pt(p1)} A{r},{r} 0 0 {sweep} {_pt(p2)}" fill="none" '
            f'stroke="{color}" stroke-width="1.5"/>')


def ceph_schematic():
    """Points & planes built from Eastman means: SNA 81, SNB 78, SN-MxP 8, MMPA 27."""
    S = (170.0, 150.0)
    N = (330.0, 118.0)
    sn_back = _unit((S[0] - N[0], S[1] - N[1]))   # N -> S
    sn_fwd = (-sn_back[0], -sn_back[1])           # S -> N

    A = _add(N, _down_rot(sn_back, 81), 165)
    B = _add(N, _down_rot(sn_back, 78), 265)

    # Maxillary plane: 8 deg to SN (flatter than SN)
    mx_fwd = _rot(sn_fwd, 8) if _rot(sn_fwd, 8)[1] > sn_fwd[1] else _rot(sn_fwd, -8)
    ANS = (A[0] + 14, A[1] - 24)
    PNS = _add(ANS, mx_fwd, -175)

    # Mandibular plane: 27 deg to maxillary plane, steeper
    Me = (B[0] - 12, B[1] + 50)
    Pog = (B[0] + 8, B[1] + 26)
    mn_back = _rot((-mx_fwd[0], -mx_fwd[1]), 27)
    if mn_back[1] > 0:
        mn_back = _rot((-mx_fwd[0], -mx_fwd[1]), -27)
    Go = _add(Me, mn_back, 205)

    # Frankfort horizontal: ~7 deg to SN
    fh_fwd = _rot(sn_fwd, 7) if _rot(sn_fwd, 7)[1] > sn_fwd[1] else _rot(sn_fwd, -7)
    Or = (N[0] - 30, N[1] + 62)
    Po = _add(Or, fh_fwd, -190)

    def ext(a, b, k1=0.15, k2=0.15):
        v = (b[0] - a[0], b[1] - a[1])
        return _add(a, v, -k1), _add(b, v, k2)

    out = []
    w, h = 470, 500
    out.append(f'<svg viewBox="0 95 {w} {h-25}" style="width:125mm" xmlns="http://www.w3.org/2000/svg" '
               f'font-family="Helvetica, Arial, sans-serif">')
    # planes
    p1, p2 = ext(S, N, 0.25, 0.2)
    out.append(_line(p1, p2, BLUE, 1.6))
    out.append(f'<text x="{p2[0]-34:.0f}" y="{p2[1]-8:.0f}" font-size="11" fill="{BLUE}">SN line</text>')
    p1, p2 = ext(Po, Or, 0.12, 0.35)
    out.append(_line(p1, p2, GREY, 1.4, "6 4"))
    out.append(f'<text x="{p2[0]-8:.0f}" y="{p2[1]+14:.0f}" font-size="11" fill="{GREY}">FH</text>')
    p1, p2 = ext(PNS, ANS, 0.15, 0.25)
    out.append(_line(p1, p2, "#2e8b57", 1.6))
    out.append(f'<text x="{p2[0]-14:.0f}" y="{p2[1]-8:.0f}" font-size="11" fill="#2e8b57">MxP</text>')
    p1, p2 = ext(Go, Me, 0.2, 0.15)
    out.append(_line(p1, p2, "#7d3c98", 1.6))
    out.append(f'<text x="{p1[0]-4:.0f}" y="{p1[1]-8:.0f}" font-size="11" fill="#7d3c98">MnP (Go–Me)</text>')
    # N-A, N-B
    out.append(_line(N, A, ACCENT, 1.3))
    out.append(_line(N, B, ACCENT, 1.3))
    # angles at N
    out.append(_arc(N, 40, sn_back, _unit((A[0]-N[0], A[1]-N[1]))))
    out.append(_arc(N, 58, sn_back, _unit((B[0]-N[0], B[1]-N[1])), "#d35400"))
    out.append(f'<text x="{N[0]-78:.0f}" y="{N[1]+40:.0f}" font-size="10.5" fill="{ACCENT}">SNA 81°</text>')
    out.append(f'<text x="{N[0]-98:.0f}" y="{N[1]+60:.0f}" font-size="10.5" fill="#d35400">SNB 78°</text>')
    # facial heights (perpendicular to MxP)
    fN = _perp_foot(N, ANS, mx_fwd)
    fMe = _perp_foot(Me, ANS, mx_fwd)
    out.append(_line(N, fN, GREY, 1, "2 3"))
    out.append(_line(Me, fMe, GREY, 1, "2 3"))
    # points
    out.append(_dot(S, "S", -16, -6))
    out.append(_dot(N, "N", 6, -6))
    out.append(_dot(A, "A", 7, 4))
    out.append(_dot(B, "B", 7, 4))
    out.append(_dot(ANS, "ANS", -8, -8, anchor="end"))
    out.append(_dot(PNS, "PNS", -10, -8, anchor="end"))
    out.append(_dot(Me, "Me", -8, 14, anchor="end"))
    out.append(_dot(Pog, "Pog", 7, 4))
    out.append(_dot(Go, "Go", -8, 14, anchor="end"))
    out.append(_dot(Or, "Or", 6, 14, GREY))
    out.append(_dot(Po, "Po", -6, -6, GREY, anchor="end"))
    out.append(f'<text x="10" y="{h+42}" font-size="10.5" fill="{STROKE}">Geometry built from Eastman mean values '
               f'(SNA 81°, SNB 78°, ANB 3°, SN–MxP 8°, MMPA 27°).</text>')
    out.append(f'<text x="10" y="{h+58}" font-size="10.5" fill="{STROKE}">Schematic: points and planes only, '
               f'not a tracing. Facing right.</text>')
    out.append("</svg>")

    # sanity metrics returned for checking
    metrics = {
        "SNA": _angle_between((S[0]-N[0], S[1]-N[1]), (A[0]-N[0], A[1]-N[1])),
        "SNB": _angle_between((S[0]-N[0], S[1]-N[1]), (B[0]-N[0], B[1]-N[1])),
        "SN-MxP": _angle_between(sn_fwd, mx_fwd),
        "MMPA": _angle_between((-mx_fwd[0], -mx_fwd[1]), (Go[0]-Me[0], Go[1]-Me[1])),
        "SN-FH": _angle_between(sn_fwd, fh_fwd),
        "LAFH%": math.dist(Me, fMe) / (math.dist(Me, fMe) + math.dist(N, fN)) * 100,
    }
    return "".join(out), metrics



SC = 7.0  # px per mm


def _smooth_closed(pts):
    """Catmull-Rom spline through pts -> closed cubic Bezier path."""
    n = len(pts)
    d = f"M{_pt(pts[0])}"
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C{_pt(c1)} {_pt(c2)} {_pt(p2)}"
    return d + " Z"


# Upper central incisor, local mm coords: incisal edge at origin, long axis up (-y), labial = +x.
# Crown ~10.5 mm, root ~13 mm, crown labio-palatal ~7 mm at the cervix; palatal cingulum bulge.
_U_LOCAL = [(0.6, 0.0), (1.9, -2.5), (2.9, -5.5), (3.5, -8.5), (3.6, -10.5),   # labial crown
            (3.1, -14.0), (2.2, -18.5), (0.9, -22.0), (0.0, -23.5),           # labial root -> apex
            (-1.1, -21.5), (-2.3, -17.5), (-3.1, -13.0), (-3.3, -10.5),       # palatal root
            (-3.4, -8.5), (-2.6, -6.5), (-1.6, -4.5), (-0.8, -2.2), (-0.5, -0.3)]  # cingulum -> palatal fossa
# Lower central incisor: incisal edge at origin, long axis down (+y). Crown ~9 mm, root ~12.5 mm.
_L_LOCAL = [(0.5, 0.0), (1.4, 2.5), (2.4, 6.0), (2.9, 9.0),
            (2.6, 13.0), (1.6, 18.0), (0.3, 21.5), (-0.6, 21.5),
            (-2.0, 17.5), (-2.8, 12.5), (-3.0, 9.0), (-2.7, 6.8), (-1.6, 4.0), (-0.6, 1.2), (-0.3, 0.0)]
U_TILT = -20.0   # crown proclined forward (apex back)
L_TILT = 22.0


def _place(local, tilt, origin):
    out = []
    for x, y in local:
        rx, ry = _rot((x * SC, y * SC), tilt)
        out.append((origin[0] + rx, origin[1] + ry))
    return out


def upper_point(local_pt, origin):
    return _place([local_pt], U_TILT, origin)[0]


def _upper_incisor(origin):
    return (f'<path d="{_smooth_closed(_place(_U_LOCAL, U_TILT, origin))}" fill="#fdfaf2" fill-opacity="0.92" '
            f'stroke="{STROKE}" stroke-width="1.5"/>'
            + _line(*_place([(3.6, -10.5), (-3.3, -10.5)], U_TILT, origin), GREY, 0.8, "2 2"))


def _lower_incisor(tip):
    return (f'<path d="{_smooth_closed(_place(_L_LOCAL, L_TILT, tip))}" fill="#fdfaf2" fill-opacity="0.92" '
            f'stroke="{STROKE}" stroke-width="1.5"/>'
            + _line(*_place([(2.9, 9.0), (-3.0, 9.0)], L_TILT, tip), GREY, 0.8, "2 2"))


def _lower_tip_for(origin, kind):
    """Lower incisal tip position (px) for each incisor class."""
    if kind == "I":      # lower edge just below the cingulum plateau, contacting the palatal surface
        p = upper_point((-1.6, -4.4), origin)
        return (p[0] - 0.35 * SC, p[1])
    if kind == "II":     # behind the cingulum plateau, increased overjet
        p = upper_point((-1.6, -4.4), origin)
        return (p[0] - 6.0 * SC, p[1] + 1.5 * SC)
    # Class III: in front of the upper incisor (reverse overjet)
    p = upper_point((0.6, 0.0), origin)
    return (p[0] + 3.4 * SC, p[1] - 1.2 * SC)


def incisor_classification():
    panels = [
        ("Class I", "I", "Lower incisal edge occludes with, or lies", "immediately below, the cingulum plateau"),
        ("Class II", "II", "Lower incisal edge lies posterior", "to the cingulum plateau"),
        ("Class III", "III", "Lower incisal edge lies anterior to the", "cingulum plateau (OJ reduced or reversed)"),
    ]
    out = ['<svg viewBox="0 0 660 400" style="width:170mm" xmlns="http://www.w3.org/2000/svg" '
           'font-family="Helvetica, Arial, sans-serif">']
    for i, (title, kind, c1, c2) in enumerate(panels):
        cx = 110 + i * 220
        origin = (cx + 10, 215)
        out.append(f'<text x="{cx}" y="30" font-size="14" font-weight="700" text-anchor="middle" fill="{STROKE}">{title}</text>')
        tip = _lower_tip_for(origin, kind)
        out.append(_lower_incisor(tip))
        out.append(_upper_incisor(origin))
        cp = upper_point((-2.4, -6.2), origin)
        out.append(f'<ellipse cx="{cp[0]:.1f}" cy="{cp[1]:.1f}" rx="11" ry="16" transform="rotate(-20 {cp[0]:.1f} {cp[1]:.1f})" '
                   f'fill="none" stroke="{BLUE}" stroke-width="1.4" stroke-dasharray="3 2"/>')
        out.append(f'<circle cx="{tip[0]:.1f}" cy="{tip[1]:.1f}" r="3.2" fill="{ACCENT}"/>')
        out.append(f'<text x="{cx}" y="362" font-size="10.5" text-anchor="middle" fill="{STROKE}">{c1}</text>')
        out.append(f'<text x="{cx}" y="376" font-size="10.5" text-anchor="middle" fill="{STROKE}">{c2}</text>')
    out.append(f'<text x="8" y="394" font-size="10" fill="{BLUE}">dashed ellipse = cingulum plateau of the upper central incisor · '
               f'<tspan fill="{ACCENT}">red dot = lower incisal edge</tspan> · <tspan fill="{GREY}">dotted lines = CEJ</tspan></text>')
    out.append('</svg>')
    return "".join(out)


def _lower_labial_x(tip, y):
    pts = _place(_L_LOCAL[:5], L_TILT, tip)
    for p, q in zip(pts, pts[1:]):
        if (p[1] - y) * (q[1] - y) <= 0 and p[1] != q[1]:
            t = (y - p[1]) / (q[1] - p[1])
            return p[0] + t * (q[0] - p[0])
    return pts[0][0]


def ojob():
    origin = (200, 190)
    tip = _lower_tip_for(origin, "I")
    out = ['<svg viewBox="0 0 440 360" style="width:115mm" xmlns="http://www.w3.org/2000/svg" '
           'font-family="Helvetica, Arial, sans-serif">']
    up_lab = upper_point((0.6, 0.0), origin)
    y = up_lab[1]
    out.append(_line((60, y), (400, y), GREY, 1, "5 4"))
    out.append(f'<text x="330" y="{y+16:.0f}" font-size="10" fill="{GREY}">occlusal plane</text>')
    out.append(_lower_incisor(tip))
    out.append(_upper_incisor(origin))
    lx = _lower_labial_x(tip, y - 1)
    out.append(_line((lx, y - 1), (up_lab[0], y - 1), ACCENT, 2.2))
    oj_mm = (up_lab[0] - lx) / SC
    out.append(_line((up_lab[0] + 40, y + 26), ((lx + up_lab[0]) / 2, y + 1), ACCENT, 0.8))
    out.append(f'<text x="{up_lab[0]+42}" y="{y+32:.0f}" font-size="12" font-weight="700" fill="{ACCENT}">Overjet</text>')
    xb = up_lab[0] + 45
    out.append(_line((up_lab[0], y), (xb + 8, y), GREY, 0.8, "2 2"))
    out.append(_line(tip, (xb + 8, tip[1]), GREY, 0.8, "2 2"))
    out.append(_line((xb, tip[1]), (xb, y), BLUE, 2.2))
    ob_mm = (y - tip[1]) / SC
    out.append(f'<text x="{xb+12}" y="{(tip[1]+y)/2+4:.0f}" font-size="12" font-weight="700" fill="{BLUE}">Overbite</text>')
    out.append(f'<text x="220" y="345" font-size="10" text-anchor="middle" fill="{STROKE}">Class I incisors: overjet ≈ {oj_mm:.0f} mm, '
               f'overbite ≈ {ob_mm:.0f} mm (approximate tooth proportions; schematic).</text>')
    out.append('</svg>')
    return "".join(out)


def _molar_upper(x, y, w=100, label="U6"):
    # crown seen from buccal; cusps point down. MB cusp at 25%, DB at 75%
    c1, c2 = x + w * 0.25, x + w * 0.75
    d = (f"M{x},{y-60} L{x+w},{y-60} L{x+w},{y-14} Q{x+w*0.95},{y-6} {c2+16},{y-8} "
         f"L{c2},{y} L{c2-16},{y-9} Q{x+w*0.5},{y-14} {c1+16},{y-9} L{c1},{y} L{c1-16},{y-8} "
         f"Q{x+w*0.05},{y-6} {x},{y-14} Z")
    return (f'<path d="{d}" fill="#fdfaf2" stroke="{STROKE}" stroke-width="1.5" stroke-linejoin="round"/>'
            f'<text x="{x+w/2}" y="{y-34}" font-size="11" text-anchor="middle" fill="{STROKE}">{label}</text>'
            f'<circle cx="{c1}" cy="{y}" r="3" fill="{ACCENT}"/>')


def _molar_lower(x, y, w=110, label="L6"):
    # cusps point up: MB 16%, DB 50%, D 84%; buccal grooves between
    cs = [x + w * 0.16, x + w * 0.5, x + w * 0.84]
    g1 = (cs[0] + cs[1]) / 2
    d = (f"M{x},{y+60} L{x+w},{y+60} L{x+w},{y+14} L{cs[2]+12},{y+6} L{cs[2]},{y} L{cs[2]-12},{y+7} "
         f"L{(cs[1]+cs[2])/2},{y+12} L{cs[1]+12},{y+7} L{cs[1]},{y} L{cs[1]-12},{y+7} L{g1},{y+12} "
         f"L{cs[0]+12},{y+7} L{cs[0]},{y} L{cs[0]-12},{y+6} L{x},{y+14} Z")
    return (f'<path d="{d}" fill="#fdfaf2" stroke="{STROKE}" stroke-width="1.5" stroke-linejoin="round"/>'
            f'<line x1="{g1}" y1="{y+12}" x2="{g1}" y2="{y+40}" stroke="{BLUE}" stroke-width="1.4"/>'
            f'<text x="{x+w/2+18}" y="{y+46}" font-size="11" text-anchor="middle" fill="{STROKE}">{label}</text>'), g1


def _premolar_lower(x, y, w=70, label="L5"):
    c = x + w / 2
    d = (f"M{x},{y+60} L{x+w},{y+60} L{x+w},{y+16} L{c+14},{y+6} L{c},{y} L{c-14},{y+6} L{x},{y+16} Z")
    return (f'<path d="{d}" fill="#fdfaf2" stroke="{STROKE}" stroke-width="1.5" stroke-linejoin="round"/>'
            f'<text x="{c}" y="{y+40}" font-size="11" text-anchor="middle" fill="{STROKE}">{label}</text>')


def molar_relationships():
    out = ['<svg viewBox="0 0 680 250" style="width:170mm" xmlns="http://www.w3.org/2000/svg" font-family="Helvetica, Arial, sans-serif">']
    panels = [("Class I", 0), ("Class II (full unit)", -70), ("Class III (full unit)", 70)]
    # lower arch identical; upper shifts. Mesial = left.
    for i, (title, shift) in enumerate(panels):
        x0 = 15 + i * 225
        y = 125
        out.append(f'<text x="{x0+100}" y="22" font-size="13" font-weight="700" text-anchor="middle" fill="{STROKE}">{title}</text>')
        out.append(f'<svg x="{x0}" y="0" width="210" height="250" viewBox="-10 0 300 250">')
        ln, g1 = _molar_lower(80, y + 3)
        # Class I: upper MB cusp (at x+25) sits on lower MB groove g1
        ux = g1 - 25 + shift
        out.append(_premolar_lower(8, y + 3))
        out.append(ln)
        out.append(_molar_upper(ux, y))
        out.append('</svg>')
    out.append('<text x="10" y="222" font-size="10.5" fill="#c0392b">red dot = mesiobuccal cusp of upper first molar; '
               '<tspan fill="#2468a8">blue line = mesiobuccal groove of lower first molar</tspan></text>')
    out.append('<text x="10" y="238" font-size="10.5" fill="#1f2d3d">Buccal view, mesial to the left. A full unit = '
               'one premolar width. Schematic, not to scale.</text>')
    out.append('</svg>')
    return "".join(out)


def wits():
    out = ['<svg viewBox="0 0 420 250" style="width:110mm" xmlns="http://www.w3.org/2000/svg" font-family="Helvetica, Arial, sans-serif">']
    y = 130
    out.append(_line((30, y), (400, y), STROKE, 1.6))
    out.append(f'<text x="300" y="{y-8}" font-size="11" fill="{STROKE}">functional occlusal plane</text>')
    A, B = (265, 40), (250, 215)
    out.append(_dot(A, "A", 8, 0, ACCENT))
    out.append(_dot(B, "B", 8, 4, ACCENT))
    out.append(_line(A, (A[0], y), ACCENT, 1.2, "4 3"))
    out.append(_line(B, (B[0], y), ACCENT, 1.2, "4 3"))
    out.append(f'<text x="{A[0]+4}" y="{y+16}" font-size="11" font-weight="700" fill="{BLUE}">AO</text>')
    out.append(f'<text x="{B[0]-26}" y="{y-6}" font-size="11" font-weight="700" fill="{BLUE}">BO</text>')
    out.append('<text x="10" y="200" font-size="10.5" fill="#1f2d3d">Perpendiculars from A and B to the</text>')
    out.append('<text x="10" y="214" font-size="10.5" fill="#1f2d3d">functional occlusal plane. Wits = AO–BO.</text>')
    out.append('<text x="10" y="236" font-size="10.5" fill="#1f2d3d">Here AO is ahead of BO (positive value, Class II tendency). Schematic.</text>')
    out.append('</svg>')
    return "".join(out)


if __name__ == "__main__":
    _, m = ceph_schematic()
    for k, v in m.items():
        print(f"{k}: {v:.1f}")
