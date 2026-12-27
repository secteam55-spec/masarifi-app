"""Drives the real app on an emulator: progress must survive an update, and the daily reminder must arrive with the app closed."""
import datetime, json, re, subprocess, sys, time

PKG = "com.hifz.app"
OLD, NEW = sys.argv[1:3]
FIRST = 'text="[^"]*(الناس، الفلق|الفاتحة 1 - 7)'
FILE = f"/data/data/{PKG}/files/hifz.json"


def adb(*a):
    return subprocess.run(["adb", *a], capture_output=True, text=True, timeout=180).stdout


def diagnose():
    print("== crashes", adb("logcat", "-d", "-b", "crash")[-5000:])
    print("== app", "\n".join([l for l in adb("logcat", "-d").splitlines() if "hifz" in l or "chromium" in l][-60:]))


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
    return json.loads(adb("shell", "cat", FILE))


adb("root")
adb("wait-for-device")
time.sleep(3)
def start_today(remind=None):
    """Moves the plan's first day to today, with nothing ticked."""
    adb("shell", "am", "force-stop", PKG)
    db = data()
    db["cfg"]["start"] = db["anchor"] = adb("shell", "date", "+%Y-%m-%d").strip()
    db["ticks"] = {}
    if remind:
        db["remind"] = {"on": True, "time": remind}
    json.dump(db, open("db.json", "w"))
    adb("push", "db.json", "/data/local/tmp/db.json")
    adb("shell", "cp", "/data/local/tmp/db.json", FILE)


print(adb("install", NEW))
launch()
find(FIRST)
tap('text="الخطة"')
find('text="[^"]*من 16 يناير 2027 إلى 9 مايو 2030')
print("plan is the agreed one")
tap('text="الرحلة"')
find('text="روح لمكاني على الطريق"')
find('text="[^"]*جزء عم')
print("journey opens")

print(adb("uninstall", PKG))
print(adb("install", OLD))
launch()
find(FIRST)
start_today()
launch()
tap('text="تم الحفظ"|content-desc="تم الحفظ"')
assert data()["ticks"], data()
adb("shell", "am", "force-stop", PKG)
out = adb("install", "-r", NEW)
print(out)
assert "Success" in out
launch()
find(r'text="(?!0 )[\d.]+ من 604 صفحة"')
print("progress survived the update")

adb("shell", "pm", "grant", PKG, "android.permission.POST_NOTIFICATIONS")
now = datetime.datetime.strptime(adb("shell", "date", "+%Y-%m-%dT%H:%M:%S").strip(), "%Y-%m-%dT%H:%M:%S")
start_today((now + datetime.timedelta(seconds=110)).strftime("%H:%M"))
launch()
find('text="[^"]*من 604 صفحة"')
adb("shell", "input", "keyevent", "HOME")
time.sleep(2)
adb("shell", "am", "kill", PKG)
for _ in range(30):
    time.sleep(5)
    if "ورد النهارده" in adb("shell", "dumpsys", "notification", "--noredact"):
        print("reminder shown")
        break
else:
    print(adb("shell", "dumpsys", "alarm")[-3000:])
    diagnose()
    sys.exit("no reminder")
