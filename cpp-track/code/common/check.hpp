// Minimal test helper. No external dependencies.
#pragma once

#include <cstdio>
#include <cstdlib>

namespace check {

inline int g_failed = 0;
inline int g_passed = 0;

inline void report(bool ok, const char* expr, const char* file, int line) {
    if (ok) {
        ++g_passed;
    } else {
        ++g_failed;
        std::printf("  FAIL %s:%d  %s\n", file, line, expr);
    }
}

inline int summary(const char* name, int tier) {
    std::printf("%s (tier %d): %d passed, %d failed -> %s\n", name, tier, g_passed, g_failed,
                g_failed == 0 ? "PASS" : "FAIL");
    return g_failed == 0 ? EXIT_SUCCESS : EXIT_FAILURE;
}

}  // namespace check

#define CHECK(expr) ::check::report(static_cast<bool>(expr), #expr, __FILE__, __LINE__)
