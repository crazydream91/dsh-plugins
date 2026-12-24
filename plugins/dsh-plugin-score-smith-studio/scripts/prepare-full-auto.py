"""把旧分轨重扒的全曲原始转写重置为「自动链重算」的输入（只做元数据标注、不手改音符）。

用法：
  C:\\dsh-tools\\score-venv\\Scripts\\python.exe scripts\\prepare-full-auto.py
然后运行：
  score_worker.py build --project D:\\dsh 大肥鱼\\scores\\hoyo-pillow-v2-auto --auto-tab --qa --no-preview
"""
import json
import os
import shutil

SRC = r"D:\dsh 大肥鱼\scores\hoyo-pillow-v2-full\score.json"
DST_DIR = r"D:\dsh 大肥鱼\scores\hoyo-pillow-v2-auto"
DST = os.path.join(DST_DIR, "score.json")
STEMS = r"D:\dsh 大肥鱼\scores\hoyo-pillow\stems"
LABELS = {"vocals": "高音旋律（自动）", "guitar": "古典吉他", "other": "管弦乐队"}

os.makedirs(DST_DIR, exist_ok=True)
with open(SRC, "r", encoding="utf-8") as fh:
    model = json.load(fh)
meta = model.setdefault("meta", {})
meta["stemsDir"] = STEMS
meta["sourceLabel"] = "官方原声 · HOYO-MiX《将世事高枕》（旧分轨重扒，全曲自动链）"
meta["transcriptionNote"] = "全曲自动链：旧分轨重扒 → 1/16 栅格对齐 → 自动 Capo/弦品求解（跨度≤4）→ 自动自检；未人工修谱。"
meta.pop("capo", None)
meta.pop("capoLabel", None)
meta.pop("autoTab", None)
meta.pop("autoTiming", None)
model["title"] = "将世事高枕 The World at Bay Beyond the Pillow（全曲自动链 · 58 小节）"
for track in model.get("tracks") or []:
    tid = track.get("id")
    if tid in LABELS:
        track["label"] = LABELS[tid]
    for n in track.get("notes") or []:
        n.pop("string", None)
        n.pop("fret", None)
with open(DST, "w", encoding="utf-8") as fh:
    json.dump(model, fh, ensure_ascii=False, indent=1)
print(json.dumps({"source": SRC, "out": DST, "tracks": [(t.get("id"), len(t.get("notes") or [])) for t in model["tracks"]]}, ensure_ascii=False))
