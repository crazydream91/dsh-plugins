"""Build assets/js/data.js from the real score-smith library (score.json + part files).

This script only reads the existing scores; it never modifies them. The UI prototype
renders from this extracted data so every notation block shown is derived from real
notes, real chords and real file timestamps.
"""
from __future__ import annotations

import json
import math
import re
from datetime import datetime
from pathlib import Path

SCORES = Path(r"D:\dsh 大肥鱼\scores")
OUT = Path(r"D:\next\score-smith-plugin\.build-web\assets\js\data.js")

CATALOG = {
    "vocals": {"id": "vocals", "name": "人声", "fullName": "人声分谱", "notation": "简谱", "kind": "jianpu", "order": 1},
    "piano": {"id": "piano", "name": "钢琴", "fullName": "钢琴分谱", "notation": "五线谱", "kind": "staff", "order": 2},
    "guitar": {"id": "guitar", "name": "吉他", "fullName": "吉他分谱", "notation": "六线谱", "kind": "tab", "order": 3},
    "bass": {"id": "bass", "name": "贝斯", "fullName": "贝斯分谱", "notation": "六线谱", "kind": "tab", "order": 4},
    "drums": {"id": "drums", "name": "鼓", "fullName": "架子鼓分谱", "notation": "打击乐谱", "kind": "drums", "order": 5},
    "other": {"id": "other", "name": "其他", "fullName": "其他乐器分谱", "notation": "五线谱", "kind": "other", "order": 6},
}

SONGS = [
    {
        "dir": "xiaoxingxing",
        "id": "xiaoxingxing",
        "title": "小星星",
        "subtitle": "Twinkle Twinkle Little Star",
        "artist": "传统儿歌 · 佚名",
        "artistShort": "传统儿歌",
        "genre": "儿歌",
        "cover": "star",
        "status": "ready",
        "statusLabel": "已校对",
        "scoreMode": "manual",
        "scoreLabel": "手工编写",
        "extraParts": [],
        "barsPerBlock": {"vocals": 4, "piano": 4},
        "defaultPart": "vocals",
        "blockTitles": {
            "vocals": {1: "A 段 · 一闪一闪", 2: "B 段 · 挂在天上", 3: "A′ 段 · 再唱一遍"},
            "piano": {1: "A 段 · 主题呈示", 2: "B 段 · 挂在天上", 3: "A′ 段 · 主题再现"},
        },
        "chords": ["C", "F", "F", "G", "C", "F", "C", "G", "C", "F", "F", "G"],
    },
    {
        "dir": "shengxia-fix5",
        "id": "shengxia",
        "title": "剩下的盛夏",
        "subtitle": "The Rest of Summer",
        "artist": "TFBOYS · 嘻游记",
        "artistShort": "TFBOYS · 嘻游记",
        "genre": "流行",
        "cover": "summer",
        "status": "draft",
        "statusLabel": "第一遍谱",
        "scoreMode": "auto",
        "scoreLabel": "自动扒谱",
        "extraParts": [],
        "barsPerBlock": {"vocals": 4},
        "defaultPart": "vocals",
        "blockTitles": {},
        "chords": None,
    },
    {
        # 16 小节吉他可弹样例：旧分轨重扒 + Capo 1 + 左手跨度 ≤4 指法求解。
        # 独立 id：避免旧版首遍谱（hoyo-pillow-pass1）保存在 localStorage 里的草稿/结构操作套到新样例上。
        "dir": "hoyo-pillow-sample16",
        "id": "hoyo-pillow-sample16",
        "title": "将世事高枕 · 可弹样例",
        "subtitle": "The World at Bay Beyond the Pillow · 前 16 小节",
        "artist": "HOYO-MiX",
        "artistShort": "HOYO-MiX",
        "genre": "国风",
        "cover": "moon",
        "status": "draft",
        "statusLabel": "可弹样例",
        "scoreMode": "auto",
        "scoreLabel": "旧分轨重扒 · 指法求解",
        "extraParts": [],
        "barsPerBlock": {"vocals": 4, "guitar": 2},
        "defaultPart": "guitar",
        "blockTitles": {},
        "chords": None,
        "partNames": {"vocals": "高音旋律", "guitar": "古典吉他"},
    },
]

LYRICS_XIAOXINGXING = (
    "一闪一闪亮晶晶"
    "满天都是小星星"
    "挂在天上放光明"
    "好像许多小眼睛"
    "一闪一闪亮晶晶"
    "满天都是小星星"
)

PART_FILES = {
    "vocals": ["01-vocals/jianpu.png"],
    "piano": ["02-piano/part.png"],
    "guitar": ["03-guitar/tab.png"],
    "drums": ["02-drums/part.png"],
    "other": ["05-other/part.png"],
}

