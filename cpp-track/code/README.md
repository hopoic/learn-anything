# C++ 트랙 과제 원본

`cpp-track/` 페이지가 보여주는 과제와 테스트의 원본입니다. 로컬 툴체인으로 풀 때는 이 폴더에서 `make`를 씁니다.

```sh
make ex01            # 1주차 과제 1 (C 버전과 C++ 버전을 빌드해 출력 비교)
make ex02 TIER=1     # 단계 1..4
make ex03
make ex04 TIER=1     # 단계 1..3
make ex05 TIER=1     # 단계 1..3
```

C++20을 지원하는 g++ 또는 clang++, C 컴파일러, make가 필요합니다. sanitizer 런타임이 없어 링크가 실패하면 끄고 진행합니다.

```sh
make ex02 TIER=1 CXXFLAGS="-std=c++20 -O1 -g -Wall -Wextra -Wpedantic"
```
