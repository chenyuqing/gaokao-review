// Adapted from FrontierAgent android-v0.8.0 for the mathematics tutor. Apache-2.0.
package cn.gaokao.math;

import org.json.JSONArray;
import org.json.JSONObject;
import java.io.IOException;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/** Codex performs inference; FA owns the phone's explicitly exposed tools. */
final class CodexReply {
    static final String INSTRUCTIONS = "Act as a high-school mathematics tutor. Follow the system message in the conversation. "
            + "Never use Codex built-in tools. Return the student-facing answer in content. "
            + "Your complete final response must be a JSON object with both content and tool_calls. "
            + "With no supplied tools, use exactly {\"content\":\"your answer\",\"tool_calls\":[]}. "
            + "A request to answer briefly or with a number applies to content, never to the JSON envelope.";
    static JSONObject schema() throws Exception {
        JSONObject call = new JSONObject().put("type", "object").put("additionalProperties", false)
                .put("properties", new JSONObject().put("name", new JSONObject().put("type", "string"))
                        .put("arguments_json", new JSONObject().put("type", "string")))
                .put("required", new JSONArray().put("name").put("arguments_json"));
        return new JSONObject().put("type", "object").put("additionalProperties", false)
                .put("properties", new JSONObject().put("content", new JSONObject().put("type", "string"))
                        .put("tool_calls", new JSONObject().put("type", "array").put("items", call)))
                .put("required", new JSONArray().put("content").put("tool_calls"));
    }

    static JSONObject parse(String raw, JSONArray tools) throws Exception {
        JSONObject value = new JSONObject(raw);
        if (!(value.opt("content") instanceof String) || !(value.opt("tool_calls") instanceof JSONArray)) {
            throw new IOException("Codex CLI 未返回约定的回答格式，请确认模型支持结构化输出");
        }
        Set<String> allowed = new HashSet<>();
        for (int i = 0; i < tools.length(); i++) allowed.add(tools.getJSONObject(i).getJSONObject("function").getString("name"));
        JSONArray normalized = new JSONArray(), calls = value.getJSONArray("tool_calls");
        int otherCalls = 0;
        for (int i = 0; i < calls.length(); i++) if (!"generate_learning_images".equals(calls.getJSONObject(i).optString("name"))) otherCalls++;
        if (otherCalls > 8) throw new IOException("Codex CLI 单次查询过多，请缩小任务");
        for (int i = 0; i < calls.length(); i++) {
            JSONObject call = calls.getJSONObject(i);
            if (!(call.opt("name") instanceof String) || !allowed.contains(call.getString("name"))
                    || !(call.opt("arguments_json") instanceof String)) {
                throw new IOException("Codex CLI 请求了未提供的工具或参数格式不兼容");
            }
            String arguments = new JSONObject(call.getString("arguments_json")).toString();
            normalized.put(new JSONObject().put("id", "call_" + UUID.randomUUID()).put("type", "function")
                    .put("function", new JSONObject().put("name", call.getString("name")).put("arguments", arguments)));
        }
        return new JSONObject().put("role", "assistant").put("content", value.getString("content"))
                .put("tool_calls", normalized);
    }

    static String finalEvent(String events) throws Exception {
        String answer = null;
        boolean completed = false, failed = false;
        for (String line : events.split("\n")) {
            JSONObject event;
            try { event = new JSONObject(line); } catch (org.json.JSONException ignored) { continue; }
            String type = event.optString("type");
            if ("turn.started".equals(type)) { completed = false; failed = false; answer = null; }
            if ("turn.completed".equals(type)) completed = true;
            if ("turn.failed".equals(type) || "error".equals(type)) failed = true;
            JSONObject item = event.optJSONObject("item");
            if ("item.completed".equals(type) && item != null && java.util.Arrays.asList("command_execution", "mcp_tool_call", "web_search", "file_change").contains(item.optString("type"))) failed = true;
            if ("item.completed".equals(event.optString("type")) && item != null && "agent_message".equals(item.optString("type"))) {
                answer = item.getString("text");
            }
        }
        if (!completed || failed || answer == null || answer.trim().isEmpty()) throw new IOException("Codex CLI 未返回完整回答，请检查服务商连接与结构化输出支持");
        return answer;
    }
}
