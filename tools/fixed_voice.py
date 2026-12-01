#!/usr/bin/env python3
"""별별 탐험대 — 고정 멘트를 자연스러운 AI 음성(edge_tts) mp3로 뽑는다.

지금까지 고정 멘트(유튜브·취침 예고 알림, 부모님 호출 6종, 칭찬·응원, 퀴즈/보상 안내)는
기기 기본 TTS 로 읽혀서 딱딱했다. 앱의 학습 문장 팩(assets/audio, 2,273개)과 같은 목소리
(ko-KR-SunHiNeural)로 문장 전체를 한 파일씩 미리 뽑아 두고, index.html 의 speak() 가
자유 문구가 아닌 고정 멘트일 때 이 파일을 먼저 재생한다.

  · 도래 목소리(tools/dorae_voice.py)와 같은 톤: rate +6%, pitch +8Hz
  · 학습 문장 팩과 같은 후처리: 앞뒤 무음 제거 · 24kHz 모노 · 32kbps
  · 결과: assets/audio/fixed-<이름>.mp3 + assets/audio/fixed.json (문장 → 파일)

    python3 tools/fixed_voice.py            # 없는 파일만 생성
    python3 tools/fixed_voice.py --force    # 전부 다시 생성
"""
import asyncio
import json
import os
import re
import subprocess
import sys

import edge_tts
import imageio_ffmpeg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'audio')
RAW = os.path.join(ROOT, 'assets', 'audio', '.raw')

VOICE = 'ko-KR-SunHiNeural'
RATE = '+6%'
PITCH = '+8Hz'
BITRATE = '32k'
FF = imageio_ffmpeg.get_ffmpeg_exe()
TRIM = ("silenceremove=start_periods=1:start_silence=0.05:start_threshold=-45dB:"
        "stop_periods=-1:stop_silence=0.12:stop_threshold=-45dB,"
        "areverse,silenceremove=start_periods=1:start_silence=0.03:stop_threshold=-45dB,areverse")

# (파일 이름, 읽을 문장) — index.html / parent.html 의 고정 멘트와 같아야 한다
PHRASES = [
    # ── 유튜브 키즈(보상) · 취침 예고 ─────────────────────────────
    ('yt-open',      '학습을 마쳐서 유튜브 키즈가 열렸어요!'),
    ('yt-start',     '유튜브 키즈 이십 분 시작! 시간이 다 되면 알려 줄게.'),
    ('yt-end',       '시간이 다 됐어요. 유튜브 키즈는 이제 그만 하고 다시 놀아 볼까요?'),
    ('yt-5min',      '5분 뒤에 유튜브 키즈 시간이 끝나. 정리 준비하자!'),
    ('ending-soon',  '곧 끝날 시간이야. 정리 준비하자!'),
    ('sleep-5min',   '5분 뒤에 탐험이 끝나. 천천히 마무리하자!'),
    ('sleep-30sec',  '30초 남았어. 이제 마무리하자!'),
    ('lock-unlock',  '보호자 확인으로 잠금을 잠깐 풀었어요. 다음 잠금 시간에는 다시 잠겨요.'),

    # ── 부모님 기본 호출 6종 (parent.html data-phrase) ────────────
    ('call-meal',    '식탁으로 출동할 시간이야!'),
    ('call-brush',   '반짝반짝 양치할 시간이야!'),
    ('call-bed',     '이제 꿈나라로 출발할 시간이야!'),
    ('call-come',    '엄마 아빠에게 와 줄래?'),
    ('call-clean',   '장난감 정리하고 도래랑 산책하자!'),
    ('call-wash',    '따뜻한 물로 씻고 파자!'),

    # ── 칭찬 도장 · 음성 메시지 안내 (보낸 사람별) ────────────────
    ('praise-mom',   '엄마가 칭찬 도장을 쾅 찍었어!'),
    ('praise-dad',   '아빠가 칭찬 도장을 쾅 찍었어!'),
    ('praise-plain', '정말 잘했어! 칭찬 도장 쾅!'),
    ('voice-mom',    '엄마가 음성 메시지를 보냈어. 들어 보자!'),
    ('voice-dad',    '아빠가 음성 메시지를 보냈어. 들어 보자!'),

    # ── 별 · 소원 쿠폰 · 약속 ────────────────────────────────────
    ('wish-full',    '와! 별 지도를 다 채웠어요! 소원 쿠폰 한 장을 받았어요!'),
    ('wish-guide',   '별 지도를 완주해서 소원 쿠폰을 모아 봐요!'),
    ('coupon-issued', '소원 쿠폰이 발급됐어요!'),
    ('need-stars',   '별이 모자라요. 퀴즈로 별을 모아 봐요!'),
    ('promise-done', '약속을 다 지켰어요! 부모님께 알려 드렸어요.'),

    # ── 퀴즈 · 학습 칭찬 ────────────────────────────────────────
    ('quiz-right',   '정답이에요! 최고예요!'),
    ('lesson-star',  '축하합니다! 별 한 개를 얻었어요!'),
    ('lesson-next',  '축하합니다! 별 한 개를 얻었어요! 다음 강이 열렸어요!'),
    ('lesson-done',  '잘했어요! 오늘 별은 다 모았고, 다음 강이 열렸어요. 별은 내일 또 모아요!'),
    ('lesson-again', '다시 해도 정말 잘했어요!'),

    # ── 따라쓰기 · 퍼즐 · 카드 놀이 안내 ─────────────────────────
    ('write-start',  '처음부터 다시 그려 봐요!'),
    ('write-outside', '선 안에 예쁘게 다시 그려 봐요!'),
    ('write-next',   '그 획은 다 그렸어요. 다음 점선을 따라가 봐요!'),
    ('good',         '좋아요!'),
    ('puzzle-guide', '그림 조각을 끌어다 맞춰 봐요!'),
    ('puzzle-hit',   '쏙! 잘했어요!'),
    ('puzzle-miss',  '여기는 아니야. 다시 찾아보자!'),
    ('puzzle-done',  '와! 퍼즐을 다 맞췄어요! 정말 잘했어요!'),
    ('card-guide',   '카드를 두 장 눌러 짝을 맞춰 봐요!'),
    ('card-miss',    '앗, 다시 골라 보자!'),
    ('card-done',    '와! 카드 짝을 다 맞췄어요! 정말 잘했어요!'),
]

