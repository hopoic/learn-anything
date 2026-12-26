#!/usr/bin/env python3
"""Re-derive every number quoted in worked examples and exercises.

Run: python3 src/verify_exercises.py   (prints nothing but 'all exercise numbers verified' on success)
"""
import numpy as np
from numpy import cos, sin, pi, radians as rad, degrees as deg

ok = lambda a, b, tol=1e-3: np.allclose(a, b, atol=tol) or (_ for _ in ()).throw(AssertionError((a, b)))

# ---------- ch1: Grubler, units ----------
def grubler(m, N, joints):
    return m * (N - 1 - len(joints)) + sum(joints)
assert grubler(3, 3, [1, 1]) == 2             # 2R planar arm
assert grubler(3, 4, [1] * 4) == 1            # four-bar
assert grubler(3, 5, [1] * 5) == 2            # five-bar
assert grubler(6, 7, [1] * 6) == 6            # 6R arm
assert grubler(6, 14, [2] * 6 + [1] * 6 + [3] * 6) == 6   # Stewart platform (6 x UPS)
ok(3000 * 2 * pi / 60, 314.159, 1e-2)
counts = 4096 * 50
assert counts == 204800
ok(2 * pi / counts, 3.068e-5, 1e-8); ok(deg(2 * pi / counts), 0.001758, 1e-6)
ok(0.05 * 2 * pi / counts * 1e6, 1.534, 1e-3)   # micrometres per count at the wheel rim

# ---------- ch2: SE(2) ----------
def T2(x, y, th):
    c, s = cos(th), sin(th)
    return np.array([[c, -s, x], [s, c, y], [0, 0, 1.0]])
def pose_of(T):
    return np.array([T[0, 2], T[1, 2], deg(np.arctan2(T[1, 0], T[0, 0]))])
p = T2(2, 1, rad(90)) @ T2(0.2, 0, 0) @ np.array([1.0, 0.5, 1])
ok(p[:2], [1.5, 2.2])
ok((T2(1, 2, rad(90)) @ [1, 0, 1])[:2], [1, 3])
Tab = np.linalg.inv(T2(1, 0, rad(90))) @ T2(3, 2, rad(180))
ok(pose_of(Tab), [2, -2, 90])
step = T2(1, 0, rad(90)); T = np.eye(3); seq = []
for _ in range(4):
    T = T @ step; seq.append(pose_of(T))
ok(seq[0], [1, 0, 90]); ok(seq[1], [1, 1, 180]); ok(seq[2][:2], [0, 1]); ok(abs(seq[2][2]), 90); ok(seq[3], [0, 0, 0])

# ---------- ch3: 3D rotation ----------
def Rx(a): c, s = cos(a), sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def Ry(a): c, s = cos(a), sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def Rz(a): c, s = cos(a), sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
h = pi / 2
ok(Rz(h) @ Rx(h) @ [0, 1, 0], [0, 0, 1]); ok(Rx(h) @ Rz(h) @ [0, 1, 0], [-1, 0, 0])
# gimbal lock at pitch = +90 deg: R depends only on (roll - yaw)
def rpy(r, p, y): return Rz(y) @ Ry(p) @ Rx(r)
ok(rpy(rad(30), h, rad(10)), rpy(rad(50), h, rad(30)))
ok(rpy(rad(30), -h, rad(10)), rpy(rad(50), -h, rad(-10)))     # at -90 deg: depends on (roll + yaw)
ok(deg(2 * np.arctan2(0.3827, 0.9239)), 45.0, 1e-2)
ok(Rx(pi), np.diag([1, -1, -1]))
ok(Ry(rad(-90)) @ [1, 0, 0], [0, 0, 1])                         # negative pitch lifts the x axis

# ---------- ch4: SE(3) ----------
def T3(R, p): T = np.eye(4); T[:3, :3] = R; T[:3, 3] = p; return T
R_bo = np.array([[0, 0, 1], [-1, 0, 0], [0, -1, 0.0]])          # optical -> body
pb = T3(R_bo, [0.3, 0, 0.5]) @ [0.1, -0.2, 2.0, 1]
ok(pb[:3], [2.3, -0.1, 0.7])
pm = T3(Rz(h), [5, 3, 0]) @ pb
ok(pm[:3], [5.1, 5.3, 0.7])
Ti = np.linalg.inv(T3(Rz(h), [1, 2, 0])); ok(Ti[:3, 3], [-2, 1, 0])
ok((T3(Rz(pi), [0.2, 0, 0.3]) @ [1, 0, 0, 1])[:3], [-0.8, 0, 0.3])
T_map_base = T3(Rz(rad(5)), [10.5, 0.2, 0]); T_odom_base = T3(Rz(0), [10.0, 0, 0])
T_map_odom = T_map_base @ np.linalg.inv(T_odom_base)
ch4_map_odom = (T_map_odom[:3, 3], deg(np.arctan2(T_map_odom[1, 0], T_map_odom[0, 0])))
ok(ch4_map_odom[0], [0.538, -0.672, 0], 1e-3); ok(ch4_map_odom[1], 5.0)

