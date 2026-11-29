// Tests for ex04. Build with: make ex04 TIER=<1..3>
#include "event_log.hpp"

#include <cstddef>
#include <cstdint>
#include <string>
#include <type_traits>
#include <vector>

#include "../../common/check.hpp"

#ifndef TIER
#define TIER 1
#endif

namespace {

void tier1_basic() {
    EventLog log(4);
    CHECK(log.capacity() == 4);
    CHECK(log.size() == 0);
    CHECK(log.empty());
    CHECK(log.dropped() == 0);

    log.append("boot");
    std::string msg = "imu ready";
    log.append(msg);
    CHECK(msg == "imu ready");  // the caller's string is still intact
    CHECK(log.size() == 2);
    CHECK(!log.empty());
    CHECK(log.at(0).seq == 0 && log.at(0).message == "boot");
    CHECK(log.at(1).seq == 1 && log.at(1).message == "imu ready");

    EventLog zero(0);
    CHECK(zero.capacity() == 1);
}

#if TIER >= 2
void tier2_wraparound() {
    EventLog log(3);
    for (int i = 0; i < 3; ++i) log.append("e" + std::to_string(i));
    CHECK(log.size() == 3);
    CHECK(log.dropped() == 0);
    CHECK(log.latest().message == "e2");

    log.append("e3");  // overwrites e0
    log.append("e4");  // overwrites e1
    CHECK(log.size() == 3);
    CHECK(log.capacity() == 3);
    CHECK(log.dropped() == 2);
    CHECK(log.at(0).message == "e2" && log.at(0).seq == 2);
    CHECK(log.at(1).message == "e3" && log.at(1).seq == 3);
    CHECK(log.at(2).message == "e4" && log.at(2).seq == 4);
    CHECK(log.latest().seq == 4);

    for (int i = 5; i < 1000; ++i) log.append("e" + std::to_string(i));
    CHECK(log.size() == 3);
    CHECK(log.dropped() == 997);
    CHECK(log.at(0).seq == 997);
    CHECK(log.latest().message == "e999");

    EventLog one(1);
    one.append("a");
    one.append("b");
    CHECK(one.size() == 1 && one.dropped() == 1 && one.at(0).message == "b");
}
#endif

#if TIER >= 3
static_assert(!std::is_convertible_v<std::size_t, EventLog>, "the constructor must be explicit");
static_assert(std::is_same_v<decltype(std::declval<const EventLog&>().at(0)), const Event&>,
              "at() must return a const reference");
static_assert(std::is_same_v<decltype(std::declval<const EventLog&>()[0]), const Event&>,
              "operator[] must return a const reference");
static_assert(std::is_same_v<decltype(Event{}.seq), std::uint64_t>);

std::size_t total_length(const EventLog& log) {  // observers must be const
    std::size_t total = 0;
    for (std::size_t i = 0; i < log.size(); ++i) total += log[i].message.size();
    return total + (log.empty() ? 0 : log.latest().message.size() * 0) + log.capacity() * 0 + log.dropped() * 0;
}

void tier3_interface() {
    EventLog log(2);
    log.append("alpha");
    log.append("beta");
    log.append("gamma");
    CHECK(&log[0] == &log.at(0));  // same object, not a copy
    CHECK(log[1].message == "gamma");
    CHECK(total_length(log) == 9);

    CHECK((log[0] == Event{1, "beta"}));
    CHECK(!(log[0] == Event{1, "BETA"}));
    CHECK(!(log[0] == Event{2, "beta"}));

    std::vector<Event> snap = log.snapshot();
    CHECK(snap.size() == 2);
    CHECK((snap[0] == Event{1, "beta"}) && (snap[1] == Event{2, "gamma"}));
    log.append("delta");
    CHECK(snap[0].message == "beta");  // the snapshot is independent of the log

    std::string long_message(200, 'x');
    log.append(long_message);
    CHECK(log.latest().message.size() == 200);  // no truncation

    EventLog copy = log;  // compiler-generated copy must be a deep copy
    copy.append("only in copy");
    CHECK(log.latest().message.size() == 200);
    CHECK(copy.latest().message == "only in copy");
}
#endif

}  // namespace

int main() {
    tier1_basic();
#if TIER >= 2
    tier2_wraparound();
#endif
#if TIER >= 3
    tier3_interface();
#endif
    return check::summary("ex04 EventLog", TIER);
}
