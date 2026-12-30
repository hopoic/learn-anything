/* rta.c - fixed-priority response-time analysis (Joseph & Pandya, with blocking). */
#include <math.h>
#include <stdio.h>

struct task { const char *name; double C, T, D, B; };   /* all in ms, highest priority first */

static double response(const struct task *t, int i)
{
    double R = t[i].C + t[i].B, prev = 0;
    while (R != prev && R <= t[i].D) {
        prev = R;
        R = t[i].C + t[i].B;
        for (int j = 0; j < i; j++)
            R += ceil(prev / t[j].T) * t[j].C;          /* preemptions by higher priorities */
    }
    return R;
}

int main(void)
{
    static const struct task t[] = {
        { "motor",   0.2,  1,  1, 0.1 },
        { "imu",     0.5,  2,  2, 0.1 },
        { "planner", 4.0, 20, 20, 0.0 },
        { "logger", 15.0, 50, 50, 0.0 },
    };
    double U = 0;
    int n = sizeof t / sizeof t[0];
    for (int i = 0; i < n; i++) {
        double R = response(t, i);
        U += t[i].C / t[i].T;
        printf("%-8s C=%5.1f T=%5.1f  R=%6.2f  D=%5.1f  %s\n", t[i].name, t[i].C, t[i].T, R, t[i].D,
               R <= t[i].D ? "ok" : "MISS");
    }
    printf("U = %.3f, Liu-Layland bound for %d tasks = %.3f\n", U, n, n * (pow(2, 1.0 / n) - 1));
    return 0;
}
