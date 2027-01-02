"""Cross-check the archived reviews against both built packages, without rerunning QA."""

import json
from collections import Counter
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile


GAME = Path(__file__).resolve().parents[1]
QA = GAME / "qa_report"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def check(condition, path):
    if not condition:
        raise SystemExit(f"Release evidence mismatch in {path}")


def check_bundle(target, expected, size, key):
    folder = GAME / target
    files = {p.relative_to(folder).as_posix(): p for p in folder.rglob("*") if p.is_file()}
    check({name: digest(p) for name, p in files.items()} == expected["sha256"], target)
    check(sum(p.stat().st_size for p in files.values()) == expected["bytes"] == size, target)
    check([digest(p) for p in files.values() if p.suffix == ".js"] == [key], target)
    archive = GAME / "build" / f"{GAME.name}-{target}.zip"
    if archive.exists():
        with ZipFile(archive) as package:
            check(sorted(package.namelist()) == sorted(files), archive)
            for name in files:
                check(sha256(package.read(name)).hexdigest() == expected["sha256"][name], name)


def verify_levels(solver, campaign, replica):
    levels = solver["levels"]
    check(solver["solved"] == solver["deterministicSolvable"] == len(levels) == 30 and
          solver["deadlocks"] == solver["crashes"] == 0, "solver totals")
    check(solver["weakGames"] == solver["smartGames"] == 15000 and
          solver["trialsPerStrategyPerLevel"] == 500 and solver["zenMoves"] >= 2000, "sample size")
    bands = {"peaked": (.15, .32), "threshold": (.35, .50), "breather": (.52, .62)}
    counts = {"intro": 1, "peaked": 13, "threshold": 10, "breather": 6}
    check(counts == solver["tierCounts"] == dict(Counter(l["waveTier"] for l in levels)), "wave tiers")
    check(len(campaign["levels"]) == 30 and campaign["finalZen"], "browser campaign")
    check(replica["games"] == 58000 and replica["allInBand"] and len(replica["levels"]) == 29,
          "independent weak trials")
    for i, (row, actual) in enumerate(zip(levels, campaign["levels"]), 1):
        budget, opt = row["moveLimit"], row["optScore"]
        one, two, three = [row[f"star{j}"] for j in range(1, 4)]
        check(row["level"] == actual["level"] == i and
              (12 <= budget <= 14 if i == 1 else 16 <= budget <= 24), f"budget L{i}")
        check(0 < one < two < three <= opt and row["score"] == opt == sum(row["pops"]) and
              min(row["pops"]) >= 10, f"scoring L{i}")
        check(opt == max([row["bestBaseline"]] + [b["score"] for b in row["beams"]]) and
              len({b["width"] for b in row["beams"] if b["expanded"]}) >= 3, f"beam search L{i}")
        check(len(row["optRoute"]) == budget and row["optRoute"] == row["solution"] and
              row["hz"] == [m["hz"] for m in row["midCascade"]] == [30, 60, 120] and
              all(m["accepted"] == budget and m["remainingTiles"] == row["remainingTiles"]
                  for m in row["midCascade"]), f"replay L{i}")
        for policy in ("weak", "smart"):
            distribution = row[policy]["distribution"]
            check(sum(distribution) == 500 and all(
                row[f"{policy}Pass{n}Rate"] == sum(distribution[n:]) / 500 for n in (1, 2, 3)),
                f"{policy} distribution L{i}")
        if i == 1:
            check(row["optRoute"][:2] == [[1, 9], [1, 0]] and row["pops"][:5] == [14, 10, 10, 10, 12],
                  "tutorial cascade")
        else:
            lo, hi = bands[row["waveTier"]]
            other = replica["levels"][i-2]
            check(.68 <= one / opt <= .8 and .83 <= two / opt <= .89 and .94 <= three / opt <= .98 and
                  .92 <= row["smartPass1Rate"] <= 1 and lo <= row["weakPass1Rate"] <= hi and
                  other["level"] == i and lo <= other["rate"] <= hi, f"calibration L{i}")
        check(actual["stars"] == 3 and actual["totalStars"] == 3*i and actual["coins"] == 500*i and
              actual["score"] == opt and actual["moves"] == budget and not actual["movesLeft"] and
              actual["queuesRemaining"] == 12 and actual["boardRemaining"] == row["remainingTiles"] and
              not actual["probe"]["error"], f"browser replay L{i}")
    for runs, field in [(solver, "weakPass1Rate"), (replica, "rate")]:
        values = [l[field] for l in runs["levels"] if l["level"] > 1]
        turns = sum((b-a)*(c-b) < 0 and min(abs(b-a), abs(c-b)) >= .07-1e-9
                    for a, b, c in zip(values, values[1:], values[2:]))
        check(turns == runs["waveReversals"] and turns >= 18 and sum(values[:9])/9 <= .45 and
              runs["lv2_30_weak_pass2_avg"] < .12 and runs["lv2_30_weak_pass3_avg"] <= .02, "wave shape")


