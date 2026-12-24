"""Regression tests for auto_tab.audit_model (auto QA).

Run with the score venv:
  C:\\dsh-tools\\score-venv\\Scripts\\python.exe scripts\\test_auto_qa.py
All printed output is ASCII; score/QA JSON stays UTF-8.
"""
import copy
import math
import os
import sys
import tempfile

sys.path.insert(0, r"D:\dsh 大肥鱼\plugins\dsh-plugin-score-smith\py")
import auto_tab  # noqa: E402

RESULTS = []


def check(name, ok, extra=""):
    RESULTS.append((name, bool(ok), extra))
    print(("PASS " if ok else "FAIL ") + name + ((" | " + str(extra)) if extra else ""))


def codes(qa, kind):
    return [item.get("code") for item in qa.get(kind, [])]


def base_model():
    # One guitar note in bar 1: pitch 49 = string 5 fret 3 with capo 1.
    return {
        "version": 1,
        "title": "qa-regression",
        "createdAt": "2026-12-23T00:00:00Z",
        "meta": {"tempo": 100, "meter": 4, "keyTonic": "Db", "keyMode": "major", "capo": 1, "sampleBars": 1},
        "chords": {"0": "Db"},
        "tracks": [{
            "id": "guitar", "instrument": "guitar", "label": "Guitar",
            "notes": [{"offsetQL": 0.0, "durationQL": 1.0, "pitch": 49, "velocity": 0.8, "string": 5, "fret": 3}],
        }],
    }


def expect_error(name, mutate, code):
    m = base_model()
    mutate(m)
    qa = auto_tab.audit_model(m)
    check(name, qa["status"] == "fail" and code in codes(qa, "errors"), codes(qa, "errors"))


def expect_warning(name, mutate, code):
    m = base_model()
    mutate(m)
    qa = auto_tab.audit_model(m)
    check(name, qa["status"] == "warn" and code in codes(qa, "warnings"), codes(qa, "warnings"))


