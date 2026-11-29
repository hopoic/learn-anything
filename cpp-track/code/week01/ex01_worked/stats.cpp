// stats.cpp -- the same program in C++. Compare it with stats.c line by line.
#include <cstdio>
#include <string>
#include <vector>

// No fixed-size char array: std::string owns its characters and knows its length.
struct Reading {
    std::string sensor;
    double value;
};

// Default member initializers replace memset().
struct Stats {
    double min = 0.0;
    double max = 0.0;
    double mean = 0.0;
    int count = 0;
};

// `const std::vector<Reading>&` replaces (pointer, length): it cannot be null,
// it carries its own size, and the function promises not to modify it.
// `Stats& out` replaces the out pointer: the caller cannot pass NULL, so the
// NULL checks from the C version have nothing left to check.
bool compute_stats(const std::vector<Reading>& readings, const std::string& sensor, Stats& out) {
    out = Stats{};
    double sum = 0.0;

    for (const Reading& r : readings) {  // range-for: no index, no bounds to get wrong
        if (r.sensor != sensor) continue;  // operator!= compares contents, not addresses
        if (out.count == 0 || r.value < out.min) out.min = r.value;
        if (out.count == 0 || r.value > out.max) out.max = r.value;
        sum += r.value;
        ++out.count;
    }
    if (out.count == 0) return false;
    out.mean = sum / out.count;
    return true;
}

// Non-const reference: this function is allowed to modify the caller's vector.
void scale_all(std::vector<Reading>& readings, double factor) {
    for (Reading& r : readings) r.value *= factor;
}

void report(const std::vector<Reading>& readings, const std::string& sensor) {
    Stats s;
    if (!compute_stats(readings, sensor, s)) {
        std::printf("%-5s no data\n", sensor.c_str());
        return;
    }
    std::printf("%-5s n=%d min=%.2f max=%.2f mean=%.2f\n", sensor.c_str(), s.count, s.min, s.max, s.mean);
}

int main() {
    // The vector allocates its own storage and frees it when `readings` goes out of scope.
    std::vector<Reading> readings = {
        {"imu", 9.79}, {"odom", 0.52}, {"imu", 9.83}, {"odom", 0.48},
        {"imu", 9.81}, {"odom", 0.50},
    };

    report(readings, "imu");
    report(readings, "odom");
    report(readings, "gps");

    scale_all(readings, 2.0);
    report(readings, "odom");
    return 0;
}
