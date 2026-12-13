"""Solves a camera from matched points: photo pixels <-> world points (a perspective-n-point fit).

Input (stdin, JSON): {"width": W, "height": H, "points": [[u, v, x, y, z], ...], "start": [x, y, z, heading, pitch, fov, roll],
"fix": {name: value}, "weights": [wu, wv]}
u, v are pixels in the photograph's 16:9 centre crop of size W x H (the photo-match framing),
x, y, z are campus-frame metres (y up). heading is degrees from -z towards +x, pitch and roll in
degrees, fov the vertical field of view in degrees (as three.js). Answers with the fitted camera
and the residual of every point in pixels.
"""
import json
import sys

import numpy as np
from scipy.optimize import least_squares

D = np.pi / 180


def basis(yaw, pitch, roll):
    f = np.array([np.sin(yaw * D) * np.cos(pitch * D), np.sin(pitch * D), -np.cos(yaw * D) * np.cos(pitch * D)])
    r = np.cross(f, [0, 1, 0])
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    c, s = np.cos(roll * D), np.sin(roll * D)
    return f, r * c + u * s, -r * s + u * c


def project(cam, P, W, H):
    x, y, z, yaw, pitch, fov, roll = cam
    f, r, u = basis(yaw, pitch, roll)
    d = P - np.array([x, y, z])
    depth = d @ f
    t = np.tan(fov * D / 2)
    nx = (d @ r) / depth / (t * W / H)
    ny = (d @ u) / depth / t
    return np.stack([(nx + 1) / 2 * W, (1 - ny) / 2 * H], 1), depth


def main():
    q = json.load(sys.stdin)
    W, H = q["width"], q["height"]
    pts = np.array([p[:5] for p in q["points"]], dtype=float)
    # Optional per-point weights [wu, wv] as a sixth element: 0 drops an axis (a road edge that
    # only fixes a height in the picture).
    pw = np.array([p[5] if len(p) > 5 and isinstance(p[5], list) else [1.0, 1.0] for p in q["points"]], dtype=float)
    uv, P = pts[:, :2], pts[:, 2:5]
    fixed = q.get("fix", {})
    names = ["x", "y", "z", "heading", "pitch", "fov", "roll"]
    free = [i for i, n in enumerate(names) if n not in fixed]
    start = np.array(q["start"], dtype=float)
    for n, v in fixed.items():
        start[names.index(n)] = v

    # Optional per-axis weights [wu, wv]: a model whose heights are less certain than its plan
    # (a building drawn too squat) can be fitted mostly on horizontal positions.
    wu, wv = q.get("weights", [1.0, 1.0])

    def resid(p):
        cam = start.copy()
        cam[free] = p
        pr, depth = project(cam, P, W, H)
        res = ((pr - uv) * [wu, wv] * pw).ravel()
        return np.where(np.repeat(depth, 2) > 0, res, 1e4)

    # Keep the lens and the tilt physical.
    lo = np.array([-np.inf, -np.inf, -np.inf, -np.inf, -80, 8, -80])[free]
    hi = np.array([np.inf, np.inf, np.inf, np.inf, 80, 120, 80])[free]
    x0 = np.clip(start[free], lo + 1e-6, hi - 1e-6)
    sol = least_squares(resid, x0, bounds=(lo, hi), loss="soft_l1", f_scale=8.0, x_scale="jac")
    cam = start.copy()
    cam[free] = sol.x
    pr, _ = project(cam, P, W, H)
    err = np.linalg.norm((pr - uv) * (pw > 0), axis=1)
    print(json.dumps({"camera": dict(zip(names, [round(float(v), 3) for v in cam])), "rmsPx": round(float(np.sqrt((err ** 2).mean())), 2), "residualsPx": [round(float(e), 1) for e in err]}))


if __name__ == "__main__":
    main()
