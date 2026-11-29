// Tests for ex03. Build with: make ex03
#include "moving_average.hpp"

#include <cmath>
#include <cstddef>
#include <type_traits>

#include "../../common/check.hpp"

static_assert(std::is_constructible_v<MovingAverage, std::size_t>);
static_assert(!std::is_convertible_v<std::size_t, MovingAverage>, "the constructor must be explicit");
static_assert(!std::is_default_constructible_v<MovingAverage>, "a filter without a window makes no sense");

namespace {

bool near(double a, double b) { return std::fabs(a - b) < 1e-9; }

// Takes a const reference: compiles only if the observers are const member functions.
double observe(const MovingAverage& m) { return m.value() + static_cast<double>(m.count() + m.window()) * 0.0; }

}  // namespace

int main() {
    MovingAverage avg(3);
    CHECK(avg.window() == 3);
    CHECK(avg.count() == 0);
    CHECK(near(avg.value(), 0.0));

    avg.add(1.0);
    avg.add(2.0);
    CHECK(avg.count() == 2);
    CHECK(near(avg.value(), 1.5));

    avg.add(3.0);
    avg.add(10.0);  // drops 1.0
    CHECK(avg.count() == 3);
    CHECK(near(avg.value(), 5.0));
    CHECK(near(observe(avg), 5.0));

    for (int i = 0; i < 1000; ++i) avg.add(7.0);
    CHECK(avg.count() == 3);
    CHECK(near(avg.value(), 7.0));

    avg.reset();
    CHECK(avg.count() == 0);
    CHECK(avg.window() == 3);
    CHECK(near(avg.value(), 0.0));
    avg.add(4.0);
    CHECK(near(avg.value(), 4.0));

    MovingAverage zero(0);  // a window of 0 becomes 1
    CHECK(zero.window() == 1);
    zero.add(5.0);
    zero.add(9.0);
    CHECK(zero.count() == 1);
    CHECK(near(zero.value(), 9.0));

    MovingAverage copy = avg;  // the compiler-generated copy is correct here
    copy.add(8.0);
    CHECK(near(copy.value(), 6.0));
    CHECK(near(avg.value(), 4.0));  // the original is unaffected

    return check::summary("ex03 MovingAverage", 1);
}
