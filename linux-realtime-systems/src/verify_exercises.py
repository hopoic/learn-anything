#!/usr/bin/env python3
"""Recompute the numbers quoted in worked examples, exercises and quizzes. Run after editing any of them."""
from math import ceil, exp

bad = 0
def eq(name, got, want, tol=0.02):
    global bad
    ok = abs(got - want) <= tol * max(abs(want), 1e-12)
    bad += not ok
    print("ok " if ok else "!! ", name, got, want)

def rta(ts, i, B=0):
    R = ts[i][0] + B
    while True:
        n = ts[i][0] + B + sum(ceil(R / t - 1e-9) * c for c, t in ts[:i])
        if abs(n - R) < 1e-9 or n > 1e4:
            return n
        R = n

U = lambda ts: sum(c / t for c, t in ts)
# ch1
eq("misses per hour", 3.6e6 * 1e-6, 3.6); eq("P(no miss in 10 min)", exp(-0.6), 0.55); eq("50 min", 3e6 / 1000 / 60, 50)
eq("ex1-2", 3 / (250 * 86400), 1.4e-7, .03); eq("ex1-2 month", 3 / (250 * 86400) * 250 * 86400 * 30, 90); eq("ex1-4", (2000 - 900) * .75, 825)
# ch2
eq("Pi tick", 1e9 / 54e6, 18.5); eq("Orin tick", 1e9 / 31.25e6, 32); eq("20 ppm/day", 86400 * 20e-6, 1.73); eq("40 ppm", 1e-3 / 40e-6, 25)
eq("ex2-2", 30000 * 325e-6, 9.75); eq("ex2-2 Hz", 1 / 2.325e-3, 430)
# ch3
eq("A76 miss", 11 / 2.4, 4.6); eq("A78 miss", 10 / 2.2, 4.5); eq("200 branches", 200 * 4.6e-3, .92); eq("lidar", 50000 * 4.6e-3, 230)
eq("ipc2", 24000 / 2 / 2400, 5); eq("ipc.25", 24000 / .25 / 2400, 40); eq("1.5GHz", 24000 / .25 / 1500, 64); eq("ex3-2", (4.44 - .51) / .5, 7.9)
# ch4
eq("lines", 48 * 1024 / 64, 768); eq("cold", 768 * .13, 99.8); eq("6KB", 6 * 1024 / 64 * .13, 12.5)
# ch5
eq("pps", 1e9 / 12000, 83000); eq("load", 83000 * 4e-6, .33); eq("napi", 64 * 4, 256); eq("ex5-1", 45 + 12 + 30 + 1, 88); eq("uart", 1e6 * 10 / 115200, 87); eq("40 chars", 40 * .087, 3.5)
# ch6
eq("ex6-1", (6 * 28 + 4 * 141 + 1103) / 1000, 1.84); eq("50kHz", 1.84 / 20, .09, .03); eq("ratio", 3003 / 23, 130, .01)
# ch7
A = [(1, 4), (2, 6), (3, 12)]
eq("U", U(A), .833); eq("RB", rta(A, 1), 3); eq("RC", rta(A, 2), 10)
B = [(2, 5), (2, 7), (2, 20)]
eq("ex7-2 U", U(B), .786); eq("R2", rta(B, 1), 4); eq("R3", rta(B, 2), 10); eq("LL3", 3 * (2 ** (1 / 3) - 1), .780)
eq("ex7-4", rta([(.3, 1), (.5, 100)], 1), .8); eq("ex7-4 ctrl", .3 + .5, .8)
S = [(2, 5), (2.5, 8), (5, 20)]
eq("bench U", U(S), .9625); eq("bench C misses 20", rta(S, 2), 22.5)
# ch8
eq("w8", 300 + 290, 590); eq("w8b", 300 + 45, 345); eq("ex8-4", 400 + 260, 660)
# ch9..14
eq("w9", 40000 * 2e-6, .08); eq("w9b", 40000 * 3.5e-6, .14)
eq("ring", 1000 * 1.55, 1550); eq("ring KB", 24 * 4096 / 1024, 96); eq("ring s", 4096 / 1000, 4.1)
eq("w11", 24 + 3 + 25 + 15 + 60 + 2, 129); eq("w12", 3 * 8.64e7, 2.6e8); eq("w12 h", 3 * 8.64e7 / 5000 / 3600, 14.4)
eq("ex12-3", 135643 - 126924, 8719); eq("w13", 56 + 88, 144); eq("w13 m", 5 / 3.6 * .144, .20); eq("ex14-3", 4096 / 5000, .82)
eq("plant step", .001 * (20 * .25) / .05, .1); eq("spi", 32 * 8 / 10, 26, .02)
raise SystemExit(1 if bad else 0)
