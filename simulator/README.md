# 가상 장치

AI 추론 없이 v1.43 상태를 재생하는 Python 도구입니다. 실제 보드 성능이나 실제 5분 정차를 시험하지 않습니다. 첫 사건은 5분 4초 안내 완료 보고를 재생하고 5초마다 heartbeat를 보냅니다.

가장 간단한 실행은 저장소 최상위에서 `python3 tools/handoff.py simulate`입니다. 준비·중지·UI 확인은 [인계 설명서](../docs/frontend-handoff.md)를 봅니다.

| 동작 | 보장/범위 |
|---|---|
| events | MQTT 5, QoS 1, retain=false. ACK 구독 완료 후 발행 |
| 재전송 | SQLite WAL/FULL에 원문·ID를 먼저 저장. ACK가 없으면 5초 후 같은 메시지 재발행 |
| 저장 응답 | 원본 Ack Schema 검사. STORED/DUPLICATE만 삭제, REJECTED는 별도 상태로 보존 |
| 순번 | heartbeat/events가 같은 SQLite 영속 counter 사용. 재시작해도 증가 |
| heartbeat | 5초, QoS 0, retain=false. 저장 확인 ACK 대상 아님 |
| 단절 | SQLite pending은 유지. 재연결 후 ACK 구독과 재전송 |

직접 실행하려면 Python 3.10 이상과 `requirements.txt`를 설치합니다. 기본 주소는 localhost:1883이므로 실제 브로커 주소/포트를 명시하세요. 로컬 인계 Docker 브로커는 호스트에 공개되지 않습니다.

```sh
python3 -m venv .venv
.venv/bin/pip install -r simulator/requirements.txt
.venv/bin/python simulator/device.py --host 127.0.0.1 --port 11883 --state .local-state/separate-sim.sqlite --scenario guided
```

위 직접 실행 예시는 기존 실습 브로커 11883입니다. 해당 환경의 등록·정책·순번과 충돌하지 않는지 먼저 확인하세요. 팀 프론트 인계에는 격리된 `tools/handoff.py`를 권장합니다. 지원 시나리오는 guided/held/exit이며 실물 SDK의 상태 기계·명령·사진 처리는 구현하지 않습니다.

시험: `python -m unittest discover -s simulator -v` (가상환경 의존성 필요).

### 현장 영상 연동 시연

격리된 로컬 인계 환경에서 `infra/handoff/video-board.compose.yaml`을 추가하고 웹 이미지를 다시 빌드한다. 촬영 파일은 빌드 전에 `frontend/src/features/night/assets/field/night-parking.mp4`에 둔다. 영상은 Git에서 제외한다. 같은 장치 ID를 쓰는 기존 guided 시뮬레이터는 이 환경에서 동시에 실행하지 않는다.

현장 관제에서 영상을 재생하면 브라우저가 재생 시각 9·10·38초를 기준으로 가상 보드를 호출한다. 보드는 SQLite에 재전송할 메시지를 기록하고 MQTT로 발행한다. 웹은 저장 ACK 이후 사건 상세 API에서 읽은 상태를 표시한다. 재생 위치를 앞으로 건너뛰면 지난 신호를 순서대로 처리하고, 되감기에서는 중복 발행하지 않는다. 종료 후 처음부터 다시 재생하면 새 사건을 시작한다. 시연 중 서버 오류가 나면 일시정지하며, 재생하면 같은 신호부터 재시도한다.
