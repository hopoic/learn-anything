/* chase.c - load-to-use latency versus working-set size (pointer chasing). */
#define _GNU_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

struct node { struct node *next; char pad[56]; };    /* one node per 64-byte line */

int main(void)
{
    static const size_t kib[] = { 16, 32, 256, 1024, 8192, 65536, 262144 };
    for (unsigned k = 0; k < sizeof kib / sizeof kib[0]; k++) {
        size_t n = kib[k] * 1024 / sizeof(struct node);
        struct node *v = aligned_alloc(64, n * sizeof *v);
        size_t *ord = malloc(n * sizeof *ord);
        if (!v || !ord)
            return 1;
        for (size_t i = 0; i < n; i++)
            ord[i] = i;
        srand(1);
        for (size_t i = n - 1; i > 0; i--) {         /* random cycle defeats the prefetcher */
            size_t j = ((size_t)rand() * 32768u + rand()) % (i + 1), t = ord[i];
            ord[i] = ord[j];
            ord[j] = t;
        }
        for (size_t i = 0; i < n; i++)
            v[ord[i]].next = &v[ord[(i + 1) % n]];
        size_t steps = 4000000;
        struct node *p = v;
        for (size_t i = 0; i < n; i++)               /* one warm-up lap */
            p = p->next;
        struct timespec s, e;
        clock_gettime(CLOCK_MONOTONIC, &s);
        for (size_t i = 0; i < steps; i++)
            p = p->next;
        clock_gettime(CLOCK_MONOTONIC, &e);
        double ns = ((e.tv_sec - s.tv_sec) * 1e9 + (e.tv_nsec - s.tv_nsec)) / steps;
        printf("%7zu KiB  %6.1f ns per load%s\n", kib[k], ns, p ? "" : "!");
        free(v);
        free(ord);
    }
    return 0;
}
