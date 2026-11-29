// Tests for ex05. Build with: make ex05 TIER=<1..3>
#include "problems.hpp"

#include <string>
#include <vector>

#include "../../common/check.hpp"

#ifndef TIER
#define TIER 1
#endif

namespace {
using V = std::vector<int>;

V deduped(V v) {
    dedup_sorted(v);
    return v;
}
}  // namespace

int main() {
    CHECK(deduped({1, 1, 2, 3, 3, 3, 7}) == (V{1, 2, 3, 7}));
    CHECK(deduped({}) == V{});
    CHECK(deduped({5}) == (V{5}));
    CHECK(deduped({4, 4, 4, 4}) == (V{4}));
    CHECK(deduped({-3, -3, 0, 0, 9}) == (V{-3, 0, 9}));
    CHECK(deduped({1, 2, 3}) == (V{1, 2, 3}));
    V big(100000, 1);
    big.push_back(2);
    CHECK(deduped(big) == (V{1, 2}));

#if TIER >= 2
    CHECK(is_palindrome("A man, a plan, a canal: Panama"));
    CHECK(!is_palindrome("lidar"));
    CHECK(is_palindrome(""));
    CHECK(is_palindrome("?!"));
    CHECK(is_palindrome("x"));
    CHECK(is_palindrome("No 'x' in Nixon"));
    CHECK(!is_palindrome("0P"));
    CHECK(is_palindrome("12321"));
    CHECK(!is_palindrome("ab"));
#endif

#if TIER >= 3
    CHECK(merge_sorted({1, 4, 9}, {2, 4, 10, 11}) == (V{1, 2, 4, 4, 9, 10, 11}));
    CHECK(merge_sorted({}, {}) == V{});
    CHECK(merge_sorted({1, 2}, {}) == (V{1, 2}));
    CHECK(merge_sorted({}, {3}) == (V{3}));
    CHECK(merge_sorted({5, 6}, {1, 2}) == (V{1, 2, 5, 6}));
    CHECK(merge_sorted({1, 1}, {1}) == (V{1, 1, 1}));
    V evens, odds;
    for (int i = 0; i < 50000; ++i) {
        evens.push_back(2 * i);
        odds.push_back(2 * i + 1);
    }
    V merged = merge_sorted(evens, odds);
    bool ok = merged.size() == 100000;
    for (std::size_t i = 0; ok && i < merged.size(); ++i) ok = merged[i] == static_cast<int>(i);
    CHECK(ok);
#endif

    return check::summary("ex05 problems", TIER);
}
