package com.tasktracker.app;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private static final String RELEASE =
            "https://github.com/secteam55-spec/masarifi-app/releases/download/task-tracker/";
    private static final int EXPORT = 1, IMPORT = 2;

    private WebView web;
    private Store store;
    private String pendingExport;
    private volatile String openTask = "";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        store = new Store(this);
        if (state != null) pendingExport = state.getString("export");
        else openTask = taskOf(getIntent());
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
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putString("export", pendingExport);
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
        Uri uri = res == RESULT_OK && data != null ? data.getData() : null;
        if (uri == null) return;
        try {
            if (req == EXPORT && pendingExport != null) {
                try (OutputStream o = getContentResolver().openOutputStream(uri, "wt")) {
                    o.write(pendingExport.getBytes(StandardCharsets.UTF_8));
                }
                pendingExport = null;
                js("onExported", "ok");
            } else if (req == IMPORT) {
                try (InputStream in = getContentResolver().openInputStream(uri)) {
                    js("onImport", readAll(in));
                }
            }
        } catch (Exception e) {
            js(req == EXPORT ? "onExported" : "onImport", "");
        }
    }

    private static String readAll(InputStream in) throws Exception {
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
        public void exportFile(String json, String name) {
            runOnUiThread(() -> {
                pendingExport = json;
                open(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/json")
                        .putExtra(Intent.EXTRA_TITLE, name), EXPORT);
            });
        }

        @JavascriptInterface
        public void importFile() {
            runOnUiThread(() -> open(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*"), IMPORT));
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
