"""Cross-check the archived reviews against both built packages, without rerunning QA."""

import json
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


def main():
    meta = read(GAME / "GAME_META.json")
    key = meta["js_sha256"]
    check(meta["version"] == read(GAME / "package.json")["version"], "package.json")
    build = read(QA / "build_verification.json")
    for target, size in [("dist", "bundle_bytes"), ("dist-crazygames", "crazygames_bundle_bytes")]:
        check_bundle(target, build["targets"][target], meta[size], key)
    for name in ("build_verification", "solver_report", "campaign", "slow_finale", "random_concurrency",
                 "concurrent_checks", "guide_checks", "embed_checks", "extra_checks", "weak_replication",
                 "retries", "retries_desktop", "card_check", "first_win_card", "internal_evidence"):
        record = read(QA / f"{name}.json")
        check(record["jsSha256"] == key and not record.get("errors"), name)
    check(digest(QA / "solver_report.json") == build["solverSha256"] ==
          read(QA / "random_concurrency.json")["solverSha256"], "solver_report.json")
    audit = read(QA / "open_beta_audit.json")
    check(audit["sha256"] == key == digest(GAME / audit["file"]), "open_beta_audit.json")
    check(audit["coverSha256"] == digest(GAME / "cover.jpg"), "cover.jpg")
    for name in ("desktop", "mobile", "climax", "wave"):
        check(audit["recordings"][name]["jsSha256"] == key, name)
    beta = (QA / "OPEN_BETA_REPORT.md").read_text(encoding="utf-8")
    check(key in beta and "OPEN_BETA_CERTIFIED" in beta, "OPEN_BETA_REPORT.md")
    for name in ("open_beta_audit.json", "open_beta_10s_desktop.jpg", "open_beta_10s_mobile.jpg",
                 "first_win_card.json"):
        check(digest(QA / name) in beta, name)
    check(audit["coverSha256"] in beta, "cover.jpg")
    for clip in [*audit["recordings"].values(), read(QA / "first_win_card.json")]:
        check(clip["videoSha256"] in beta, clip["name"])
    internal = (QA / "INTERNAL_PLAYTEST_REPORT.md").read_text(encoding="utf-8")
    check(key in internal and "PLAYTEST_CERTIFIED" in internal, "INTERNAL_PLAYTEST_REPORT.md")
    review = read(QA / "internal_evidence.json")
    evidence = review["evidence"]
    check(evidence["reportSha256"] == digest(QA / "INTERNAL_PLAYTEST_REPORT.md") and
          evidence["solverSha256"] == build["solverSha256"] and
          evidence["checkLogSha256"] == build["checkLogSha256"], "internal_evidence.json")
    scores = [value for row in review["scores"].values() for value in row]
    check(len(scores) == 28 and min(scores) >= 8.5 and review["P0"] == review["P1"] == 0 and
          round(sum(scores) / 28, 2) == meta["playtest_score"], "playtest scores")
    check(meta["verdict"] == "PLAYTEST_CERTIFIED" and
          meta["open_beta_verdict"] == "OPEN_BETA_CERTIFIED", "GAME_META.json")
    print(f"Both packages and review records match v{meta['version']} JS SHA-256 {key}")


if __name__ == "__main__":
    try:
        main()
    except FileNotFoundError as error:
        raise SystemExit(f"Missing release evidence: {error.filename}") from error
