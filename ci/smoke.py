"""Drives the real app on an emulator: add a task in the published version, install the new one over it, expect the task to survive."""
import base64, datetime, json, re, subprocess, sys, time

PKG = "com.tasktracker.app"
OLD, NEW = sys.argv[1:3]


def adb(*a):
    return subprocess.run(["adb", *a], capture_output=True, text=True, timeout=180).stdout


def diagnose():
    print("== exits", adb("shell", "dumpsys", "activity", "exit-info", PKG)[:5000])
    print("== crashes", adb("logcat", "-d", "-b", "crash")[-5000:])
    log = adb("logcat", "-d").splitlines()
    print("== app", "\n".join([l for l in log if "tasktracker" in l][-60:]))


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


print(adb("install", OLD))
launch()
tap('text="تاسك جديد"')
tap('resource-id="name"')
adb("shell", "input", "text", "SmokeTask")
time.sleep(1)
tap('text="حفظ التاسك"')
find('text="[^"]*SmokeTask')

adb("shell", "am", "force-stop", PKG)
out = adb("install", "-r", NEW)
print(out)
assert "Success" in out
launch()
find('text="[^"]*SmokeTask')
find('text="[^"]*استلمته النهارده')
print("task survived the update")

# Opening right after an update must hold up every time.
for i in range(5):
    adb("install", "-r", NEW)
    launch()
    tap('text="[^"]*SmokeTask')
    find('text="ابدأ العد"', tries=4)
    print("opened after update", i + 1)
adb("shell", "am", "force-stop", PKG)
launch()

# The timer must keep counting while the app is closed.
tap('text="[^"]*SmokeTask')
tap('text="ابدأ العد"')
find('text="إيقاف العد"')
adb("shell", "am", "force-stop", PKG)
time.sleep(62)
launch()
tap('text="إيقاف العد"')
find('text="[^"]*حساب العداد|text="[^"]*اتضاف')
find('text="[^"]*دقيقة')
print("timer counted while closed")

# Priority: drag the first task below the second with a finger.
tap('text="تاسك جديد"')
tap('resource-id="name"')
adb("shell", "input", "text", "SecondTask")
time.sleep(1)
tap('text="حفظ التاسك"')
tap('text="[^"]*الأولوية')
find("اسحب لتغيير الترتيب")
grips = [list(map(int, m)) for m in re.findall(r'<node[^>]*اسحب لتغيير الترتيب[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', dump())]
assert len(grips) == 2, grips
(x1, y1, x2, y2), low = grips
adb("shell", "input", "swipe", *map(str, ((x1 + x2) // 2, (y1 + y2) // 2, (x1 + x2) // 2, low[3], 1500)))
find('بقى رقم 2')
print("dragged into a new order")

# Photos: one from the gallery, one from the camera.
adb("root")
adb("wait-for-device")
time.sleep(3)
PHOTOS = f"/data/data/{PKG}/files/photos"
photos = lambda: adb("shell", "ls", PHOTOS).split()
adb("shell", "mkdir -p /sdcard/Pictures; screencap -p /sdcard/Pictures/test.png")
adb("shell", "am", "broadcast", "-a", "android.intent.action.MEDIA_SCANNER_SCAN_FILE", "-d", "file:///sdcard/Pictures/test.png")
time.sleep(3)
tap('text="[^"]*SecondTask')
tap('text="تعديل"')


def bottom():
    for _ in range(3):
        adb("shell", "input", "swipe", "540", "1500", "540", "500", "200")
    time.sleep(2)


def until(n):
    for _ in range(15):
        if len(photos()) == n:
            return
        time.sleep(2)
    picture("fail")
    print(dump()[-6000:])
    diagnose()
    sys.exit(f"photos: {photos()}, expected {n}")


bottom()
tap('text="اختار صور"')
time.sleep(4)
picture("picker")
tap('content-desc="Photo taken|text="test.png"')
time.sleep(2)
if re.search('text="(Add|Select)[^"]*"', dump()):
    tap('text="(Add|Select)[^"]*"')
until(1)
bottom()
tap('text="صوّر"')
time.sleep(8)
picture("camera")
for _ in range(4):  # location and first-run questions
    m = re.search('text="(NEXT|Next|DENY|Don’t allow|While using the app|GOT IT|OK)"', dump())
    if not m:
        break
    tap(re.escape(m.group(0)))
adb("shell", "input", "keyevent", "CAMERA")
time.sleep(5)
picture("captured")
tap('content-desc="Done"|resource-id="[^"]*done_button"')
until(2)
time.sleep(2)
bottom()
picture("form")
tap('text="حفظ التاسك"')
time.sleep(2)
assert "مش على الموبايل ده" not in dump()
picture("details")
adb("shell", "am", "force-stop", PKG)
saved = [t for t in json.loads(adb("shell", "cat", f"/data/data/{PKG}/files/tasks.json"))["tasks"] if t["name"] == "SecondTask"][0]
assert sorted(p + ".jpg" for p in saved["photos"]) == sorted(photos()), (saved, photos())
print("photos kept:", len(saved["photos"]))

# Reminders: the day before, then on the day, with the app's process gone.
adb("root")
adb("wait-for-device")
time.sleep(3)
adb("shell", "pm", "grant", PKG, "android.permission.POST_NOTIFICATIONS")
FILE = f"/data/data/{PKG}/files/tasks.json"


def remind(days, expect):
    adb("shell", "am", "force-stop", PKG)
    now = datetime.datetime.strptime(adb("shell", "date", "+%Y-%m-%dT%H:%M:%S").strip(), "%Y-%m-%dT%H:%M:%S")
    at = now + datetime.timedelta(seconds=100)
    db = json.loads(adb("shell", "cat", FILE))
    assert db["tasks"][0]["hours"] > 0.016, db
    db["remind"] = at.strftime("%H:%M")
    db["tasks"][0]["due"] = (at.date() + datetime.timedelta(days=days)).isoformat()
    json.dump(db, open("db.json", "w"))
    adb("push", "db.json", "/data/local/tmp/db.json")
    adb("shell", "cp", "/data/local/tmp/db.json", FILE)
    launch()
    find('text="[^"]*التسليم')
    adb("shell", "input", "keyevent", "HOME")
    time.sleep(2)
    adb("shell", "am", "kill", PKG)
    assert "tasks" in db and expect not in adb("shell", "dumpsys", "notification", "--noredact")
    for _ in range(30):
        time.sleep(5)
        if expect in adb("shell", "dumpsys", "notification", "--noredact"):
            print("reminder shown, days before:", days)
            return
    print(adb("shell", "dumpsys", "alarm")[-3000:])
    diagnose()
    sys.exit("no reminder")


remind(1, "المفروض يخلص بكره: SmokeTask")
remind(0, "المفروض يخلص النهارده: SmokeTask")
