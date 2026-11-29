/* event_log.c -- the C module you are replacing. Read it; do not port it line by line.
 * It keeps the most recent `cap` events and overwrites the oldest one when full. */
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#define EVENT_MSG_LEN 64

struct event {
    uint64_t seq;                 /* 0, 1, 2, ... in append order */
    char msg[EVENT_MSG_LEN];      /* truncated if longer */
};

struct event_log {
    struct event *buf;
    size_t cap;
    size_t head;                  /* index of the oldest event */
    size_t count;
    uint64_t next_seq;
    uint64_t dropped;             /* events overwritten so far */
};

int event_log_init(struct event_log *log, size_t cap)
{
    if (!log || cap == 0)
        return -1;
    log->buf = calloc(cap, sizeof(*log->buf));
    if (!log->buf)
        return -1;
    log->cap = cap;
    log->head = log->count = 0;
    log->next_seq = log->dropped = 0;
    return 0;
}

void event_log_free(struct event_log *log)
{
    if (!log)
        return;
    free(log->buf);
    log->buf = NULL;              /* callers still forget to call this, or call it twice */
}

void event_log_append(struct event_log *log, const char *msg)
{
    struct event *e;

    if (log->count == log->cap) {
        e = &log->buf[log->head];
        log->head = (log->head + 1) % log->cap;
        log->dropped++;
    } else {
        e = &log->buf[(log->head + log->count) % log->cap];
        log->count++;
    }
    e->seq = log->next_seq++;
    strncpy(e->msg, msg, EVENT_MSG_LEN - 1);
    e->msg[EVENT_MSG_LEN - 1] = '\0';
}

/* i == 0 is the oldest event. Returns NULL when i is out of range. */
const struct event *event_log_at(const struct event_log *log, size_t i)
{
    if (i >= log->count)
        return NULL;
    return &log->buf[(log->head + i) % log->cap];
}
