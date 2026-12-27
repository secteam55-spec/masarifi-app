package com.hifz.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Woken by the reminder alarm, and after a restart, an app update or a clock change. */
public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        Reminders.run(c);
    }
}
