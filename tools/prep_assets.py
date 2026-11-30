#!/usr/bin/env python3
"""별별 탐험대 차고 — 생성 이미지를 웹용 자산으로 다듬는다.

1) 인물/차량: 흰 배경을 투명하게(keying) → 트림 → 크기 축소 → webp(알파)
2) 배경: 스테이지 비율(1377x790)로 크롭/리사이즈 → webp
"""
import os
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

G = os.path.join(os.path.dirname(__file__), '..', 'assets', 'garage')
STAGE = (1377, 790)


def key_white(src, dst, size_max=1000, pad=2, gray_min=231, chroma_max=12, grow=0):
    im = Image.open(src).convert('RGBA')
    a = np.asarray(im).astype(np.int16)
    rgb = a[:, :, :3]
    mn = rgb.min(axis=2)
    mx = rgb.max(axis=2)
    bgish = (mn >= gray_min) & ((mx - mn) <= chroma_max)
    h, w = bgish.shape
    # 가장자리에서 이어진 흰 영역만 배경으로 본다(캐릭터 안쪽 흰색은 살린다)
    seen = np.zeros_like(bgish, dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if bgish[y, x] and not seen[y, x]:
                seen[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if bgish[y, x] and not seen[y, x]:
                seen[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and bgish[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                q.append((ny, nx))
    alpha = np.where(seen, 0, 255).astype(np.uint8)
    if grow:
        alpha_img = Image.fromarray(alpha).filter(ImageFilter.MinFilter(grow * 2 + 1))
        alpha = np.asarray(alpha_img)
    out = np.dstack([a[:, :, :3].clip(0, 255).astype(np.uint8), alpha])
    im2 = Image.fromarray(out, 'RGBA')
    # 가장자리 부드럽게 + 흰 테두리 제거(색 번짐 보정)
    al = im2.getchannel('A').filter(ImageFilter.GaussianBlur(0.7))
    im2.putalpha(al)
    arr = np.asarray(im2).astype(np.float32)
    af = arr[:, :, 3:4] / 255.0
    edge = (af > 0.02) & (af < 0.98)
    if edge.any():
        rgb2 = arr[:, :, :3]
        rgb2[edge[:, :, 0]] = (rgb2[edge[:, :, 0]] - (1 - af[edge[:, :, 0]]) * 252) / np.maximum(af[edge[:, :, 0]], 0.06)
        arr[:, :, :3] = rgb2.clip(0, 255)
    im3 = Image.fromarray(arr.astype(np.uint8), 'RGBA')
    bbox = im3.getchannel('A').getbbox()
    if bbox:
        im3 = im3.crop(bbox)
    w0, h0 = im3.size
    if max(w0, h0) > size_max:
        k = size_max / max(w0, h0)
        im3 = im3.resize((max(1, round(w0 * k)), max(1, round(h0 * k))), Image.LANCZOS)
    if pad:
        canvas = Image.new('RGBA', (im3.width + pad * 2, im3.height + pad * 2), (0, 0, 0, 0))
        canvas.paste(im3, (pad, pad))
        im3 = canvas
    im3.save(dst, 'WEBP', quality=90, method=6)
    print('key ', os.path.basename(dst), im3.size, os.path.getsize(dst) // 1024, 'KB')


def scene(src, dst, quality=78):
    im = Image.open(src).convert('RGB')
    tw, th = STAGE
    k = max(tw / im.width, th / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    left = (im.width - tw) // 2
    top = im.height - th  # 아래쪽(바닥)을 남긴다
    im = im.crop((left, top, left + tw, top + th))
    im.save(dst, 'WEBP', quality=quality, method=6)
    print('scene', os.path.basename(dst), im.size, os.path.getsize(dst) // 1024, 'KB')


if __name__ == '__main__':
    for name, kw in (
        ('crew-dorae', dict(size_max=900)),
        ('crew-robot', dict(size_max=900)),
        ('crew-block', dict(size_max=900)),
        ('crew-fairy', dict(size_max=900, gray_min=236, chroma_max=9)),
        ('police-special', dict(size_max=1200, gray_min=233, chroma_max=10)),
        ('police-robot', dict(size_max=1200, gray_min=233, chroma_max=10)),
    ):
        src = os.path.join(G, '_raw_%s.png' % name)
        if os.path.exists(src):
            key_white(src, os.path.join(G, name + '.webp'), **kw)
    for name in ('base', 'police', 'road', 'night', 'forest', 'ocean'):
        src = os.path.join(G, '_raw_scene-%s.png' % name)
        if os.path.exists(src):
            scene(src, os.path.join(G, 'scene-%s.webp' % name))
