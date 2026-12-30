/* clocks.c - what the kernel's clocks promise, and what reading them costs. */
#define _GNU_SOURCE
#include <stdio.h>
#include <time.h>

static double read_cost_ns(clockid_t id)
{
    enum { N = 200000 };
    struct timespec a, b, t;
    clock_gettime(CLOCK_MONOTONIC, &a);
    for (int i = 0; i < N; i++)
        clock_gettime(id, &t);
    clock_gettime(CLOCK_MONOTONIC, &b);
    return ((b.tv_sec - a.tv_sec) * 1e9 + (b.tv_nsec - a.tv_nsec)) / N;
}

int main(void)
{
    static const struct { clockid_t id; const char *name; } c[] = {
        { CLOCK_REALTIME, "CLOCK_REALTIME" },
        { CLOCK_MONOTONIC, "CLOCK_MONOTONIC" },
        { CLOCK_MONOTONIC_RAW, "CLOCK_MONOTONIC_RAW" },
        { CLOCK_MONOTONIC_COARSE, "CLOCK_MONOTONIC_COARSE" },
    };
    for (unsigned i = 0; i < sizeof c / sizeof c[0]; i++) {
        struct timespec r;
        clock_getres(c[i].id, &r);
        printf("%-24s resolution %8ld ns   read cost %5.1f ns\n",
               c[i].name, r.tv_nsec, read_cost_ns(c[i].id));
    }
    return 0;
}
