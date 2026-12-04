package cn.gaokao.math;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.function.BooleanSupplier;

/** Bounds the wire response, including SSE framing, independently of the final answer. */
final class ResponseBody {
    static boolean isEventStream(String contentType) {
        return contentType != null && contentType.split(";", 2)[0].trim()
                .toLowerCase(Locale.ROOT).equals("text/event-stream");
    }

    static String read(InputStream input, boolean eventStream, BooleanSupplier stopped) throws IOException {
        int limit = (eventStream ? 32 : 4) * 1024 * 1024;
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] bytes = new byte[8192];
        while (true) {
            if (stopped.getAsBoolean()) throw new IOException("已停止");
            int count = input.read(bytes);
            if (count == -1) break;
            if (output.size() + count > limit) {
                throw new IOException(eventStream ? "模型流式响应超过 32 MB，请缩小提问范围" : "模型响应超过 4 MB，请缩小提问范围");
            }
            output.write(bytes, 0, count);
        }
        if (output.size() == 0) throw new IOException("模型服务返回了空响应，请重试");
        try {
            return StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(output.toByteArray())).toString();
        } catch (CharacterCodingException error) {
            throw new IOException("模型响应不是有效 UTF-8，请检查服务商接口", error);
        }
    }
}
