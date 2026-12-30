/* rtctl.c - a small but complete real-time controller.
 *
 *   sudo ./rtctl [seconds] [cpu] [period_us]
 *
 * RT thread : 1 kHz PI speed loop on a simulated motor, overrun policy, statistics
 * Logger    : ordinary thread, drains the ring buffer to rtctl.csv
 * Supervisor: main thread, checks the heartbeat and requests a safe stop
 */
#define _GNU_SOURCE
#include "rt_setup.h"
#include "spsc.h"
#include <math.h>
#include <stdlib.h>
#include <sys/resource.h>

enum { BINS = 200 };                            /* 1 us per bin, last bin = overflow */

static struct spsc ring;
static atomic_int stop;                         /* 1 = orderly stop requested */
static atomic_uint heartbeat;
static int64_t period = 1000000;
static struct stats {
    unsigned hist[BINS + 1];
    int64_t cycles, late_sum, late_max, exec_max, overruns, dropped;
    long minflt, majflt, nivcsw;
} st;

/* ---- plant and controller: everything here has a fixed, small cost ---- */
struct motor { float w; };                      /* speed, rad/s */

static float plant(struct motor *m, float u, float dt)
{
    m->w += dt * (-m->w + 20.0f * u) / 0.05f;   /* gain 20, time constant 50 ms */
    return m->w;
}

static float pi_control(float err, float *integ, float dt)
{
    float u = 0.05f * err + *integ;
    float sat = fminf(fmaxf(u, -1.0f), 1.0f);
    if (u == sat)                               /* anti-windup: integrate only when unsaturated */
        *integ += 1.0f * err * dt;
    return sat;
}

/* ---- real-time path: no malloc, no printf, no file I/O, no unbounded lock ---- */
static void *rt_main(void *arg)
{
    (void)arg;
    struct motor m = { 0 };
    float integ = 0, u = 0, dt = period * 1e-9f;
    struct rusage r0, r1;
    getrusage(RUSAGE_THREAD, &r0);
    int64_t next = now_ns() + period;
    for (int64_t k = 0; !atomic_load_explicit(&stop, memory_order_relaxed); k++) {
        sleep_until(next);
        int64_t start = now_ns(), late = start - next;

        float meas = plant(&m, u, dt);          /* 1. read   */
        float ref = (k / 1000) % 2 ? 15.0f : 5.0f;
        u = pi_control(ref - meas, &integ, dt); /* 2. compute */
                                                /* 3. write: a real driver call goes here */
        struct sample s = { start, ref, meas, u, (int)late };
        st.dropped += !spsc_push(&ring, &s);
        atomic_fetch_add_explicit(&heartbeat, 1, memory_order_relaxed);

        int64_t end = now_ns();
        st.cycles++;
        st.late_sum += late;
        st.late_max = late > st.late_max ? late : st.late_max;
        st.exec_max = end - start > st.exec_max ? end - start : st.exec_max;
        st.hist[late / 1000 < BINS ? late / 1000 : BINS]++;

        next += period;
        while (next <= end) {                   /* overrun: skip lost slots, keep the phase */
            next += period;
            st.overruns++;
        }
    }
    u = 0;                                      /* leave the actuator in a safe state */
    getrusage(RUSAGE_THREAD, &r1);
    st.minflt = r1.ru_minflt - r0.ru_minflt;
    st.majflt = r1.ru_majflt - r0.ru_majflt;
    st.nivcsw = r1.ru_nivcsw - r0.ru_nivcsw;
    return NULL;
}

static void *logger(void *arg)
{
    FILE *f = arg;
    struct sample s;
    struct timespec nap = { 0, 50000000 };
    fprintf(f, "t_ns,ref,meas,out,late_ns\n");
    for (int last = 0; !last;) {
        last = atomic_load(&stop);              /* read before draining: nothing is lost */
        while (spsc_pop(&ring, &s))
            fprintf(f, "%lld,%.2f,%.3f,%.4f,%d\n", s.t_ns, s.ref, s.meas, s.out, s.late_ns);
        nanosleep(&nap, NULL);
    }
    return NULL;
}

static int percentile_us(double p)
{
    int64_t need = (int64_t)ceil(p * st.cycles), seen = 0;
    for (int i = 0; i <= BINS; i++)
        if ((seen += st.hist[i]) >= need)
            return i + 1;                       /* upper edge of the bin */
    return BINS + 1;                            /* BINS + 1 means "off the chart" */
}

int main(int argc, char **argv)
{
    int secs = argc > 1 ? atoi(argv[1]) : 10, cpu = argc > 2 ? atoi(argv[2]) : 1;
    if (argc > 3)
        period = atoll(argv[3]) * 1000;
    FILE *f = fopen("rtctl.csv", "w");
    pthread_t rt, lg;
    if (!f || secs < 1 || period < 100000 || rt_process_init())
        return 1;
    if (pthread_create(&lg, NULL, logger, f) || rt_thread_create(&rt, 80, cpu, rt_main, NULL))
        return 1;

    unsigned seen = 0;
    int stalled = 0;
    for (int i = 0; i < secs * 10 && !stalled; i++) {
        usleep(100000);
        unsigned hb = atomic_load(&heartbeat);
        stalled = hb == seen;                   /* a full 100 ms without one cycle */
        seen = hb;
    }
    atomic_store(&stop, 1);
    pthread_join(rt, NULL);
    pthread_join(lg, NULL);
    fclose(f);

    printf("cycles %lld  overruns %lld  log drops %lld%s\n", (long long)st.cycles,
           (long long)st.overruns, (long long)st.dropped, stalled ? "  STALLED -> safe stop" : "");
    printf("wake-up latency: avg %.1f  p99 <%d  p99.9 <%d  max %.1f us\n",
           st.late_sum / 1e3 / st.cycles, percentile_us(0.99), percentile_us(0.999), st.late_max / 1e3);
    printf("cycle work max %.1f us   page faults %ld/%ld   involuntary switches %ld\n",
           st.exec_max / 1e3, st.minflt, st.majflt, st.nivcsw);
    return st.overruns || stalled;
}
