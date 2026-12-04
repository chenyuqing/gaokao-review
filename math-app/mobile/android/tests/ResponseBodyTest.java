package cn.gaokao.math;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Arrays;

public final class ResponseBodyTest {
    private static byte[] body(int count) {
        byte[] bytes = new byte[count]; Arrays.fill(bytes, (byte)'a'); return bytes;
    }
    private static void accepts(int size, boolean stream) throws Exception {
        if (ResponseBody.read(new ByteArrayInputStream(body(size)), stream, () -> false).length() != size) throw new AssertionError();
    }
    private static void rejects(byte[] body, boolean stream, boolean stopped, String message) throws Exception {
        try {
            ResponseBody.read(new ByteArrayInputStream(body), stream, () -> stopped);
            throw new AssertionError("Expected " + message);
        } catch (IOException error) {
            if (!error.getMessage().contains(message)) throw new AssertionError(error);
        }
    }
    public static void main(String[] args) throws Exception {
        int mib = 1024 * 1024;
        accepts(4*mib, false); accepts(9*mib, true); accepts(32*mib, true);
        rejects(body(4*mib+1), false, false, "4 MB");
        rejects(body(32*mib+1), true, false, "32 MB");
        rejects(new byte[0], true, false, "空响应");
        rejects(new byte[]{(byte)0xc3, 0x28}, true, false, "UTF-8");
        rejects(body(10), true, true, "已停止");
        if (!ResponseBody.isEventStream("Text/Event-Stream; charset=utf-8")
                || ResponseBody.isEventStream(null) || ResponseBody.isEventStream("application/json")) throw new AssertionError();
        System.out.println("PASS: response limits, empty, cancellation, UTF-8 and SSE content type");
    }
}
