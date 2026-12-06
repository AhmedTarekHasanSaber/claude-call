"""Ring the owner about the last power cut now, the way it happens after one: python3 /app/power_test.py"""
import sys, time
sys.path.insert(0, "/app")
import agent as A

try: line = [l for l in open(A.POWER_LOG).read().splitlines() if "->" in l][-1]
except (OSError, IndexError): line = ""
if line:
    a, b = [time.mktime(time.strptime(x.strip(), "%Y-%m-%d %H:%M")) for x in line.split("->")]
else:   # no log yet: the NAS's own boot time, and the end of the boot before it from the system journal
    b = time.time() - float(open("/proc/uptime").read().split()[0])
    out = A.subprocess.run(["ssh", "nas", "journalctl --list-boots --no-pager 2>/dev/null | tail -2 | head -1"],
                           capture_output=True, text=True, timeout=30).stdout
    try: a = time.mktime(time.strptime(" ".join(out.split()[-3:-1]), "%Y-%m-%d %H:%M:%S"))
    except ValueError: print("no record of the last cut:", out.strip() or "(nothing)"); sys.exit(1)
print("last cut:", time.strftime("%H:%M", time.localtime(a)), "->", time.strftime("%H:%M", time.localtime(b)), flush=True)
A.power_flow(a, b)
print("done: both calls sent")
