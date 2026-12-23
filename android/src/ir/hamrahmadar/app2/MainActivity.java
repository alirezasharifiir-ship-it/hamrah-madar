package ir.hamrahmadar.app2;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;
import java.util.Locale;

/**
 * پوسته‌ی اندروید. صفحه‌ها از داخل APK خوانده می‌شوند ولی با آدرس سایت باز می‌شوند،
 * تا رمزنگاری مرورگر فعال باشد و حساب آنلاین بدون تنظیم جداگانه کار کند.
 */
public class MainActivity extends Activity {
    static final String HOST = "mother.tadbirgaransh.com";
    static final String BASE = "https://" + HOST;
    private static final int REQ_SAVE = 1, REQ_PICK = 2, REQ_MIC = 3;

    private WebView web;
    private String pendingSave;
    private ValueCallback<Uri[]> pendingPick;
    private PermissionRequest pendingMic;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        String page = "mother";
        try {
            page = getPackageManager().getActivityInfo(getComponentName(), PackageManager.GET_META_DATA)
                    .metaData.getString("page", page);
        } catch (Exception ignored) { }
        try {
            web = new WebView(this);
        } catch (RuntimeException e) {
            Toast.makeText(this, "Android System WebView نصب یا فعال نیست. آن را به‌روز کنید.", Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        web.setBackgroundColor(0);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.loadUrl(BASE + "/app/" + page + ".html");
    }

    /** پاسخ درخواست‌های سایت از فایل‌های داخل APK؛ فقط api به شبکه می‌رود. */
    WebResourceResponse serve(Uri u) {
        if (!HOST.equals(u.getHost())) return null;
        String p = u.getPath() == null ? "" : u.getPath();
        if (p.startsWith("/api/")) return null;
        if (p.startsWith("/app/") && !p.contains("..")) {
            try {
                InputStream in = getAssets().open(p.substring(1));
                return new WebResourceResponse(mime(p), p.endsWith(".png") || p.endsWith(".woff2") ? null : "utf-8", in);
            } catch (IOException ignored) { }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    static String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".ics")) return "text/calendar";
        return "text/plain";
    }

    static boolean ours(Uri u) {
        return "https".equals(u.getScheme()) && HOST.equals(u.getHost())
                && u.getPath() != null && u.getPath().startsWith("/app/");
    }

    /** پیوندهای بیرونی در برنامه‌ی خودشان باز می‌شوند، نه داخل اپ. */
    boolean external(String url) {
        Uri u = Uri.parse(url);
        if (ours(u)) return false;
        String s = u.getScheme() == null ? "" : u.getScheme().toLowerCase(Locale.ROOT);
        if (s.equals("https") || s.equals("http") || s.equals("tel") || s.equals("sms") || s.equals("smsto") || s.equals("mailto"))
            start(new Intent(s.equals("tel") ? Intent.ACTION_DIAL : Intent.ACTION_VIEW, u), -1);
        return true;
    }

    private boolean start(Intent i, int code) {
        try {
            if (code < 0) startActivity(i); else startActivityForResult(i, code);
            return true;
        } catch (RuntimeException e) {
            Toast.makeText(this, "برنامه‌ی مناسبی برای این کار پیدا نشد.", Toast.LENGTH_LONG).show();
            return false;
        }
    }

    private void saved(boolean ok) {
        if (web != null) web.evaluateJavascript("window.onNativeSaved&&window.onNativeSaved(" + ok + ")", null);
    }

    private class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return serve(r.getUrl()); }
        @SuppressWarnings("deprecation")
        @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return external(url); }
    }

    private class Chrome extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (pendingPick != null) pendingPick.onReceiveValue(null);
            pendingPick = cb;
            String type = "*/*";
            String[] a = p.getAcceptTypes();
            if (a != null && a.length == 1 && (a[0].startsWith("image/") || a[0].startsWith("audio/"))) type = a[0];
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type);
            if (!start(i, REQ_PICK)) { pendingPick = null; return false; }
            return true;
        }
        @Override public void onPermissionRequest(PermissionRequest r) {
            boolean mic = r.getResources().length == 1
                    && PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r.getResources()[0])
                    && HOST.equals(r.getOrigin().getHost());
            if (!mic) { r.deny(); return; }
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                r.grant(r.getResources());
                return;
            }
            if (pendingMic != null) pendingMic.deny();
            pendingMic = r;
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC);
        }
        @Override public void onPermissionRequestCanceled(PermissionRequest r) { if (r == pendingMic) pendingMic = null; }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] g) {
        if (code != REQ_MIC || pendingMic == null) return;
        PermissionRequest r = pendingMic;
        pendingMic = null;
        if (g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED) r.grant(r.getResources()); else r.deny();
    }

    @Override
    protected void onActivityResult(int code, int res, Intent d) {
        Uri u = res == RESULT_OK && d != null ? d.getData() : null;
        if (code == REQ_PICK && pendingPick != null) {
            pendingPick.onReceiveValue(u == null ? null : new Uri[]{u});
            pendingPick = null;
        } else if (code == REQ_SAVE) {
            String text = pendingSave;
            pendingSave = null;
            boolean ok = false;
            if (u != null && text != null) {
                try (OutputStream o = getContentResolver().openOutputStream(u, "w")) {
                    o.write(text.getBytes("UTF-8"));
                    o.flush();
                    ok = true;
                } catch (Exception ignored) { }
            }
            saved(ok);
        }
    }

    @Override
    public void onBackPressed() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("(window.appBack&&window.appBack())?1:0", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"1".equals(v)) finish(); }
        });
    }

    @Override protected void onPause() { super.onPause(); if (web != null) web.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() { if (web != null) { web.destroy(); web = null; } super.onDestroy(); }

    /** تابع‌هایی که صفحه با نام Android صدا می‌زند. */
    class Bridge {
        private ClipboardManager clip() { return (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE); }

        @JavascriptInterface public boolean copyText(String t) {
            try { clip().setPrimaryClip(ClipData.newPlainText("text", t)); return true; } catch (RuntimeException e) { return false; }
        }
        @JavascriptInterface public String readClip() {
            try {
                ClipData c = clip().getPrimaryClip();
                return c == null || c.getItemCount() == 0 ? "" : String.valueOf(c.getItemAt(0).coerceToText(MainActivity.this));
            } catch (RuntimeException e) { return ""; }
        }
        @JavascriptInterface public void share(final String t) {
            runOnUiThread(new Runnable() { @Override public void run() {
                start(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), null), -1);
            } });
        }
        @JavascriptInterface public boolean saveFile(final String name, final String text) {
            runOnUiThread(new Runnable() { @Override public void run() {
                pendingSave = text;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(mime(name)).putExtra(Intent.EXTRA_TITLE, name);
                if (!start(i, REQ_SAVE)) { pendingSave = null; saved(false); }
            } });
            return true;
        }
        @JavascriptInterface public void print() {
            runOnUiThread(new Runnable() { @Override public void run() {
                try {
                    ((PrintManager) getSystemService(PRINT_SERVICE)).print("Hamrah",
                            web.createPrintDocumentAdapter("Hamrah"), new PrintAttributes.Builder().build());
                } catch (RuntimeException e) {
                    Toast.makeText(MainActivity.this, "چاپ در این گوشی ممکن نشد.", Toast.LENGTH_LONG).show();
                }
            } });
        }
    }
}
