/* falseshare.c - two threads, two different variables, one cache line. */
#define _GNU_SOURCE
#include <pthread.h>
#include <sched.h>
#include <stdatomic.h>
#include <stdio.h>
#include <time.h>

enum { N = 20000000 };
static struct { _Alignas(64) atomic_long a; atomic_long b; } same;
static struct { _Alignas(64) atomic_long a; _Alignas(64) atomic_long b; } apart;

struct job { atomic_long *v; int cpu; };

static void *inc(void *arg)
{
    struct job *j = arg;
    cpu_set_t s;
    CPU_ZERO(&s);
    CPU_SET(j->cpu, &s);
    sched_setaffinity(0, sizeof s, &s);
    for (int i = 0; i < N; i++)
        atomic_fetch_add_explicit(j->v, 1, memory_order_relaxed);
    return NULL;
}

static double run(atomic_long *a, atomic_long *b)
{
    struct job j[2] = { { a, 0 }, { b, 1 } };
    pthread_t t[2];
    struct timespec s, e;
    clock_gettime(CLOCK_MONOTONIC, &s);
    for (int i = 0; i < 2; i++)
        pthread_create(&t[i], NULL, inc, &j[i]);
    for (int i = 0; i < 2; i++)
        pthread_join(t[i], NULL);
    clock_gettime(CLOCK_MONOTONIC, &e);
    return ((e.tv_sec - s.tv_sec) * 1e9 + (e.tv_nsec - s.tv_nsec)) / N;
}

int main(void)
{
    printf("same cache line:      %5.1f ns per increment\n", run(&same.a, &same.b));
    printf("separate cache lines: %5.1f ns per increment\n", run(&apart.a, &apart.b));
    return 0;
}
