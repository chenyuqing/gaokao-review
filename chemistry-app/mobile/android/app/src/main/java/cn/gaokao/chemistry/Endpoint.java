// Adapted from FrontierAgent android-v0.8.0 for the chemistry tutor. Apache-2.0.
package cn.gaokao.chemistry;

import java.net.URI;

/** Only user-configured HTTPS endpoints receive an Authorization header. */
public final class Endpoint {
    private Endpoint() {}

    public static String completions(String value) {
        String clean = value.trim().replaceAll("/+$", "");
        URI uri;
        try { uri = URI.create(clean); }
        catch (IllegalArgumentException e) { throw new IllegalArgumentException("接口地址格式不正确"); }
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null
                || uri.getRawUserInfo() != null || uri.getFragment() != null || uri.getQuery() != null) {
            throw new IllegalArgumentException("请填写 HTTPS 接口地址，不要包含密钥、查询参数或锚点");
        }
        return clean.endsWith("/chat/completions") ? clean : clean + "/chat/completions";
    }

    public static String resource(String value, String resource) {
        String base = completions(value);
        base = base.substring(0, base.length() - "/chat/completions".length());
        for (String suffix : new String[]{"/responses", "/images/generations", "/models"}) {
            if (base.endsWith(suffix)) { base = base.substring(0, base.length() - suffix.length()); break; }
        }
        return base + "/" + resource;
    }

}
