// ex03 -- your first class: MovingAverage (40 min)
//
// Faded exercise: the class outline is given; fill in every TODO.
// Build and test with: make ex03
//
// A MovingAverage keeps the last `window` samples and reports their mean.
//
//   MovingAverage avg(3);
//   avg.add(1.0); avg.add(2.0);      // value() == 1.5, count() == 2
//   avg.add(3.0); avg.add(10.0);     // window holds 2, 3, 10 -> value() == 5.0
//
// Invariants the class must keep (the tests check them):
//   - window() never changes after construction and is at least 1
//     (a requested window of 0 becomes 1).
//   - count() <= window().
//   - value() is the mean of the samples currently in the window; 0.0 when empty.
#pragma once

#include <cstddef>
#include <vector>

class MovingAverage {
public:
    // TODO: constructor taking the window size.
    //   - Initialize members in a member initializer list, not by assignment in the body.
    //   - `MovingAverage m = 5;` must NOT compile: a size is not a filter.

    // TODO: add(sample) -- stores the sample; once the window is full, the oldest one is replaced.

    // TODO: value()  -- mean of the stored samples, 0.0 when empty.
    // TODO: count()  -- number of samples currently stored.
    // TODO: window() -- the window size.
    // TODO: reset()  -- forget all samples; window() stays the same.
    //
    // Functions that only observe the object must be callable on a `const MovingAverage&`.

private:
    // Suggested data members; change them if you prefer another layout.
    std::vector<double> samples_;  // storage for up to window_ samples
    std::size_t window_;
    std::size_t next_ = 0;         // index where the next sample goes
    std::size_t count_ = 0;
    double sum_ = 0.0;
};