# ---------- ch5: forward kinematics ----------
def fk2(l1, l2, t1, t2):
    return np.array([l1 * cos(t1) + l2 * cos(t1 + t2), l1 * sin(t1) + l2 * sin(t1 + t2)])
ok(fk2(1, 0.8, rad(30), rad(60)), [0.8660, 1.3])
ok(fk2(1, 1, rad(90), rad(-90)), [1, 1])
def fk3(l, t):
    a = np.cumsum(t); return np.array([np.sum(l * cos(a)), np.sum(l * sin(a)), a[-1]])
ok(fk3(np.array([1, 1, 0.5]), rad(np.array([0, 90, -90]))), [1.5, 1, 0])
def tr(x, y, z): return T3(np.eye(3), [x, y, z])
def rot(R): return T3(R, [0, 0, 0])
T = rot(Rz(rad(90))) @ tr(0, 0, 0.3) @ rot(Ry(rad(-90))) @ tr(0.4, 0, 0) @ rot(Ry(rad(90))) @ tr(0.3, 0, 0)
ok(T[:3, 3], [0, 0.3, 0.7])

# ---------- ch6: inverse kinematics ----------
def ik2(l1, l2, x, y):
    c2 = (x * x + y * y - l1 * l1 - l2 * l2) / (2 * l1 * l2)
    if abs(c2) > 1: return []
    out = []
    for sgn in (1, -1):
        t2 = sgn * np.arccos(c2)
        t1 = np.arctan2(y, x) - np.arctan2(l2 * sin(t2), l1 + l2 * cos(t2))
        out.append((t1, t2))
    return out
s = ik2(1, 1, 1, 1); ok(deg(np.array(s)), [[0, 90], [90, -90]])
s = ik2(1, 0.5, 1.2, 0.6); ok(deg(np.array(s[0])), [8.43, 56.63], 1e-2); ch6_b = deg(np.array(s[1]))
ok(ch6_b, [44.70, -56.63], 1e-2)
assert ik2(1, 1, 2.5, 0) == []
for t1, t2 in s: ok(fk2(1, 0.5, t1, t2), [1.2, 0.6])

# ---------- ch7: Jacobian ----------
def J2(l1, l2, t1, t2):
    return np.array([[-l1 * sin(t1) - l2 * sin(t1 + t2), -l2 * sin(t1 + t2)],
                     [l1 * cos(t1) + l2 * cos(t1 + t2), l2 * cos(t1 + t2)]])
J = J2(1, 1, 0, h); ok(J, [[-1, -1], [1, 0]]); ok(np.linalg.det(J), 1)
ok(J @ [1, 0], [-1, 1]); ok(J.T @ [0, 10], [10, 0]); ok(J.T @ [5, 0], [-5, -5])
J = J2(1, 1, h, -h); ok(J, [[-1, 0], [1, 1]]); ok(np.linalg.solve(J, [0.1, 0]), [-0.1, 0.1])
J = J2(1, 1, 0, rad(5)); ok(np.linalg.det(J), 0.0872, 1e-4)
ch7_qd = np.linalg.solve(J, [0.1, 0])        # push outward along x near the stretched-out singularity
ok(ch7_qd, [1.143, -2.290], 2e-3)
ch7_qd30 = np.linalg.solve(J2(1, 1, 0, rad(30)), [0.1, 0]); ok(ch7_qd30, [0.1732, -0.3732], 1e-3)

# ---------- ch8: differential drive ----------
r, b = 0.05, 0.3
vL, vR = r * 8, r * 12; v, w = (vL + vR) / 2, (vR - vL) / b
ok([v, w, v / w, 2 * pi / w], [0.5, 0.6667, 0.75, 9.425], 1e-3)
mpc = 2 * pi * 0.05 / 8192; ok(mpc, 3.835e-5, 1e-8)
dL, dR = 1000 * mpc, 1200 * mpc
ok([dL, dR, (dL + dR) / 2, (dR - dL) / b, deg((dR - dL) / b)], [0.03835, 0.04602, 0.042185, 0.02557, 1.465], 1e-3)
ok([0.3 - 1.0 * 0.4 / 2, 0.3 + 1.0 * 0.4 / 2], [0.1, 0.5])
ok(0.2 * pi / 2, 0.3142, 1e-4); ok(5 * sin(rad(2)), 0.1745, 1e-4); ok(10 * sin(rad(1)), 0.1745, 1e-4)
dth = (10.1 - 10.0) / 0.3; R = 10.05 / dth
ok([dth, deg(dth), R, R * (1 - cos(dth)), R * sin(dth)], [0.3333, 19.10, 30.15, 1.659, 9.865], 2e-3)

