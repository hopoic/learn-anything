// ex04 -- from a C module to a class: EventLog (90 min)
//
// Blank-page exercise: nothing is given except this specification and the tests.
// Build and test with: make ex04 TIER=<1..3>
//
// c_module/event_log.c is the C module this class replaces. In the C version the
// caller must remember init/free, must not touch the fields, and loses long messages.
// Design the class so that none of those mistakes can be written.
//
// Specification
//   struct Event      : `seq` (std::uint64_t, 0,1,2,... in append order) and
//                       `message` (std::string, never truncated).
//                       Two Events compare equal with == when both fields are equal.
//
//   class EventLog
//     EventLog(capacity)  : keeps at most `capacity` events; a capacity of 0 becomes 1.
//                           `EventLog log = 8;` must not compile.
//     append(message)     : adds an event with the next sequence number. When the log
//                           is full the oldest event is overwritten and dropped() grows by 1.
//     size(), capacity(), empty(), dropped()
//     at(i)               : the i-th event, oldest first (i == 0 is the oldest).
//                           Precondition: i < size(). Returns a reference, not a copy.
//     log[i]              : same as at(i).
//     latest()            : the most recently appended event. Precondition: !empty().
//     snapshot()          : a std::vector<Event> holding copies of all events, oldest first.
//
//   Everything that only observes the log must work on a `const EventLog&`.
//   You do not need new, delete, malloc or free anywhere in this exercise.
//
// Tiers: 1 append/size/at before the log fills up
//        2 wraparound, dropped(), latest(), sequence numbers
//        3 operator[], Event ==, snapshot(), const-correctness, explicit, long messages
#pragma once

// TODO: everything.
