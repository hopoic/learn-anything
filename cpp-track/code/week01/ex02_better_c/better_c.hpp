// ex02 -- "a better C": references, const, overloading, default arguments, constexpr (50 min)
//
// Faded exercise: the first items are complete, the middle ones have a signature
// and an empty body, the last ones you declare yourself from the description.
// Build and test with: make ex02 TIER=<1..4>
//   TIER 1: items 3-4   TIER 2: + item 5   TIER 3: + item 6   TIER 4: + item 7
//
// Rules for this file
//   - No raw pointer parameters, no (pointer, length) pairs, no #define.
//   - A parameter the function only reads is passed by const reference
//     (or by value when it is as small as an int or a double).
//   - A parameter the function modifies is passed by non-const reference.
#pragma once

#include <cstddef>
#include <string>
#include <vector>

// ---------------------------------------------------------------------------
// 1. Complete example. In C: #define MAX_SENSORS 8 and #define DEG_TO_RAD(d) ...
//    A constexpr value has a type and a scope; a constexpr function is checked
//    like any other function and can still be evaluated at compile time.
// ---------------------------------------------------------------------------
inline constexpr int kMaxSensors = 8;

constexpr double deg_to_rad(double deg) { return deg * 3.14159265358979323846 / 180.0; }

// ---------------------------------------------------------------------------
// 2. Complete example. In C: double mean(const double *v, size_t n);
// ---------------------------------------------------------------------------
inline double mean(const std::vector<double>& values) {
    if (values.empty()) return 0.0;
    double sum = 0.0;
    for (double v : values) sum += v;
    return sum / static_cast<double>(values.size());
}

// ---------------------------------------------------------------------------
// 3. Body only. Clamp every element into [lo, hi], in place.
//    In C: void clamp_all(double *v, size_t n, double lo, double hi);
// ---------------------------------------------------------------------------
inline void clamp_all(std::vector<double>& values, double lo, double hi) {
    // TODO
    (void)values; (void)lo; (void)hi;
}

// ---------------------------------------------------------------------------
// 4. Body only. Split "key=value" at the first '='.
//    Returns false (and leaves key/value untouched) when there is no '=' or the key is empty.
//    "rate=100" -> key "rate", value "100".   "mode=" -> key "mode", value "".
//    "a=b=c"    -> key "a",    value "b=c".
//    Hint: std::string::find, std::string::substr, std::string::npos.
// ---------------------------------------------------------------------------
inline bool split_key_value(const std::string& line, std::string& key, std::string& value) {
    // TODO
    (void)line; (void)key; (void)value;
    return false;
}

// ---------------------------------------------------------------------------
// 5. Signature and body. Join strings with a separator.
//    join({"a","b","c"})        -> "a,b,c"     (the separator defaults to ",")
//    join({"a","b","c"}, " | ") -> "a | b | c"
//    join({})                   -> ""
//    Name: join. Returns std::string. Decide the parameter types yourself.
// ---------------------------------------------------------------------------
// TODO

// ---------------------------------------------------------------------------
// 6. Signature and body. Three overloads named `describe`, each returning std::string:
//    describe(42)                 -> "int:42"
//    describe(2.5)                -> "double:2.500"   (exactly three decimals)
//    describe(std::string("imu")) -> "string:imu"
//    Hint: std::to_string for the int; std::snprintf into a small char buffer for the double.
// ---------------------------------------------------------------------------
// TODO

// ---------------------------------------------------------------------------
// 7. Signature and body. Replace this C macro with something type-safe that can
//    be used in a constant expression:
//        #define KHZ_TO_HZ(k) ((k) * 1000)
//    Name: khz_to_hz. Takes a long, returns a long.
//    Also define a constant kDefaultRateHz equal to khz_to_hz(48).
// ---------------------------------------------------------------------------
// TODO
