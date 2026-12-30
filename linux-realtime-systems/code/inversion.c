/* inversion.c - priority inversion, with and without priority inheritance. */
#define _GNU_SOURCE
#include <pthread.h>
#include <sched.h>
#include <semaphore.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

static pthread_mutex_t m;
static sem_t l_has_lock, go;

static double ms(void)
{
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec * 1e3 + t.tv_nsec / 1e6;
}

static void burn_cpu_ms(double want)            /* CPU time, not wall time */
{
    struct timespec a, b;
    clock_gettime(CLOCK_THREAD_CPUTIME_ID, &a);
    do
        clock_gettime(CLOCK_THREAD_CPUTIME_ID, &b);
    while ((b.tv_sec - a.tv_sec) * 1e3 + (b.tv_nsec - a.tv_nsec) / 1e6 < want);
}

static void *low(void *arg)
{
    (void)arg;
    pthread_mutex_lock(&m);
    sem_post(&l_has_lock);
    burn_cpu_ms(5);                             /* short critical section: 5 ms */
    pthread_mutex_unlock(&m);
    return NULL;
}

static void *mid(void *arg)
{
    (void)arg;
    sem_wait(&go);
    burn_cpu_ms(100);                           /* never touches the mutex */
    return NULL;
}

static void *high(void *arg)
{
    double *waited = arg;
    sem_wait(&go);
    double t = ms();
    pthread_mutex_lock(&m);
    *waited = ms() - t;
    pthread_mutex_unlock(&m);
    return NULL;
}

static pthread_t spawn(void *(*fn)(void *), int prio, void *arg)
{
    pthread_attr_t a;
    struct sched_param sp = { .sched_priority = prio };
    pthread_t t;
    pthread_attr_init(&a);
    pthread_attr_setinheritsched(&a, PTHREAD_EXPLICIT_SCHED);
    pthread_attr_setschedpolicy(&a, SCHED_FIFO);
    pthread_attr_setschedparam(&a, &sp);
    if (pthread_create(&t, &a, fn, arg)) {
        perror("pthread_create (need root)");
        exit(1);
    }
    return t;
}

static double experiment(int protocol)
{
    pthread_mutexattr_t ma;
    double waited = 0;
    pthread_mutexattr_init(&ma);
    pthread_mutexattr_setprotocol(&ma, protocol);
    pthread_mutex_init(&m, &ma);
    sem_init(&l_has_lock, 0, 0);
    sem_init(&go, 0, 0);
    pthread_t h = spawn(high, 80, &waited), md = spawn(mid, 50, NULL), l = spawn(low, 10, NULL);
    sem_wait(&l_has_lock);                      /* L is inside its critical section */
    sem_post(&go);
    sem_post(&go);                              /* release H and M */
    pthread_join(h, NULL);
    pthread_join(md, NULL);
    pthread_join(l, NULL);
    pthread_mutex_destroy(&m);
    return waited;
}

int main(void)
{
    cpu_set_t s;                                /* one CPU: the classic setting */
    CPU_ZERO(&s);
    CPU_SET(1, &s);
    sched_setaffinity(0, sizeof s, &s);
    struct sched_param sp = { .sched_priority = 90 };
    sched_setscheduler(0, SCHED_FIFO, &sp);
    printf("PTHREAD_PRIO_NONE:    H waited %6.1f ms\n", experiment(PTHREAD_PRIO_NONE));
    printf("PTHREAD_PRIO_INHERIT: H waited %6.1f ms\n", experiment(PTHREAD_PRIO_INHERIT));
    return 0;
}