KEY_LABEL = {"C": "C 大调", "Db": "D♭ 大调", "D": "D 大调", "Eb": "E♭ 大调", "E": "E 大调", "F": "F 大调",
             "F#": "F♯ 大调", "G": "G 大调", "Ab": "A♭ 大调", "A": "A 大调", "Bb": "B♭ 大调", "B": "B 大调"}
KEY_FLAT = {"Db": "Db", "Ab": "Ab", "Eb": "Eb", "Bb": "Bb", "Gb": "Gb"}


def mtime(path: Path) -> float | None:
    try:
        return path.stat().st_mtime
    except OSError:
        return None


def fmt_dt(ts: float | None) -> str | None:
    if ts is None:
        return None
    return datetime.fromtimestamp(ts).strftime("%Y-%m-%d %H:%M")


def fmt_day(ts: float | None) -> str | None:
    if ts is None:
        return None
    d = datetime.fromtimestamp(ts)
    return f"{d.month}月{d.day}日"


def human_duration(sec: float | None) -> str | None:
    if sec is None:
        return None
    sec = int(sec)
    return f"{sec // 60}:{sec % 60:02d}"


def clean_notes(notes: list[dict], with_lyrics: bool = False) -> list[dict]:
    out = []
    for i, n in enumerate(notes):
        item = {
            "o": round(float(n.get("offsetQL", 0.0)), 5),
            "d": round(float(n.get("durationQL", 1.0)), 5),
            "p": int(n["pitch"]) if n.get("pitch") is not None else 0,
            "v": round(float(n.get("velocity", 0.8)), 3),
        }
        if n.get("drum"):
            item["drum"] = n["drum"]
        # 吉他指法：string=1..6（1=高音 E），fret 为变调夹后的指法品。渲染器按音高校验，
        # 一旦用户改音高时旧指法失效，前端 TabFingering 会整组重新求解。
        if n.get("string") is not None and n.get("fret") is not None:
            item["s"] = int(n["string"])
            item["f"] = int(n["fret"])
        if with_lyrics and i < len(LYRICS_XIAOXINGXING):
            item["lyric"] = LYRICS_XIAOXINGXING[i]
        out.append(item)
    return out


