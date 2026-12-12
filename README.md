# 엣지 AI 기반 불법주정차 감지·안내 시스템

**현장에서 차량의 지속 정차를 감지해 노면 표시·음성으로 이동을 안내하고, 관리자가 웹에서 상태와 이력을 확인하도록 만드는 캡스톤 프로젝트입니다.**

출입구·통행로 등 지정 구역의 차량 확인과 반복 안내 업무를 보조하는 것이 목표입니다. 현장 보드가 판단·안내를 맡고, 서버는 장치가 보고한 사건과 상태를 저장해 관리자 화면에 제공합니다. 법적 위반 확정이나 과태료 부과를 수행하는 시스템은 아닙니다.

[시스템 아키텍처](#시스템-아키텍처) · [주요 기능과 구현 상태](#주요-기능과-구현-상태) · [기술 구성](#기술-구성) · [문서](#문서)

## 시연 영상

[![정차를 확인한 관리자 화면. 클릭하면 시연 영상 다운로드](docs/screenshots/demo/stopped.png)](https://github.com/yh4752/illegal-parking-detection/releases/download/portfolio-demo-v7/parking-demo-ko.mp4)

**[시연 영상 다운로드 · 한국어 자막 MP4](https://github.com/yh4752/illegal-parking-detection/releases/download/portfolio-demo-v7/parking-demo-ko.mp4)**

현장 촬영에서 차량의 정차와 음성·노면 안내를 확인하고, AWS에 배포했던 관리자 웹에서 같은 사건이 이탈로 종료되는 과정을 볼 수 있습니다. 웹 시연에서는 촬영 시점에 맞춰 모의 보드가 사건을 전송합니다.

| 차량 이탈 | 저장된 사건 상세 |
| --- | --- |
| [![이탈 신호를 받은 현장 관제 화면](docs/screenshots/demo/departed.png)](docs/screenshots/demo/departed.png) | [![종료된 사건의 상세 화면](docs/screenshots/demo/incident.png)](docs/screenshots/demo/incident.png) |

## 시스템 아키텍처

[![QCS610 엣지 보드의 정차 판단·현장 안내와 MQTT 기반 사건 저장·웹 조회 흐름](docs/diagrams/portfolio-architecture.png)](docs/diagrams/portfolio-architecture.svg)

웹 시연에서는 모의 보드가 정차·이탈 사건을 MQTT로 발행했습니다. Spring Boot는 PostgreSQL에 사건을 저장하고, 관리자 웹은 REST API로 조회하며 SSE로 변경을 받습니다. 그림의 ③에서 실선은 AWS 시연으로 확인한 경로이고, 점선은 실물 보드의 MQTT 연동 설계입니다.

## 주요 기능과 구현 상태

2026-11-26 기준, **가상 장치 → 사건 저장 → 관리자 웹 조회**를 로컬 환경에서 검증했습니다.

| 기능 | 내용 | 현재 상태 |
|---|---|---|
| 현장 감지·안내 | 카메라 기반 정차 판단, 노면 표시·음성 안내 | 실제 보드·AI·출력 통합 검증 예정 |
| 사건 수신·저장 | MQTT 메시지 검증, 중복·역순 처리, DB 저장 후 응답 | 가상 장치로 구현·검증 |
| 관리자 화면 | 로그인·구역별 권한, 구역 상태, 사건 목록·상세, 실시간 갱신 | 실제 API와 연결·검증 |
| 운영·복구 | HTTPS, 지표 수집·조회, 암호화 백업·복원 | 로컬 검증 완료, 실제 클라우드 검증 예정 |

실물 AI의 탐지 성능, 안내에 따른 차량 이동 효과, 관리 업무 부담 감소는 아직 검증하지 않았습니다. 관리 명령·정책 변경·사건 사진은 후속 개발 범위입니다.

<details>
<summary>관리자 화면 — 가상 사건 데이터</summary>

![가상 사건의 구역 상태와 이력을 조회하는 관리자 화면](docs/screenshots/zone-desktop.png)

실제 API에 연결한 화면이며, 실차·실물 AI의 검증 결과를 뜻하지 않습니다.

</details>

## 기술 구성

| 영역 | 기술과 역할 |
|---|---|
| 웹 | React · TypeScript — 관리자 화면, SSE 기반 상태 갱신 |
| 서버 | Kotlin · Spring Boot — 메시지 검증, 인증·권한, 조회 API |
| 통신·저장 | Mosquitto(MQTT) · PostgreSQL — 장치 메시지 중계, 사건·상태 저장 |
| 실행·운영 | Docker Compose · Nginx — 서비스 실행과 HTTPS 연결 |
| 관측·검증 | Prometheus · Grafana · GitHub Actions — 지표 수집·조회, 자동 시험·빌드 |

## 문서

- [상세 아키텍처](docs/architecture.md) · [통신·API 계약](docs/contracts.md) · [최종 그림 원본](docs/diagrams/portfolio-architecture.svg)
- [구현·검증 기록](docs/status.md) · [연속 실행 측정](validation/preflight-4gb-continuous-2026-11-18/README.md) · [백업·복원 통합 시험](validation/external-integration-2026-11-19/README.md)
- [로컬 실행·팀 개발 안내](docs/team-development-guide.md) · [기여 방법](CONTRIBUTING.md)
