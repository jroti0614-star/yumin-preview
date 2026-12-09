# 별별 탐험대 · 3D PNG 아이콘팩 (90종)

정준영 님이 2026-12-09에 보내 준 3D 클레이 스타일 아이콘 90개입니다.
앱 화면의 아이콘 자리가 이모지·인라인 SVG 로 그려져 있던 것을 이 그림으로 바꿨습니다.

- 그림 원본: 각 폴더의 PNG 300×300 (투명 배경), 총 6.0MB
- 코드에서 부르는 이름: `assets/icons-3d/README.md`의 `이름` 열
- 쓰는 법
  - HTML: `<span data-ico3d="star" aria-hidden="true"></span>` → 화면이 열릴 때 그림이 채워진다
  - JS: `ico3d('star')` → `<img class="ico3d" ...>` 문자열, `ico3dEl('star')` → 이미지 요소
  - 이모지 자동 치환: `index.html`의 `BYEOL_EMOJI_3D` 표에 있는 이모지는 앱 어디서든 같은 그림으로 바뀐다
  - 부모 앱 `parent.html`도 같은 표를 안에 두고 `hydrateIco3d()` 로 이모지를 그림으로 바꾼다
    (표를 고칠 때는 `index.html`·`parent.html` 두 곳을 함께 고친다)
- 크기: `.ico3d` 는 그 자리의 글자 크기(1em)를 따라간다. 타일·탭·차고 단계만 CSS 에서 조금 크게 잡았다.
- **새 그림이 필요하면** 이 폴더에 같은 규칙(`번호_영문이름.png`)으로 넣고 이 문서 표에 한 줄 추가한다.
  팩에 없는 그림이 필요한 자리는 기존 그림을 그대로 두고 정준영 님께 새로 그려 달라고 요청한다.

## 폴더

| 폴더 | 내용 |
| --- | --- |
| `01_launcher_main` | 홈 학습 타일·탭·별·쿠폰·선물 (01~09) |
| `02_home_missions` | 홈·미션·소원 간식 (10~18) |
| `03_nature_weather` | 자연·날씨·시간대 (19~27) |
| `04_animals_space` | 동물·우주 (28~36) |
| `05_transport_devices` | 탈것·기기 (37~45) |
| `06_play_music_time` | 놀이·음악·시간 (46~54) |
| `07_daily_tools` | 생활 도구 (55~63) |
| `08_wish_food_snacks` | 소원·간식 (64~72) |
| `09_wish_toys_outdoor` | 소원·장난감·야외 (73~81) |
| `10_wish_rewards_travel` | 소원·보상·여행 (82~90) |

## 90종 목록

