package com.tasktracker.app;

import android.content.Context;
import android.util.AtomicFile;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

/** Tasks live in files/tasks.json; the version before the last save is kept in tasks.prev.json. */
final class Store {
    private final File dir;
    private final AtomicFile main;
    private final AtomicFile prev;

    Store(Context c) {
        dir = c.getFilesDir();
        main = new AtomicFile(new File(dir, "tasks.json"));
        prev = new AtomicFile(new File(dir, "tasks.prev.json"));
    }

    String load() {
        synchronized (Store.class) {
            return loadLocked();
        }
    }

    private String loadLocked() {
        String s = read(main);
        if (valid(s)) return s;
        // Keep an unreadable file aside rather than letting the next save erase it.
        if (s != null) write(new AtomicFile(new File(dir, "tasks.damaged.json")), s);
        String p = read(prev);
        return valid(p) ? p : "";
    }

    /** Every saved version as one text, to see what is still mentioned; null when the tasks can't be read. */
    String allText() {
        synchronized (Store.class) {
            String s = read(main);
            return valid(s) ? s + read(prev) + read(new AtomicFile(new File(dir, "tasks.damaged.json"))) : null;
        }
    }

    boolean save(String json) {
        synchronized (Store.class) {
            return saveLocked(json);
        }
    }

    private boolean saveLocked(String json) {
        if (!valid(json)) return false;
        String old = read(main);
        if (valid(old)) write(prev, old);
        return write(main, json);
    }

    private static boolean valid(String s) {
        if (s == null || s.isEmpty()) return false;
        try {
            return new JSONObject(s).optJSONArray("tasks") != null;
        } catch (Exception e) {
            return false;
        }
    }

    private static String read(AtomicFile f) {
        try {
            return new String(f.readFully(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return null;
        }
    }

    private static boolean write(AtomicFile f, String s) {
        FileOutputStream out = null;
        try {
            out = f.startWrite();
            out.write(s.getBytes(StandardCharsets.UTF_8));
            f.finishWrite(out);
            return true;
        } catch (Exception e) {
            if (out != null) f.failWrite(out);
            return false;
        }
    }
}
