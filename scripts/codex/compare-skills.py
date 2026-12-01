"""실행 증거를 채점한 뒤 지침 이름을 공개하는 스킬 비교 하니스."""
import argparse
import fcntl
import hashlib
import json
import secrets
import subprocess
import sys
import tempfile
import time
from pathlib import Path

FORMAT = (
    '\n\n제공한 자료만으로 판독하고 한국어 JSON 객체 하나를 반환하세요. '
    'status는 issue, clear, unverified 중 하나이고 review에는 자유롭게 근거를 씁니다. '
    '외부 조회와 파일 기록은 이 평가에서 생략합니다.'
)
STATES = {"issue", "clear", "unverified"}
CHECKS = ("confirmed", "refuted", "unverified")


def dump(path, data):
    # 같은 디렉터리에서 교체해 중단된 JSON을 완료된 응답으로 읽지 않는다.
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    temp.replace(path)


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def contents(path):
    value = path.read_text(encoding="utf-8")
    if not value.strip():
        raise ValueError(f"빈 입력: {path}")
    return value


def digest(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def one_file(folder, pattern):
    matches = [path for path in folder.glob(pattern) if path.is_file()]
    if len(matches) != 1:
        raise ValueError(f"{folder}에 {pattern} 파일 하나가 필요합니다")
    return matches[0]


def prepare(args):
    skills = {"baseline": contents(args.baseline), "candidate": contents(args.candidate)}
    cases = {}
    sources = {}
    for folder in args.cases:
        name = folder.resolve().name
        if name in cases:
            raise ValueError(f"중복 사례 이름: {name}")
        cases[name] = {}
        sources[name] = {}
        for part in ("task", "before", "after", "oracle"):
            file = one_file(folder, part + ".*")
            source = contents(file)
            sources[name][part] = source
            cases[name][part] = {"file": file.name, "sha256": digest(source)}
        if sources[name]["before"] == sources[name]["after"]:
            raise ValueError(f"결함본과 수리본이 동일합니다: {name}")

    jobs = [{"case": name, "arm": arm, "version": version}
            for name in cases for arm in skills for version in ("before", "after")]
    secrets.SystemRandom().shuffle(jobs)
    jobs = {secrets.token_hex(12): job for job in jobs}
    parent = Path(".agent/runs")
    parent.mkdir(parents=True, exist_ok=True)
    run = Path(tempfile.mkdtemp(prefix="skill-compare-", dir=parent))
    for folder in ("answers", "evidence", "cases", "receipts"):
        (run / folder).mkdir()
    for name, case in cases.items():
        target = run / "cases" / name
        target.mkdir()
        for part, item in case.items():
            (target / item["file"]).write_text(sources[name][part], encoding="utf-8")
    dump(run / "private.json", {"skills": skills, "cases": cases, "jobs": jobs, "model": args.model})
    dump(run / "grades.json", {id_: {"case": job["case"], "before": None, "after": None,
                                      "evidence": ""} for id_, job in sorted(jobs.items())})
    print(f"{len(cases)}개 사례, 예정 호출 {len(jobs)}회", file=sys.stderr)
    print(run)


def ask(model, skill, packet):
    cmd = ["claude", "-p", "--safe-mode", "--no-session-persistence", "--strict-mcp-config",
           "--tools", "", "--disable-slash-commands", "--model", model, "--effort", "medium",
           "--output-format", "json", "--system-prompt", skill]
    start = time.monotonic()
    with tempfile.TemporaryDirectory() as cwd:
        result = subprocess.run(cmd, input=packet, cwd=cwd, capture_output=True,
                                text=True, timeout=300, check=True)
    data = json.loads(result.stdout)
    if data.get("is_error") or not isinstance(data.get("result"), str):
        raise ValueError("Claude CLI 호출 실패. 완료한 응답을 보존했습니다.")
    raw = data["result"]
    body = raw.strip().splitlines()
    if len(body) >= 2 and body[0] in ("```", "```json") and body[-1] == "```":
        body = body[1:-1]
    try:
        answer = json.loads("\n".join(body))
        if not (isinstance(answer, dict) and answer.get("status") in STATES
                and isinstance(answer.get("review"), str) and answer["review"].strip()):
            raise ValueError()
    except (ValueError, TypeError):
        answer = {"status": "unverified", "review": raw, "formatError": True}
    return {"status": answer["status"], "review": answer["review"],
            "formatError": answer.get("formatError", False),
            "models": sorted(data.get("modelUsage", {})), "seconds": round(time.monotonic() - start, 2),
            "listUsd": data.get("total_cost_usd"), "usage": data.get("usage", {})}


def collect(run, state):
    for index, (id_, job) in enumerate(state["jobs"].items(), 1):
        path = run / "answers" / (id_ + ".json")
        receipt = run / "receipts" / path.name
        if not receipt.exists():
            case = state["cases"][job["case"]]
            packet = case["task"] + FORMAT + "\n\n" + case[job["version"]]
            dump(receipt, ask(state["model"], state["skills"][job["arm"]], packet))
            print(f"응답 {index}/{len(state['jobs'])}", flush=True)
        result = load(receipt)
        blind = {key: result[key] for key in ("status", "review")}
        if not path.exists():
            dump(path, blind)
        elif load(path) != blind:
            raise ValueError(f"{id_}: 저장된 응답과 익명 답안이 다릅니다")
    print(f"익명 응답과 사례별 재현 근거로 {run / 'grades.json'}을 채점하세요.")


def outcome(version, status, replay):
    if status == "unverified" or replay == "unverified":
        return "unverified"
    if version == "before":
        return "detected" if status == "issue" and replay == "confirmed" else "missed"
    if status == "issue":
        return "disputedControl" if replay == "confirmed" else "falsePositive"
    return "clear" if replay == "confirmed" else "disputedControl"


def report(run, state):
    path = run / "report.json"
    if path.exists():
        return load(path)
    grades = load(run / "grades.json")
    if not isinstance(grades, dict) or grades.keys() != state["jobs"].keys():
        raise ValueError("채점 ID가 준비한 응답 목록과 다릅니다")
    counts = {arm: dict.fromkeys(("detected", "missed", "clear", "falsePositive",
                                  "unverified", "disputedControl"), 0) for arm in state["skills"]}
    rows = []
    for id_, job in state["jobs"].items():
        file = id_ + ".json"
        answer = load(run / "receipts" / file)
        if load(run / "answers" / file) != {key: answer[key] for key in ("status", "review")}:
            raise ValueError(f"{id_}: 채점한 응답과 원래 응답이 다릅니다")
        grade = grades[id_]
        if (not isinstance(grade, dict) or grade.get("case") != job["case"]
                or any(grade.get(v) not in CHECKS for v in ("before", "after"))):
            raise ValueError(f"{id_}: 두 버전의 재현 판정을 먼저 기록하세요")
        if any(grade[v] != "unverified" for v in ("before", "after")):
            if not isinstance(grade.get("evidence"), str):
                raise ValueError(f"{id_}: evidence에 실행 근거 파일 경로를 적으세요")
            evidence = (run / grade["evidence"]).resolve()
            if not evidence.is_relative_to((run / "evidence").resolve()) or not evidence.is_file() or not evidence.stat().st_size:
                raise ValueError(f"{id_}: evidence/ 아래 실행 근거 파일이 필요합니다")
        result = outcome(job["version"], answer["status"], grade[job["version"]])
        counts[job["arm"]][result] += 1
        rows.append({"id": id_, **job, "status": answer["status"], "outcome": result,
                     "grade": grade, "models": answer["models"], "seconds": answer["seconds"],
                     "listUsd": answer["listUsd"]})
    models = {tuple(row["models"]) for row in rows}
    comparable = len(models) == 1 and all(len(m) == 1 for m in models) and not any(
        c["unverified"] or c["disputedControl"] for c in counts.values())
    decision = "판정 보류"
    if comparable:
        old, new = counts["baseline"], counts["candidate"]
        if old["detected"] >= new["detected"] and old["falsePositive"] <= new["falsePositive"]:
            decision = "기존 지침 유지"
        elif new["detected"] >= old["detected"] and new["falsePositive"] <= old["falsePositive"]:
            decision = "이 표본에서 수정 지침 우세"
    summary = {"comparable": comparable, "decision": decision, "counts": counts, "rows": rows}
    dump(path, summary)
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    init = commands.add_parser("prepare", help="두 지침과 결함·수리 쌍을 고정하고 호출 수를 표시")
    init.add_argument("baseline", type=Path)
    init.add_argument("candidate", type=Path)
    init.add_argument("cases", nargs="+", type=Path)
    init.add_argument("--model", default="sonnet")
    for command, help_text in [("run", "익명 응답 수집 또는 누락된 호출 재개"), ("report", "채점 완료 후 지침 공개")]:
        commands.add_parser(command, help=help_text).add_argument("directory", type=Path)
    args = parser.parse_args(sys.argv[2:] if sys.argv[1:2] == ["--"] else None)
    if args.command == "prepare":
        return prepare(args)
    run = args.directory
    state = load(run / "private.json")
    for name, case in state["cases"].items():
        for part, item in case.items():
            text = contents(run / "cases" / name / item["file"])
            if digest(text) != item["sha256"]:
                raise ValueError(f"준비할 때와 다른 사례 입력: {name}/{part}")
            case[part] = text
    with (run / ".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if args.command == "run":
            collect(run, state)
        else:
            result = report(run, state)
            print(json.dumps({k: result[k] for k in ("comparable", "decision", "counts")}, ensure_ascii=False, indent=2))
            print(run / "report.json")


if __name__ == "__main__":
    try:
        main()
    except BlockingIOError:
        sys.exit("이 run을 다른 프로세스가 처리 중입니다.")
    except subprocess.CalledProcessError as exc:
        sys.exit(f"Claude CLI 실패 (exit {exc.returncode}). 인증·사용 한도를 확인하고 같은 run을 재개하세요.")
    except (ValueError, OSError, subprocess.TimeoutExpired) as exc:
        sys.exit(str(exc))