# ---------- ch9: dynamics ----------
m, L, g = 2.0, 0.5, 9.81
I = m * L * L / 3; tau_h = m * g * L / 2
ok([I, tau_h, tau_h / (0.05 * 50 * 0.8), 2e-5 * 50 ** 2], [0.16667, 4.905, 2.4525, 0.05], 1e-4)
ok([tau_h + 1 * g * L, (tau_h + 1 * g * L) * cos(rad(60))], [9.81, 4.905])
ok([tau_h / I, tau_h / I * L], [29.43, 14.715], 1e-3)
ok(3000 / 100 * 2 * pi / 60, 3.1416, 1e-4)

# ---------- ch10: PID ----------
ok([I * 100, 2 * 1 * 10 * I, tau_h / (I * 100), deg(tau_h / (I * 100))], [16.667, 3.3333, 0.2943, 16.86], 1e-2)
ok([0.05 * 400, 2 * 0.7 * 20 * 0.05, deg(2 / 50), 4 / (0.7 * 20)], [20, 1.4, 2.292, 0.2857], 1e-3)
ok(100 * np.exp(-pi * 0.7 / np.sqrt(1 - 0.49)), 4.60, 1e-2)

# ---------- ch11: trajectories ----------
D, vm, am = 1.0, 1.0, 2.0
ta = vm / am; T = D / vm + vm / am; ok([ta, T], [0.5, 1.5])
ok([1.5 * D / 1.5, 6 * D / 1.5 ** 2, np.sqrt(6 * D / am), 1.5 / np.sqrt(3)], [1.0, 2.6667, 1.7321, 0.8660], 1e-3)
ok([np.sqrt(0.2 * 2), 2 * np.sqrt(0.2 / 2)], [0.6325, 0.6325], 1e-4)
qa = 10 / np.sqrt(3); ok([qa, np.sqrt(qa * D / am), 1.875 / np.sqrt(qa / 2)], [5.7735, 1.6990, 1.1036], 1e-3)
tt = np.linspace(0, 1, 200001)
ok(np.max(np.abs(60 * tt - 180 * tt ** 2 + 120 * tt ** 3)), qa, 1e-3)     # quintic peak accel (unit D, T)
ok(np.max(30 * tt ** 2 - 60 * tt ** 3 + 30 * tt ** 4), 1.875, 1e-6)
ok(1.5 * 0.6 / 1.5, 0.6)

# ---------- ch12: estimation ----------
ok(0.5 / 0.51, 0.9804, 1e-4); ok(0.5 * 60, 30)
F = np.array([[1, 0, 0], [0, 1, 1.0], [0, 0, 1]]); P = np.diag([0.01, 0.01, 0.0003])
P1 = F @ P @ F.T; ok([P1[1, 1], P1[1, 2]], [0.0103, 0.0003], 1e-6)
Pn = P.copy()
for _ in range(10): Pn = F @ Pn @ F.T
ok([Pn[1, 1], np.sqrt(Pn[1, 1])], [0.04, 0.2], 1e-6)
for _ in range(10): Pn = F @ Pn @ F.T
ok([Pn[1, 1], np.sqrt(Pn[1, 1])], [0.13, 0.3606], 1e-4)
ok(deg(np.sqrt(0.0003)), 0.992, 1e-3)
wrap = lambda a: np.arctan2(sin(a), cos(a)); ok(deg(wrap(rad(179) - rad(-179))), -2.0)

# ---------- ch13: planning and tracking ----------
ok([2 * 0.6 / 1.0, 0.5 * 1.2, 0.5 + 0.6 * 0.15, 0.5 - 0.6 * 0.15], [1.2, 0.6, 0.59, 0.41])
assert (int(np.floor((1.23 + 10) / 0.05)), int(np.floor((-0.42 + 10) / 0.05))) == (224, 191)
ok(2 * -0.2 / 1.04, -0.3846, 1e-4); ok(np.sqrt(0.5 / 1.2), 0.6455, 1e-4)
assert int(np.ceil(0.25 / 0.05)) == 5