| # | 파일 | 이름(key) | 무엇 | 이모지 | 쓰는 곳 |
| --- | --- | --- | --- | --- | --- |
| 1 | `01_launcher_main/01_pencil_hangul.png` | `hangul` | 연필(한글) | ✏️ | 홈 학습 타일 '한글', 학습 아이콘 |
| 2 | `01_launcher_main/02_numbers_123.png` | `math` | 숫자 123(수학) | 🔢 | 홈 학습 타일 '수학' |
| 3 | `01_launcher_main/03_letters_abc.png` | `english` | ABC(언어·영어) | 🔤 | 홈 학습 타일 '언어' |
| 4 | `01_launcher_main/04_books_library.png` | `books` | 책 더미(도서관) | 📚 📖 | 홈 학습 타일 '도서관', 오늘/이번 주 미션, 도감 제목 |
| 5 | `01_launcher_main/05_clapper_video.png` | `video` | 영상 클래퍼(유튜브 키즈) | 🎬 | 홈 보상 카드, 보상 팝업 |
| 6 | `01_launcher_main/06_police_car.png` | `car` | 경찰차 | 🚓 | 차고 탭·차고 제목, 차고 1단계 '차체' |
| 7 | `01_launcher_main/07_star_gold.png` | `star` | 금별 | ⭐ 🌟 | 별 배지·별 지도·오늘 모은 별·미션 |
| 8 | `01_launcher_main/08_coupon_ticket.png` | `ticket` | 소원 쿠폰(별 티켓) | 🎟️ | 소원 쿠폰 탭·제목, 쿠폰 진행 표시 |
| 9 | `01_launcher_main/09_gift_treasure.png` | `gift` | 선물 상자 | 🎁 | 홈 별 선물 배너, 보물상자 |
| 10 | `02_home_missions/10_home_house.png` | `home` | 집 | 🏠 | 홈 탭 |
| 11 | `02_home_missions/11_lock_parent.png` | `lock` | 자물쇠 | 🔒 | 상단 '보호자' 버튼, 보호자 확인 |
| 12 | `02_home_missions/12_target_mission.png` | `mission` | 과녁 | 🎯 | 오늘의 미션 제목 |
| 13 | `02_home_missions/13_rainbow_weekly.png` | `weekly` | 무지개 | 🌈 | 이번 주 미션 |
| 14 | `02_home_missions/14_paw_pet.png` | `paw` | 발바닥(도래) | 🐾 | 도래 쓰다듬기 미션 |
| 15 | `02_home_missions/15_icecream_snack.png` | `icecream` | 아이스크림 | 🍦 | 소원 '달콤한 간식 타임' |
| 16 | `02_home_missions/16_dice_boardgame.png` | `dice` | 주사위 | 🎲 | 소원 '보드게임·물감 놀이' |
| 17 | `02_home_missions/17_ferris_wheel.png` | `ferris` | 관람차 | 🎡 | 소원 '주말 나들이 대장' |
| 18 | `02_home_missions/18_palette_art.png` | `art` | 물감 팔레트 | 🎨 | '차고 꾸미기' 버튼, 그림 관련 |
| 19 | `03_nature_weather/19_sun_smile.png` | `sun` | 해 | ☀️ | 홈 시계 위젯 아침 |
| 20 | `03_nature_weather/20_cloud_sun.png` | `cloudsun` | 해와 구름 | 🌤️ | 홈 시계 위젯 낮 |
| 21 | `03_nature_weather/21_rain_cloud.png` | `rain` | 비구름 | 🌧️ | 날씨 놀이·학습 그림 |
| 22 | `03_nature_weather/22_snowflake.png` | `snow` | 눈송이 | ❄️ | 날씨 놀이·학습 그림 |
| 23 | `03_nature_weather/23_moon_star.png` | `moon` | 달과 별 | 🌙 | 홈 시계 위젯 저녁·밤, 별 지도 달 |
| 24 | `03_nature_weather/24_lightning.png` | `lightning` | 번개 | ⚡ | 번개 휠, 학습 그림 |
| 25 | `03_nature_weather/25_campfire.png` | `campfire` | 모닥불 | 🔥 | 따뜻한 색 놀이·캠핑 소원 |
| 26 | `03_nature_weather/26_tree_nature.png` | `tree` | 나무 | 🌳 | 학습 그림(나무) |
| 27 | `03_nature_weather/27_flower.png` | `flower` | 꽃 | 🌸 | 학습 그림(꽃) |
| 28 | `04_animals_space/28_puppy.png` | `puppy` | 강아지 | 🐶 | 차고 4단계 '대원', 강아지 그림 |
| 29 | `04_animals_space/29_kitty.png` | `kitty` | 고양이 | 🐱 | 학습 그림(고양이) |
| 30 | `04_animals_space/30_bunny.png` | `bunny` | 토끼 | 🐰 | 학습 그림(토끼) |
| 31 | `04_animals_space/31_teddy_bear.png` | `teddy` | 곰 인형 | 🧸 | 학습 그림(인형) |
| 32 | `04_animals_space/32_baby_dino.png` | `dino` | 아기 공룡 | 🦖 | 공룡 그림 |
| 33 | `04_animals_space/33_butterfly.png` | `butterfly` | 나비 | 🦋 | 학습 그림(나비) |
| 34 | `04_animals_space/34_clownfish.png` | `fish` | 흰동가리 | 🐟 | 학습 그림(물고기) |
| 35 | `04_animals_space/35_rocket_space.png` | `rocket` | 로켓 | 🚀 | 칭호·학습 그림(로켓), 업데이트 버튼 |
| 36 | `04_animals_space/36_robot_toy.png` | `robot` | 로봇 | 🤖 | 로봇 그림 |
| 37 | `05_transport_devices/37_airplane.png` | `airplane` | 비행기 | ✈️ | 탈것 그림 |
| 38 | `05_transport_devices/38_train.png` | `train` | 기차 | 🚂 | 탈것 그림, 추천 앱 |
| 39 | `05_transport_devices/39_sailboat.png` | `boat` | 돛단배 | ⛵ | 탈것 그림 |
| 40 | `05_transport_devices/40_bicycle.png` | `bike` | 자전거 | 🚲 | 탈것 그림 |
| 41 | `05_transport_devices/41_compass.png` | `compass` | 나침반 | 🧭 | 탐험 그림(예비) |
| 42 | `05_transport_devices/42_treasure_map.png` | `map` | 보물 지도 | 🗺️ | 별 지도 탭·별 지도 제목 |
| 43 | `05_transport_devices/43_tablet.png` | `tablet` | 태블릿 | 📱 | 기기 그림(예비) |
| 44 | `05_transport_devices/44_headphones.png` | `headphones` | 헤드폰 | 🎧 | 음악·소리 그림(예비) |
| 45 | `05_transport_devices/45_camera.png` | `camera` | 카메라 | 📷 | 사진 그림(예비) |
| 46 | `06_play_music_time/46_soccer_ball.png` | `soccer` | 축구공 | ⚽ | 운동 그림 |
| 47 | `06_play_music_time/47_basketball.png` | `basketball` | 농구공 | 🏀 | 운동 그림 |
| 48 | `06_play_music_time/48_trophy.png` | `trophy` | 트로피 | 🏆 | 강 완주 표시 |
| 49 | `06_play_music_time/49_gamepad.png` | `gamepad` | 게임 패드 | 🎮 | 게임 그림 |
| 50 | `06_play_music_time/50_music_note.png` | `music` | 음표 | 🎵 🎶 | 음악 그림 |
| 51 | `06_play_music_time/51_microphone.png` | `mic` | 마이크 | 🎤 🎙️ | 따라 말하기·녹음 |
| 52 | `06_play_music_time/52_speaker.png` | `speaker` | 스피커 | 🔊 | 차고 소리 켜기/끄기 |
| 53 | `06_play_music_time/53_bell.png` | `bell` | 종 | 🔔 | 알림 그림 |
| 54 | `06_play_music_time/54_hourglass.png` | `hourglass` | 모래시계 | ⏳ ⌛ | 생활 미션 남은 시간 |
| 55 | `07_daily_tools/55_scissors.png` | `scissors` | 가위 | ✂️ | 학습 그림(가위) |
| 56 | `07_daily_tools/56_broom.png` | `broom` | 빗자루 | 🧹 | 이번 주 생활 미션(정리) |
| 57 | `07_daily_tools/57_first_aid.png` | `firstaid` | 구급 상자 | — | (대응 이모지 없음, 예비) |
| 58 | `07_daily_tools/58_bed_sleep.png` | `bed` | 침대 | 🛏️ | 생활 미션 '이불 정리' |
| 59 | `07_daily_tools/59_bathtub_duck.png` | `bath` | 욕조와 오리 | 🛁 | 씻기 그림(예비) |
| 60 | `07_daily_tools/60_magnifying_glass.png` | `search` | 돋보기 | 🔍 🔎 | 찾기·관찰 |
| 61 | `07_daily_tools/61_gear_settings.png` | `gear` | 톱니바퀴 | ⚙️ | 설정 그림 |
| 62 | `07_daily_tools/62_heart.png` | `heart` | 하트 | ❤️ | 마음 그림 |
| 63 | `07_daily_tools/63_finish_flag.png` | `flag` | 체크 깃발 | 🏁 | 완주 표시(예비) |
| 64 | `08_wish_food_snacks/64_pizza.png` | `pizza` | 피자 | 🍕 | 소원·간식 그림 |
| 65 | `08_wish_food_snacks/65_burger.png` | `burger` | 햄버거 | 🍔 | 소원·간식 그림 |
| 66 | `08_wish_food_snacks/66_cupcake.png` | `cupcake` | 컵케이크 | 🧁 | 소원·간식 그림 |
| 67 | `08_wish_food_snacks/67_donut.png` | `donut` | 도넛 | 🍩 | 소원·간식 그림 |
| 68 | `08_wish_food_snacks/68_strawberry.png` | `strawberry` | 딸기 | 🍓 | 소원·간식 그림 |
| 69 | `08_wish_food_snacks/69_banana.png` | `banana` | 바나나 | 🍌 | 소원·학습 그림 |
| 70 | `08_wish_food_snacks/70_lollipop.png` | `lollipop` | 사탕 | 🍭 | 소원·간식 그림 |
| 71 | `08_wish_food_snacks/71_strawberry_milk.png` | `milk` | 딸기 우유 | 🥛(우유잔) | 소원 아이템(대응 이모지와 모양이 달라 자동 치환은 안 함) |
| 72 | `08_wish_food_snacks/72_popcorn.png` | `popcorn` | 팝콘 | 🍿 | 소원 아이템 |
| 73 | `09_wish_toys_outdoor/73_toy_blocks.png` | `blocks` | 장난감 블록 | 🧱 | 생활 미션 '장난감 정리' |
| 74 | `09_wish_toys_outdoor/74_balloons.png` | `balloons` | 풍선 | 🎈 | 학습·소원 그림 |
| 75 | `09_wish_toys_outdoor/75_paper_airplane.png` | `paperplane` | 종이비행기 | — | (대응 이모지 없음, 예비) |
| 76 | `09_wish_toys_outdoor/76_skateboard.png` | `skateboard` | 스케이트보드 | 🛹 | 탈것 그림 |
| 77 | `09_wish_toys_outdoor/77_camping_tent.png` | `tent` | 텐트 | ⛺ 🏕️ | 캠핑 소원(이불 텐트) |
| 78 | `09_wish_toys_outdoor/78_swim_ring.png` | `swimring` | 튜브 | 🛟 | 물놀이 소원 |
| 79 | `09_wish_toys_outdoor/79_xylophone.png` | `xylophone` | 실로폰 | — | (대응 이모지 없음, 예비) |
| 80 | `09_wish_toys_outdoor/80_puzzle_piece.png` | `puzzle` | 퍼즐 조각 | 🧩 | 그림 퍼즐·추천 앱 |
| 81 | `09_wish_toys_outdoor/81_magic_wand.png` | `wand` | 마술 지팡이 | 🪄 | 소원·보상 그림 |
| 82 | `10_wish_rewards_travel/82_happy_face.png` | `happy` | 웃는 얼굴 | 😊 | 홈 응원 한마디, 감정 그림 |
| 83 | `10_wish_rewards_travel/83_thumbs_up.png` | `thumbsup` | 따봉 | 👍 | 칭찬 표시 |
| 84 | `10_wish_rewards_travel/84_crown.png` | `crown` | 왕관 | 👑 | 칭호(전설의 탐험대장) |
| 85 | `10_wish_rewards_travel/85_gold_medal.png` | `medal` | 금메달 | 🏅 🎖️ | 칭호·부모님 칭찬 도장 |
| 86 | `10_wish_rewards_travel/86_diamond_gem.png` | `gem` | 보석 | 💎 | 보상 그림 |
| 87 | `10_wish_rewards_travel/87_travel_suitcase.png` | `suitcase` | 여행 가방 | 🧳 | 여행 소원 |
| 88 | `10_wish_rewards_travel/88_cinema_glasses.png` | `cinema` | 3D 안경 | 🕶️ | 영화 소원 |
| 89 | `10_wish_rewards_travel/89_binoculars.png` | `binoculars` | 쌍안경 | — | (대응 이모지 없음, 예비) |
| 90 | `10_wish_rewards_travel/90_party_hat.png` | `party` | 파티 모자 | 🎉 | 축하 연출 |

