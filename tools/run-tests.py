#!/usr/bin/env python3
"""全自動テストをまとめて実行。失敗・タイムアウトは終了コード1で報告。Python 3.10+ / Node.js。"""
import argparse
import concurrent.futures
import os
import pathlib
import shutil
import subprocess
import sys
import time

root = pathlib.Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--quick", action="store_true", help="ポーカー長時間テストのみ短縮（全42キャラの操作・観戦検証は維持）")
parser.add_argument("--jobs", type=int, default=min(6, os.cpu_count() or 1))
parser.add_argument("--timeout", type=int, default=900, help="各テストの制限秒数")
parser.add_argument("--logs", type=pathlib.Path, default=root / "test-results")
args = parser.parse_args()
node = shutil.which("node")
if not node:
    parser.error("Node.js が必要です。")
if args.jobs < 1 or args.timeout < 1:
    parser.error("--jobs と --timeout は1以上")
args.logs.mkdir(parents=True, exist_ok=True)
files = sorted((root / "tests").glob("*.test.cjs")) + sorted((root / "tests").glob("*.test.py"))
env = os.environ.copy()
env.pop("POKER_SMOKE", None)
if args.quick:
    env["POKER_SMOKE"] = "1"

def run(file):
    start = time.monotonic()
    try:
        r = subprocess.run([node if file.suffix == ".cjs" else sys.executable, str(file)], cwd=root, env=env,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=args.timeout)
        output, status = r.stdout, "PASS" if r.returncode == 0 else f"FAIL({r.returncode})"
    except subprocess.TimeoutExpired as e:
        output, status = (e.stdout or b"") + b"\nTIMEOUT\n", "TIMEOUT"
    (args.logs / (file.name + ".log")).write_bytes(output)
    return file.name, status, time.monotonic() - start

results = []
with concurrent.futures.ThreadPoolExecutor(max_workers=args.jobs) as pool:
    for task in concurrent.futures.as_completed([pool.submit(run, f) for f in files]):
        name, status, secs = task.result()
        results.append((name, status, secs))
        print(f"{status:12} {name} ({secs:.1f}s)", flush=True)
passed = sum(s == "PASS" for _,s,_ in results)
summary = f"{passed}/{len(results)} PASS; mode={'quick' if args.quick else 'full'}"
(args.logs / "summary.txt").write_text(summary+"\n"+"\n".join(f"{s} {n} ({t:.1f}s)" for n,s,t in sorted(results))+"\n", encoding="utf-8")
print(summary)
sys.exit(0 if passed == len(results) else 1)
