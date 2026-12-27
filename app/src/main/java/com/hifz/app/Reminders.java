package com.hifz.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONObject;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Iterator;

/**
 * The daily reminder. The page saves an "agenda" (date -> that day's text) with the plan; one
 * alarm is kept for the next date in it. If it is missed (phone off), it is shown the next
 * time this runs that same day.
 */
final class Reminders {
    private static final String CHANNEL = "daily";

    private Reminders() {
    }

    /** Shows today's reminder if it came due since the last run, then sets the next alarm. */
    static synchronized void run(Context c) {
        SharedPreferences p = c.getSharedPreferences("reminders", Context.MODE_PRIVATE);
        long now = System.currentTimeMillis(), last = Math.min(p.getLong("last", now), now);
        JSONObject db = db(c);
        LocalDate today = LocalDate.now();
        long moment = at(today, time(db));
        String text = agenda(db).optString(today.toString());
        if (on(db) && !text.isEmpty() && moment > last && moment <= now) show(c, text);
        p.edit().putLong("last", now).commit();
        schedule(c);
    }

    static synchronized void schedule(Context c) {
        JSONObject db = db(c);
        LocalTime time = time(db);
        long now = System.currentTimeMillis(), next = Long.MAX_VALUE;
        if (on(db)) for (Iterator<String> i = agenda(db).keys(); i.hasNext(); ) {
            try {
                long m = at(LocalDate.parse(i.next()), time);
                if (m > now) next = Math.min(next, m);
            } catch (Exception ignored) {
            }
        }
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent alarm = PendingIntent.getBroadcast(c, 0,
                new Intent(c, ReminderReceiver.class).setAction("com.hifz.app.REMIND"),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (next == Long.MAX_VALUE) am.cancel(alarm);
        else if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms())
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm);
    }

    private static void show(Context c, String text) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "الورد اليومي", NotificationManager.IMPORTANCE_HIGH));
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        nm.notify(1, new Notification.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.notif)
                .setColor(c.getColor(R.color.icon_bg))
                .setContentTitle("ورد النهارده")
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setCategory(Notification.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(c, 0, open,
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

    private static JSONObject agenda(JSONObject db) {
        JSONObject a = db.optJSONObject("agenda");
        return a == null ? new JSONObject() : a;
    }

    private static boolean on(JSONObject db) {
        JSONObject r = db.optJSONObject("remind");
        return r != null && r.optBoolean("on");
    }

    private static LocalTime time(JSONObject db) {
        try {
            return LocalTime.parse(db.getJSONObject("remind").getString("time"));
        } catch (Exception e) {
            return LocalTime.of(7, 0);
        }
    }

    private static long at(LocalDate d, LocalTime t) {
        return d.atTime(t).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
    }
}
