package com.cheque.manager;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentValues;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

public class MainActivity extends Activity {

    private WebView webView;
    private String pendingImportJson = "";
    private ValueCallback<Uri[]> filePathCallback = null;
    private File pendingCaptureFile = null;
    private static final int REQ_IMPORT = 1001;
    private static final int REQ_FILE_CHOOSER = 1002;
    private static final int REQ_CAPTURE = 1004;
    private static final int REQ_NOTIFICATIONS = 2001;
    private static final String PREFS = "cheque_store";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0xFFF5F7FA));

        webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        try {
            int zoom = Math.round(getResources().getConfiguration().fontScale * 100f);
            s.setTextZoom(Math.max(85, Math.min(140, zoom)));
        } catch (Exception e) {
            s.setTextZoom(100);
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null && "cheque.local".equals(uri.getHost())
                        && uri.getPath() != null && uri.getPath().startsWith("/photo/")) {
                    String name = uri.getLastPathSegment();
                    if (name != null && name.matches("[A-Za-z0-9._-]+\\.jpg")) {
                        File file = new File(new File(getFilesDir(), "photos"), name);
                        if (file.exists()) {
                            try {
                                return new WebResourceResponse("image/jpeg", null, new FileInputStream(file));
                            } catch (Exception e) {
                                return null;
                            }
                        }
                    }
                    return new WebResourceResponse("text/plain", "utf-8",
                            new ByteArrayInputStream("".getBytes()));
                }
                return super.shouldInterceptRequest(view, request);
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                    .setMessage(message)
                    .setPositiveButton(android.R.string.ok, new DialogInterface.OnClickListener() {
                        @Override public void onClick(DialogInterface d, int w) { result.confirm(); }
                    })
                    .setOnCancelListener(new DialogInterface.OnCancelListener() {
                        @Override public void onCancel(DialogInterface d) { result.cancel(); }
                    })
                    .show();
                return true;
            }

            @Override
            public boolean onJsPrompt(WebView view, String url, String message, String defaultValue, android.webkit.JsPromptResult result) {
                final android.widget.EditText input = new android.widget.EditText(MainActivity.this);
                input.setText(defaultValue == null ? "" : defaultValue);
                new AlertDialog.Builder(MainActivity.this)
                    .setMessage(message)
                    .setView(input)
                    .setPositiveButton(android.R.string.ok, new DialogInterface.OnClickListener() {
                        @Override public void onClick(DialogInterface d, int w) { result.confirm(input.getText().toString()); }
                    })
                    .setNegativeButton(android.R.string.cancel, new DialogInterface.OnClickListener() {
                        @Override public void onClick(DialogInterface d, int w) { result.cancel(); }
                    })
                    .setOnCancelListener(new DialogInterface.OnCancelListener() {
                        @Override public void onCancel(DialogInterface d) { result.cancel(); }
                    })
                    .show();
                return true;
            }

            @Override
            public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                    .setMessage(message)
                    .setPositiveButton(android.R.string.ok, new DialogInterface.OnClickListener() {
                        @Override public void onClick(DialogInterface d, int w) { result.confirm(); }
                    })
                    .setNegativeButton(android.R.string.cancel, new DialogInterface.OnClickListener() {
                        @Override public void onClick(DialogInterface d, int w) { result.cancel(); }
                    })
                    .setOnCancelListener(new DialogInterface.OnCancelListener() {
                        @Override public void onCancel(DialogInterface d) { result.cancel(); }
                    })
                    .show();
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                            FileChooserParams fileChooserParams) {
                if (MainActivity.this.filePathCallback != null) {
                    MainActivity.this.filePathCallback.onReceiveValue(null);
                }
                MainActivity.this.filePathCallback = callback;
                Intent intent;
                try {
                    intent = fileChooserParams.createIntent();
                } catch (Exception e) {
                    intent = new Intent(Intent.ACTION_GET_CONTENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                }
                try {
                    startActivityForResult(Intent.createChooser(intent, "Choose file"), REQ_FILE_CHOOSER);
                } catch (Exception e) {
                    toast("No file picker available");
                    MainActivity.this.filePathCallback = null;
                    return false;
                }
                return true;
            }
        });
        webView.setBackgroundColor(0xFFF5F7FA);
        webView.addJavascriptInterface(new Bridge(), "AndroidBridge");
        webView.loadUrl("file:///android_asset/index.html");
        setContentView(webView);

        Reminders.ensureChannel(this);
        askNotificationPermission();
        SharedPreferences prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String data = prefs.getString("data", "");
        if (!data.isEmpty()) {
            Reminders.schedule(this, data);
            ChequeWidget.update(this);
        }
    }

    private void askNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, REQ_NOTIFICATIONS);
            }
        }
    }

    @Override
    public void onBackPressed() {
        if (webView == null) { super.onBackPressed(); return; }
        webView.evaluateJavascript(
            "(function(){try{return window.onAndroidBack?window.onAndroidBack():false}catch(e){return false}})()",
            new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String value) {
                    boolean consumed = value != null && value.replace("\"", "").trim().equals("true");
                    if (!consumed) {
                        finish();
                    }
                }
            });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == REQ_CAPTURE) {
            File captured = pendingCaptureFile;
            pendingCaptureFile = null;
            if (resultCode == RESULT_OK && captured != null && captured.exists() && captured.length() > 0) {
                String name = savePhoto(Uri.fromFile(captured));
                if (name == null) {
                    toast("Could not read that photo");
                } else {
                    postJs("if(window.onPhotoPicked){window.onPhotoPicked(" + jsString(name) + ")}");
                }
            }
            if (captured != null && captured.exists()) captured.delete();
            return;
        }

        if (requestCode == REQ_FILE_CHOOSER) {
            if (filePathCallback == null) return;
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    results = new Uri[count];
                    for (int i = 0; i < count; i++) {
                        results[i] = data.getClipData().getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    results = new Uri[] { data.getData() };
                }
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
            return;
        }

        if (requestCode != REQ_IMPORT || resultCode != RESULT_OK || data == null || data.getData() == null) {
            return;
        }
        try {
            Uri uri = data.getData();
            InputStream in = getContentResolver().openInputStream(uri);
            BufferedReader reader = new BufferedReader(new InputStreamReader(in, "UTF-8"));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) {
                sb.append(line).append('\n');
            }
            reader.close();
            in.close();
            pendingImportJson = sb.toString();
            postJs("if(window.onImportFile){window.onImportFile(" + jsString(pendingImportJson) + ")}");
        } catch (Exception e) {
            toast("Could not read file: " + e.getMessage());
        }
    }

    private void postJs(final String script) {
        if (webView == null) return;
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                webView.evaluateJavascript(script, null);
            }
        });
    }

    private static String jsString(String raw) {
        StringBuilder out = new StringBuilder("\"");
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            switch (c) {
                case '"': out.append("\\\""); break;
                case '\\': out.append("\\\\"); break;
                case '\n': out.append("\\n"); break;
                case '\r': out.append("\\r"); break;
                case '\t': out.append("\\t"); break;
                default:
                    if (c < 0x20) {
                        out.append(String.format("\\u%04x", (int) c));
                    } else {
                        out.append(c);
                    }
            }
        }
        return out.append('"').toString();
    }

    private String savePhoto(Uri uri) {
        try {
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            InputStream probe = getContentResolver().openInputStream(uri);
            BitmapFactory.decodeStream(probe, null, bounds);
            probe.close();

            int sample = 1;
            int largest = Math.max(bounds.outWidth, bounds.outHeight);
            while (largest / sample > 1400) sample *= 2;

            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sample;
            InputStream in = getContentResolver().openInputStream(uri);
            Bitmap bitmap = BitmapFactory.decodeStream(in, null, opts);
            in.close();
            if (bitmap == null) return null;

            File dir = photoDir();
            String name = "photo-" + System.currentTimeMillis() + ".jpg";
            FileOutputStream out = new FileOutputStream(new File(dir, name));
            bitmap.compress(Bitmap.CompressFormat.JPEG, 85, out);
            out.flush();
            out.close();
            bitmap.recycle();
            return name;
        } catch (Exception e) {
            return null;
        }
    }

    private File photoDir() {
        File dir = new File(getFilesDir(), "photos");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private File backupDir() {
        File dir = new File(getFilesDir(), "backups");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private String writeBackup(String json) {
        try {
            String payload = embedPhotos(json);
            String name = "backup-" + new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(new Date()) + ".json";
            File target = new File(backupDir(), name);
            FileOutputStream out = new FileOutputStream(target);
            out.write(payload.getBytes("UTF-8"));
            out.flush();
            out.close();
            pruneBackups();
            return name;
        } catch (Exception e) {
            return "";
        }
    }

    private String embedPhotos(String json) {
        if (json == null || json.isEmpty()) return json;
        try {
            JSONObject root = new JSONObject(json);
            JSONArray items = root.optJSONArray("items");
            if (items == null) return json;
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.optJSONObject(i);
                if (item == null) continue;
                String photo = item.optString("photo", "");
                if (photo == null || photo.isEmpty() || photo.startsWith("data:")) continue;
                if (!photo.matches("[A-Za-z0-9._-]+\\.jpg")) continue;
                File file = new File(photoDir(), photo);
                if (!file.exists()) continue;
                byte[] bytes = new byte[(int) file.length()];
                FileInputStream in = new FileInputStream(file);
                int read = 0;
                while (read < bytes.length) {
                    int r = in.read(bytes, read, bytes.length - read);
                    if (r < 0) break;
                    read += r;
                }
                in.close();
                String b64 = Base64.encodeToString(bytes, Base64.NO_WRAP);
                item.put("photo", "data:image/jpeg;base64," + b64);
            }
            return root.toString();
        } catch (Exception e) {
            return json;
        }
    }

    private void pruneBackups() {
        File[] files = backupDir().listFiles();
        if (files == null || files.length <= 10) return;
        List<File> all = new ArrayList<File>();
        for (File f : files) all.add(f);
        java.util.Collections.sort(all, new java.util.Comparator<File>() {
            @Override public int compare(File a, File b) { return Long.compare(a.lastModified(), b.lastModified()); }
        });
        for (int i = 0; i < all.size() - 10; i++) all.get(i).delete();
    }

    private void autoBackup(String json) {
        SharedPreferences prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        if (today.equals(prefs.getString("last_backup_day", ""))) return;
        if (!writeBackup(json).isEmpty()) {
            prefs.edit().putString("last_backup_day", today).apply();
        }
    }

    private static boolean settingBool(String json, String key, boolean fallback) {
        try {
            JSONObject root = new JSONObject(json);
            JSONObject settings = root.optJSONObject("settings");
            return settings == null ? fallback : settings.optBoolean(key, fallback);
        } catch (Exception e) {
            return fallback;
        }
    }

    private void toast(final String message) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Toast.makeText(MainActivity.this, message, Toast.LENGTH_SHORT).show();
            }
        });
    }

    public class Bridge {
        @JavascriptInterface
        public String getData() {
            SharedPreferences prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            return prefs.getString("data", "");
        }

        @JavascriptInterface
        public boolean setData(String json) {
            SharedPreferences prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            boolean ok = prefs.edit().putString("data", json).commit();
            if (ok) {
                if (settingBool(json, "autoBackup", true)) autoBackup(json);
                Reminders.schedule(MainActivity.this, json);
                ChequeWidget.update(MainActivity.this);
            }
            return ok;
        }

        @JavascriptInterface
        public String saveFile(String fileName, String content, String mimeType) {
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
                    values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                    values.put(MediaStore.Downloads.IS_PENDING, 1);
                    Uri collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
                    Uri item = getContentResolver().insert(collection, values);
                    if (item == null) {
                        return "ERROR: could not create the file";
                    }
                    OutputStream os = getContentResolver().openOutputStream(item);
                    if (os == null) {
                        return "ERROR: could not open the file";
                    }
                    os.write(content.getBytes("UTF-8"));
                    os.flush();
                    os.close();
                    values.clear();
                    values.put(MediaStore.Downloads.IS_PENDING, 0);
                    getContentResolver().update(item, values, null, null);
                } else {
                    File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    if (!dir.exists()) dir.mkdirs();
                    File target = new File(dir, fileName);
                    FileOutputStream fos = new FileOutputStream(target);
                    fos.write(content.getBytes("UTF-8"));
                    fos.flush();
                    fos.close();
                }
                toast("Saved to Downloads: " + fileName);
                return "OK: Downloads/" + fileName;
            } catch (Exception e) {
                return "ERROR: " + e.getMessage();
            }
        }

        @JavascriptInterface
        public void importFile() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    try {
                        startActivityForResult(intent, REQ_IMPORT);
                    } catch (Exception e) {
                        toast("No file picker available");
                    }
                }
            });
        }

        @JavascriptInterface
        public void takePhoto() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        File target = new File(photoDir(), "capture-" + System.currentTimeMillis() + ".jpg");
                        pendingCaptureFile = target;
                        Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                        intent.putExtra(MediaStore.EXTRA_OUTPUT, PhotoProvider.uriFor(target));
                        intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivityForResult(intent, REQ_CAPTURE);
                    } catch (Exception e) {
                        pendingCaptureFile = null;
                        toast("No camera app available");
                    }
                }
            });
        }

        @JavascriptInterface
        public String photoToData(String name) {
            if (name == null || !name.matches("[A-Za-z0-9._-]+\\.jpg")) return "";
            File file = new File(photoDir(), name);
            if (!file.exists()) return "";
            try {
                byte[] bytes = new byte[(int) file.length()];
                FileInputStream in = new FileInputStream(file);
                int read = 0;
                while (read < bytes.length) {
                    int r = in.read(bytes, read, bytes.length - read);
                    if (r < 0) break;
                    read += r;
                }
                in.close();
                return "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP);
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public String savePhotoData(String dataUri) {
            if (dataUri == null || !dataUri.startsWith("data:image/")) return "";
            int comma = dataUri.indexOf(',');
            if (comma < 0) return "";
            try {
                byte[] bytes = Base64.decode(dataUri.substring(comma + 1), Base64.DEFAULT);
                File dir = photoDir();
                String name = "photo-" + System.currentTimeMillis() + ".jpg";
                FileOutputStream out = new FileOutputStream(new File(dir, name));
                out.write(bytes);
                out.flush();
                out.close();
                return name;
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void deletePhoto(String name) {
            if (name == null || !name.matches("[A-Za-z0-9._-]+\\.jpg")) return;
            File file = new File(photoDir(), name);
            if (file.exists()) file.delete();
        }

        @JavascriptInterface
        public void shareText(final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent intent = new Intent(Intent.ACTION_SEND);
                    intent.setType("text/plain");
                    intent.putExtra(Intent.EXTRA_TEXT, text);
                    startActivity(Intent.createChooser(intent, "Share"));
                }
            });
        }

        @JavascriptInterface
        public String listBackups() {
            JSONArray out = new JSONArray();
            File[] files = backupDir().listFiles();
            if (files != null) {
                java.util.Arrays.sort(files, new java.util.Comparator<File>() {
                    @Override public int compare(File a, File b) { return Long.compare(b.lastModified(), a.lastModified()); }
                });
                for (File f : files) {
                    if (!f.getName().endsWith(".json")) continue;
                    try {
                        JSONObject item = new JSONObject();
                        item.put("name", f.getName());
                        item.put("at", f.lastModified());
                        item.put("size", f.length());
                        out.put(item);
                    } catch (Exception e) { /* skip */ }
                }
            }
            return out.toString();
        }

        @JavascriptInterface
        public String backupNow() {
            SharedPreferences prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String data = prefs.getString("data", "");
            if (data.isEmpty()) return "";
            return writeBackup(data);
        }

        @JavascriptInterface
        public String restoreBackup(String name) {
            if (name == null || !name.matches("backup-[0-9-]+\\.json")) return "";
            File file = new File(backupDir(), name);
            if (!file.exists()) return "";
            try {
                BufferedReader reader = new BufferedReader(new InputStreamReader(new FileInputStream(file), "UTF-8"));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) sb.append(line);
                reader.close();
                return sb.toString();
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public String hash(String value) {
            try {
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                byte[] bytes = digest.digest(value.getBytes("UTF-8"));
                StringBuilder sb = new StringBuilder();
                for (byte b : bytes) sb.append(String.format("%02x", b));
                return sb.toString();
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public String biometricAvailable() {
            if (Build.VERSION.SDK_INT < 28) return "false";
            return BiometricGate.canAuthenticate(MainActivity.this) ? "true" : "false";
        }

        @JavascriptInterface
        public void authenticate() {
            if (Build.VERSION.SDK_INT < 28) return;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    BiometricGate.authenticate(MainActivity.this, new BiometricGate.Callback() {
                        @Override
                        public void onResult(final boolean ok) {
                            postJs("if(window.onAuthResult){window.onAuthResult(" + ok + ")}");
                        }
                    });
                }
            });
        }
    }
}
