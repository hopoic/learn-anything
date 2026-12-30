/* message.c - publish data, then a flag. Is the order guaranteed? */
#include <pthread.h>
#include <stdatomic.h>
#include <stdio.h>

static int payload;
static atomic_int ready;

void publish(int v)                             /* producer */
{
    payload = v;
    atomic_store_explicit(&ready, 1, memory_order_release);
}

int consume(int *v)                             /* consumer */
{
    if (!atomic_load_explicit(&ready, memory_order_acquire))
        return 0;
    *v = payload;                               /* guaranteed to see the published value */
    return 1;
}

static void *producer(void *arg) { (void)arg; publish(42); return NULL; }

int main(void)
{
    pthread_t t;
    int v;
    pthread_create(&t, NULL, producer, NULL);
    while (!consume(&v))
        ;
    pthread_join(t, NULL);
    printf("got %d\n", v);
    return 0;
}
