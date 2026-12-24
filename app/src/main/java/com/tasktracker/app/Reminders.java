package com.tasktracker.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;

/**
 * Due-date reminders: the day before and on the day, both at the time set in the app.
 * One alarm is kept for the next reminder. If it is missed (phone off), the reminder is
 * shown the next time this runs that same day.
 */
final class Reminders {
    static final String ALARM = "com.tasktracker.app.REMIND", TEST = "com.tasktracker.app.TEST";
    private static final String CHANNEL = "due";

    private Reminders() {
    }

    /** Shows whatever came due since the last run, then sets the next alarm. */
    static synchronized void run(Context c) {
        SharedPreferences p = c.getSharedPreferences("reminders", Context.MODE_PRIVATE);
        long now = System.currentTimeMillis(), last = Math.min(p.getLong("last", now), now);
        JSONObject db = db(c);
        LocalDate today = LocalDate.now();
        long moment = at(today, time(db));
        if (moment > last && moment <= now) {
            for (JSONObject t : open(db)) {
                LocalDate due = date(t);
                if (today.equals(due)) post(c, t, "المفروض يخلص النهارده: ");
                else if (today.plusDays(1).equals(due)) post(c, t, "المفروض يخلص بكره: ");
            }
        }
        p.edit().putLong("last", now).commit();
        schedule(c);
    }

    static synchronized void schedule(Context c) {
        JSONObject db = db(c);
        LocalTime time = time(db);
        long now = System.currentTimeMillis(), next = Long.MAX_VALUE;
        for (JSONObject t : open(db)) {
            LocalDate due = date(t);
            for (LocalDate d : new LocalDate[]{due.minusDays(1), due}) {
                long m = at(d, time);
                if (m > now) next = Math.min(next, m);
            }
        }
        if (next == Long.MAX_VALUE) c.getSystemService(AlarmManager.class).cancel(pending(c, ALARM));
        else alarm(c, next, ALARM);
    }

    static void test(Context c) {
        alarm(c, System.currentTimeMillis() + 60_000, TEST);
    }

    static void postTest(Context c) {
        show(c, 1, null, "التذكير شغّال", "إشعارات معاد التسليم هتوصلك بالشكل ده");
    }

    private static void alarm(Context c, long when, String action) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms())
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pending(c, action));
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pending(c, action));
    }

    private static PendingIntent pending(Context c, String action) {
        return PendingIntent.getBroadcast(c, 0, new Intent(c, ReminderReceiver.class).setAction(action),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static void post(Context c, JSONObject t, String lead) {
        String from = t.optString("from"), text = t.optString("station");
        if (!from.isEmpty()) text += (text.isEmpty() ? "" : "\n") + "من " + from;
        String id = t.optString("id");
        show(c, id.hashCode(), id, lead + t.optString("name"), text);
    }

    private static void show(Context c, int id, String task, String title, String text) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "معاد التسليم", NotificationManager.IMPORTANCE_HIGH));
        Intent open = new Intent(c, MainActivity.class).putExtra("task", task)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        nm.notify(id, new Notification.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.notif)
                .setColor(c.getColor(R.color.icon_bg))
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().setBigContentTitle(title).bigText(text))
                .setCategory(Notification.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(c, id, open,
                        PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
                .build());
    }

    private static JSONObject db(Context c) {
        try {
            return new JSONObject(new Store(c).load());
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    /** Unfinished tasks that have a valid due date. */
    private static java.util.List<JSONObject> open(JSONObject db) {
        java.util.List<JSONObject> out = new java.util.ArrayList<>();
        JSONArray a = db.optJSONArray("tasks");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject t = a.optJSONObject(i);
            if (t != null && t.optString("end").isEmpty() && date(t) != null) out.add(t);
        }
        return out;
    }

    private static LocalDate date(JSONObject t) {
        try {
            return LocalDate.parse(t.optString("due"));
        } catch (Exception e) {
            return null;
        }
    }

    private static LocalTime time(JSONObject db) {
        try {
            return LocalTime.parse(db.optString("remind"));
        } catch (Exception e) {
            return LocalTime.of(8, 0);
        }
    }

    private static long at(LocalDate d, LocalTime t) {
        return d.atTime(t).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
    }
}
