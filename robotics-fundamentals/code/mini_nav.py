#!/usr/bin/env python3
"""Mini navigation stack: every chapter of the book in one loop.

    plan (A*, ch.13)  ->  follow (pure pursuit, ch.13; speed profile, ch.11)
        ->  wheel commands (ch.8)  ->  simulated robot with imperfect wheels (ch.8)
        ->  encoders -> odometry -> EKF with landmark fixes (ch.12)  ->  back to "follow"

Only numpy is required. Run:  python3 mini_nav.py
"""
import heapq
import numpy as np

# ----------------------------------------------------------------------------- world
WORLD = """
########################
#..........#...........#
#..........#...........#
#..........#.....##....#
#....##..........##....#
#....##................#
#....##................#
#......................#
#..........#...####....#
#..........#...####....#
#..........#...........#
########################
"""
RES = 0.5                        # metres per cell (the world is 12 m x 6 m)
ROBOT_RADIUS = 0.20              # metres
TRACK = 0.30                     # wheel separation, metres
SAFETY_MARGIN = 0.15             # extra inflation for tracking and localisation error, metres
LANDMARKS = np.array([[1.0, 1.0], [11.0, 1.0], [11.0, 5.0], [1.0, 5.0], [6.5, 3.0]])


def wrap(a):
    return np.arctan2(np.sin(a), np.cos(a))


def parse_world(text):
    rows = text.strip().splitlines()
    return np.array([[c == "#" for c in r] for r in rows[::-1]])        # row 0 = bottom, y up


def to_cell(p):
    return int(np.floor(p[0] / RES)), int(np.floor(p[1] / RES))


def to_world(cell):
    return np.array([(cell[0] + 0.5) * RES, (cell[1] + 0.5) * RES])


# ----------------------------------------------------------------------------- planning (ch.13)
def inflate(grid, radius_m):
    cells = int(np.ceil(radius_m / RES - 1e-9))
    out, (H, W) = grid.copy(), grid.shape
    for j, i in zip(*np.nonzero(grid)):
        for dj in range(-cells, cells + 1):
            for di in range(-cells, cells + 1):
                if di * di + dj * dj <= cells * cells and 0 <= j + dj < H and 0 <= i + di < W:
                    out[j + dj, i + di] = True
    return out


def astar(blocked, start, goal):
    H, W = blocked.shape
    h = lambda c: np.hypot(c[0] - goal[0], c[1] - goal[1])
    moves = [(1, 0, 1.0), (-1, 0, 1.0), (0, 1, 1.0), (0, -1, 1.0),
             (1, 1, 2**0.5), (1, -1, 2**0.5), (-1, 1, 2**0.5), (-1, -1, 2**0.5)]
    g, parent, queue = {start: 0.0}, {start: None}, [(h(start), start)]
    while queue:
        _, cur = heapq.heappop(queue)
        if cur == goal:
            path = []
            while cur is not None:
                path.append(cur)
                cur = parent[cur]
            return path[::-1]
        for di, dj, cost in moves:
            nxt = (cur[0] + di, cur[1] + dj)
            if not (0 <= nxt[0] < W and 0 <= nxt[1] < H) or blocked[nxt[1], nxt[0]]:
                continue
            if di and dj and (blocked[cur[1], nxt[0]] or blocked[nxt[1], cur[0]]):
                continue
            new_g = g[cur] + cost
            if new_g < g.get(nxt, np.inf):
                g[nxt], parent[nxt] = new_g, cur
                heapq.heappush(queue, (new_g + h(nxt), nxt))
    return None


def densify(points, step=0.05):
    """Resample a polyline so that consecutive points are at most `step` apart."""
    out = [points[0]]
    for a, b in zip(points[:-1], points[1:]):
        n = max(1, int(np.ceil(np.linalg.norm(b - a) / step)))
        out += [a + (b - a) * k / n for k in range(1, n + 1)]
    return np.array(out)


