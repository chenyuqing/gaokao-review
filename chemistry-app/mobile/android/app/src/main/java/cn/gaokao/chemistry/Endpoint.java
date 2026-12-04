// Adapted from FrontierAgent android-v0.8.0 for the chemistry tutor. Apache-2.0.
package cn.gaokao.chemistry;

import java.net.URI;
import java.util.Locale;

/** Public services require TLS; HTTP is limited to an explicitly configured local gateway. */
public final class Endpoint {
    private Endpoint() {}

    public static boolean localHost(String host) {
        if (host == null) return false;
        String h=host.toLowerCase(Locale.ROOT).replaceAll("^\\[|\\]$", "");
        if (h.equals("localhost")||h.endsWith(".localhost")||h.endsWith(".local")||h.equals("::1")) return true;
        if (h.matches("^(fc|fd)[0-9a-f]{2}:.*")||h.matches("^fe[89ab][0-9a-f]:.*")) return true;
        String[] parts=h.split("\\."); if(parts.length!=4)return false;
        int[] n=new int[4];
        try { for(int i=0;i<4;i++){if(!parts[i].matches("[0-9]{1,3}"))return false;n[i]=Integer.parseInt(parts[i]);if(n[i]>255)return false;} }
        catch(NumberFormatException e){return false;}
        return n[0]==127||n[0]==10||(n[0]==192&&n[1]==168)||(n[0]==172&&n[1]>=16&&n[1]<=31)||(n[0]==169&&n[1]==254);
    }

    public static String base(String value) {
        String clean = value.trim().replaceAll("/+$", "");
        URI uri;
        try { uri = URI.create(clean); }
        catch (IllegalArgumentException e) { throw new IllegalArgumentException("接口地址格式不正确"); }
        boolean scheme="https".equalsIgnoreCase(uri.getScheme())||("http".equalsIgnoreCase(uri.getScheme())&&localHost(uri.getHost()));
        if (!scheme || uri.getHost() == null || uri.getRawUserInfo() != null || uri.getFragment() != null || uri.getQuery() != null) {
            throw new IllegalArgumentException("请填写 HTTPS 或本机、局域网 HTTP 地址，不要包含密钥、查询参数或锚点");
        }
        for(String suffix:new String[]{"/chat/completions","/responses","/models","/images/generations"}){
            if(clean.endsWith(suffix)){clean=clean.substring(0,clean.length()-suffix.length());break;}
        }
        return clean;
    }
    public static String completions(String value) { return base(value)+"/chat/completions"; }
    public static String resource(String value, String resource) { return base(value)+"/"+resource; }
}