## 이 팩에 없어서 기존 그림(이모지)으로 남긴 자리

새로 그려 주시면 바로 바꿔 끼울 수 있는 자리입니다.

| 자리 | 지금 그림 | 필요한 그림 제안 |
| --- | --- | --- |
| 생활 미션 '양치 대장' | 🪥 칫솔 | 칫솔(치약) |
| 생활 미션 '손 씻기 요정' | 🧼 비누 | 비누 거품 손 |
| 생활 미션 '옷 정리' | 👕 옷 | 개켜 놓은 옷 |
| 차고 2단계 '바퀴' | 🛞 타이어 | 자동차 바퀴 |
| 차고 3단계 '장비' | 🧰 공구함 | 경광등·장비 |
| 차고 5단계 '배경' | 🖼️ 액자 | 마을 배경 |
| 소원 '아빠랑 목마 타기' | 🐎 말 | 목마(아빠 다리) |
| 부모님 소원 '유튜브 30분 더' | 📺 TV | 텔레비전 |
| 부모님 소원 '저녁 메뉴 정하기' | 🍽️ 접시 | 식탁·접시 |
| 부모님 소원 '놀이터 30분 더' | 🛝 미끄럼틀 | 미끄럼틀 |
| 부모님 소원 '경찰차·소방차 구경' | 🚒 소방차 | 소방차 |
| 눈 보호 안내 | 👀 눈 | 눈(눈 보호) |
| 칭호 '반짝 새싹' | 🌱 새싹 | 새싹 |
| 칭호 '용감한 구조대원' | 🦸 영웅 | 망토 영웅 |
| 칭호 '별빛 수호대' / '우주 사령관' | 🛡️ 방패, 🪐 행성 | 방패, 행성 |
| 도감 '황금 도래 피규어' | 🐕 강아지 | 도래(황금) |
| 이번 주 소원 카드 | 🌠 별똥별 | 별똥별 |

※ 학습 화면(유민이 공간)의 낱말 그림은 교육 내용이라 그대로 두었습니다.
   같은 그림이 있는 것(고양이·나비·자전거·기차 등)만 새 아이콘으로 바뀌고,
   사과·코끼리처럼 팩에 없는 그림은 원래 그림을 씁니다.
