/* drift.c - relative sleep accumulates error, absolute sleep does not. */
#define _GNU_SOURCE
#include <errno.h>
#include <sched.h>
#include <stdio.h>
#include <time.h>

enum { N = 2000, PERIOD_NS = 1000000, WORK_NS = 200000 };

static long long now_ns(void)
{
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec * 1000000000LL + t.tv_nsec;
}

static void work(void)                      /* pretend to compute for 200 us */
{
    long long end = now_ns() + WORK_NS;
    while (now_ns() < end)
        ;
}

int main(void)
{
    struct sched_param sp = { .sched_priority = 80 };
    if (sched_setscheduler(0, SCHED_FIFO, &sp))
        perror("sched_setscheduler");

    long long t0 = now_ns();
    for (int i = 0; i < N; i++) {           /* WRONG: sleep "for" 1 ms */
        struct timespec d = { 0, PERIOD_NS };
        work();
        clock_nanosleep(CLOCK_MONOTONIC, 0, &d, NULL);
    }
    double rel = (now_ns() - t0 - (long long)N * PERIOD_NS) / 1e6;

    t0 = now_ns();
    long long next = t0;
    for (int i = 0; i < N; i++) {           /* RIGHT: sleep "until" the next slot */
        work();
        next += PERIOD_NS;
        struct timespec t = { next / 1000000000LL, next % 1000000000LL };
        while (clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &t, NULL) == EINTR)
            ;
    }
    double abs_ = (now_ns() - t0 - (long long)N * PERIOD_NS) / 1e6;

    printf("after %d periods of 1 ms:\n", N);
    printf("  relative sleep: %8.3f ms behind schedule\n", rel);
    printf("  absolute sleep: %8.3f ms behind schedule\n", abs_);
    return 0;
}
