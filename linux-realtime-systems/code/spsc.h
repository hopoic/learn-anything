/* spsc.h - wait-free single-producer single-consumer ring for RT -> non-RT hand-off. */
#ifndef SPSC_H
#define SPSC_H
#include <stdatomic.h>
#include <stdbool.h>
#include <stddef.h>

struct sample { long long t_ns; float ref, meas, out; int late_ns; };

enum { RING = 4096 };                           /* power of two: 4 s of data at 1 kHz */
_Static_assert((RING & (RING - 1)) == 0, "RING must be a power of two");

struct spsc {
    _Alignas(64) atomic_size_t head;            /* written only by the producer */
    _Alignas(64) atomic_size_t tail;            /* written only by the consumer */
    _Alignas(64) struct sample buf[RING];
};

static inline bool spsc_push(struct spsc *q, const struct sample *s)
{
    size_t h = atomic_load_explicit(&q->head, memory_order_relaxed);
    if (h - atomic_load_explicit(&q->tail, memory_order_acquire) == RING)
        return false;                           /* full: drop, never wait */
    q->buf[h & (RING - 1)] = *s;
    atomic_store_explicit(&q->head, h + 1, memory_order_release);
    return true;
}

static inline bool spsc_pop(struct spsc *q, struct sample *s)
{
    size_t t = atomic_load_explicit(&q->tail, memory_order_relaxed);
    if (atomic_load_explicit(&q->head, memory_order_acquire) == t)
        return false;                           /* empty */
    *s = q->buf[t & (RING - 1)];
    atomic_store_explicit(&q->tail, t + 1, memory_order_release);
    return true;
}
#endif