def build_song(spec: dict) -> dict:
    proj = SCORES / spec["dir"]
    score_path = proj / "score.json"
    raw = json.loads(score_path.read_text(encoding="utf-8"))
    meta = raw.get("meta", {})
    meter = int(meta.get("meter", 4)) or 4
    tempo = float(meta.get("tempo", 100.0)) or 100.0
    key_tonic = meta.get("keyTonic", "C")
    key_mode = meta.get("keyMode", "major")
    capo = int(meta.get("capo") or 0)
    if capo < 0 or capo > 9:
        capo = 0
    qa_path = proj / "qa.json"
    qa = {}
    if qa_path.exists():
        try:
            q = json.loads(qa_path.read_text(encoding="utf-8"))
            qa = {
                "status": str(q.get("status") or ""),
                "errors": len(q.get("errors") or []),
                "warnings": len(q.get("warnings") or []),
                "info": len(q.get("info") or []),
            }
        except Exception:
            qa = {}

    tracks = {t.get("id"): t for t in raw.get("tracks", [])}
    track_order = [t.get("id") for t in raw.get("tracks", [])]

    parts = []
    for tid in track_order:
        track = tracks[tid]
        if tid not in CATALOG:
            continue
        info = dict(CATALOG[tid])
        if spec.get("partNames", {}).get(tid): info["name"] = spec["partNames"][tid]; info["fullName"] = spec["partNames"][tid]
        if tid == "other" and spec.get("otherAsPart"): info.update({"name": "管弦乐队", "fullName": "管弦乐队分谱", "notation": "五线谱", "kind": "staff"})
        if tid == "vocals" and spec.get("partNames", {}).get("vocals"): info.update({"name": "高音旋律", "fullName": "高音旋律分谱", "notation": "简谱", "kind": "jianpu"})
        notes = clean_notes(track.get("notes", []), with_lyrics=(spec["id"] == "xiaoxingxing" and tid == "vocals"))
        info["noteCount"] = len(notes)
        info["hasLyrics"] = any("lyric" in n for n in notes)
        info["lyricCount"] = sum(1 for n in notes if "lyric" in n)

        # "other" is an identified but unnamed instrument: expose it as a pending part
        # instead of pretending to engrave a staff for an unknown instrument.
        if spec["scoreMode"] == "auto" and tid == "other" and not spec.get("otherAsPart"):
            max_end = max((n["o"] + n["d"] for n in notes), default=0.0)
            info.update({
                "kind": "other", "notation": "待定", "status": "pending", "statusLabel": "待确认音色", "seal": "待定",
                "barCount": int(math.ceil(max_end / meter)), "blocks": [], "blockCount": 0,
                "pendingReason": "识别到了音符，但还没确认是哪种乐器；确认音色后才能选谱式、定弦并生成分谱块。",
            })
            parts.append(info)
            continue

        max_end = max((n["o"] + n["d"] for n in notes), default=0.0)
        bar_count = max(1, int(math.ceil(max_end / meter)))
        bpb = int(spec["barsPerBlock"].get(tid, 4))

        if spec["scoreMode"] == "manual":
            status, status_label, seal = "ready", "已校订", "已校"
        else:
            status, status_label, seal = "draft", "初稿", "初稿"

        blocks = []
        idx = 0
        for start in range(1, bar_count + 1, bpb):
            end = min(bar_count, start + bpb - 1)
            ql0, ql1 = (start - 1) * meter, end * meter
            bnotes = [n for n in notes if ql0 <= n["o"] < ql1]
            idx += 1
            lyric_count = sum(1 for n in bnotes if "lyric" in n)
            if bnotes:
                if lyric_count:
                    meta_label = f"第 {start}–{end} 小节 · 歌词 {lyric_count} 字"
                else:
                    meta_label = f"第 {start}–{end} 小节 · {len(bnotes)} 个音符"
            else:
                meta_label = f"第 {start}–{end} 小节 · 尚未识别到音符"
            blocks.append({
                "n": idx, "startBar": start, "endBar": end, "startQL": ql0, "endQL": ql1,
                "notes": bnotes, "noteCount": len(bnotes), "lyricCount": lyric_count,
                "status": ("empty" if not bnotes else status),
                "title": spec.get("blockTitles", {}).get(tid, {}).get(idx, ""),
                "meta": meta_label,
            })

        default_block = next((i for i, b in enumerate(blocks) if b["noteCount"] > 0), 0)
        part_duration = human_duration(bar_count * meter * 60.0 / tempo)

        info.update({
            "status": status, "statusLabel": status_label, "seal": seal,
            "barCount": bar_count, "blocks": blocks, "blockCount": len(blocks),
            "defaultBlock": default_block, "barsPerBlock": bpb,
            "durationLabel": part_duration,
        })
        parts.append(info)

    parts.sort(key=lambda p: CATALOG[p["id"]]["order"])

    # Chords: real detected chords for auto songs, curated basic harmony for Little Star.
    # score.json stores chord maps by 0-based measure index; every renderer looks up
    # by 1-based bar number, so shift the keys while extracting. Root accidentals are
    # printed as real music symbols (G♭7, B♭m7, D♭sus2).
    def pretty_chord(name: str) -> str:
        value = str(name).strip()
        value = re.sub(r"(?<=[A-G])b", "♭", value)
        value = re.sub(r"(?<=[A-G])#", "♯", value)
        return value

    chords = {}
    if spec.get("chords"):
        chords = {str(i + 1): pretty_chord(c) for i, c in enumerate(spec["chords"])}
    else:
        raw_chords = raw.get("chords") or {}
        if isinstance(raw_chords, dict):
            chords = {str(int(k) + 1): pretty_chord(v) for k, v in raw_chords.items() if str(k).isdigit()}
        else:
            chords = {}

    # Song-level bar count: maximum part endpoint.
    all_ends = []
    for t in raw.get("tracks", []):
        ns = t.get("notes", [])
        if ns:
            all_ends.append(max(n["offsetQL"] + n["durationQL"] for n in ns))
    song_bars = max(1, int(math.ceil(max(all_ends or [meter]) / meter)))
    duration_sec = meta.get("durationSec")
    if duration_sec is None:
        duration_sec = song_bars * meter * 60.0 / tempo
    duration_sec = float(duration_sec)

    score_ts = mtime(score_path)
    part_timestamps = {}
    latest_part_ts = None
    for tid, rels in PART_FILES.items():
        for rel in rels:
            ts = mtime(proj / "parts" / rel)
            if ts is not None:
                part_timestamps[tid] = ts
                latest_part_ts = ts if latest_part_ts is None else max(latest_part_ts, ts)
    updated_ts = max([t for t in [score_ts, latest_part_ts] if t is not None], default=None)

    history = []
    history.append({"when": fmt_dt(score_ts), "what": "更新曲谱数据", "detail": "score.json"})
    for tid, ts in part_timestamps.items():
        name = CATALOG[tid]["fullName"]
        history.append({"when": fmt_dt(ts), "what": f"更新{name}", "detail": f"parts/{PART_FILES[tid][0]}"})
    if not part_timestamps and spec["scoreMode"] == "auto":
        history.append({"when": fmt_dt(score_ts), "what": "保存人声识谱草稿", "detail": "尚未生成分谱文件"})
    history.sort(key=lambda h: h["when"] or "", reverse=True)

    has_part_files = bool(part_timestamps)
    source_desc = "手工编写 · 传统儿歌" if spec["scoreMode"] == "manual" else "自动识谱 · 分轨与音高识别"

    provenance = [
        {"label": "分谱来源", "value": "手工编写 · 已校对" if spec["scoreMode"] == "manual" else "自动识谱 · 草稿级"},
        {"label": "曲谱数据", "value": "score.json"},
    ]
    if any(p["id"] == "vocals" for p in parts):
        vocal = next(p for p in parts if p["id"] == "vocals")
        provenance.append({"label": "歌词", "value": f"{vocal['lyricCount']} 字 · 已对齐" if vocal.get("hasLyrics") else "暂无歌词"})
    provenance.append({"label": "调式节拍", "value": f"{KEY_LABEL.get(key_tonic, key_tonic)} · {meter}/4 · ♩={int(round(tempo))}"})
    if capo:
        provenance.append({"label": "变调夹", "value": meta.get("capoLabel") or f"Capo {capo}（品位相对变调夹）"})
    if qa:
        qa_label = {"pass": "通过", "warn": "有警告", "fail": "未通过"}.get(qa.get("status"), qa.get("status", "—"))
        qa_detail = f"{qa_label} · {qa.get('errors', 0)} 错误 / {qa.get('warnings', 0)} 警告"
        if qa.get("info"):
            qa_detail += f" / {qa['info']} 提示"
        provenance.append({"label": "自动自检", "value": qa_detail})
    if meta.get("transcriptionNote"):
        provenance.append({"label": "版本说明", "value": str(meta["transcriptionNote"])})

    song = {
        "id": spec["id"],
        "dir": spec["dir"],
        "title": spec["title"],
        "subtitle": spec["subtitle"],
        "artist": spec["artist"],
        "artistShort": spec["artistShort"],
        "genre": spec["genre"],
        "cover": spec["cover"],
        "status": spec["status"],
        "statusLabel": spec["statusLabel"],
        "keyTonic": key_tonic,
        "keyLabel": KEY_LABEL.get(key_tonic, key_tonic),
        "keyMode": key_mode,
        "meter": meter,
        "meterLabel": f"{meter}/4",
        "tempo": tempo,
        "tempoLabel": f"♩ = {int(round(tempo))}",
        "totalBars": song_bars,
        "durationSec": round(duration_sec, 3),
        "durationLabel": human_duration(duration_sec),
        "scoreMode": spec["scoreMode"],
        "scoreLabel": spec["scoreLabel"],
        "sourceDesc": source_desc,
        "updatedAt": fmt_dt(updated_ts),
        "updatedDay": fmt_day(updated_ts),
        "partCount": len(parts),
        "parts": parts,
        "chords": chords,
        "provenance": provenance,
        "history": history[:5],
        "hasPartFiles": has_part_files,
        "defaultPart": spec["defaultPart"],
        "capo": capo,
        "capoLabel": (meta.get("capoLabel") or (f"Capo {capo}（品位相对变调夹）" if capo else "")),
        "transcriptionNote": str(meta.get("transcriptionNote") or ""),
        "qa": qa,
        "dataFile": f"scores/{spec['dir']}/score.json",
    }
    return song


def main() -> None:
    songs = [build_song(spec) for spec in SONGS if spec["id"] == "hoyo-pillow-sample16"]
    payload = {
        "generatedAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "catalog": [CATALOG[k] for k in ("vocals", "piano", "guitar", "bass", "drums", "other")],
        "songs": songs,
        "notes": "制谱师 · 调试台内嵌数据（前 16 小节可弹吉他样例）；由插件 scripts/build-firstpass-data.py 生成。",
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    text = "/* generated by tools/build_data.py — do not edit by hand */\nwindow.SCORE_DATA = "
    text += json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n"
    OUT.write_text(text, encoding="utf-8")
    print(f"wrote {OUT} ({OUT.stat().st_size:,} bytes)")
    for s in songs:
        print(f"  {s['title']}: {s['totalBars']} bars, {s['durationLabel']}, parts=" + ", ".join(
            f"{p['name']}({p['notation']},{p.get('blockCount', 0)} blocks,{p['noteCount']} notes,{p['status']})" for p in s["parts"]))
    print("  updated:", [(s["title"], s["updatedAt"], s["history"]) for s in songs])


if __name__ == "__main__":
    main()


