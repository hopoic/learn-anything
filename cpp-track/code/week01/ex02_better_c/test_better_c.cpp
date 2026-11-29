// Tests for ex02. Build with: make ex02 TIER=<1..4>
//   TIER 1: items 3-4   TIER 2: + join   TIER 3: + describe   TIER 4: + khz_to_hz
#include "better_c.hpp"

#include <string>
#include <type_traits>
#include <vector>

#include "../../common/check.hpp"

#ifndef TIER
#define TIER 1
#endif

// --- signature checks: these fail to compile until the declarations are right ---
static_assert(std::is_same_v<decltype(&clamp_all), void (*)(std::vector<double>&, double, double)>);
static_assert(std::is_same_v<decltype(&split_key_value), bool (*)(const std::string&, std::string&, std::string&)>);
#if TIER >= 2
static_assert(
    std::is_same_v<decltype(&join), std::string (*)(const std::vector<std::string>&, const std::string&)>,
    "join must take (const std::vector<std::string>&, const std::string&)");
#endif
#if TIER >= 3
static_assert(std::is_same_v<decltype(static_cast<std::string (*)(const std::string&)>(&describe)),
                             std::string (*)(const std::string&)>,
              "describe(string) must take a const std::string&");
#endif

// --- compile-time checks ---
static_assert(kMaxSensors == 8);
#if TIER >= 4
static_assert(khz_to_hz(2) == 2000, "khz_to_hz must be usable in a constant expression");
static_assert(kDefaultRateHz == 48000);
static_assert(std::is_same_v<decltype(khz_to_hz(1L)), long>);
#endif

int main() {
    // 3. clamp_all
    std::vector<double> v = {-5.0, 0.5, 3.0, 12.0};
    clamp_all(v, 0.0, 10.0);
    CHECK((v == std::vector<double>{0.0, 0.5, 3.0, 10.0}));
    std::vector<double> none;
    clamp_all(none, 0.0, 1.0);
    CHECK(none.empty());
    CHECK(mean(v) == 13.5 / 4.0);

    // 4. split_key_value
    std::string key = "old_key", value = "old_value";
    CHECK(split_key_value("rate=100", key, value));
    CHECK(key == "rate" && value == "100");
    CHECK(split_key_value("mode=", key, value));
    CHECK(key == "mode" && value.empty());
    CHECK(split_key_value("a=b=c", key, value));
    CHECK(key == "a" && value == "b=c");
    key = "keep";
    value = "keep";
    CHECK(!split_key_value("no separator", key, value));
    CHECK(!split_key_value("=orphan", key, value));
    CHECK(!split_key_value("", key, value));
    CHECK(key == "keep" && value == "keep");  // untouched on failure
    std::string same = "x=y";
    CHECK(split_key_value(same, same, value));  // output aliases the input
    CHECK(same == "x" && value == "y");

#if TIER >= 2
    // 5. join
    CHECK(join({"a", "b", "c"}) == "a,b,c");
    CHECK(join({"a", "b", "c"}, " | ") == "a | b | c");
    CHECK(join({}) == "");
    CHECK(join({"solo"}, "--") == "solo");
    CHECK(join({"", ""}, "+") == "+");

#endif
#if TIER >= 3
    // 6. describe
    CHECK(describe(42) == "int:42");
    CHECK(describe(-7) == "int:-7");
    CHECK(describe(2.5) == "double:2.500");
    CHECK(describe(1.0 / 3.0) == "double:0.333");
    CHECK(describe(std::string("imu")) == "string:imu");

#endif
#if TIER >= 4
    // 7. khz_to_hz
    CHECK(khz_to_hz(48) == 48000);
    int table[khz_to_hz(1) / 250] = {};  // array bound needs a constant expression
    CHECK(sizeof(table) / sizeof(table[0]) == 4);
#endif

    return check::summary("ex02 better C", TIER);
}