# ----------------------------------------------------------------------------- control (ch.11, ch.13)
def pure_pursuit(pose, path, lookahead, v):
    """Returns (omega, index of the closest path point)."""
    dists = np.linalg.norm(path - pose[:2], axis=1)
    nearest = int(np.argmin(dists))
    target = path[-1]
    for k in range(nearest, len(path)):
        if dists[k] >= lookahead:
            target = path[k]
            break
    dx, dy = target - pose[:2]
    x_l = np.cos(pose[2]) * dx + np.sin(pose[2]) * dy                    # world -> robot frame (ch.2)
    y_l = -np.sin(pose[2]) * dx + np.cos(pose[2]) * dy
    ld2 = max(x_l**2 + y_l**2, 1e-6)                                     # actual distance near the goal
    return v * 2 * y_l / ld2, nearest


def speed_profile(v_prev, dist_to_goal, kappa, dt, v_max=0.8, a_max=0.6, a_lat=0.5):
    d = max(dist_to_goal, 0.0)
    v = min(v_max, np.sqrt(2 * a_max * d), 1.5 * d + 0.02)               # brake for the goal, then creep in
    if abs(kappa) > 1e-6:
        v = min(v, np.sqrt(a_lat / abs(kappa)))                          # slow down in tight turns
    return float(np.clip(v, v_prev - a_max * dt, v_prev + a_max * dt))   # acceleration limit


# ----------------------------------------------------------------------------- kinematics (ch.8)
def wheel_speeds(v, omega):
    return v - omega * TRACK / 2, v + omega * TRACK / 2


def odom_step(pose, d_left, d_right):
    d, dth = (d_right + d_left) / 2, (d_right - d_left) / TRACK
    thm = pose[2] + dth / 2
    return np.array([pose[0] + d * np.cos(thm), pose[1] + d * np.sin(thm), wrap(pose[2] + dth)]), d, dth


# ----------------------------------------------------------------------------- estimation (ch.12)
class Ekf:
    def __init__(self, pose):
        self.x = pose.copy()
        self.P = np.diag([0.02**2, 0.02**2, np.radians(1.0)**2])
        self.R = np.diag([0.05**2, np.radians(2.0)**2])                    # range 5 cm, bearing 2 deg

    def predict(self, d_left, d_right):
        self.x, d, dth = odom_step(self.x, d_left, d_right)
        thm = self.x[2] - dth / 2
        F = np.array([[1, 0, -d * np.sin(thm)], [0, 1, d * np.cos(thm)], [0, 0, 1.0]])
        # Process noise grows with the distance moved. The heading term is deliberately generous:
        # it has to cover the unmodelled wheel-size bias, not just random slip (chapter 12).
        Q = np.diag([(0.05 * d)**2, (0.05 * d)**2, (0.3 * abs(d) + 0.05 * abs(dth))**2]) + 1e-9 * np.eye(3)
        self.P = F @ self.P @ F.T + Q

    def update(self, z, lm):
        dx, dy = lm - self.x[:2]
        r2 = dx * dx + dy * dy
        r = np.sqrt(r2)
        H = np.array([[-dx / r, -dy / r, 0.0], [dy / r2, -dx / r2, -1.0]])
        nu = z - np.array([r, wrap(np.arctan2(dy, dx) - self.x[2])])
        nu[1] = wrap(nu[1])
        S = H @ self.P @ H.T + self.R
        if nu @ np.linalg.solve(S, nu) > 11.8:                            # gate: reject > ~3 sigma outliers
            return
        K = self.P @ H.T @ np.linalg.inv(S)
        self.x = self.x + K @ nu
        self.x[2] = wrap(self.x[2])
        self.P = (np.eye(3) - K @ H) @ self.P


# ----------------------------------------------------------------------------- the loop (ch.1)
def clearance(p, obstacle_centres):
    """Distance from the robot's hull to the nearest obstacle cell (negative = collision)."""
    d = np.maximum(np.abs(obstacle_centres - p) - RES / 2, 0.0)
    return float(np.min(np.hypot(d[:, 0], d[:, 1])) - ROBOT_RADIUS)