# index.html 의 cleanText() 와 같은 규칙 — speak() 는 다듬은 글을 키로 쓴다
EMOJI_RE = re.compile(
    '[\\U0001F000-\\U0001FAFF\\u2190-\\u21FF\\u2300-\\u23FF\\u2500-\\u27BF\\u2B00-\\u2BFF\\uFE0F\\u200D\\u20E3]'
)


def clean_text(t):
    s = EMOJI_RE.sub(' ', str(t or ''))
    s = re.sub(r'[·•→←↔※]', ' ', s)
    s = re.sub(r'[~〜]', ' ', s)
    s = re.sub(r'\s+', ' ', s)
    return s.strip()


def duration(path):
    """ffmpeg 로 mp3 길이(초)를 읽는다 (ffprobe 없이)."""
    r = subprocess.run([FF, '-hide_banner', '-i', path], capture_output=True, text=True)
    m = re.search(r'Duration: (\d+):(\d+):(\d+\.\d+)', r.stderr)
    if not m:
        return 0.0
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


async def make(name, text):
    dst = os.path.join(OUT, 'fixed-%s.mp3' % name)
    raw = os.path.join(RAW, 'fixed-%s.mp3' % name)
    os.makedirs(RAW, exist_ok=True)
    com = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH)
    await com.save(raw)
    r = subprocess.run([FF, '-y', '-hide_banner', '-loglevel', 'error', '-i', raw,
                        '-af', TRIM, '-ar', '24000', '-ac', '1', '-b:a', BITRATE, dst],
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError('ffmpeg: ' + r.stderr[:300])
    os.remove(raw)
    return dst


async def main():
    force = '--force' in sys.argv
    os.makedirs(OUT, exist_ok=True)
    made, kept, failed = 0, 0, []
    for name, text in PHRASES:
        dst = os.path.join(OUT, 'fixed-%s.mp3' % name)
        if not force and os.path.exists(dst) and os.path.getsize(dst) > 500:
            kept += 1
            continue
        try:
            await make(name, text)
            made += 1
        except Exception as e:            # noqa: BLE001 — 실패 문장만 모아 보고
            failed.append((name, text, repr(e)[:160]))

    # 문장 → 파일 (index.html 의 speak() 가 이 표를 먼저 본다)
    mapping, rows = {}, []
    for name, text in PHRASES:
        dst = os.path.join(OUT, 'fixed-%s.mp3' % name)
        if not (os.path.exists(dst) and os.path.getsize(dst) > 500):
            continue
        key = clean_text(text)
        mapping['ko-KR|' + key] = 'fixed-%s.mp3' % name
        rows.append((name, key, os.path.getsize(dst), duration(dst)))

    meta = {
        'voice': VOICE, 'rate': RATE, 'pitch': PITCH,
        'generatedAt': __import__('datetime').datetime.now().astimezone().isoformat(timespec='seconds'),
        'count': len(mapping), 'map': dict(sorted(mapping.items())),
    }
    with open(os.path.join(OUT, 'fixed.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=0)
        f.write('\n')

    total = sum(r[2] for r in rows)
    print('made %d, kept %d, total %d files %.0f KB' % (made, kept, len(rows), total / 1024))
    for name, key, size, dur in rows:
        print('  %-14s %5.2fs %6d B  %s' % (name, dur, size, key))
    if failed:
        print('FAILED', len(failed))
        for name, text, err in failed:
            print('  ', name, text, err)


asyncio.run(main())