# ---------- numbers added while writing the chapters ----------
ok(np.hypot(0.4, 0.3) * 0.5, 0.25); ok(8 * 0.5 * 0.05, 0.2); ok(deg(1.0 * 0.1), 5.73, 1e-2)             # ch4
ok(fk2(0.5, 0.3, 0, 0)[0], 0.8); ok(np.linalg.norm(fk2(0.5, 0.3, 0, pi)), 0.2)                          # ch5-3
T = tr(0, 0, 0.3) @ rot(Ry(rad(-90))) @ tr(0.4, 0, 0) @ tr(0.3, 0, 0); ok(T[:3, 3], [0, 0, 1.0])        # ch5-4
ok(fk3(np.array([1, 1, 0.5]), rad(np.array([0, 90, 0]))), [1, 1.5, pi / 2])                             # ch6-3
ok(fk3(np.array([1, 1, 0.5]), rad(np.array([90, -90, 90]))), [1, 1.5, pi / 2])
ok([abs(8.43 - 10) + abs(56.63 - 50), abs(44.70 - 10) + abs(-56.63 - 50)], [8.2, 141.33], 1e-2)         # ch6-4
ok(2 / 2.29 * 0.1, 0.0873, 1e-4); ok(deg(2.29), 131.2, 1e-1)                                            # ch7-2
p1 = np.array([0.04218 * cos(0.012785), 0.04218 * sin(0.012785)]); ok(p1, [0.04218, 0.00054], 1e-5)     # ch8 worked 2
ok(360 * 0.02, 7.2); ok(0.015 * 10.8 / 0.3, 0.54)                                                       # ch8, ch14
I2 = I + 1 * 0.5 ** 2; ok([I2, I2 / I, (20 - 9.81) / I2], [0.41667, 2.5, 24.456], 1e-3)                 # ch9-2
ok([0.75 * 100 * 0.3, 100 ** 2 * 3e-5, 0.8 * 100 * 0.05, tau_h / 4.0], [22.5, 0.3, 4.0, 1.226], 1e-3)   # ch9-3, worked 2
M11 = lambda t2: 2 * 0.25 + 0.25 + 2 * 0.25 * cos(t2); ok([M11(0), M11(pi / 2), M11(pi)], [1.25, 0.75, 0.25])
e = 0.29
for _ in range(50): e = tau_h * cos(e) / (I * 100)
ok(deg(e), 16.2, 1e-1)                                                                                  # ch10: sag at horizontal
ok([2 / rad(0.5), 2 / rad(0.5) / 50, np.sqrt(2 / rad(0.5) / 50), 40 * 0.2 * 5], [229.2, 4.58, 2.14, 40], 1e-1)
ok(5.8 / 10, 0.58); ok(np.sqrt(100 / I) / (2 * pi), 3.9, 1e-1)
ok([0.75 * 1 - 0.25, 1.5 - 0.75, 1.5 * 1 / 2, 6 / 4], [0.5, 0.75, 0.75, 1.5])                           # ch11 worked 1
ok([max(1.5, np.sqrt(3)), max(0.9, np.sqrt(1.8)), 1.5 / np.sqrt(3), 0.9 / np.sqrt(3)], [1.732, 1.342, 0.866, 0.520], 1e-3)
ok([1.44 / 1.6, 1.44 / 1.6 + 0.12, np.sqrt(0.5)], [0.9, 1.02, 0.7071], 1e-4)                            # ch11-4
ok([1 / 1.005, 0.04 / 0.05, 3.0 + 0.8 * 0.5, np.sqrt(0.2 * 0.04)], [0.995, 0.8, 3.4, 0.0894], 1e-3)     # ch12-1, 12-2
ok(np.sqrt(0.01 + 400 * rad(0.5) ** 2), 0.2012, 1e-3); ok(10 * rad(1.0), 0.1745, 1e-4)                  # ch12-3
ok([np.hypot(3, 4), deg(np.arctan2(4, 3)), 50 - deg(np.arctan2(4, 3))], [5, 53.13, -3.13], 1e-2)        # ch12-4
assert (int(np.floor(5.37 / 0.05)), int(np.floor(3.79 / 0.05)), 75 * 200 + 107) == (107, 75, 15107)     # ch13-1
ok([3 * np.sqrt(2) + 1, 1.0 / 1.2, 1 / 1.2], [5.243, 0.8333, 0.8333], 1e-3)                             # ch13-4, 13-5
ok(-224.5 * 0 + (-10 + 224.5 * 0.05), 1.225); ok(-10 + 191.5 * 0.05, -0.425)                            # ch13 worked 1
# quiz answers that involve arithmetic
ok((T2(4, 1, pi) @ [2, 1, 1])[:2], [2, 0]); ok(np.linalg.inv(T2(3, 0, pi / 2))[:2, 2], [0, 3])
ok((2.25 - 2) / 2, 0.125); ok(1 / sin(rad(10)), 5.76, 1e-2); ok(3 * 9.81 * 0.2, 5.886); ok(2 * 0.5 / 4.25, 0.2353, 1e-4)

print("all exercise numbers verified")
