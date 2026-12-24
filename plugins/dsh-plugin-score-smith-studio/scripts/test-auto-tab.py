import json, shutil, os, sys, time
sys.path.insert(0, r"D:\dsh 大肥鱼\plugins\dsh-plugin-score-smith\py")
import auto_tab

src = r"D:\dsh 大肥鱼\scores\hoyo-pillow-sample16"
dst = r"D:\dsh 大肥鱼\scores\_auto-tab-test16"
if os.path.isdir(dst):
    shutil.rmtree(dst)
shutil.copytree(src, dst)
p = os.path.join(dst, "score.json")
model = json.load(open(p, encoding="utf-8"))
for t in model["tracks"]:
    for n in t["notes"]:
        n.pop("string", None)
        n.pop("fret", None)
for k in ("capo", "capoLabel", "autoTab"):
    model["meta"].pop(k, None)
json.dump(model, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=2)

t0 = time.time()
info = auto_tab.apply_to_model(model)
print("AUTO", json.dumps({k: info[k] for k in ("capo", "notes", "groups", "assigned", "unassigned", "badGroups", "maxSpan", "maxFingers")}, ensure_ascii=False))
print("TRIALS", json.dumps(info["trials"], ensure_ascii=False))
print("capoLabel", model["meta"].get("capoLabel"))
qa = auto_tab.audit_model(model)
print("QA", qa["status"], "errors", json.dumps(qa["errors"], ensure_ascii=False), "warnings", json.dumps(qa["warnings"], ensure_ascii=False))
print("PLAY", json.dumps(qa["checks"].get("guitarPlayability"), ensure_ascii=False))
# 与 JS 样例原 score 对比弦位
orig = json.load(open(os.path.join(src, "score.json"), encoding="utf-8"))
og = [t for t in orig["tracks"] if t["id"] == "guitar"][0]["notes"]
ng = [t for t in model["tracks"] if t["id"] == "guitar"][0]["notes"]
diff = []
for a, b in zip(og, ng):
    if (a.get("string"), a.get("fret")) != (b.get("string"), b.get("fret")):
        diff.append((a.get("offsetQL"), a.get("pitch"), a.get("string"), a.get("fret"), b.get("string"), b.get("fret")))
print("DIFF", len(diff), diff[:12])
print("elapsed", round(time.time() - t0, 2))
