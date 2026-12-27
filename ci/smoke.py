"""Drives the real app on an emulator: write in the published version, install the new one over it, expect it to survive."""
import base64, datetime, json, re, subprocess, sys, time

PKG = "com.planner2027.app"
OLD, NEW = sys.argv[1:3]


def adb(*a):
    return subprocess.run(["adb", *a], capture_output=True, text=True, timeout=180).stdout


def diagnose():
    print("== exits", adb("shell", "dumpsys", "activity", "exit-info", PKG)[:5000])
    print("== crashes", adb("logcat", "-d", "-b", "crash")[-5000:])
    log = adb("logcat", "-d").splitlines()
    print("== app", "\n".join([l for l in log if "planner2027" in l][-60:]))


def picture(tag):
    """Puts a screenshot in the log, to be looked at later."""
    b = base64.b64encode(subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True).stdout).decode()
    for i in range(0, len(b), 8000):
        print(f"PNG:{tag}:{b[i:i + 8000]}")


def dump():
    adb("shell", "uiautomator", "dump", "/sdcard/d.xml")
    return adb("shell", "cat", "/sdcard/d.xml")


def find(pattern, tries=20):
    xml = ""
    for _ in range(tries):
        xml = dump()
        for n in re.findall(r"<node[^>]*>", xml):
            if re.search(pattern, n):
                x1, y1, x2, y2 = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n).groups())
                return (x1 + x2) // 2, (y1 + y2) // 2
        time.sleep(2)
    print(xml[-6000:])
    diagnose()
    sys.exit(f"not on screen: {pattern}")


def tap(pattern):
    x, y = find(pattern)
    adb("shell", "input", "tap", str(x), str(y))
    time.sleep(1.5)


def launch():
    adb("shell", "am", "start", "-W", "-n", f"{PKG}/.MainActivity")


def data():
    return json.loads(adb("shell", "cat", f"/data/data/{PKG}/files/data.json"))


adb("root")
adb("wait-for-device")
time.sleep(3)
print(adb("install", OLD))
launch()
time.sleep(4)
picture("first")
tap('text="العادات"')
tap('text="ورد القرآن"')
tap('text="اليوم"')
adb("shell", "input", "swipe", "540", "1700", "540", "500", "600")
time.sleep(2)
tap('text="ورد القرآن"')
tap('resource-id="newtask"')
adb("shell", "input", "text", "SmokeTask")
adb("shell", "input", "keyevent", "ENTER")
time.sleep(2)
adb("shell", "input", "keyevent", "BACK")
time.sleep(1)
before = data()
assert len(before["habits"]) == 1 and before["log"] and "SmokeTask" in json.dumps(before["tasks"]), before

adb("shell", "am", "force-stop", PKG)
out = adb("install", "-r", NEW)
print(out)
assert "Success" in out
launch()
find('text="SmokeTask"')
assert data() == before
picture("today")
print("planner survived the update")

for name, tag in (("الأسبوع", "week"), ("الشهر", "month"), ("الأهداف", "goals")):
    tap(f'text="{name}"')
    time.sleep(1)
    picture(tag)
adb("shell", "input", "keyevent", "BACK")
time.sleep(1)
find('text="SmokeTask"')
print("back returns to today")
