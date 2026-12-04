package cn.gaokao.vocab;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;

/** Runs release smoke checks in the installed app's production WebView. */
public final class RuntimeProbe extends Instrumentation {
    private Bundle arguments;
    @Override public void onCreate(Bundle args) { super.onCreate(args); arguments = args; start(); }
    private WebView find(View view) {
        if (view instanceof WebView) return (WebView)view;
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup)view;
            for (int i = 0; i < group.getChildCount(); i++) { WebView result = find(group.getChildAt(i)); if (result != null) return result; }
        }
        return null;
    }
    private String evaluate(WebView web, String code) throws Exception {
        ArrayBlockingQueue<String> result = new ArrayBlockingQueue<>(1);
        runOnMainSync(() -> web.evaluateJavascript(code, result::add));
        return result.poll(15, TimeUnit.SECONDS);
    }
    @Override public void onStart() {
        Bundle result = new Bundle(); int status = Activity.RESULT_CANCELED;
        try {
            String code;
            try (Socket socket = new Socket("127.0.0.1", Integer.parseInt(arguments.getString("port")))) {
                socket.setSoTimeout(10000);
                socket.getOutputStream().write((arguments.getString("challenge") + "\n").getBytes(StandardCharsets.UTF_8));
                code = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8)).readLine();
            }
            if (code == null) throw new IllegalStateException("Missing test input");
            Activity activity = startActivitySync(new Intent(Intent.ACTION_MAIN).setClassName("cn.gaokao.vocab", "cn.gaokao.vocab.ReviewActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            WebView web = find(activity.getWindow().getDecorView());
            for (int n = 0; n < 200 && !"true".equals(evaluate(web, "typeof VocabModel === 'object' && !!document.querySelector('[data-mode=spell]')")); n++) Thread.sleep(100);
            evaluate(web, code);
            for (int n = 0; n < 120; n++) {
                String value = evaluate(web, "window.qaResult || null");
                if (value != null && !"null".equals(value)) {
                    result.putString("result", value);
                    if (value.contains("PASS")) status = Activity.RESULT_OK;
                    Thread.sleep(1500);
                    break;
                }
                Thread.sleep(1000);
            }
            if (!result.containsKey("result")) result.putString("result", "timeout");
        } catch (Throwable error) { result.putString("result", error.getClass().getSimpleName() + ": " + error.getMessage()); }
        finish(status, result);
    }
}
