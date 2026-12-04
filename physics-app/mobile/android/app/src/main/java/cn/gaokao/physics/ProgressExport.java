package cn.gaokao.physics;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.AtomicFile;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** A durable snapshot and small result journal, independent of the Activity/WebView. */
final class ProgressExport {
    static final ExecutorService WORKER = Executors.newSingleThreadExecutor();
    static final String FAILED = "学习记录未保存，请重新导出并检查存储空间";
    final String id;
    private final Context context;
    private final AtomicFile snapshot, journal;

    ProgressExport(Context context, String id) {
        if (!id.matches("[a-f0-9-]{36}")) throw new IllegalArgumentException();
        this.context = context.getApplicationContext(); this.id = id;
        File directory = new File(context.getNoBackupFilesDir(), "progress-exports");
        snapshot = new AtomicFile(new File(directory, id + ".json"));
        journal = new AtomicFile(new File(directory, id + ".state"));
    }

    static ProgressExport prepare(Context context, String json) throws Exception {
        return prepare(context, json, false);
    }

    static void validate(String json, boolean raw) throws IOException {
        if (json.getBytes(StandardCharsets.UTF_8).length > 8_388_608) throw new IOException("学习记录超过8 MB");
        if (raw) return;
        try {
            if ("gaokao-physics".equals(new JSONObject(json).optString("app"))) return;
        } catch (org.json.JSONException ignored) {}
        throw new IOException("学习记录格式无效");
    }

    static ProgressExport prepare(Context context, String json, boolean raw) throws Exception {
        validate(json, raw);
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        ProgressExport pending = new ProgressExport(context, UUID.randomUUID().toString());
        File directory = pending.snapshot.getBaseFile().getParentFile();
        if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException(FAILED);
        // Abandoned tasks must not retain exported learning data indefinitely.
        File[] old = directory.listFiles(); long cutoff = System.currentTimeMillis() - 7L * 24 * 60 * 60 * 1000;
        if (old != null) for (File file : old) if (file.lastModified() < cutoff) file.delete();
        try {
            write(pending.snapshot, bytes); write(pending.journal, new JSONObject().put("raw", raw).toString().getBytes(StandardCharsets.UTF_8));
            return pending;
        } catch (Exception failure) { pending.discard(); throw failure; }
    }

    private static void write(AtomicFile file, byte[] bytes) throws IOException {
        FileOutputStream stream = file.startWrite();
        try { stream.write(bytes); file.finishWrite(stream); }
        catch (IOException failure) { file.failWrite(stream); throw failure; }
    }

    private JSONObject state() throws Exception { return new JSONObject(new String(journal.readFully(), StandardCharsets.UTF_8)); }
    private void save(JSONObject state) throws Exception { write(journal, state.toString().getBytes(StandardCharsets.UTF_8)); }

    // Persist only this small journal on the UI thread, before returning the activity result.
    synchronized void select(Uri uri, int flags) throws Exception {
        JSONObject state = state(); boolean retained = false;
        if ((flags & Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION) != 0) {
            try { context.getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_WRITE_URI_PERMISSION); retained = true; }
            catch (SecurityException ignored) { /* The result's temporary grant still permits this write. */ }
        }
        try { save(state.put("uri", uri.toString()).put("retained", retained)); }
        catch (Exception failure) {
            if (retained) release(uri); throw failure;
        }
    }

    static final class Outcome {
        final boolean saved;
        final String error;
        Outcome(boolean saved, String error) { this.saved = saved; this.error = error; }
    }

    /** Null means the system picker is still open. Repeated resumes never truncate a completed export. */
    synchronized Outcome resume() {
        try {
            JSONObject state = state();
            if (state.has("saved")) return new Outcome(state.getBoolean("saved"), state.optString("error", null));
            if (!state.has("uri")) return null;
            Uri uri = Uri.parse(state.getString("uri")); String error = null;
            try {
                byte[] bytes = snapshot.readFully();
                validate(new String(bytes, StandardCharsets.UTF_8), state.optBoolean("raw", false));
                try (java.io.OutputStream out = context.getContentResolver().openOutputStream(uri, "wt")) {
                    if (out == null) throw new IOException();
                    out.write(bytes);
                }
            } catch (Exception failure) { error = FAILED; }
            // Journal the outcome before releasing access or deleting the snapshot.
            save(state.put("saved", error == null).put("error", error));
            if (state.optBoolean("retained")) release(uri);
            snapshot.delete();
            return new Outcome(error == null, error);
        } catch (Exception failure) { return new Outcome(false, FAILED); }
    }

    synchronized void cancel() {
        try { save(new JSONObject().put("saved", false)); } catch (Exception ignored) {}
        snapshot.delete();
    }

    private void release(Uri uri) {
        try { context.getContentResolver().releasePersistableUriPermission(uri, Intent.FLAG_GRANT_WRITE_URI_PERMISSION); }
        catch (SecurityException ignored) {}
    }

    synchronized void discard() { snapshot.delete(); journal.delete(); }
}
