# 1주차 최소 사용법: `std::vector`, `std::string`

교본은 컨테이너를 9장에서 본격적으로 다룹니다. 이번 주 과제에 필요한 만큼만 먼저 적어둡니다.
과제 중에 봐도 됩니다(인출 복습과 게이트에서는 보지 않습니다).

```cpp
#include <string>
#include <vector>

std::vector<int> v = {3, 1, 2};   // owns its elements; frees them automatically
v.push_back(7);                   // append (may reallocate)
v.size();                         // number of elements (std::size_t, unsigned)
v.empty();                        // size() == 0
v[0];                             // no bounds check, like a C array
v.resize(2);                      // shrink or grow to exactly 2 elements
v.reserve(100);                   // allocate capacity up front; size() is unchanged
std::vector<double> zeros(8);     // 8 elements, each 0.0  (note: parentheses, not braces)

for (int x : v) { /* copy of each element */ }
for (int& x : v) { x *= 2; }      // modify in place
for (const int& x : v) { }        // read without copying

std::string s = "rate=100";       // owns its characters; knows its length
s.size();
s == "rate=100";                  // compares contents
s += "!";                         // append
std::size_t pos = s.find('=');    // index of the first '=', or std::string::npos if absent
s.substr(0, pos);                 // "rate"   (start, count) -> a new string
s.substr(pos + 1);                // "100!"   from pos + 1 to the end
s.c_str();                        // const char* for printf and other C APIs
std::to_string(42);               // "42"
```