def verify_play(records):
    bounds = records["boundary_checks"]["views"]
    check(len(bounds) == 2 and all(len(v["gestures"]) == 8 and all(g["ok"] for g in v["gestures"])
          for v in bounds), "iframe bounds")
    last = next(v for v in bounds if v["input"] == "mouse")["endgame"]
    check(last["exitY"] == -225 and last["movesLeft"] == 1 and last["stars"] == 3 and
          last["earnedCoins"] == 500, "last move outside iframe")
    snap = records["snap_checks"]["views"]
    check({v["input"] for v in snap} == {"mouse", "touch"}, "drag devices")
    for view in snap:
        pixels = view["pixels"]
        check(pixels["occupied"]["rimPixels"] == 0 and pixels["edge"]["tetherPixels"] > 0 and
              all(pixels[s]["arcs"] == 12 and pixels[s]["ghostPixels"] > 0 for s in ("bridge", "edge")),
              "drag visibility")
        check(len(view["drops"]) == 4 and any(a["concurrent"] for a in view["drops"]) and
              set(view["cancels"]) == {"occupied", "rack", "outside", "reserved"} and
              min(view["switchTicks"]) > 0, "drag outcomes")
    check(len(records["embed_checks"]["views"]) == 8 and
          len(records["guide_checks"]["views"]) == 4 and records["rapid_restart"]["restarts"] == 25,
          "onboarding and restart")
    check(all(v["victory"]["stars"] == 3 and not v["probe"]["errors"]
              for v in records["concurrent_checks"]["views"]), "live cascades")
    for name in ("retries", "retries_desktop"):
        check(len(records[name]["levels"]) == 29 and records[name]["maxMs"] < 150, name)
    pulses = records["star_feedback"]
    check(pulses["solverSha256"] == records["build_verification"]["solverSha256"] and
          pulses["starPulses"] == pulses["nativeStars"] == 9 and len(pulses["runs"]) == 3 and
          "1 more tile for 1 star!" in pulses["nearMiss"]["copy"], "2x star and win pulses")
    extra = records["extra_checks"]
    check([a["stars"] for a in extra["replay"]] == [0, 1, 2, 3, 3, 1] and
          [a["earnedCoins"] for a in extra["replay"]] == [0, 100, 150, 250, 0, 0] and
          extra["replay"][0]["status"] == "lost" and extra["replay"][0]["retryMs"] < 150,
          "star and coin replay")
    old, new = (extra["migration"][k] for k in ("before", "after"))
    check(old["tutorialVersion"] == 3 and new["tutorialVersion"] == 4 and
          all(new[k] == v for k, v in old.items() if k != "tutorialVersion") and
          not new["coins"] and extra["skippedUpgradeLevel"] == 30, "v1.3 save")
    check(len(extra["rules"]) == 4 and {n["combo"] for n in extra["fresh"]["star"]} == {1, 2, 3},
          "rules and star feedback")
    check(records["random_concurrency"]["passed"] and
          records["random_concurrency"]["campaign"]["games"] == 3000, "concurrency stress")



