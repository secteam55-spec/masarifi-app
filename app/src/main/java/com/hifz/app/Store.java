package com.hifz.app;

import android.content.Context;
import android.util.AtomicFile;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

/** Plan and progress live in files/hifz.json; the version before the last save is kept in hifz.prev.json. */
final class Store {
    private final File dir;
    private final AtomicFile main;
    private final AtomicFile prev;

    Store(Context c) {
        dir = c.getFilesDir();
        main = new AtomicFile(new File(dir, "hifz.json"));
        prev = new AtomicFile(new File(dir, "hifz.prev.json"));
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
        if (s != null) write(new AtomicFile(new File(dir, "hifz.damaged.json")), s);
        String p = read(prev);
        return valid(p) ? p : "";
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
            return new JSONObject(s).optJSONObject("cfg") != null;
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
