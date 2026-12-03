package cn.gaokao.math;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;


import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.URLConnection;
import java.util.Collections;

public final class ReviewActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";
    private WebView review;
    private TutorBridge tutor;
    private String exportJson;
    private java.util.function.BiConsumer<Boolean, String> exportReply;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        int background = Color.rgb(248, 249, 253);
        getWindow().getDecorView().setSystemUiVisibility(
                android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(background);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets space = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(space.left, space.top, space.right, space.bottom);
                return WindowInsets.CONSUMED;
            });
        } else {
            getWindow().setStatusBarColor(background);
            getWindow().setNavigationBarColor(background);
        }
        review = new WebView(this);
        review.setBackgroundColor(background);
        // Some virtual GPUs drop the composited canvas layer while the 2D bitmap remains intact.
        if (isPryFox()) {
            review.setLayerType(android.view.View.LAYER_TYPE_SOFTWARE, null);
        }
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        WebSettings settings = review.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        tutor = new TutorBridge(this, review);
        review.addJavascriptInterface(tutor, "TutorNative");
        review.setWebViewClient(new LocalContent());
        frame.addView(review);
        setContentView(frame);
        review.loadUrl(START);
    }

    void shareProgress(String json, java.util.function.BiConsumer<Boolean, String> reply) {
        runOnUiThread(() -> {
            if (exportReply != null) { reply.accept(false, "请先完成上一次导出"); return; }
            exportJson = json; exportReply = reply;
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/json").putExtra(Intent.EXTRA_TITLE, "高考数学-学习记录.json");
            try { startActivityForResult(intent, 701); }
            catch (ActivityNotFoundException error) { finishExport(false, "此设备没有文件保存应用"); }
        });
    }

    private void finishExport(boolean saved, String error) {
        java.util.function.BiConsumer<Boolean, String> reply = exportReply;
        exportReply = null; exportJson = null;
        if (reply != null) reply.accept(saved, error);
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != 701 || exportReply == null) return;
        if (result != RESULT_OK || data == null || data.getData() == null) { finishExport(false, null); return; }
        String json = exportJson;
        Uri uri = data.getData();
        new Thread(() -> {
            String error = null;
            try (java.io.OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new IOException();
                out.write(json.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            } catch (Exception failure) { error = "学习记录未保存，请检查存储空间后重试"; }
            String message = error;
            runOnUiThread(() -> finishExport(message == null, message));
        }, "math-progress-export").start();
    }

    private boolean isPryFox() {
        try {
            getPackageManager().getApplicationInfo("com.pryfox.home", 0);
            return true;
        } catch (android.content.pm.PackageManager.NameNotFoundException ignored) {
            return false;
        }
    }

    private static boolean local(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority());
    }

    private final class LocalContent extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String path = uri.getPath();
            // Remote media is rendered by the same Markdown layer as the web app.
            // Main-frame navigation remains in shouldOverrideUrlLoading below.
            if (!local(uri) && "https".equals(uri.getScheme()) && !request.isForMainFrame()) return null;
            if (local(uri) && path != null && path.matches("/[a-zA-Z0-9_./-]+") && !path.contains("..")) {
                try {
                    String mime = URLConnection.guessContentTypeFromName(path);
                    if (path.endsWith(".js")) mime = "application/javascript";
                    if (path.endsWith(".css")) mime = "text/css";
                    if (path.endsWith(".webp")) mime = "image/webp";
                    if (path.endsWith(".woff2")) mime = "font/woff2";
                    if (path.endsWith(".woff")) mime = "font/woff";
                    if (path.endsWith(".ttf")) mime = "font/ttf";
                    return new WebResourceResponse(mime, mime != null && (mime.startsWith("text/") || mime.equals("application/javascript")) ? "UTF-8" : null,
                            getAssets().open(path.substring(1)));
                } catch (IOException ignored) { /* Return a local 404. */ }
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (local(uri)) return !"/index.html".equals(uri.getPath());
            if (request.isForMainFrame() && request.hasGesture()
                    && ("https".equals(uri.getScheme()) || "http".equals(uri.getScheme()))) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (ActivityNotFoundException ex) {
                    new AlertDialog.Builder(ReviewActivity.this)
                            .setTitle("此设备没有网页浏览器")
                            .setMessage(uri.toString())
                            .setNegativeButton("返回复习", null)
                            .setPositiveButton("复制链接", (dialog, which) ->
                                    getSystemService(ClipboardManager.class).setPrimaryClip(
                                            ClipData.newPlainText("拓展练习", uri.toString())))
                            .show();
                }
            }
            return true;
        }
    }

    @Override public void onBackPressed() {
        review.evaluateJavascript("typeof handleReviewBack === 'function' && handleReviewBack()", handled -> {
            if (!"true".equals(handled)) super.onBackPressed();
        });
    }

    @Override public void onDestroy() {
        ((FrameLayout) review.getParent()).removeView(review);
        tutor.close();
        finishExport(false, "导出已取消");
        review.destroy();
        super.onDestroy();
    }
}