def check_reviews(meta, build, review, key):
    audit = read(QA / "open_beta_audit.json")
    check(audit["sha256"] == key == digest(GAME / audit["file"]), "open_beta_audit.json")
    check(audit["coverSha256"] == digest(GAME / "cover.jpg"), "cover.jpg")
    beta_file = QA / "OPEN_BETA_REPORT.md"
    beta = beta_file.read_text(encoding="utf-8")
    check(key in beta and "OPEN_BETA_CERTIFIED" in beta and
          meta["open_beta_report_sha256"] == digest(beta_file), beta_file)
    for name in ("open_beta_audit.json", "open_beta_10s_desktop.jpg", "open_beta_10s_mobile.jpg"):
        check(digest(QA / name) in beta and (QA / name).stat().st_size <= 400000, name)
    check(audit["coverSha256"] in beta, "cover.jpg")
    for name in ("desktop", "mobile", "climax", "wave"):
        clip = audit["recordings"][name]
        check(clip["jsSha256"] == key and clip["videoSha256"] in beta and not clip["errors"], name)
        check(clip["overlaps"] > 0 and clip["hoverHaptics"] and clip["hoverSounds"], name)
        if name in ("desktop", "mobile"):
            check(0 < clip["timeToFirstDopamineHitMs"] < 3500 and clip["firstPopCount"] >= 12 and
                  len(clip["eventsPerSecond"]) == len(clip["audioPeakPerSecond"]) == 16 and
                  round(clip["timeToFirstDopamineHitMs"]) == meta["time_to_first_dopamine_hit_ms"][name],
                  name)
        if name == "wave":
            round_clocks = clip["roundClocks"]
            check(round_clocks[0]["fourthPopMs"] < clip["firstFourClearsMs"] and
                  any("fourInOneChainMs" in clock for clock in round_clocks), "cascade clocks")
        if name in ("climax", "wave"):
            check({e["rank"] for e in clip["starUnlocks"]} == {1, 2, 3} and clip["wins"] >= 2, name)
        for game in clip["results"]:
            check(sum(game["pops"]) == game["score"] and game["queuesRemaining"] == 12, name)
    internal_file = QA / "INTERNAL_PLAYTEST_REPORT.md"
    internal = internal_file.read_text(encoding="utf-8")
    check(key in internal and "PLAYTEST_CERTIFIED" in internal, internal_file)
    evidence = review["evidence"]
    check(evidence["reportSha256"] == digest(internal_file) and
          evidence["solverSha256"] == build["solverSha256"] and
          evidence["checkLogSha256"] == build["checkLogSha256"], "internal_evidence.json")
    check(len(review["scores"]) == 4 and all(len(row) == 7 for row in review["scores"].values()),
          "four profiles")
    for values, size, expected, issues in [
        ([score for row in review["scores"].values() for score in row], 28, meta["playtest_score"], review),
        (meta["open_beta_scores"], 6, meta["open_beta_score"], meta["open_beta_issues"])
    ]:
        check(len(values) == size and min(values) >= 8.5 and max(values) <= 10 and
              issues["P0"] == issues["P1"] == 0 and
              abs(sum(values)/size - expected) <= .005001, "review scores")
    check(meta["verdict"] == "PLAYTEST_CERTIFIED" and
          meta["open_beta_verdict"] == "OPEN_BETA_CERTIFIED", "GAME_META.json")


def main():
    meta = read(GAME / "GAME_META.json")
    key = meta["js_sha256"]
    check(meta["version"] == read(GAME / "package.json")["version"] == "1.4.0", "package.json")
    records = {f.stem: read(f) for f in QA.glob("*.json") if f.name != "open_beta_audit.json"}
    rejected = records.pop("round1_findings")
    check(rejected["verdict"] == "PLAYTEST_REJECTED" and rejected["rejectedJsSha256"] != key,
          "superseded build")
    for name, row in records.items():
        check(row["jsSha256"] == key and not row.get("errors"), name)
    build = records["build_verification"]
    for target, size in [("dist", "bundle_bytes"), ("dist-crazygames", "crazygames_bundle_bytes")]:
        check_bundle(target, build["targets"][target], meta[size], key)
        check(f"PASS 6/6 ./{target}" in build["bundleChecks"], target)
    check(build["bundleChecks"].count("RESULT: PASSED (0 errors, 0 warning(s))") == 2 and
          all(x["passed"] for x in build["browserSmoke"]), "build checks")
    check(digest(QA / "solver_report.json") == build["solverSha256"] ==
          records["random_concurrency"]["solverSha256"], "solver_report.json")
    solver = records["solver_report"]
    for name in ("lv2_10_weak_avg", "lv2_30_smart_avg"):
        check(solver[name] == meta[name], name)
    check(solver["waveReversals"] == meta["wave_reversals"], "wave_reversals")
    verify_levels(solver, records["campaign"], records["weak_replication"])
    verify_play(records)
    check([c["title"] for c in records["card_check"]["checks"]] == ["PERFECT!", "PERFECT!"], "cards")
    check_reviews(meta, build, records["internal_evidence"], key)
    print(f"Both packages and review records match v{meta['version']} JS SHA-256 {key}")


if __name__ == "__main__":
    try:
        main()
    except (FileNotFoundError, KeyError) as error:
        raise SystemExit(f"Missing release evidence: {error}") from error