def navigate(start_pose, goal_xy, use_landmarks, seed=7, dt=0.05, lookahead=0.6):
    rng = np.random.default_rng(seed)
    grid = parse_world(WORLD)
    blocked = inflate(grid, ROBOT_RADIUS + SAFETY_MARGIN)
    cells = astar(blocked, to_cell(start_pose[:2]), to_cell(goal_xy))
    if cells is None:
        raise RuntimeError("no path")
    path = densify(np.array([start_pose[:2]] + [to_world(c) for c in cells[1:-1]] + [np.asarray(goal_xy, float)]))
    path_len = float(np.sum(np.linalg.norm(np.diff(path, axis=0), axis=1)))

    truth = start_pose.copy()
    ekf = Ekf(start_pose)
    v, t, min_clearance, err_sum, steps = 0.0, 0.0, np.inf, 0.0, 0
    obstacles = np.array([to_world((i, j)) for j, i in zip(*np.nonzero(grid))])
    while t < 120.0:
        est = ekf.x
        dist_goal = np.linalg.norm(path[-1] - est[:2])
        if dist_goal < 0.05:                                               # the robot BELIEVES it has arrived
            break
        # --- follow the path using the ESTIMATED pose
        omega_unit, _ = pure_pursuit(est, path, lookahead, 1.0)           # curvature = omega at v = 1
        v = speed_profile(v, dist_goal, omega_unit, dt)
        omega = float(np.clip(v * omega_unit, -2.0, 2.0))
        v_l, v_r = wheel_speeds(v, omega)
        # --- the real robot: the right wheel is 1.5 % larger than configured, plus a little slip noise
        true_dl = v_l * dt * (1 + rng.normal(0, 0.01))
        true_dr = v_r * dt * 1.015 * (1 + rng.normal(0, 0.01))
        truth, _, _ = odom_step(truth, true_dl, true_dr)
        # --- what the encoders report (they do not know about the wheel size error)
        ekf.predict(v_l * dt, v_r * dt)
        t += dt
        steps += 1
        if use_landmarks and steps % 10 == 0:                              # a fix every 0.5 s
            lm = LANDMARKS[np.argmin(np.linalg.norm(LANDMARKS - truth[:2], axis=1))]
            dx, dy = lm - truth[:2]
            z = np.array([np.hypot(dx, dy) + rng.normal(0, 0.05),
                          wrap(np.arctan2(dy, dx) - truth[2] + rng.normal(0, np.radians(2.0)))])
            ekf.update(z, lm)
        err_sum += np.linalg.norm(ekf.x[:2] - truth[:2])
        min_clearance = min(min_clearance, clearance(truth[:2], obstacles))
    return {"path_len": path_len, "time": t, "goal_error": float(np.linalg.norm(path[-1] - truth[:2])),
            "mean_est_error": err_sum / max(steps, 1), "min_clearance": min_clearance,
            "path": path, "truth": truth, "estimate": ekf.x.copy()}


if __name__ == "__main__":
    start = np.array([1.5, 1.5, 0.0])
    goal = (10.5, 4.5)
    for name, use_lm in (("odometry only  ", False), ("EKF + landmarks", True)):
        r = navigate(start, goal, use_lm)
        hit = "COLLISION" if r["min_clearance"] < 0 else "no collision"
        print("%s: path %.2f m, stopped after %.1f s" % (name, r["path_len"], r["time"]))
        print("    true distance to goal %.2f m, mean estimate error %.2f m, min clearance %+.2f m (%s)"
              % (r["goal_error"], r["mean_est_error"], r["min_clearance"], hit))
    runs = [navigate(start, goal, True, seed=s) for s in range(20)]
    print("EKF + landmarks over 20 noise seeds: goal error mean %.3f m, worst %.3f m, worst clearance %+.2f m"
          % (np.mean([r["goal_error"] for r in runs]), max(r["goal_error"] for r in runs),
             min(r["min_clearance"] for r in runs)))
