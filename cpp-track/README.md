# C++ 트랙

C 개발자가 C++ 전문가 수준에 도달하기 위한 훈련 트랙입니다. 읽는 책이 아니라, 매주 과제를 직접 작성하고 테스트·리뷰·게이트로 진도를 올리는 과정입니다. 사전 읽기는 [`cpp-for-c-developers/`](../cpp-for-c-developers/) 교본을 씁니다.

- `index.html` — 트랙 허브: 목표, 방식, 로드맵과 진도, Claude 연동 안내
- `week01.html` — 1주차: 과제 5개(브라우저 편집기 + 테스트 실행), 과제 뒤 질문, 인출 복습, 제출 내보내기

## 폴더 구조

```
cpp-track/
├── index.html, week01.html   # 빌드 결과물 (GitHub Pages가 서빙)
├── assets/
│   ├── track.css             # C++ 교본의 Field Manual 테마 + 트랙용 추가 스타일
│   ├── track.js              # 편집기, 테스트 실행, 자동 저장, 진도, 내보내기, Claude 튜터
│   ├── runner.js, compiler-worker.js, program-worker.js, vendor/   # C++ 교본과 같은 실행 엔진
├── code/                     # 과제 원본 (페이지와 로컬 make가 함께 쓰는 단일 원본)
│   ├── Makefile, common/check.hpp
│   └── week01/…
└── src/
    ├── index.html, week01.html   # 페이지 템플릿
    ├── track.src.js              # track.js 원본 (하이라이터는 빌드 때 교본에서 가져옴)
    └── build.py
```

## 수정하는 법

과제 코드와 테스트는 `code/`에서, 페이지 본문은 `src/*.html`에서 고친 뒤 빌드합니다.

```sh
python3 src/build.py           # index.html, week01.html, assets/track.js 재생성
python3 src/build.py --check   # + 앵커, 과제 id, 스크립트 문법 검사
```

페이지의 "테스트 실행"은 `check.hpp` + 학습자 파일 + 테스트 파일을 한 번역 단위로 이어 붙여 컴파일합니다(`#line` 지시문으로 파일 이름과 줄 번호를 유지). 단계는 `#define TIER n`으로 전달합니다.

## 로컬에서 과제 하기

```sh
cd code
make ex01            # 1주차 과제 1
make ex02 TIER=1     # 단계를 올려가며 진행. AddressSanitizer + UBSan 켜짐
```

## Claude 연동

과제 페이지의 튜터(힌트, 오류 설명, 코드 리뷰, 답안 피드백)는 브라우저에서 `api.anthropic.com`을 직접 호출합니다.

- API 키는 설정 창에 직접 입력하며 브라우저의 localStorage(또는 "이 탭에서만"이면 sessionStorage)에만 저장됩니다. 저장소에는 키가 없습니다.
- 키 없이도 모든 과제를 할 수 있습니다. 그때는 튜터 버튼이 질문과 코드를 클립보드에 복사합니다.

## 저장되는 데이터

코드, 답안, 진도는 브라우저 localStorage에 `cpt:` 접두사로 저장됩니다.

## 로컬에서 미리 보기

```sh
python3 -m http.server 8000   # 저장소 루트에서, 그다음 http://localhost:8000/cpp-track/
```
