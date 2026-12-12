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
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.pdf.PdfDocument;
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
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.Toast;

import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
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
    private FrameLayout adContainer;
    private InterstitialAd interstitialAd;
    // Test ad IDs. Replace both with the real IDs from AdMob before release.
    private static final String ADMOB_BANNER_ID = "ca-app-pub-3940256099942544/6300978111";
    private static final String ADMOB_INTERSTITIAL_ID = "ca-app-pub-3940256099942544/1033173712";
    private String pendingImportJson = "";
    private ValueCallback<Uri[]> filePathCallback = null;
    private File pendingCaptureFile = null;
    private static final int REQ_IMPORT = 1001;
    private static final int REQ_FILE_CHOOSER = 1002;
    private static final int REQ_CAPTURE = 1004;
    private static final int REQ_NOTIFICATIONS = 2001;
    private static final int REQ_STORAGE = 2002;
    private static final String PREFS = "cheque_store";
    // The signed-in account and its app token. Kept apart from the cheques and
    // never exposed to the page's localStorage.
    private static final String ACCOUNT_PREFS = "cheque_account";
    private static final int PDF_PAGE_W = 595;
    private static final int PDF_PAGE_H = 842;
    private static final int PDF_MARGIN = 36;
    private static final int PDF_CONTENT_W = PDF_PAGE_W - PDF_MARGIN * 2;
    private static final int PDF_ROW_H = 26;
    private static final int COL_PARTNER = PDF_MARGIN + 100;
    private static final int COL_AMOUNT = PDF_MARGIN + 260;
    private static final int COL_STATUS = PDF_MARGIN + 350;
    private static final int COL_BANK = PDF_MARGIN + 410;

    // Alarms, widget refresh and backups re-read the whole data set, so they run
    // on one background thread and never on the WebView thread.
    private final java.util.concurrent.ExecutorService derived =
        java.util.concurrent.Executors.newSingleThreadExecutor(new java.util.concurrent.ThreadFactory() {
            @Override public Thread newThread(Runnable runnable) {
                Thread thread = new Thread(runnable, "cheque-upkeep");
                thread.setDaemon(true);
                return thread;
            }
        });
    private final java.util.concurrent.atomic.AtomicBoolean derivedQueued =
        new java.util.concurrent.atomic.AtomicBoolean(false);
    private final java.util.concurrent.atomic.AtomicBoolean derivedBackup =
        new java.util.concurrent.atomic.AtomicBoolean(false);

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
        // Open the web login page on the first run, before any account is stored.
        // Once an account exists, the app opens straight into the local dashboard.
        SharedPreferences accountPrefs = getSharedPreferences(ACCOUNT_PREFS, Context.MODE_PRIVATE);
        String storedAccount = accountPrefs.getString("account", "");
        if (storedAccount == null || storedAccount.isEmpty()) {
            webView.loadUrl("https://cheque.up.railway.app/login.html");
        } else {
            webView.loadUrl("file:///android_asset/index.html");
        }

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xFFF5F7FA);
        root.addView(webView, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
        adContainer = new FrameLayout(this);
        root.addView(adContainer, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        setContentView(root);

        MobileAds.initialize(this, status -> {});
        loadBanner();
        loadInterstitial();

        Reminders.ensureChannel(this);
        askNotificationPermission();
        askStoragePermission();
        refreshDerived(false);
    }

    private void loadBanner() {
        AdView adView = new AdView(this);
        adView.setAdSize(AdSize.BANNER);
        adView.setAdUnitId(ADMOB_BANNER_ID);
        adContainer.removeAllViews();
        adContainer.addView(adView);
        adView.loadAd(new AdRequest.Builder().build());
    }

    private void loadInterstitial() {
        InterstitialAd.load(this, ADMOB_INTERSTITIAL_ID, new AdRequest.Builder().build(),
            new InterstitialAdLoadCallback() {
                @Override public void onAdLoaded(InterstitialAd ad) {
                    interstitialAd = ad;
                    ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                        @Override public void onAdDismissedFullScreenContent() {
                            interstitialAd = null;
                            loadInterstitial();
                        }
                    });
                }
                @Override public void onAdFailedToLoad(LoadAdError error) {
                    interstitialAd = null;
                }
            });
    }

    private void maybeShowInterstitial() {
        if (interstitialAd != null) interstitialAd.show(this);
    }

    /**
     * Re-reads the stored data on a worker thread to reschedule reminders, refresh
     * the widget and (optionally) write the daily backup. Repeats collapse into
     * one run so a burst of saves cannot queue up work.
     */
    private void refreshDerived(boolean includeBackup) {
        if (includeBackup) derivedBackup.set(true);
        if (!derivedQueued.compareAndSet(false, true)) return;
        derived.execute(new Runnable() {
            @Override public void run() {
                derivedQueued.set(false);
                boolean backup = derivedBackup.getAndSet(false);
                try {
                    String data = getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("data", "");
                    if (data.isEmpty()) return;
                    Reminders.schedule(MainActivity.this, data);
                    ChequeWidget.update(MainActivity.this);
                    if (backup && settingBool(data, "autoBackup", true)) autoBackup(data);
                } catch (Exception e) {
                    // Background upkeep must never take the app down.
                }
            }
        });
    }

    private void askNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, REQ_NOTIFICATIONS);
            }
        }
    }

    private void askStoragePermission() {
        if (Build.VERSION.SDK_INT <= 28
                && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] { Manifest.permission.WRITE_EXTERNAL_STORAGE }, REQ_STORAGE);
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

    private static String fitText(String text, float maxWidth, Paint paint) {
        String value = text == null ? "" : text;
        if (paint.measureText(value) <= maxWidth) return value;
        String ellipsis = "…";
        int length = value.length();
        while (length > 0 && paint.measureText(value.substring(0, length) + ellipsis) > maxWidth) {
            length--;
        }
        return value.substring(0, length) + ellipsis;
    }

    private static void drawClipped(Canvas canvas, String text, float x, float y, float maxWidth, Paint paint) {
        canvas.drawText(fitText(text, maxWidth, paint), x, y, paint);
    }

    private static String cell(JSONArray row, int index) {
        if (row == null) return "";
        String value = row.optString(index, "");
        return value == null ? "" : value;
    }

    private static float drawReportDashboard(Canvas canvas, String summary, float y, Paint normal, Paint bold, Paint fill, Paint rule) {
        JSONObject o = null;
        try { o = new JSONObject(summary == null ? "" : summary); } catch (Exception ignored) { o = null; }
        if (o == null) {
            normal.setTypeface(Typeface.DEFAULT);
            normal.setTextSize(9);
            normal.setColor(0xFF6B7280);
            drawClipped(canvas, summary == null ? "" : summary, PDF_MARGIN, y, PDF_CONTENT_W, normal);
            return y + 14;
        }

        bold.setTypeface(Typeface.DEFAULT_BOLD);
        bold.setTextSize(10.5f);
        bold.setColor(0xFF111827);
        canvas.drawText("Summary", PDF_MARGIN, y + 10, bold);
        y += 16;

        JSONObject amounts = o.optJSONObject("amounts");
        if (amounts == null) amounts = new JSONObject();

        java.util.List<String[]> amountCards = new java.util.ArrayList<String[]>();
        amountCards.add(new String[] { "Total Amount", amounts.optString("total", "—") });
        amountCards.add(new String[] { "Overdue Amount", amounts.optString("overdue", "—") });
        amountCards.add(new String[] { "Outstanding Amount", amounts.optString("outstanding", "—") });

        float gap = 8f;
        int cols = 3;
        float cardW = (PDF_CONTENT_W - gap * (cols - 1)) / cols;
        float cardH = 38f;

        int n = amountCards.size();
        int rows = (n + cols - 1) / cols;
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                int idx = r * cols + c;
                if (idx >= n) break;
                String[] card = amountCards.get(idx);
                float x = PDF_MARGIN + c * (cardW + gap);
                float cy = y + r * (cardH + gap);
                fill.setColor(0xFFF3F4F6);
                canvas.drawRoundRect(x, cy, x + cardW, cy + cardH, 6f, 6f, fill);
                normal.setTypeface(Typeface.DEFAULT);
                normal.setTextSize(8f);
                normal.setColor(0xFF6B7280);
                canvas.drawText(card[0], x + 8, cy + 13, normal);
                bold.setTypeface(Typeface.DEFAULT_BOLD);
                bold.setTextSize(11f);
                if ("Overdue Amount".equals(card[0])) bold.setColor(0xFFDC2626);
                else if ("Outstanding Amount".equals(card[0])) bold.setColor(0xFF2563EB);
                else bold.setColor(0xFF111827);
                String val = card[1];
                float maxW = cardW - 16;
                if (bold.measureText(val) > maxW) {
                    while (val.length() > 1 && bold.measureText(val + "…") > maxW) val = val.substring(0, val.length() - 1);
                    val = val + "…";
                }
                canvas.drawText(val, x + 8, cy + 29, bold);
            }
        }
        y += rows * (cardH + gap);
        return y;
    }

    private static byte[] buildReportPdf(String businessName, String title, String subtitle, String summary, JSONArray rows) throws Exception {
        PdfDocument document = new PdfDocument();
        Paint normal = new Paint(Paint.ANTI_ALIAS_FLAG);
        normal.setTypeface(Typeface.DEFAULT);
        Paint bold = new Paint(Paint.ANTI_ALIAS_FLAG);
        bold.setTypeface(Typeface.DEFAULT_BOLD);
        Paint fill = new Paint();
        fill.setColor(0xFFF3F4F6);
        Paint rule = new Paint(Paint.ANTI_ALIAS_FLAG);
        rule.setColor(0xFFE5E7EB);
        rule.setStrokeWidth(0.8f);

        int totalRows = rows == null ? 0 : rows.length();
        int rowIndex = 0;
        int pageNumber = 1;
        do {
            PdfDocument.PageInfo info = new PdfDocument.PageInfo.Builder(PDF_PAGE_W, PDF_PAGE_H, pageNumber).create();
            PdfDocument.Page page = document.startPage(info);
            Canvas canvas = page.getCanvas();
            canvas.drawColor(0xFFFFFFFF);
            float y = PDF_MARGIN;

            if (pageNumber == 1) {
                if (businessName != null && businessName.trim().length() > 0) {
                    bold.setTypeface(Typeface.DEFAULT_BOLD);
                    bold.setTextSize(13);
                    bold.setColor(0xFF111827);
                    drawClipped(canvas, businessName.trim(), PDF_MARGIN, y + 12, PDF_CONTENT_W, bold);
                    y += 20;
                }
                normal.setTypeface(Typeface.DEFAULT_BOLD);
                normal.setTextSize(8.5f);
                normal.setColor(0xFF6B7280);
                canvas.drawText("CHEQUE MANAGER", PDF_MARGIN, y + 8, normal);
                y += 22;
                bold.setTextSize(20);
                bold.setColor(0xFF111827);
                canvas.drawText(title, PDF_MARGIN, y + 14, bold);
                y += 40;
                normal.setTypeface(Typeface.DEFAULT);
                normal.setTextSize(20);
                normal.setColor(0xFF374151);
                drawClipped(canvas, subtitle, PDF_MARGIN, y, PDF_CONTENT_W, normal);
                y += 30;
                y = drawReportDashboard(canvas, summary, y, normal, bold, fill, rule);
                y += 6;
            } else {
                bold.setTextSize(12);
                bold.setColor(0xFF111827);
                canvas.drawText(title + " (continued)", PDF_MARGIN, y + 12, bold);
                y += 24;
            }

            canvas.drawRect(PDF_MARGIN, y, PDF_MARGIN + PDF_CONTENT_W, y + PDF_ROW_H, fill);
            bold.setTextSize(8.5f);
            bold.setColor(0xFF4B5563);
            canvas.drawText("#", PDF_MARGIN + 4, y + 16, bold);
            canvas.drawText("DUE", PDF_MARGIN + 28, y + 16, bold);
            canvas.drawText("PARTNER", COL_PARTNER + 4, y + 16, bold);
            String amountHeader = "AMOUNT";
            canvas.drawText(amountHeader, COL_STATUS - 4 - bold.measureText(amountHeader), y + 16, bold);
            canvas.drawText("STATUS", COL_STATUS + 4, y + 16, bold);
            canvas.drawText("BANK / NO.", COL_BANK + 4, y + 16, bold);
            canvas.drawLine(PDF_MARGIN, y + PDF_ROW_H, PDF_MARGIN + PDF_CONTENT_W, y + PDF_ROW_H, rule);
            y += PDF_ROW_H;

            if (totalRows == 0) {
                normal.setTypeface(Typeface.DEFAULT);
                normal.setTextSize(10);
                normal.setColor(0xFF6B7280);
                canvas.drawText("No cheques match this view.", PDF_MARGIN + 4, y + 18, normal);
                y += PDF_ROW_H;
            } else {
                while (rowIndex < totalRows) {
                    if (y + PDF_ROW_H > PDF_PAGE_H - PDF_MARGIN - 24) break;
                    JSONArray row = rows.optJSONArray(rowIndex);
                    String due = cell(row, 0);
                    String partner = cell(row, 1);
                    String amount = cell(row, 2);
                    String status = cell(row, 3);
                    String bank = cell(row, 4);

                    if (rowIndex % 2 == 1) {
                        canvas.drawRect(PDF_MARGIN, y, PDF_MARGIN + PDF_CONTENT_W, y + PDF_ROW_H, fill);
                    }
                    normal.setTypeface(Typeface.DEFAULT);
                    normal.setTextSize(9);
                    normal.setColor(0xFF6B7280);
                    canvas.drawText(String.valueOf(rowIndex + 1), PDF_MARGIN + 4, y + 17, normal);
                    normal.setColor(0xFF111827);
                    drawClipped(canvas, due, PDF_MARGIN + 28, y + 17, COL_PARTNER - (PDF_MARGIN + 28) - 4, normal);
                    drawClipped(canvas, partner, COL_PARTNER + 4, y + 17, COL_AMOUNT - COL_PARTNER - 8, normal);
                    String amountText = fitText(amount, COL_STATUS - COL_AMOUNT - 8, normal);
                    canvas.drawText(amountText, COL_STATUS - 4 - normal.measureText(amountText), y + 17, normal);
                    if ("Overdue".equals(status)) normal.setColor(0xFFB91C1C);
                    else if ("Cleared".equals(status)) normal.setColor(0xFF047857);
                    else if ("Bounced".equals(status)) normal.setColor(0xFFB45309);
                    else if ("Cancelled".equals(status)) normal.setColor(0xFF6B7280);
                    else normal.setColor(0xFF374151);
                    drawClipped(canvas, status, COL_STATUS + 4, y + 17, COL_BANK - COL_STATUS - 8, normal);
                    normal.setColor(0xFF6B7280);
                    drawClipped(canvas, bank, COL_BANK + 4, y + 17, PDF_MARGIN + PDF_CONTENT_W - COL_BANK - 8, normal);
                    canvas.drawLine(PDF_MARGIN, y + PDF_ROW_H, PDF_MARGIN + PDF_CONTENT_W, y + PDF_ROW_H, rule);
                    y += PDF_ROW_H;
                    rowIndex++;
                }
            }

            normal.setTypeface(Typeface.DEFAULT);
            normal.setTextSize(8);
            normal.setColor(0xFF9CA3AF);
            canvas.drawText("Page " + pageNumber, PDF_MARGIN, PDF_PAGE_H - 18, normal);
            String generated = "Generated " + new SimpleDateFormat("d MMM yyyy, HH:mm", Locale.US).format(new Date());
            canvas.drawText(generated, PDF_MARGIN + PDF_CONTENT_W - normal.measureText(generated), PDF_PAGE_H - 18, normal);
            document.finishPage(page);
            pageNumber++;
        } while (rowIndex < totalRows);

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        document.writeTo(out);
        document.close();
        return out.toByteArray();
    }

    private String writeDownloads(String fileName, String mimeType, byte[] bytes) {
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
                values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                values.put(MediaStore.Downloads.IS_PENDING, 1);
                Uri collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
                Uri item = getContentResolver().insert(collection, values);
                if (item == null) return "ERROR: could not create the file";
                OutputStream os = getContentResolver().openOutputStream(item);
                if (os == null) return "ERROR: could not open the file";
                os.write(bytes);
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
                fos.write(bytes);
                fos.flush();
                fos.close();
            }
            return "OK: Downloads/" + fileName;
        } catch (Exception e) {
            return "ERROR: " + e.getMessage();
        }
    }

    private void pruneReports(File dir) {
        File[] files = dir.listFiles();
        if (files == null) return;
        List<File> all = new ArrayList<File>();
        for (File f : files) {
            if (f.getName().endsWith(".pdf")) all.add(f);
        }
        if (all.size() <= 5) return;
        java.util.Collections.sort(all, new java.util.Comparator<File>() {
            @Override public int compare(File a, File b) { return Long.compare(b.lastModified(), a.lastModified()); }
        });
        for (int i = 5; i < all.size(); i++) all.get(i).delete();
    }

    public class Bridge {
        @JavascriptInterface
        public String getAccount() {
            SharedPreferences prefs = getSharedPreferences(ACCOUNT_PREFS, Context.MODE_PRIVATE);
            return prefs.getString("account", "");
        }

        @JavascriptInterface
        public boolean saveAccount(String json) {
            if (json == null || json.length() > 4000) return false;
            try {
                JSONObject account = new JSONObject(json);
                if (account.optString("token").length() < 32) return false;
                if (account.optString("email").length() == 0) return false;
            } catch (Exception e) {
                return false;
            }
            SharedPreferences prefs = getSharedPreferences(ACCOUNT_PREFS, Context.MODE_PRIVATE);
            return prefs.edit().putString("account", json).commit();
        }

        @JavascriptInterface
        public void clearAccount() {
            SharedPreferences prefs = getSharedPreferences(ACCOUNT_PREFS, Context.MODE_PRIVATE);
            prefs.edit().remove("account").commit();
        }

        @JavascriptInterface
        public void openLocalApp() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (webView != null) webView.loadUrl("file:///android_asset/index.html");
                }
            });
        }

        @JavascriptInterface
        public String getData() {
            SharedPreferences prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            return prefs.getString("data", "");
        }

        @JavascriptInterface
        public boolean setData(String json) {
            SharedPreferences prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            boolean ok = prefs.edit().putString("data", json).commit();
            if (ok) refreshDerived(true);
            return ok;
        }

        @JavascriptInterface
        public String saveFile(String fileName, String content, String mimeType) {
            try {
                String result = writeDownloads(fileName, mimeType, content.getBytes("UTF-8"));
                if (result.startsWith("OK")) toast("Saved to Downloads: " + fileName);
                return result;
            } catch (Exception e) {
                return "ERROR: " + e.getMessage();
            }
        }

        @JavascriptInterface
        public String savePdfReport(String fileName, final String businessName, final String title, final String subtitle, final String summary, final String rowsJson) {
            try {
                byte[] pdf = buildReportPdf(businessName, title, subtitle, summary, new JSONArray(rowsJson));
                String safeName = fileName == null ? "" : fileName.replaceAll("[^A-Za-z0-9 ._-]", "_");
                if (safeName.length() == 0) safeName = "Cheques.pdf";
                if (!safeName.endsWith(".pdf")) safeName = safeName + ".pdf";
                String result = writeDownloads(safeName, "application/pdf", pdf);
                if (result.startsWith("OK")) {
                    toast("Saved to Downloads: " + safeName);
                    maybeShowInterstitial();
                } else {
                    toast(result);
                }
                return result;
            } catch (Exception e) {
                toast("Could not create the PDF");
                return "ERROR: " + e.getMessage();
            }
        }

        @JavascriptInterface
        public void sharePdfReport(String fileName, final String businessName, final String title, final String subtitle, final String summary, final String rowsJson) {
            try {
                byte[] pdf = buildReportPdf(businessName, title, subtitle, summary, new JSONArray(rowsJson));
                File dir = new File(getCacheDir(), "reports");
                if (!dir.exists()) dir.mkdirs();
                String safeName = fileName == null ? "" : fileName.replaceAll("[^A-Za-z0-9 ._-]", "_");
                if (safeName.length() == 0) safeName = "Cheques.pdf";
                if (!safeName.endsWith(".pdf")) safeName = safeName + ".pdf";
                File file = new File(dir, safeName);
                FileOutputStream out = new FileOutputStream(file);
                out.write(pdf);
                out.flush();
                out.close();
                pruneReports(dir);
                final Uri uri = PdfProvider.uriFor(file);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        Intent share = new Intent(Intent.ACTION_SEND);
                        share.setType("application/pdf");
                        share.putExtra(Intent.EXTRA_STREAM, uri);
                        share.putExtra(Intent.EXTRA_SUBJECT, title);
                        share.setClipData(android.content.ClipData.newUri(getContentResolver(), "Cheque report", uri));
                        share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        try {
                            startActivity(Intent.createChooser(share, "Share report"));
                            maybeShowInterstitial();
                        } catch (Exception e) {
                            toast("No app can share PDFs");
                        }
                    }
                });
            } catch (Exception e) {
                toast("Could not create the PDF");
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
