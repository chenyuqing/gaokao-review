package cn.gaokao.chemistry;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.IOException;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;

/** Runs supplied courseware checks against the signed APK on a disposable emulator. */
public final class RuntimeProbe extends Instrumentation {
    private Bundle arguments;
    @Override public void onCreate(Bundle args) { super.onCreate(args); arguments = args; start(); }
    private WebView findWebView(View root) {
        if (root instanceof WebView) return (WebView) root;
        if (root instanceof ViewGroup) {
            ViewGroup group = (ViewGroup) root;
            for (int i = 0; i < group.getChildCount(); i++) {
                WebView found = findWebView(group.getChildAt(i));
                if (found != null) return found;
            }
        }
        return null;
    }
    private String evaluate(WebView web, String script) throws Exception {
        ArrayBlockingQueue<String> queue = new ArrayBlockingQueue<>(1);
        runOnMainSync(() -> web.evaluateJavascript(script, queue::add));
        String value = queue.poll(10, TimeUnit.SECONDS);
        if (value == null) throw new IOException("WebView evaluation timed out");
        return value;
    }
    @Override public void onStart() {
        Bundle result = new Bundle();
        int status = Activity.RESULT_CANCELED;
        try {
            String script;
            try (Socket socket = new Socket("127.0.0.1", Integer.parseInt(arguments.getString("port")))) {
                socket.setSoTimeout(10000);
                socket.getOutputStream().write((arguments.getString("challenge") + "\n").getBytes(StandardCharsets.UTF_8));
                script = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8)).readLine();
            }
            if (script == null) throw new IOException("Test input missing");
            Activity activity = startActivitySync(new Intent(Intent.ACTION_MAIN)
                .setClassName("cn.gaokao.chemistry", "cn.gaokao.chemistry.ReviewActivity")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            WebView web = findWebView(activity.getWindow().getDecorView());
            boolean ready = false;
            for (int n = 0; n < 200; n++) {
                if ("true".equals(evaluate(web, "typeof TutorModel==='object' && typeof home==='function'"))) { ready = true; break; }
                Thread.sleep(100);
            }
            if (!ready) throw new IOException("Chemistry runtime did not load");
            evaluate(web, script);
            for (int n = 0; n < 180; n++) {
                String value = evaluate(web, "window.qaResult || null");
                if (!"null".equals(value)) {
                    result.putString("result", value);
                    if ("true".equals(arguments.getString("screenshot"))) {
                        android.graphics.Bitmap shot = getUiAutomation().takeScreenshot();
                        if (shot == null) throw new java.io.IOException("Screenshot unavailable");
                        try (java.io.FileOutputStream file = new java.io.FileOutputStream(
                                new java.io.File(getTargetContext().getExternalCacheDir(), "study-probe.png"))) {
                            if (!shot.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, file))
                                throw new java.io.IOException("Screenshot failed");
                        } finally { shot.recycle(); }
                    }
                    org.json.JSONObject parsed = new org.json.JSONObject(new org.json.JSONTokener(value).nextValue().toString());
                    if ("PASS".equals(parsed.optString("status"))) status = Activity.RESULT_OK;
                    Thread.sleep(7000);
                    break;
                }
                Thread.sleep(1000);
            }
            if (!result.containsKey("result")) result.putString("result", "timeout");
        } catch (Throwable error) { result.putString("result", error.getClass().getSimpleName() + ": " + error.getMessage()); }
        finish(status, result);
    }
}
