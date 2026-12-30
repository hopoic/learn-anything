/* crossing.c - the price of crossing into the kernel and of switching threads. */
#define _GNU_SOURCE
#include <pthread.h>
#include <sched.h>
#include <stdio.h>
#include <sys/syscall.h>
#include <time.h>
#include <unistd.h>

static double sec(void)
{
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec + t.tv_nsec * 1e-9;
}

static int ping[2], pong[2];
enum { CALLS = 1000000, TRIPS = 100000 };

static void *echo(void *arg)
{
    char c;
    (void)arg;
    for (int i = 0; i < TRIPS; i++)
        if (read(ping[0], &c, 1) != 1 || write(pong[1], &c, 1) != 1)
            break;
    return NULL;
}

int main(void)
{
    cpu_set_t s;                    /* one CPU, so every hand-off is a context switch */
    CPU_ZERO(&s);
    CPU_SET(1, &s);
    sched_setaffinity(0, sizeof s, &s);

    struct timespec ts;
    double t = sec();
    for (int i = 0; i < CALLS; i++)
        clock_gettime(CLOCK_MONOTONIC, &ts);            /* vDSO: stays in user space */
    printf("clock_gettime via vDSO:    %6.0f ns\n", (sec() - t) / CALLS * 1e9);

    t = sec();
    for (int i = 0; i < CALLS; i++)
        syscall(SYS_clock_gettime, CLOCK_MONOTONIC, &ts);   /* same job, real syscall */
    printf("clock_gettime via syscall: %6.0f ns\n", (sec() - t) / CALLS * 1e9);

    pthread_t th;
    char c = 'x';
    if (pipe(ping) || pipe(pong) || pthread_create(&th, NULL, echo, NULL))
        return 1;
    t = sec();
    for (int i = 0; i < TRIPS; i++)
        if (write(ping[1], &c, 1) != 1 || read(pong[0], &c, 1) != 1)
            return 1;
    double dt = sec() - t;
    pthread_join(th, NULL);
    printf("pipe hand-off + switch:    %6.0f ns\n", dt / (2.0 * TRIPS) * 1e9);
    return 0;
}
