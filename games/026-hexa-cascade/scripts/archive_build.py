"""Archive the checked bundles and a compact verification record for review."""

import json
from zipfile import ZipFile, ZIP_DEFLATED

from verify_release import GAME, QA, check, read, digest

logs = GAME / "node_modules"
log = logs / "check.log"
lines = [line.replace(str(GAME), ".") for line in log.read_text().splitlines()
         if line.startswith(("=== GameSwarm", "RESULT:", "PASS "))]
check(lines.count("RESULT: PASSED (0 errors, 0 warning(s))") == 2, log)
smoke = read(logs / ".playtest" / "playtest_summary.json")
check(smoke["allPassed"] and len(smoke["results"]) == 2, "browser smoke")
targets = {}
solver = QA / "solver_report.json"
key = read(solver)["jsSha256"]
restart = read(QA / "rapid_restart.json")
check(restart["restarts"] == 25 and restart["jsSha256"] == key, "touch restart")
(GAME / "build").mkdir(exist_ok=True)
for target in ("dist", "dist-crazygames"):
    check(f"PASS 6/6 ./{target}" in lines, "persistence")
    root = GAME / target
    files = {file.relative_to(root).as_posix(): file
             for file in sorted(root.rglob("*")) if file.is_file()}
    check([digest(f) for f in files.values() if f.suffix == ".js"] == [key], target)
    targets[target] = {"bytes": sum(f.stat().st_size for f in files.values()),
                       "sha256": {name: digest(file) for name, file in files.items()}}
    with ZipFile(GAME / "build" / f"{GAME.name}-{target}.zip", "w", ZIP_DEFLATED) as archive:
        for name, file in files.items():
            archive.write(file, name)
    print(target, targets[target]["bytes"], key)

report = {
    "checkLogSha256": digest(log), "solverSha256": digest(solver), "jsSha256": key,
    "targets": targets, "bundleChecks": lines,
    "browserSmoke": [{k: v for k, v in row.items() if k not in ("initialState", "finalState")}
                     for row in smoke["results"]], "touchRestart": restart["restarts"],
}
(QA / "build_verification.json").write_text(json.dumps(report, indent=2) + "\n")
