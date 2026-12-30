/* fault.c - the first touch of a page is a trip into the kernel. */
#define _GNU_SOURCE
#include <stdio.h>
#include <sys/mman.h>
#include <sys/resource.h>
#include <time.h>

enum { PAGES = 4096, PG = 4096 };

static long minor_faults(void)
{
    struct rusage u;
    getrusage(RUSAGE_SELF, &u);
    return u.ru_minflt;
}

static void touch(volatile char *p, const char *what)
{
    long f0 = minor_faults();
    long worst = 0, total = 0;
    for (int i = 0; i < PAGES; i++) {
        struct timespec a, b;
        clock_gettime(CLOCK_MONOTONIC, &a);
        p[(long)i * PG] = 1;
        clock_gettime(CLOCK_MONOTONIC, &b);
        long d = (b.tv_sec - a.tv_sec) * 1000000000L + (b.tv_nsec - a.tv_nsec);
        total += d;
        if (d > worst)
            worst = d;
    }
    printf("%-30s avg %6ld ns   worst %7ld ns   page faults %ld\n",
           what, total / PAGES, worst, minor_faults() - f0);
}

int main(void)
{
    int prot = PROT_READ | PROT_WRITE, fl = MAP_PRIVATE | MAP_ANONYMOUS;
    char *p = mmap(NULL, (long)PAGES * PG, prot, fl, -1, 0);
    if (p == MAP_FAILED)
        return 1;
    touch(p, "first touch");
    touch(p, "second touch");
    if (mlockall(MCL_CURRENT | MCL_FUTURE))
        perror("mlockall");
    char *q = mmap(NULL, (long)PAGES * PG, prot, fl, -1, 0);   /* populated by mmap itself */
    if (q == MAP_FAILED)
        return 1;
    touch(q, "first touch after mlockall");
    return 0;
}
