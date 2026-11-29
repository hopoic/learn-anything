/* stats.c -- the C version. Read this first: it is how you would write it today. */
#include <stdio.h>
#include <string.h>

#define MAX_READINGS 16
#define NAME_LEN 16

struct reading {
    char sensor[NAME_LEN];
    double value;
};

struct stats {
    double min;
    double max;
    double mean;
    int count;
};

/* Returns 0 on success, -1 if an argument is NULL or no reading matches. */
static int compute_stats(const struct reading *r, int n, const char *sensor, struct stats *out)
{
    double sum = 0.0;
    int i;

    if (!r || !sensor || !out)
        return -1;

    memset(out, 0, sizeof(*out));
    for (i = 0; i < n; i++) {
        if (strcmp(r[i].sensor, sensor) != 0)
            continue;
        if (out->count == 0 || r[i].value < out->min)
            out->min = r[i].value;
        if (out->count == 0 || r[i].value > out->max)
            out->max = r[i].value;
        sum += r[i].value;
        out->count++;
    }
    if (out->count == 0)
        return -1;
    out->mean = sum / out->count;
    return 0;
}

static void scale_all(struct reading *r, int n, double factor)
{
    int i;

    for (i = 0; i < n; i++)
        r[i].value *= factor;
}

static void report(const struct reading *r, int n, const char *sensor)
{
    struct stats s;

    if (compute_stats(r, n, sensor, &s) != 0) {
        printf("%-5s no data\n", sensor);
        return;
    }
    printf("%-5s n=%d min=%.2f max=%.2f mean=%.2f\n", sensor, s.count, s.min, s.max, s.mean);
}

int main(void)
{
    struct reading readings[MAX_READINGS] = {
        {"imu", 9.79}, {"odom", 0.52}, {"imu", 9.83}, {"odom", 0.48},
        {"imu", 9.81}, {"odom", 0.50},
    };
    int n = 6;

    report(readings, n, "imu");
    report(readings, n, "odom");
    report(readings, n, "gps");

    scale_all(readings, n, 2.0);
    report(readings, n, "odom");
    return 0;
}
