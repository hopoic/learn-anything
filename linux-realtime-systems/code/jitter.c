/* jitter.c - the same 1 kHz loop under two scheduling policies, with a busy CPU. */
#define _GNU_SOURCE
#include <pthread.h>
#include <sched.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

enum { N = 3000, PERIOD_NS = 1000000 };
static atomic_int stop;
static long lat[N];

static long long now_ns(void)
{
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec * 1000000000LL + t.tv_nsec;
}

static void *hog(void *arg)                 /* ordinary CPU-bound thread */
{
    (void)arg;
    while (!atomic_load_explicit(&stop, memory_order_relaxed))
        ;
    return NULL;
}

static void *loop(void *arg)
{
    (void)arg;
    long long next = now_ns();
    for (int i = 0; i < N; i++) {
        next += PERIOD_NS;
        struct timespec t = { next / 1000000000LL, next % 1000000000LL };
        clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &t, NULL);
        lat[i] = now_ns() - next;           /* how late did we wake up? */
    }
    return NULL;
}

static int cmp(const void *a, const void *b)
{
    long x = *(const long *)a, y = *(const long *)b;
    return (x > y) - (x < y);
}

static void run(const char *name, int policy, int prio)
{
    pthread_attr_t at;
    struct sched_param sp = { .sched_priority = prio };
    pthread_t t;
    pthread_attr_init(&at);
    pthread_attr_setinheritsched(&at, PTHREAD_EXPLICIT_SCHED);
    pthread_attr_setschedpolicy(&at, policy);
    pthread_attr_setschedparam(&at, &sp);
    if (pthread_create(&t, &at, loop, NULL)) {
        perror("pthread_create (need root or CAP_SYS_NICE)");
        exit(1);
    }
    pthread_join(t, NULL);
    double sum = 0;
    int miss = 0;
    for (int i = 0; i < N; i++) {
        sum += lat[i];
        miss += lat[i] > PERIOD_NS;
    }
    qsort(lat, N, sizeof lat[0], cmp);
    printf("%-12s avg %7.1f  p50 %7.1f  p99 %7.1f  max %7.1f us   late by > 1 period: %d\n",
           name, sum / N / 1e3, lat[N / 2] / 1e3, lat[N * 99 / 100] / 1e3, lat[N - 1] / 1e3, miss);
}

int main(void)
{
    cpu_set_t one;                          /* everybody shares one CPU */
    CPU_ZERO(&one);
    CPU_SET(1, &one);
    sched_setaffinity(0, sizeof one, &one);
    pthread_t h[4];
    for (int i = 0; i < 4; i++)
        pthread_create(&h[i], NULL, hog, NULL);
    run("SCHED_OTHER", SCHED_OTHER, 0);
    run("SCHED_FIFO", SCHED_FIFO, 80);
    atomic_store(&stop, 1);
    for (int i = 0; i < 4; i++)
        pthread_join(h[i], NULL);
    return 0;
}
