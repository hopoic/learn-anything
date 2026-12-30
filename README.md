# 무엇이든 배우기 (Learn Anything)

개념부터 고급까지 직접 만져 보며 익히는 인터랙티브 HTML 교본 모음입니다.

## 책 목록

| # | 책 | 폴더 |
|---|----|------|
| 01 | 하네스 엔지니어링 교본 | [`harness-engineering/`](harness-engineering/) |
| 02 | C 개발자를 위한 Python 교본 | [`python-for-c-developers/`](python-for-c-developers/) |
| 03 | C 개발자를 위한 C++ 교본 | [`cpp-for-c-developers/`](cpp-for-c-developers/) |
| 04 | RF·FPGA를 위한 신호처리 교본 | [`signal-processing-for-rf/`](signal-processing-for-rf/) |
| 05 | 엔지니어를 위한 수학 교본 | [`math-for-engineers/`](math-for-engineers/) |
| 06 | Rust 교본 — 기초부터 고급 엔지니어까지 | [`rust-basics-to-advanced/`](rust-basics-to-advanced/) |
| 07 | 자료구조와 알고리즘 교본 | [`data-structures-and-algorithms/`](data-structures-and-algorithms/) |
| 08 | 로봇공학 기초 교본 | [`robotics-fundamentals/`](robotics-fundamentals/) |
| 09 | 리눅스 실시간 시스템 교본 | [`linux-realtime-systems/`](linux-realtime-systems/) |

## 훈련 트랙

읽는 책과 달리, 과제를 직접 작성하고 테스트·리뷰·게이트로 진도를 올리는 과정입니다.

| # | 트랙 | 폴더 |
|---|------|------|
| T1 | C++ 트랙 (1주차 공개) | [`cpp-track/`](cpp-track/) |

GitHub Pages로 배포되며, 루트 `index.html`이 책장(목차) 페이지입니다.

## 새 책 추가하기

1. 영문 소문자와 하이픈으로 된 폴더를 만들고 책 파일을 `index.html`로 넣습니다. 예: `rust-for-c-developers/index.html`
2. 루트 `index.html`의 `<ul class="shelf">` 안에 `<li class="book">` 카드를 하나 복사해 링크, 번호, 제목, 통계를 바꿉니다.
3. 위 표에 한 줄 추가합니다.

대부분의 책은 외부 의존성이 없는 단일 HTML 파일입니다(글꼴만 Google Fonts). C++ 교본은 컴파일러 워커 때문에 `assets/`와 원본 `src/`를 함께 두고, Rust 교본은 실행 엔진 스크립트 때문에 `assets/`와 원본 `src/`를 함께 두며, 신호처리 교본, 수학 교본, 자료구조와 알고리즘 교본, 로봇공학 기초 교본, 리눅스 실시간 시스템 교본은 원본 `src/`와 예제 코드 `code/`를 함께 둡니다. 자세한 내용은 각 폴더의 README를 보세요. 진도와 퀴즈 결과는 브라우저 localStorage에 책마다 따로 저장됩니다.
