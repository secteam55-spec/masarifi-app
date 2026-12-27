package com.tasktracker.app;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class MainActivity extends Activity {
    private static final String RELEASE =
            "https://github.com/secteam55-spec/masarifi-app/releases/download/task-tracker/";
    private static final int EXPORT = 1, IMPORT = 2, CAMERA = 4, GALLERY = 5;
    private static final String PHOTO_HOST = "photos.invalid"; // never reaches the network
    private static final List<String> ARRIVED = new ArrayList<>();

    private WebView web;
    private Store store;
    private Photos photos;
    private volatile String openTask = "";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        store = new Store(this);
        photos = new Photos(this);
        new Thread(() -> photos.clean(store)).start();
        if (state == null) openTask = taskOf(getIntent());
        Reminders.run(this);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bg));
        web.getSettings().setJavaScriptEnabled(true);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true; // the app only ever shows its own page
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (!PHOTO_HOST.equals(r.getUrl().getHost())) return null;
                try {
                    return new WebResourceResponse("image/jpeg", null,
                            new FileInputStream(photos.file(r.getUrl().getLastPathSegment())));
                } catch (Exception e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not found",
                            Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
                }
            }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (!taskOf(i).isEmpty()) js("showTask", taskOf(i));
    }

    private static String taskOf(Intent i) {
        String t = i == null ? null : i.getStringExtra("task");
        return t == null ? "" : t;
    }

    private boolean notificationsOn() {
        return getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] names, int[] results) {
        js("onNotify", notificationsOn() ? "ok" : "");
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.onBack?onBack():false", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    private void js(String fn, String arg) {
        runOnUiThread(() -> web.evaluateJavascript(fn + "(" + JSONObject.quote(arg) + ")", null));
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (res != RESULT_OK) return;
        Uri uri = data == null ? null : data.getData();
        if (req == CAMERA) addPhotos(Collections.singletonList(CaptureProvider.URI));
        else if (req == GALLERY && data != null) {
            List<Uri> all = new ArrayList<>();
            ClipData many = data.getClipData();
            for (int i = 0; many != null && i < many.getItemCount(); i++) all.add(many.getItemAt(i).getUri());
            if (all.isEmpty() && uri != null) all.add(uri);
            addPhotos(all);
        } else if (req == EXPORT && uri != null) new Thread(() -> {
            String r = "";
            try (OutputStream o = getContentResolver().openOutputStream(uri, "wt")) {
                photos.backup(store.load(), o);
                r = "ok";
            } catch (Exception ignored) {
            }
            js("onExported", r);
        }).start();
        else if (req == IMPORT && uri != null) new Thread(() -> {
            String r = "";
            try (InputStream in = new BufferedInputStream(getContentResolver().openInputStream(uri))) {
                r = photos.restore(in);
            } catch (Exception ignored) {
            }
            js("onImport", r);
        }).start();
    }

    /** Ids wait in ARRIVED until the page takes them, as the page may still be loading. */
    private void addPhotos(List<Uri> uris) {
        js("photosBusy", "");
        new Thread(() -> {
            String r = "";
            for (Uri u : uris) {
                try {
                    String id = photos.add(u);
                    synchronized (ARRIVED) {
                        ARRIVED.add(id);
                    }
                } catch (Exception | OutOfMemoryError e) {
                    r = "error";
                }
            }
            CaptureProvider.file(this).delete();
            js("onPhotos", r);
        }).start();
    }

    static String readAll(InputStream in) throws Exception {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        for (int n; (n = in.read(buf)) > 0; ) b.write(buf, 0, n);
        return new String(b.toByteArray(), StandardCharsets.UTF_8);
    }

    private final class Bridge {
        @JavascriptInterface
        public String load() {
            return store.load();
        }

        @JavascriptInterface
        public boolean save(String json) {
            Reminders.run(MainActivity.this); // anything due under the old data comes first
            boolean ok = store.save(json);
            Reminders.schedule(MainActivity.this);
            return ok;
        }

        /** The task whose reminder opened the app, once. */
        @JavascriptInterface
        public String openedTask() {
            String t = openTask;
            openTask = "";
            return t;
        }

        @JavascriptInterface
        public boolean canNotify() {
            return notificationsOn();
        }

        /** Answers through onNotify. */
        @JavascriptInterface
        public void askNotify() {
            runOnUiThread(() -> {
                if (notificationsOn()) js("onNotify", "ok");
                else if (Build.VERSION.SDK_INT >= 33)
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 3);
                else js("onNotify", "");
            });
        }

        @JavascriptInterface
        public void notifySettings() {
            runOnUiThread(() -> open(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()), 0));
        }

        @JavascriptInterface
        public void testReminder() {
            Reminders.test(MainActivity.this);
        }

        @JavascriptInterface
        public String version() {
            return BuildConfig.VERSION_NAME;
        }

        @JavascriptInterface
        public void exportFile(String name) {
            runOnUiThread(() -> open(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/zip")
                    .putExtra(Intent.EXTRA_TITLE, name), EXPORT));
        }

        @JavascriptInterface
        public void importFile() {
            runOnUiThread(() -> open(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*"), IMPORT));
        }

        @JavascriptInterface
        public void takePhoto() {
            Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE)
                    .putExtra(MediaStore.EXTRA_OUTPUT, CaptureProvider.URI)
                    .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("", CaptureProvider.URI));
            runOnUiThread(() -> open(i, CAMERA));
        }

        @JavascriptInterface
        public void pickPhotos() {
            runOnUiThread(() -> open(new Intent(Intent.ACTION_GET_CONTENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("image/*")
                    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true), GALLERY));
        }

        /** Photos added since the last call, as a JSON list of ids. */
        @JavascriptInterface
        public String arrived() {
            synchronized (ARRIVED) {
                String s = new JSONArray(ARRIVED).toString();
                ARRIVED.clear();
                return s;
            }
        }

        /** The open form, kept in case Android closes the app while the camera is in front. */
        @JavascriptInterface
        public void setDraft(String json) {
            ui().edit().putString("draft", json).commit();
        }

        @JavascriptInterface
        public String draft() {
            return ui().getString("draft", "");
        }

        private SharedPreferences ui() {
            return getSharedPreferences("ui", MODE_PRIVATE);
        }

        /** Calls onUpdate with the newer version's name, "" when up to date, or "error". */
        @JavascriptInterface
        public void checkUpdate() {
            new Thread(() -> {
                String out = "error";
                try {
                    HttpURLConnection c = (HttpURLConnection) new URL(RELEASE + "version.json").openConnection();
                    c.setConnectTimeout(10000);
                    c.setReadTimeout(10000);
                    c.setUseCaches(false);
                    try (InputStream in = c.getInputStream()) {
                        JSONObject v = new JSONObject(readAll(in));
                        out = v.getInt("code") > BuildConfig.VERSION_CODE ? v.getString("name") : "";
                    } finally {
                        c.disconnect();
                    }
                } catch (Exception ignored) {
                }
                js("onUpdate", out);
            }).start();
        }

        @JavascriptInterface
        public void downloadUpdate() {
            runOnUiThread(() -> open(new Intent(Intent.ACTION_VIEW, Uri.parse(RELEASE + "TaskTracker.apk")), 0));
        }

        private void open(Intent i, int req) {
            try {
                startActivityForResult(i, req);
            } catch (Exception e) {
                js("onNoApp", "");
            }
        }
    }
}
