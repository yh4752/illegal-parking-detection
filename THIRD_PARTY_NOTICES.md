# 외부 도구·원본

- Gradle Wrapper 8.12.1: Gradle 프로젝트의 gradlew, gradlew.bat, gradle-wrapper.jar를 그대로 사용했습니다. Apache License 2.0 등 원본 고지는 [Gradle-LICENSE.txt](licenses/Gradle-LICENSE.txt)에 보존합니다. [원본](https://github.com/gradle/gradle/tree/v8.12.1).
- 문서 생성 도구는 npm 잠금 파일의 `@viz-js/viz`와 `marked`를 사용합니다. 설치된 node_modules는 공유 ZIP에 포함하지 않습니다. 각 패키지의 라이선스를 따릅니다.
- C4 모델과 arc42는 구조 표현·문서 구성의 참고 방법입니다. 출처는 architecture.md에 명시했으며, 도표와 본문은 이 프로젝트의 설계에 맞춰 작성했습니다.
- reference/v1.43은 사용자의 기존 설계 자료입니다. 이번 골격 작성 과정에서 원본 내용을 수정하지 않았습니다.

이 파일은 프로젝트 전체에 새로운 공개 라이선스를 부여하지 않습니다.

- Night Parking Alert의 지도는 Leaflet 1.9.4(BSD-2-Clause)를 사용합니다. [라이선스](licenses/Leaflet-LICENSE.txt). 자치구 경계는 원본 시안과 같은 [통계청 2013년 서울 경계 자료](https://github.com/southkorea/southkorea-maps/tree/master/kostat/2013)를 사용합니다. 도로 타일은 [OpenStreetMap 기여자](https://www.openstreetmap.org/copyright)의 자료이며 화면에 출처를 표시합니다.
