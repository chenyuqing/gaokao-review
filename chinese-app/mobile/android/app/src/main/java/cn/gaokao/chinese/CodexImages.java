package cn.gaokao.chinese;

import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;

/** Keep image bytes out of the textual prompt and bind each attachment to its turn. */
final class CodexImages {
    final JSONArray messages = new JSONArray();
    final List<File> files = new ArrayList<>();

    static CodexImages prepare(JSONArray input, File directory) throws Exception {
        CodexImages result = new CodexImages();
        for (int i = 0; i < input.length(); i++) {
            JSONObject message = input.getJSONObject(i);
            String role = message.getString("role");
            if (!java.util.Arrays.asList("system", "user", "assistant").contains(role)) throw new IOException("Codex CLI 消息角色无效");
            Object content = message.get("content");
            if (content instanceof String) {
                result.messages.put(new JSONObject().put("role", role).put("content", content));
                continue;
            }
            if (!role.equals("user") || !(content instanceof JSONArray)) throw new IOException("Codex CLI 消息内容无效");
            JSONArray parts = (JSONArray) content;
            StringBuilder text = new StringBuilder();
            for (int j = 0; j < parts.length(); j++) {
                JSONObject part = parts.getJSONObject(j);
                if (part.optString("type").equals("text")) { text.append(part.getString("text")).append('\n'); continue; }
                if (!part.optString("type").equals("image_url") || result.files.size() >= 3) throw new IOException("Codex CLI 原页图片格式无效或超过三幅");
                String url = part.getJSONObject("image_url").getString("url"), extension;
                if (url.startsWith("data:image/webp;base64,")) extension = "webp";
                else if (url.startsWith("data:image/png;base64,")) extension = "png";
                else if (url.startsWith("data:image/jpeg;base64,")) extension = "jpg";
                else throw new IOException("Codex CLI 无法读取原页图片");
                byte[] bytes;
                try { bytes = Base64.decode(url.substring(url.indexOf(',') + 1), Base64.NO_WRAP); }
                catch (IllegalArgumentException error) { throw new IOException("Codex CLI 无法读取原页图片"); }
                if (bytes.length == 0 || bytes.length > 2_097_152) throw new IOException("Codex CLI 原页图片大小无效");
                boolean valid = extension.equals("webp") ? matches(bytes, 0, 82, 73, 70, 70) && matches(bytes, 8, 87, 69, 66, 80)
                        : extension.equals("png") ? matches(bytes, 0, 137, 80, 78, 71, 13, 10, 26, 10) : matches(bytes, 0, 255, 216, 255);
                if (!valid) throw new IOException("Codex CLI 原页图片内容无效");
                int number = result.files.size() + 1;
                File file = new File(directory, "page-" + number + "." + extension);
                Files.write(file.toPath(), bytes); result.files.add(file);
                text.append("【本条消息对应附图 ").append(number).append("，请结合这幅原页及本条题干回答。】\n");
            }
            result.messages.put(new JSONObject().put("role", role).put("content", text.toString()));
        }
        return result;
    }

    private static boolean matches(byte[] bytes, int offset, int... signature) {
        if (bytes.length < offset + signature.length) return false;
        for (int i = 0; i < signature.length; i++) if ((bytes[offset + i] & 255) != signature[i]) return false;
        return true;
    }
}