def main():
    # 0. clean base model
    qa = auto_tab.audit_model(base_model())
    check("clean base model passes", qa["status"] == "pass", qa["status"])
    bs = qa["checks"]["tracks"]["guitar"]["barStats"]
    check("per-bar rhythm report includes duration distribution",
          len(bs) == 1 and bs[0]["notes"] == 1 and bs[0]["durations"].get("1.0") == 1,
          bs)

    # 1. unassigned string/fret
    def drop_sf(m):
        m["tracks"][0]["notes"][0].pop("string")
        m["tracks"][0]["notes"][0].pop("fret")
    expect_error("unassigned fingertips -> tab_unassigned", drop_sf, "tab_unassigned")

    # 2. pitch / fret mismatch
    def wrong_fret(m):
        m["tracks"][0]["notes"][0]["fret"] = 4
    expect_error("fret inconsistent with pitch -> tab_pitch_mismatch", wrong_fret, "tab_pitch_mismatch")

    # 3. same-string collision inside one onset
    def same_string(m):
        m["tracks"][0]["notes"] = [
            {"offsetQL": 0.0, "durationQL": 1.0, "pitch": 49, "velocity": 0.8, "string": 5, "fret": 3},
            {"offsetQL": 0.0, "durationQL": 1.0, "pitch": 50, "velocity": 0.8, "string": 5, "fret": 4},
        ]
    expect_error("same string twice at one onset -> tab_same_string", same_string, "tab_same_string")

    # 4. left-hand span > 4 frets
    def span(m):
        m["meta"]["capo"] = 0
        m["tracks"][0]["notes"] = [
            {"offsetQL": 0.0, "durationQL": 1.0, "pitch": 44, "velocity": 0.8, "string": 6, "fret": 4},
            {"offsetQL": 0.0, "durationQL": 1.0, "pitch": 73, "velocity": 0.8, "string": 1, "fret": 9},
        ]
    expect_error("span 5 frets -> tab_hand_unplayable", span, "tab_hand_unplayable")

    # 5. negative offset -> error
    def negative(m):
        m["tracks"][0]["notes"][0]["offsetQL"] = -0.25
    expect_error("negative offset -> negative_offset", negative, "negative_offset")

    # 6. declared bar count differs from actual notes
    def bars(m):
        m["meta"]["sampleBars"] = 3
    expect_error("declared bars mismatch -> bar_count_mismatch", bars, "bar_count_mismatch")

    # 7. off grid / short notes / duplicate pitch onset -> warnings
    def off_grid(m):
        m["tracks"][0]["notes"][0]["offsetQL"] = 0.1
    expect_warning("offset 0.1QL -> rhythm_off_grid", off_grid, "rhythm_off_grid")

    def short_note(m):
        m["tracks"][0]["notes"][0]["durationQL"] = 0.125
    expect_warning("duration 0.125QL -> very_short_notes", short_note, "very_short_notes")

    def duplicate(m):
        m["tracks"] = [{
            "id": "vocals", "instrument": "vocals", "label": "Melody",
            "notes": [
                {"offsetQL": 0.0, "durationQL": 0.5, "pitch": 60, "velocity": 0.8},
                {"offsetQL": 0.0, "durationQL": 0.5, "pitch": 60, "velocity": 0.7},
            ],
        }]
    expect_warning("same pitch twice at one onset -> duplicate_pitch_onset", duplicate, "duplicate_pitch_onset")

    def mono_overlap(m):
        m["tracks"] = [{
            "id": "vocals", "instrument": "vocals", "label": "Melody",
            "notes": [
                {"offsetQL": 0.0, "durationQL": 2.0, "pitch": 60, "velocity": 0.8},
                {"offsetQL": 1.0, "durationQL": 0.5, "pitch": 62, "velocity": 0.8},
            ],
        }]
    expect_warning("overlapping melody notes -> monophonic_overlap", mono_overlap, "monophonic_overlap")

    mo = base_model()
    mo["tracks"] = [{
        "id": "vocals", "instrument": "vocals", "label": "Melody",
        "notes": [
            {"offsetQL": 0.0, "durationQL": 2.0, "pitch": 60, "velocity": 0.8},
            {"offsetQL": 1.0, "durationQL": 0.5, "pitch": 62, "velocity": 0.8},
        ],
    }]
    tinfo = auto_tab.normalize_timing(mo)
    check("normalize_timing trims monophonic overlap",
          tinfo.get("overlapTrimmed") == 1 and abs(mo["tracks"][0]["notes"][0]["durationQL"] - 1.0) < 1e-6,
          tinfo)

    # 8. chords incomplete -> warning
    def chords(m):
        m["meta"]["sampleBars"] = 2
        m["tracks"][0]["notes"][0]["offsetQL"] = 4.0
        m["tracks"][0]["notes"][0]["durationQL"] = 0.5
    expect_warning("chords cover fewer bars -> chords_incomplete", chords, "chords_incomplete")

    # 9. stem energy: silence -> info only; real energy -> warning
    try:
        import numpy as np
        import soundfile as sf
    except Exception as exc:  # noqa: BLE001
        check("stem-energy tests skipped (numpy/soundfile missing)", True, exc)
    else:
        with tempfile.TemporaryDirectory(prefix="qa-stem-") as td:
            sr = 22050
            bar_sec = 4 * 60.0 / 100.0  # 2.4s
            total = int(round(bar_sec * 2 * sr))
            t = np.arange(total) / sr
            tone = 0.4 * np.sin(2 * math.pi * 220 * t)
            loud = tone.copy()
            silent = np.zeros(total)

            def stem_model(stem_dir, with_wav):
                if with_wav:
                    sf.write(os.path.join(stem_dir, "vocals.wav"), loud, sr, subtype="PCM_16")
                m = base_model()
                m["meta"]["sampleBars"] = 2
                m["meta"]["stemsDir"] = stem_dir
                m["chords"] = {"0": "Db", "1": "Db"}
                m["tracks"] = [
                    {
                        "id": "vocals", "instrument": "vocals", "label": "Melody",
                        "notes": [{"offsetQL": 0.0, "durationQL": 0.5, "pitch": 60, "velocity": 0.8}],
                    },
                    {
                        "id": "other", "instrument": "strings", "label": "Strings",
                        "notes": [{"offsetQL": 4.5, "durationQL": 0.5, "pitch": 60, "velocity": 0.8}],
                    },
                ]
                return m

            qa_loud = auto_tab.audit_model(stem_model(td, True))
            check("energy in empty bar -> stem_energy_untranscribed",
                  qa_loud["status"] == "warn" and "stem_energy_untranscribed" in codes(qa_loud, "warnings"),
                  codes(qa_loud, "warnings"))
            check("energy info records the strong bar",
                  qa_loud["checks"]["tracks"]["vocals"]["stemEnergy"]["emptyBarsAboveThreshold"] == [2],
                  qa_loud["checks"]["tracks"]["vocals"]["stemEnergy"]["emptyBarsAboveThreshold"])
            vbar = qa_loud["checks"]["tracks"]["vocals"]
            check("empty bars are explicit in per-bar rhythm report",
                  vbar["emptyBars"] == [2] and vbar["barStats"][1]["notes"] == 0 and vbar["barStats"][1]["durations"] == {},
                  vbar["barStats"][1])

            silent_dir = os.path.join(td, "silent")
            os.makedirs(silent_dir)
            sf.write(os.path.join(silent_dir, "vocals.wav"), silent, sr, subtype="PCM_16")
            qa_silent = auto_tab.audit_model(stem_model(silent_dir, False))
            check("silent empty bar -> info only, status pass",
                  qa_silent["status"] == "pass" and "melody_empty_bars" in codes(qa_silent, "info") and not qa_silent["warnings"],
                  codes(qa_silent, "info"))

    # 10. apply_to_model chooses capo and rewrites stored positions
    m = base_model()
    for n in m["tracks"][0]["notes"]:
        n.pop("string")
        n.pop("fret")
    info = auto_tab.apply_to_model(m)
    check("apply_to_model solves a note and writes capo",
          info and info.get("assigned") == 1 and str(m["meta"].get("capo")) in "0123456789"
          and all("string" in n and "fret" in n for n in m["tracks"][0]["notes"]),
          info and {k: info.get(k) for k in ("capo", "assigned", "badGroups")})

    # 11. sample model end-to-end if present (optional)
    sample = r"D:\dsh 大肥鱼\scores\hoyo-pillow-sample16\score.json"
    if os.path.exists(sample):
        import json
        sm = json.load(open(sample, encoding="utf-8"))
        sqa = auto_tab.audit_model(sm)
        sp = sqa["checks"].get("guitarPlayability", {})
        check("sample16 auto QA passes with low-position Capo 4 arrangement (297/304 playable, span<=3, fret<=5, 0 jumps)",
              sqa["status"] == "pass" and sp.get("assigned") == 297 and sp.get("badGroups") == 0
              and sp.get("capo") == 4 and sp.get("maxSpan", 99) <= 3 and sp.get("maxFret", 99) <= 5
              and sp.get("positionJumps") == 0 and sp.get("fretOverLimit") == 0,
              {"status": sqa["status"], "play": sp})

    passed = sum(1 for _, ok, _ in RESULTS if ok)
    print(f"SUMMARY {passed}/{len(RESULTS)} passed")
    return 0 if passed == len(RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
