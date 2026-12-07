package cn.gaokao.chinese;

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
import android.webkit.WebChromeClient;
import android.webkit.ValueCallback;
import android.widget.FrameLayout;
import android.widget.Toast;


import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.Arrays;
import java.net.URLConnection;
import java.util.Collections;

public final class ReviewActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";
    private WebView review;
    private boolean keyboardVisible;
    private TutorBridge tutor;
    private ImageExport imageExport;
    void saveImage(String data, java.util.function.BiConsumer<Boolean,String> reply){runOnUiThread(()->{if(imageExport==null)imageExport=new ImageExport(this);imageExport.start(data,reply);});}
    private ProgressExport progressExport;
    private boolean preparingExport;
    private java.util.function.BiConsumer<Boolean, String> exportReply;
    private ValueCallback<Uri[]> importReply;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null) {
            String exportId = state.getString("progress-export-id");
            if (exportId != null) progressExport = new ProgressExport(this, exportId);
            else if (state.getBoolean("progress-export-preparing")) Toast.makeText(this, "导出准备已中断，请重新导出", Toast.LENGTH_LONG).show();
        }
        int background = Color.rgb(255, 242, 232);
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
                updateKeyboard(insets.isVisible(WindowInsets.Type.ime()));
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
        // The system picker grants read access only to the selected document.
        settings.setAllowContentAccess(true);
        tutor = new TutorBridge(this, review);
        review.addJavascriptInterface(tutor, "TutorNative");
        review.setWebViewClient(new LocalContent());
        review.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> reply, FileChooserParams params) {
                if (view.getUrl() == null || !local(Uri.parse(view.getUrl())) || params.getMode() != FileChooserParams.MODE_OPEN) return false;
                if (importReply != null) importReply.onReceiveValue(null);
                importReply = reply;
                try { startActivityForResult(params.createIntent().addCategory(Intent.CATEGORY_OPENABLE), 702); }
                catch (ActivityNotFoundException error) {
                    importReply = null; reply.onReceiveValue(null);
                    Toast.makeText(ReviewActivity.this, "此设备没有文件选择应用", Toast.LENGTH_LONG).show();
                }
                return true;
            }
        });
        frame.addView(review);
        setContentView(frame);
        if (Build.VERSION.SDK_INT < 30) {
            frame.getViewTreeObserver().addOnGlobalLayoutListener(() -> {
                android.graphics.Rect visible = new android.graphics.Rect();
                frame.getWindowVisibleDisplayFrame(visible);
                updateKeyboard(frame.getRootView().getHeight() - visible.bottom
                        > 120 * getResources().getDisplayMetrics().density);
            });
        }
        review.loadUrl(BuildConfig.DEBUG && getIntent().getBooleanExtra("chinese-ui-test", false) ? START + "?test=1" : START);
    }

    private void updateKeyboard(boolean visible) {
        if (keyboardVisible == visible) return;
        keyboardVisible = visible;
        syncKeyboard();
    }

    private void syncKeyboard() {
        if (review != null) review.evaluateJavascript(
                "window.chineseNativeViewport?.({keyboard:" + keyboardVisible + "})", null);
    }

    void shareProgress(String json, boolean raw, java.util.function.BiConsumer<Boolean, String> reply) {
        runOnUiThread(() -> {
            if (progressExport != null || preparingExport) { reply.accept(false, "请先完成上一次导出"); return; }
            preparingExport = true;
            ProgressExport.WORKER.execute(() -> {
                try {
                    ProgressExport pending = ProgressExport.prepare(getApplicationContext(), json, raw);
                    runOnUiThread(() -> {
                        preparingExport = false;
                        if (isDestroyed() || isFinishing()) { ProgressExport.WORKER.execute(pending::discard); return; }
                        progressExport = pending; exportReply = reply;
                        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                                .setType("application/json").putExtra(Intent.EXTRA_TITLE, raw ? "高考语文-原始记录.json" : "高考语文-学习记录.json");
                        try { startActivityForResult(intent, 701); }
                        catch (ActivityNotFoundException error) {
                            ProgressExport.WORKER.execute(pending::cancel);
                            finishExport(pending, false, "此设备没有文件保存应用");
                        }
                    });
                } catch (Exception failure) {
                    runOnUiThread(() -> { preparingExport = false; if (!isDestroyed()) reply.accept(false, ProgressExport.FAILED); });
                }
            });
        });
    }

    private void finishExport(ProgressExport pending, boolean saved, String error) {
        if (isDestroyed() || progressExport != pending) return;
        java.util.function.BiConsumer<Boolean, String> reply = exportReply;
        exportReply = null; progressExport = null;
        if (reply != null) reply.accept(saved, error);
        else Toast.makeText(this, error != null ? error : saved ? "学习记录已导出。" : "导出已取消", Toast.LENGTH_LONG).show();
    }

    private void resumeExport() {
        ProgressExport pending = progressExport;
        if (pending == null) return;
        ProgressExport.WORKER.execute(() -> {
            ProgressExport.Outcome outcome = pending.resume();
            if (outcome != null) runOnUiThread(() -> finishExport(pending, outcome.saved, outcome.error));
        });
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        if (progressExport != null) state.putString("progress-export-id", progressExport.id);
        state.putBoolean("progress-export-preparing", preparingExport);
        super.onSaveInstanceState(state);
    }

    @Override protected void onResume() {
        super.onResume();
        resumeExport();
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if(request==ImageExport.REQUEST){if(imageExport!=null)imageExport.result(result,data);return;}
        if (request == 702) {
            ValueCallback<Uri[]> reply = importReply; importReply = null;
            if (reply != null) {
                Uri[] selected = WebChromeClient.FileChooserParams.parseResult(result, data);
                // Never accept file:// paths supplied by another app.
                boolean valid = selected != null && selected.length == 1 && "content".equals(selected[0].getScheme());
                reply.onReceiveValue(valid ? selected : null);
            }
            return;
        }
        if (request != 701) return;
        ProgressExport pending = progressExport;
        if (pending == null) { Toast.makeText(this, "导出内容无法恢复，请重新导出", Toast.LENGTH_LONG).show(); return; }
        if (result != RESULT_OK || data == null || data.getData() == null) {
            ProgressExport.WORKER.execute(pending::cancel); finishExport(pending, false, null); return;
        }
        try { pending.select(data.getData(), data.getFlags()); resumeExport(); }
        catch (Exception failure) {
            ProgressExport.WORKER.execute(pending::cancel); finishExport(pending, false, ProgressExport.FAILED);
        }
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
        @Override public void onPageFinished(WebView view, String url) {
            if (local(Uri.parse(url))) syncKeyboard();
        }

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
                    if (path.endsWith(".svg")) mime = "image/svg+xml";
                    if (path.endsWith(".m4a")) mime = "audio/mp4";
                    if (path.endsWith(".json")) mime = "application/json";
                    if (path.endsWith(".webmanifest")) mime = "application/manifest+json";
                    if (path.endsWith(".webp")) mime = "image/webp";
                    if (path.endsWith(".woff2")) mime = "font/woff2";
                    if (path.endsWith(".woff")) mime = "font/woff";
                    if (path.endsWith(".ttf")) mime = "font/ttf";
                    byte[] data;
                    try (InputStream stream = getAssets().open(path.substring(1)); ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {
                        byte[] chunk = new byte[16384]; int count;
                        while ((count = stream.read(chunk)) != -1) buffer.write(chunk, 0, count);
                        data = buffer.toByteArray();
                    }
                    Map<String,String> headers = new HashMap<>();
                    headers.put("Accept-Ranges", "bytes");
                    String range = null;
                    for (Map.Entry<String,String> entry : request.getRequestHeaders().entrySet())
                        if ("Range".equalsIgnoreCase(entry.getKey())) range = entry.getValue();
                    int status = 200; String reason = "OK";
                    if (range != null) {
                        int length = data.length;
                        try {
                            if (!range.matches("bytes=[0-9]*-[0-9]*")) throw new IllegalArgumentException();
                            String[] parts = range.substring(6).split("-", -1);
                            long first, last;
                            if (parts[0].isEmpty()) {
                                long suffix = Long.parseLong(parts[1]);
                                if (suffix <= 0) throw new IllegalArgumentException();
                                first = Math.max(0, length - Math.min(suffix, length)); last = length - 1;
                            } else {
                                first = Long.parseLong(parts[0]);
                                last = parts[1].isEmpty() ? length - 1 : Math.min(Long.parseLong(parts[1]), length - 1);
                            }
                            if (first < 0 || first >= length || first > last) throw new IllegalArgumentException();
                            data = Arrays.copyOfRange(data, (int) first, (int) last + 1);
                            status = 206; reason = "Partial Content";
                            headers.put("Content-Range", "bytes " + first + "-" + last + "/" + length);
                        } catch (IllegalArgumentException invalid) {
                            data = new byte[0]; status = 416; reason = "Range Not Satisfiable";
                            headers.put("Content-Range", "bytes */" + length);
                        }
                    }
                    headers.put("Content-Length", String.valueOf(data.length));
                    if ("HEAD".equals(request.getMethod())) data = new byte[0];
                    return new WebResourceResponse(mime, mime != null && (mime.startsWith("text/") || mime.equals("application/javascript")) ? "UTF-8" : null,
                            status, reason, headers, new ByteArrayInputStream(data));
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
        if (importReply != null) { importReply.onReceiveValue(null); importReply = null; }
        ((FrameLayout) review.getParent()).removeView(review);
        tutor.close();
        exportReply = null;
        review.destroy();
        if(imageExport!=null)imageExport.close();
        super.onDestroy();
    }
}
