package com.tasktracker.app;

import android.content.ContentResolver;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.ImageDecoder;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/** Task photos: files/photos/ID.jpg, with the ids listed in each task. Also the backup file, which carries them. */
final class Photos {
    private static final int MAX = 2400; // longest side; keeps small print on a drawing readable
    private static final String ID = "[a-z0-9-]{8,64}";

    private final Context context;
    private final File dir;

    Photos(Context c) {
        context = c;
        dir = new File(c.getFilesDir(), "photos");
        dir.mkdirs();
    }

    /** The file for an id, or null when the id is not one of ours. */
    File file(String id) {
        return id != null && id.matches(ID) ? new File(dir, id + ".jpg") : null;
    }

    /** Copies a picture in, turned upright and scaled down, and returns its id. */
    String add(Uri uri) throws IOException {
        ContentResolver r = context.getContentResolver();
        Bitmap b = ImageDecoder.decodeBitmap(ImageDecoder.createSource(r, uri), (d, info, src) -> {
            d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            int w = info.getSize().getWidth(), h = info.getSize().getHeight(), m = Math.max(w, h);
            if (m > MAX) d.setTargetSize(Math.max(1, w * MAX / m), Math.max(1, h * MAX / m));
        });
        String id = UUID.randomUUID().toString();
        File part = new File(dir, id + ".part");
        try (OutputStream o = new FileOutputStream(part)) {
            if (!b.compress(Bitmap.CompressFormat.JPEG, 85, o)) throw new IOException("compress");
        } catch (IOException e) {
            part.delete();
            throw e;
        }
        b.recycle();
        if (!part.renameTo(file(id))) throw new IOException("rename");
        return id;
    }

    /** Removes day-old photos that no saved version of the tasks mentions. */
    void clean(Store store) {
        String known = store.allText();
        File[] all = dir.listFiles();
        if (known == null || all == null) return;
        for (File f : all) {
            String id = f.getName().replaceFirst("\\..*", "");
            if (!known.contains(id) && System.currentTimeMillis() - f.lastModified() > 86_400_000L) f.delete();
        }
    }

    void backup(String json, OutputStream out) throws Exception {
        Set<String> ids = new LinkedHashSet<>();
        JSONArray tasks = new JSONObject(json).getJSONArray("tasks");
        for (int i = 0; i < tasks.length(); i++) {
            JSONArray p = tasks.getJSONObject(i).optJSONArray("photos");
            for (int k = 0; p != null && k < p.length(); k++) ids.add(p.optString(k));
        }
        try (ZipOutputStream z = new ZipOutputStream(out)) {
            z.putNextEntry(new ZipEntry("tasks.json"));
            z.write(json.getBytes(StandardCharsets.UTF_8));
            z.closeEntry();
            for (String id : ids) {
                File f = file(id);
                if (f == null || !f.exists()) continue;
                z.putNextEntry(new ZipEntry("photos/" + id + ".jpg"));
                try (InputStream in = new FileInputStream(f)) {
                    copy(in, z);
                }
                z.closeEntry();
            }
        }
    }

    /** Reads a backup: puts its photos in place and returns its tasks. Older backups are the tasks alone. */
    String restore(InputStream in) throws Exception {
        in.mark(4);
        int a = in.read(), b = in.read();
        in.reset();
        if (a != 'P' || b != 'K') return MainActivity.readAll(in);
        String json = "";
        ZipInputStream z = new ZipInputStream(in);
        for (ZipEntry e; (e = z.getNextEntry()) != null; ) {
            String n = e.getName();
            if (n.equals("tasks.json")) json = MainActivity.readAll(z);
            else if (n.matches("photos/" + ID + "\\.jpg")) {
                File f = file(n.substring(7, n.length() - 4));
                if (f.exists()) continue;
                File part = new File(f.getPath().replace(".jpg", ".part"));
                try (OutputStream o = new FileOutputStream(part)) {
                    copy(z, o);
                }
                part.renameTo(f);
            }
        }
        return json;
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buf = new byte[65536];
        for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
    }
}
