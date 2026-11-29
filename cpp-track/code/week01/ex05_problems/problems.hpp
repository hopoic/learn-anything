// ex05 -- three short problems (60 min total, about 20 min each)
//
// Build and test with: make ex05 TIER=<1..3>   (one problem per tier)
//
// This week, write the loops by hand with std::vector and std::string only.
// (<algorithm> would solve two of these in one line; it comes in a later week.)
// For each function, state the time complexity in a comment.
#pragma once

#include <string>
#include <vector>

// Problem 1. `v` is sorted in ascending order. Remove duplicates in place so that
// each value appears once, keeping the order. The vector must shrink to the new size.
//   {1,1,2,3,3,3,7} -> {1,2,3,7}
// Useful members: v.size(), v[i], v.resize(n).
inline void dedup_sorted(std::vector<int>& v) {
    // TODO
    (void)v;
}

// Problem 2. Return true if `s` reads the same forwards and backwards when only
// ASCII letters and digits are considered and case is ignored.
//   "A man, a plan, a canal: Panama" -> true      "lidar" -> false      "" -> true
// Useful: std::isalnum and std::tolower from <cctype> (cast the char to unsigned char first).
inline bool is_palindrome(const std::string& s) {
    // TODO
    (void)s;
    return false;
}

// Problem 3. `a` and `b` are each sorted in ascending order. Return one sorted
// vector holding every element of both (duplicates are kept).
//   {1,4,9} + {2,4,10,11} -> {1,2,4,4,9,10,11}
// Useful members: out.reserve(n), out.push_back(x).
inline std::vector<int> merge_sorted(const std::vector<int>& a, const std::vector<int>& b) {
    // TODO
    (void)a; (void)b;
    return {};
}
