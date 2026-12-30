/* deadline.c - SCHED_DEADLINE: ask for 2 ms every 10 ms, then try to cheat. */
#define _GNU_SOURCE
#include <errno.h>
#include <sched.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/syscall.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

struct dl_attr {                                /* same layout as the kernel's struct sched_attr */
    uint32_t size, policy;
    uint64_t flags;
    int32_t nice;
    uint32_t priority;
    uint64_t runtime, deadline, period;
};

static double sec(clockid_t c)
{
    struct timespec t;
    clock_gettime(c, &t);
    return t.tv_sec + t.tv_nsec * 1e-9;
}

static int reserve(uint64_t runtime_ns, uint64_t period_ns)
{
    struct dl_attr a = { .size = sizeof a, .policy = 6 /* SCHED_DEADLINE */,
                         .flags = 1 /* SCHED_FLAG_RESET_ON_FORK, or fork() fails */,
                         .runtime = runtime_ns, .deadline = period_ns, .period = period_ns };
    return syscall(SYS_sched_setattr, 0, &a, 0) ? errno : 0;
}

int main(void)
{
    int err = reserve(2000000, 10000000);
    if (err) {
        printf("sched_setattr: %s\n", strerror(err));
        return 1;
    }
    double w0 = sec(CLOCK_MONOTONIC), c0 = sec(CLOCK_THREAD_CPUTIME_ID);
    while (sec(CLOCK_MONOTONIC) - w0 < 1.0)     /* a runaway loop that never sleeps */
        ;
    double used = sec(CLOCK_THREAD_CPUTIME_ID) - c0, wall = sec(CLOCK_MONOTONIC) - w0;
    printf("reserved 2 ms / 10 ms, spun for %.2f s, got %.1f%% of a CPU\n", wall, 100 * used / wall);

    long ncpu = sysconf(_SC_NPROCESSORS_ONLN);  /* now over-book the whole machine */
    for (long i = 0; i < ncpu + 1; i++) {
        fflush(stdout);
        if (fork() == 0) {
            err = reserve(9000000, 10000000);
            printf("task %ld asks for 90%%: %s\n", i + 1, err ? strerror(err) : "admitted");
            fflush(stdout);
            if (!err)
                usleep(300000);                 /* hold the reservation for a while */
            _exit(0);
        }
        usleep(50000);
    }
    while (wait(NULL) > 0)
        ;
    return 0;
}
