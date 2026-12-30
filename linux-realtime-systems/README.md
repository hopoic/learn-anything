# 리눅스 실시간 시스템 교본

타이머 레지스터에서 유저 코드 첫 명령어까지, 리눅스 실시간 시스템의 모든 층을 최악 지연의 관점에서 다루는 인터랙티브 교본입니다. arm64(Raspberry Pi 5, Jetson Orin)를 기준으로 하고 amd64를 나란히 비교합니다.

| Part | 장 |
|------|----|
| I · 하드웨어의 시간 | 1 실시간이란 무엇인가 · 2 시계, 타이머, tick · 3 파이프라인과 명령어의 시간 · 4 메모리, 캐시, 레지스터 |
| II · 커널의 시간 | 5 인터럽트 · 6 커널과 유저스페이스의 경계 · 7 스케줄러와 스케줄 가능성 · 8 락과 우선순위 역전 · 9 PREEMPT_RT가 바꾸는 것 |
| III · 내 코드와 시스템의 시간 | 10 RT 애플리케이션 작성법 · 11 CPU 격리와 시스템 튜닝 · 12 측정과 추적 |
| IV · 설계 + 실전 | 13 실시간 시스템 설계 · 14 실전: 미니 RT 제어기 |

배포되는 것은 단일 파일 `index.html`입니다(글꼴만 Google Fonts). 본문은 `src/chNN.html`, 예제는 `code/`에서 고친 뒤 빌드합니다.

```sh
python3 src/verify_exercises.py    # 손풀이와 연습 문제의 숫자 검산
python3 src/build.py               # index.html 재생성 (저장된 실행 결과 사용)
python3 src/build.py --cross       # 예제를 amd64와 arm64로 컴파일만 검사
sudo python3 src/build.py --check drift.c   # 예제를 실행해 결과를 갱신 (본문의 숫자도 함께 고칠 것)
```

실행 결과(`src/outputs.json`)는 amd64 가상 머신(Linux 6.18)에서 잰 값입니다. `code/kmod/`의 드라이버는 Raspberry Pi RT 커널 설정(`bcm2711_rt_defconfig`)으로 컴파일만 확인했습니다. 진도와 측정 노트는 브라우저 localStorage에 `rt:` 접두사로 저장됩니다.
