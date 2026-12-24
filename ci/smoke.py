"""Drives the real app on an emulator: add a task in the published version, install the new one over it, expect the task to survive."""
import re, subprocess, sys, time

PKG = "com.tasktracker.app"
OLD, NEW = sys.argv[1:3]


def adb(*a):
    return subprocess.run(["adb", *a], capture_output=True, text=True, timeout=180).stdout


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
    print(adb("logcat", "-d", "-t", "200", "*:E"))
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
find('text="النهارده، ')
print("task survived the update")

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
