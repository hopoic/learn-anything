# C++ track. Run from the repository root.
#   make ex01                 week 1, worked example (builds C and C++ versions, compares output)
#   make ex02 TIER=1          (tiers 1..4)
#   make ex03
#   make ex04 TIER=1          (tiers 1..3)
#   make ex05 TIER=1          (tiers 1..3)
# Works with g++ or clang++ on Linux, macOS and WSL.

CC       ?= cc
CXX      ?= c++
TIER     ?= 1
WEEK     ?= week01
CXXFLAGS ?= -std=c++20 -O1 -g -Wall -Wextra -Wpedantic -fsanitize=address,undefined -fno-omit-frame-pointer

BUILD := build/$(WEEK)

.PHONY: ex01 ex02 ex03 ex04 ex05 clean

ex01: | $(BUILD)
	$(CC) -std=c11 -Wall -Wextra $(WEEK)/ex01_worked/stats.c -o $(BUILD)/stats_c
	$(CXX) $(CXXFLAGS) $(WEEK)/ex01_worked/stats.cpp -o $(BUILD)/stats_cpp
	./$(BUILD)/stats_c > $(BUILD)/out_c.txt
	./$(BUILD)/stats_cpp > $(BUILD)/out_cpp.txt
	@cat $(BUILD)/out_cpp.txt
	@cmp -s $(BUILD)/out_c.txt $(BUILD)/out_cpp.txt && echo "ex01: outputs match" || echo "ex01: outputs DIFFER (C version is in $(BUILD)/out_c.txt)"

ex02: | $(BUILD)
	$(CXX) $(CXXFLAGS) -DTIER=$(TIER) $(WEEK)/ex02_better_c/test_better_c.cpp -o $(BUILD)/ex02
	./$(BUILD)/ex02

ex03: | $(BUILD)
	$(CXX) $(CXXFLAGS) $(WEEK)/ex03_class_faded/test_moving_average.cpp -o $(BUILD)/ex03
	./$(BUILD)/ex03

ex04: | $(BUILD)
	$(CXX) $(CXXFLAGS) -DTIER=$(TIER) $(WEEK)/ex04_class_blank/test_event_log.cpp -o $(BUILD)/ex04
	./$(BUILD)/ex04

ex05: | $(BUILD)
	$(CXX) $(CXXFLAGS) -DTIER=$(TIER) $(WEEK)/ex05_problems/test_problems.cpp -o $(BUILD)/ex05
	./$(BUILD)/ex05

$(BUILD):
	mkdir -p $(BUILD)

clean:
	rm -rf build
