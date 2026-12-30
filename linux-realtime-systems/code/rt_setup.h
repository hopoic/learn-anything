/* rt_setup.h - everything a real-time thread must do before its first cycle. */
#ifndef RT_SETUP_H
#define RT_SETUP_H
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <malloc.h>
#include <pthread.h>
#include <sched.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/mman.h>
#include <time.h>
#include <unistd.h>

enum { RT_STACK = 256 * 1024 };

/* Process-wide: call once from main(), before creating threads. */
static int rt_process_init(void)
{
    mallopt(M_TRIM_THRESHOLD, -1);              /* never give heap pages back */
    mallopt(M_MMAP_MAX, 0);                     /* never serve malloc() with mmap() */
    if (mlockall(MCL_CURRENT | MCL_FUTURE)) {
        perror("mlockall (check ulimit -l)");
        return -1;
    }
    int fd = open("/dev/cpu_dma_latency", O_WRONLY | O_CLOEXEC);
    int32_t zero = 0;                           /* no deep idle states while fd stays open */
    if (fd < 0 || write(fd, &zero, sizeof zero) != sizeof zero)
        fprintf(stderr, "note: /dev/cpu_dma_latency not available\n");
    return 0;                                   /* fd is left open on purpose */
}

/* Create a SCHED_FIFO thread pinned to one CPU with a small, locked stack. */
static int rt_thread_create(pthread_t *t, int prio, int cpu, void *(*fn)(void *), void *arg)
{
    pthread_attr_t a;
    struct sched_param sp = { .sched_priority = prio };
    cpu_set_t set;
    CPU_ZERO(&set);
    CPU_SET(cpu, &set);
    pthread_attr_init(&a);
    pthread_attr_setstacksize(&a, RT_STACK);
    pthread_attr_setinheritsched(&a, PTHREAD_EXPLICIT_SCHED);   /* the default ignores policy! */
    pthread_attr_setschedpolicy(&a, SCHED_FIFO);
    pthread_attr_setschedparam(&a, &sp);
    pthread_attr_setaffinity_np(&a, sizeof set, &set);
    int err = pthread_create(t, &a, fn, arg);
    pthread_attr_destroy(&a);
    if (err)
        fprintf(stderr, "pthread_create: %s (need CAP_SYS_NICE or rtprio limit)\n", strerror(err));
    return err;
}

static inline int64_t now_ns(void)
{
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec * INT64_C(1000000000) + t.tv_nsec;
}

static inline void sleep_until(int64_t t_ns)
{
    struct timespec t = { t_ns / 1000000000, t_ns % 1000000000 };
    while (clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &t, NULL) == EINTR)
        ;
}
#endif
