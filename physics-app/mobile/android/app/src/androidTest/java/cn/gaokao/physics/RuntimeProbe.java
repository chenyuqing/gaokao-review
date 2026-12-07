package cn.gaokao.physics;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;

/** Exercise the installed app through its real WebView and production native bridge.
 * Input travels over an adb-reversed local socket so test credentials never enter argv or APKs. */
public final class RuntimeProbe extends Instrumentation {
    private Bundle arguments;
    @Override public void onCreate(Bundle args) { super.onCreate(args); arguments = args; start(); }
    private WebView webView(View root) {
        if (root instanceof WebView) return (WebView) root;
        if (root instanceof ViewGroup) {
            ViewGroup group = (ViewGroup) root;
            for (int i = 0; i < group.getChildCount(); i++) { WebView web = webView(group.getChildAt(i)); if (web != null) return web; }
        }
        return null;
    }
    private String evaluate(WebView web, String script) throws Exception {
        ArrayBlockingQueue<String> result = new ArrayBlockingQueue<>(1);
        runOnMainSync(() -> web.evaluateJavascript(script, result::add));
        String value = result.poll(10, TimeUnit.SECONDS);
        if (value == null) throw new IOException("WebView evaluation timed out");
        return value;
    }
    private void codecChecks() throws Exception {
        File root = Files.createTempDirectory(getTargetContext().getCacheDir().toPath(), "codec-check-").toFile();
        try {
            String image;
            try (InputStream in = getTargetContext().getAssets().open("assets/icons/physics-1024.png")) {
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                byte[] buffer = new byte[8192];
                for (int count; (count = in.read(buffer)) != -1;) bytes.write(buffer, 0, count);
                image = "data:image/png;base64," + android.util.Base64.encodeToString(bytes.toByteArray(), android.util.Base64.NO_WRAP);
            }
            JSONArray turns = new JSONArray().put(new JSONObject().put("role", "user").put("content", new JSONArray()
                    .put(new JSONObject().put("type", "text").put("text", "题干"))
                    .put(new JSONObject().put("type", "image_url").put("image_url", new JSONObject().put("url", image)))));
            CodexImages prepared = CodexImages.prepare(turns, root);
            if (prepared.files.size() != 1 || prepared.messages.toString().contains("base64") || !prepared.messages.toString().contains("附图 1")) throw new IOException("Image binding failed");
            turns.getJSONObject(0).getJSONArray("content").getJSONObject(1).getJSONObject("image_url").put("url", "data:image/png;base64,YmFk");
            try { CodexImages.prepare(turns, root); throw new AssertionError("Invalid image accepted"); } catch (IOException expected) {}
            String event = "{\"type\":\"item.completed\",\"item\":{\"type\":\"agent_message\",\"text\":\"answer\"}}\n";
            try { CodexReply.finalEvent(event); throw new AssertionError("Truncated reply accepted"); } catch (IOException expected) {}
            if (!"answer".equals(CodexReply.finalEvent(event + "{\"type\":\"turn.completed\"}\n"))) throw new AssertionError();
            try { CodexReply.finalEvent(event + "{\"type\":\"error\"}\n{\"type\":\"turn.completed\"}\n"); throw new AssertionError("Failed reply accepted"); } catch (IOException expected) {}
        } finally { CodexCliClient.deleteTree(root); }
    }
    private boolean saveExport(android.view.accessibility.AccessibilityNodeInfo node) {
        if (node == null) return false;
        CharSequence label = node.getText();
        if (node.isClickable() && label != null && (label.toString().equalsIgnoreCase("Save") || label.toString().equals("保存"))) {
            return node.performAction(android.view.accessibility.AccessibilityNodeInfo.ACTION_CLICK);
        }
        for (int i = 0; i < node.getChildCount(); i++) if (saveExport(node.getChild(i))) return true;
        return false;
    }
    private void exportChecks() throws Exception {
        // Recovery payloads must survive activity/process recreation byte for byte.
        for (String raw : new String[]{"", "{\"schema\":99}", "{\"备注\":\"未保存", "not-json\n"}) {
            try { ProgressExport.validate(raw, false); throw new AssertionError("Malformed normal export accepted"); }
            catch (IOException expected) {}
            File target = File.createTempFile("raw-progress-", ".json", getTargetContext().getCacheDir());
            ProgressExport recovery = ProgressExport.prepare(getTargetContext(), raw, true);
            try {
                new ProgressExport(getTargetContext(), recovery.id).select(android.net.Uri.fromFile(target), 0);
                ProgressExport.Outcome outcome = new ProgressExport(getTargetContext(), recovery.id).resume();
                if (!outcome.saved || !java.util.Arrays.equals(raw.getBytes(StandardCharsets.UTF_8), Files.readAllBytes(target.toPath()))) throw new AssertionError("Raw export changed bytes");
            } finally { recovery.discard(); target.delete(); }
        }
        try { ProgressExport.validate("x".repeat(8_388_609), true); throw new AssertionError("Oversized raw export accepted"); }
        catch (IOException expected) {}
        String json = new JSONObject().put("app", "gaokao-physics").put("note", "恢复导出测试").toString();
        File destination = File.createTempFile("progress-export-test-", ".json", getTargetContext().getCacheDir());
        ProgressExport prepared = ProgressExport.prepare(getTargetContext(), json);
        try {
            ProgressExport restored = new ProgressExport(getTargetContext(), prepared.id);
            if (restored.resume() != null) throw new AssertionError("Picker has not returned yet");
            restored.select(android.net.Uri.fromFile(destination), 0);
            // Recreate again after the selected destination was journaled.
            ProgressExport resumed = new ProgressExport(getTargetContext(), prepared.id);
            ProgressExport.Outcome outcome = resumed.resume();
            if (!outcome.saved || !json.equals(new String(Files.readAllBytes(destination.toPath()), StandardCharsets.UTF_8))) throw new AssertionError("Export snapshot not recovered");
            Files.write(destination.toPath(), "already-saved".getBytes(StandardCharsets.UTF_8));
            if (!new ProgressExport(getTargetContext(), prepared.id).resume().saved
                    || !"already-saved".equals(new String(Files.readAllBytes(destination.toPath()), StandardCharsets.UTF_8))) throw new AssertionError("Repeated resume rewrote a completed export");
        } finally { prepared.discard(); destination.delete(); }
        ProgressExport cancelled = ProgressExport.prepare(getTargetContext(), json);
        try {
            cancelled.cancel();
            ProgressExport.Outcome outcome = new ProgressExport(getTargetContext(), cancelled.id).resume();
            if (outcome.saved || outcome.error != null) throw new AssertionError("Cancelled export resumed");
        } finally { cancelled.discard(); }
        ProgressExport failed = ProgressExport.prepare(getTargetContext(), json);
        try {
            failed.select(android.net.Uri.fromFile(getTargetContext().getCacheDir()), 0);
            ProgressExport.Outcome outcome = new ProgressExport(getTargetContext(), failed.id).resume();
            if (outcome.saved || outcome.error == null) throw new AssertionError("Write error was not reported");
        } finally { failed.discard(); }
    }
    @Override public void onStart() {
        Bundle result = new Bundle(); int status = Activity.RESULT_CANCELED;
        try {
            codecChecks();
            exportChecks();
            String script;
            try (Socket socket = new Socket("127.0.0.1", Integer.parseInt(arguments.getString("port")))) {
                socket.setSoTimeout(10000);
                socket.getOutputStream().write((arguments.getString("challenge") + "\n").getBytes(StandardCharsets.UTF_8));
                script = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8)).readLine();
            }
            if (script == null) throw new IOException("Test input missing");
            Activity activity = startActivitySync(new Intent(Intent.ACTION_MAIN)
                    .setClassName("cn.gaokao.physics", "cn.gaokao.physics.ReviewActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra("physics-ui-test", true));
            WebView web = webView(activity.getWindow().getDecorView());
            for (int n = 0; n < 200 && !"\"object\"".equals(evaluate(web, "typeof PhysicsTutorModel")); n++) Thread.sleep(100);
            evaluate(web, script);
            for (int n = 0; n < 660; n++) {
                if ("true".equals(arguments.getString("export"))) {
                    android.view.accessibility.AccessibilityNodeInfo root = getUiAutomation().getRootInActiveWindow();
                    if (root != null && root.getPackageName() != null && root.getPackageName().toString().endsWith("documentsui")) saveExport(root);
                }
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
                    if (value.contains("PASS")) status = Activity.RESULT_OK;
                    // Instrumentation.finish kills its target process. Let Chromium finish
                    // its scheduled localStorage write before the upgrade persistence check.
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
