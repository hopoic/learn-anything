/* branch.c - same instructions, same data, different order. */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

enum { N = 1 << 16, REP = 200 };
static uint8_t a[N];

static double ns_per_item(void)
{
    struct timespec s, e;
    uint64_t sum = 0;
    clock_gettime(CLOCK_MONOTONIC, &s);
    for (int r = 0; r < REP; r++)
        for (int i = 0; i < N; i++)
            if (a[i] >= 128) {
                sum += a[i];
                __asm__ volatile("" : "+r"(sum));   /* keep a real branch */
            }
    clock_gettime(CLOCK_MONOTONIC, &e);
    return ((e.tv_sec - s.tv_sec) * 1e9 + (e.tv_nsec - s.tv_nsec)) / ((double)N * REP);
}

static int cmp(const void *x, const void *y)
{
    return *(const uint8_t *)x - *(const uint8_t *)y;
}

int main(void)
{
    srand(1);
    for (int i = 0; i < N; i++)
        a[i] = rand() >> 7;
    ns_per_item();                                  /* warm up */
    double rnd = ns_per_item();
    qsort(a, N, 1, cmp);
    double srt = ns_per_item();
    printf("random order: %.2f ns per element\n", rnd);
    printf("sorted order: %.2f ns per element  (%.1fx faster)\n", srt, rnd / srt);
    return 0;
}
