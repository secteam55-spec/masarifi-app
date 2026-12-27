"""Drives the real app on an emulator: add habits in the published version, install the new one over it, expect them to survive."""
import base64, datetime, json, re, subprocess, sys, time

PKG = "com.werdi.app"
OLD, NEW = sys.argv[1:3]


def adb(*a):
    return subprocess.run(["adb", *a], capture_output=True, text=True, timeout=180).stdout


def diagnose():
    print("== exits", adb("shell", "dumpsys", "activity", "exit-info", PKG)[:5000])
    print("== crashes", adb("logcat", "-d", "-b", "crash")[-5000:])
    log = adb("logcat", "-d").splitlines()
    print("== app", "\n".join([l for l in log if "werdi" in l][-60:]))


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
tap('text="ضيف الصلاة والقرآن والأذكار"')
tap('text="الفجر"')
time.sleep(1)
before = data()
assert len(before["items"]) == 3 and "الفجر" in json.dumps(before["months"], ensure_ascii=False), before

adb("shell", "am", "force-stop", PKG)
out = adb("install", "-r", NEW)
print(out)
assert "Success" in out
launch()
find('text="الصلاة في المسجد"')
assert data() == before
picture("today")
print("habits survived the update")

tap('text="دورات"')
tap('text="ضيف دورة"')
tap('resource-id="name"')
adb("shell", "input", "text", "SmokeCourse")
time.sleep(1)
picture("form")
adb("shell", "input", "keyevent", "ENTER")
time.sleep(2)
find('text="SmokeCourse"')
picture("goals")
adb("shell", "am", "force-stop", PKG)
launch()
tap('text="دورات"')
find('text="SmokeCourse"')
print("course kept")

tap('text="عادات"')
tap('text="إضافة عادة"')
tap('resource-id="kind"')
tap('text="عادة عايز أبطلها"')
tap('resource-id="name"')
adb("shell", "input", "text", "SmokeQuit")
time.sleep(1)
adb("shell", "input", "keyevent", "ENTER")
time.sleep(2)
assert any(i["name"] == "SmokeQuit" and i["kind"] == "quit" for i in data()["items"].values()), data()
for _ in range(3):
    adb("shell", "input", "swipe", "540", "1800", "540", "600", "200")
time.sleep(2)
picture("quit")
tap('text="وقعت فيها النهارده"')
time.sleep(1)
assert "slip" in json.dumps(data()["months"])
print("quit habit logged")
for _ in range(4):  # back up to the add button
    adb("shell", "input", "swipe", "540", "700", "540", "1800", "200")
time.sleep(2)

tap('text="إضافة عادة"')
tap('resource-id="name"')
adb("shell", "input", "text", "SmokeDays")
time.sleep(1)
adb("shell", "input", "keyevent", "BACK")  # hide the keyboard
time.sleep(1)
tap('resource-id="dm1"')
for d in (0, 1, 2, 3, 4):
    tap(f'resource-id="d{d}"')
tap('text="حفظ"')
item = [i for i in data()["items"].values() if i["name"] == "SmokeDays"][0]
assert sorted(item["days"]) == [0, 1, 2, 3, 4], item
print("chosen days logged")
