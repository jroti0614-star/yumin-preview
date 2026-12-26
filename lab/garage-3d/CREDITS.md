# 크레딧 · 라이선스

이 페이지(`lab/garage-3d/`)는 **실험용 lab 페이지**이며, 본 앱(별별 탐험대)과는 분리되어 있습니다.

## 3D 모델 — Kenney · CC0 1.0 (퍼블릭 도메인)

모든 `.glb` 모델은 [Kenney](https://kenney.nl/assets)의 무료 에셋 팩에서 가져왔습니다.
라이선스는 **CC0 1.0 Universal (Public Domain Dedication)** 이라 출처 표기는 의무가 아니지만, 감사의 뜻으로 남깁니다.

다운로드 출처(미러): `https://hidencod.github.io/tge-assets/` (`catalog.json` 기준, 2026-12-27 내려받음)

| Kenney 팩 | 원본 팩 페이지 | 이 페이지에 넣은 파일 |
|---|---|---|
| Car Kit | https://kenney.nl/assets/car-kit | `police.glb`, `firetruck.glb`, `ambulance.glb`, `taxi.glb`, `race.glb`, `suv.glb` |
| City Kit (Suburban) | https://kenney.nl/assets/city-kit-suburban | `building-a.glb`, `building-b.glb`, `building-d.glb`, `building-g.glb`, `building-r.glb` |
| City Kit (Roads) | https://kenney.nl/assets/city-kit-roads | `road-straight.glb`, `road-bend.glb`, `road-crossing.glb`, `light-curved.glb`, `road-sign-stop.glb`, `traffic-light.glb` |
| Nature Kit | https://kenney.nl/assets/nature-kit | `tree-default.glb`, `tree-oak.glb`, `tree-cone.glb`, `tree-fat.glb`, `tree-detailed.glb`, `tree-small.glb`, `plant-bush.glb`, `plant-bushdetailed.glb`, `rock-largea.glb`, `rock-smallb.glb`, `flower-yellowa.glb`, `flower-reda.glb`, `grass-large.glb` |
| Cube Pets | https://kenney.nl/assets/cube-pets | `animal-dog.glb` (공원의 강아지 '도래') |

합계: **31개 파일, 2,328,224 바이트 (약 2.3MB)** — 텍스처가 `.glb` 안에 포함되어 있어 추가 이미지 파일이 필요 없습니다.
`models/` 폴더에서 바로 불러오므로(같은 출처) CORS 없이 빠르게 로드됩니다.

## 라이브러리

- **Three.js r170** (MIT License) — `https://cdn.jsdelivr.net/npm/three@0.170.0/` 의 `three.module.js`, `GLTFLoader`, `RoomEnvironment`, `BufferGeometryUtils`를 ES 모듈 importmap으로 불러옵니다.

## 직접 만든 것

- 도로 배치·공원(잔디·모래길·강아지집)·울타리·별·구름·하늘·반짝이 파티클·사운드(Web Audio 합성)와 모든 조작/카메라/HUD 코드는 이 페이지 안에서 직접 작성했습니다.
- 사용자·아이 사진 등 개인 자료는 전혀 쓰지 않았습니다.
