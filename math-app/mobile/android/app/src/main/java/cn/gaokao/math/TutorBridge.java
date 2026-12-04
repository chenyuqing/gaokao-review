package cn.gaokao.math;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import org.json.JSONObject;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import java.net.HttpURLConnection;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.concurrent.*;

final class TutorBridge {
    private final ReviewActivity context;
    private final WebView view;
    private final ExecutorService workers = Executors.newFixedThreadPool(3);
    private final ConcurrentHashMap<String, Job> jobs = new ConcurrentHashMap<>();
    private final SharedPreferences secrets;
    private volatile boolean closed;
    TutorBridge(ReviewActivity context, WebView view) {
        this.context=context; this.view=view;
        secrets=context.getSharedPreferences("tutor-secrets",Context.MODE_PRIVATE);
    }
    static final class Job {
        volatile boolean stopped;
        int responseLimit=8_388_608;
        volatile HttpURLConnection http;
        volatile CodexCliClient cli;
        void cancel(){stopped=true;if(http!=null)http.disconnect();if(cli!=null)cli.cancel();}
    }
    private synchronized SecretKey wrappingKey() throws Exception {
        KeyStore store=KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        String alias="math.tutor.keys";
        if(!store.containsAlias(alias)){
            KeyGenerator gen=KeyGenerator.getInstance("AES","AndroidKeyStore");
            gen.init(new KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
            gen.generateKey();
        }
        return (SecretKey)store.getKey(alias,null);
    }
    private byte[] aad(String ref,String base){return (ref+"\n"+base).getBytes(StandardCharsets.UTF_8);}
    private void save(String ref,String base,String key) throws Exception {
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE,wrappingKey());cipher.updateAAD(aad(ref,base));
        String blob=Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)+"."+Base64.encodeToString(cipher.doFinal(key.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);
        if(!secrets.edit().putString(ref,blob).commit())throw new IOException("密钥未保存");
    }
    private String key(String ref,String base) throws Exception {
        String blob=secrets.getString(ref,null);
        if(blob==null)throw new IOException("请在模型设置中输入密钥");
        String[] parts=blob.split("\\.");
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE,wrappingKey(),new GCMParameterSpec(128,Base64.decode(parts[0],Base64.DEFAULT)));
        cipher.updateAAD(aad(ref,base));
        return new String(cipher.doFinal(Base64.decode(parts[1],Base64.DEFAULT)),StandardCharsets.UTF_8);
    }
    @JavascriptInterface public void postMessage(String raw) {
        if(closed)return;
        try {
            JSONObject m=new JSONObject(raw);String id=m.getString("id");
            if(!id.matches("[0-9a-f]{32}"))return;
            if(raw.length()>("saveImage".equals(m.optString("op"))?23_000_000:12_582_912)){reply(id,null,"本次上下文过大，请减少附带内容");return;}
            if("cancel".equals(m.optString("op"))){Job job=jobs.get(m.optString("target"));if(job!=null)job.cancel();return;}
            if("shareProgress".equals(m.optString("op"))){
                String json=m.getString("json");
                if(json.getBytes(StandardCharsets.UTF_8).length>8_388_608||!"gaokao-math".equals(new JSONObject(json).optString("app"))){reply(id,null,"学习记录格式无效");return;}
                context.shareProgress(json,(saved,error)->{try{reply(id,new JSONObject().put("shared",saved),error);}catch(Exception ignored){}});
                return;
            }
            if("saveImage".equals(m.optString("op"))){
                context.saveImage(m.getString("dataUrl"),(saved,error)->{try{reply(id,new JSONObject().put("shared",saved),error);}catch(Exception ignored){}});return;
            }
            Job job=new Job();jobs.put(id,job);
            workers.execute(()->{
                try {reply(id,perform(m,job),null);}
                catch(Exception e){
                    String msg=e.getMessage();
                    reply(id,null,job.stopped?"已停止":e instanceof IOException && msg!=null?msg:"调用失败，请检查端点、密钥和网络连接");
                } finally {jobs.remove(id);if(job.http!=null)job.http.disconnect();}
            });
        }catch(Exception ignored){}
    }
    private JSONObject perform(JSONObject m,Job job)throws Exception {
        String op=m.getString("op");
        if("appInfo".equals(op)){
            android.content.pm.PackageInfo info=context.getPackageManager().getPackageInfo(context.getPackageName(),0);
            long build=android.os.Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode;
            return new JSONObject().put("version",info.versionName).put("build",String.valueOf(build)).put("platform","Android");
        }
        if("capabilities".equals(op))return new JSONObject().put("cli",CodexCliClient.available(context));
        if("pageImage".equals(op)){
            String src=m.getString("src");
            if(!src.matches("book/(?:practice-a/|practice-b/|answers/|extension/|innovation/)?pages/[0-9]{3}\\.webp"))throw new IOException("原页路径无效");
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();
            try(InputStream in=context.getAssets().open(src)){
                byte[] buffer=new byte[8192];int n;
                while((n=in.read(buffer))!=-1){if(job.stopped)throw new InterruptedException();if(bytes.size()+n>2_097_152)throw new IOException("原页图片超过 2 MB");bytes.write(buffer,0,n);}
            }
            return new JSONObject().put("dataUrl","data:image/webp;base64,"+Base64.encodeToString(bytes.toByteArray(),Base64.NO_WRAP));
        }
        if("downloadImage".equals(op)){
            URL imageURL=new URL(m.getString("url"));if(!"https".equals(imageURL.getProtocol())||imageURL.getUserInfo()!=null)throw new IOException("图片下载地址无效");
            HttpURLConnection conn=(HttpURLConnection)imageURL.openConnection();job.http=conn;
            conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(20000);conn.setReadTimeout(60000);
            if(job.stopped)throw new InterruptedException();
            int code=conn.getResponseCode();if(code<200||code>=300)throw new IOException("图片下载失败 HTTP "+code);
            if(conn.getContentLengthLong()>16_777_216)throw new IOException("图片超过16 MB");
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            try(InputStream in=conn.getInputStream()){byte[] buffer=new byte[8192];int n;while((n=in.read(buffer))!=-1){if(job.stopped)throw new IOException("已停止");if(out.size()+n>16_777_216)throw new IOException("图片超过16 MB");out.write(buffer,0,n);}}
            return new JSONObject().put("base64",Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP));
        }
        JSONObject p=m.getJSONObject("profile");
        String ref=p.getString("keyRef"),base=Endpoint.base(p.getString("baseUrl"));
        if(!ref.matches("[a-f0-9]{32}")||job.stopped)throw new IOException();
        if("saveKey".equals(op)){save(ref,base,m.getString("key"));return new JSONObject();}
        if("deleteKey".equals(op)){if(!secrets.edit().remove(ref).commit())throw new IOException();return new JSONObject();}
        if(!"request".equals(op)&&!"models".equals(op))throw new IOException();
        String token;
        if("models".equals(op)&&!m.optString("key").isEmpty())token=m.getString("key");
        else if(p.optBoolean("noAuth")&&Endpoint.localHost(new URL(base).getHost()))token="";
        else token=key(ref,base);
        if("models".equals(op)){
            HttpURLConnection conn=(HttpURLConnection)new URL(base+"/models").openConnection();job.http=conn;
            if(job.stopped)throw new InterruptedException();
            conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(12000);conn.setReadTimeout(20000);
            conn.setRequestMethod("GET");conn.setRequestProperty("Accept","application/json");
            if(!token.isEmpty())conn.setRequestProperty("Authorization","Bearer "+token);
            int code=conn.getResponseCode();if(code<200||code>=300)throw new IOException(serviceError(conn,code,token));
            return new JSONObject().put("raw",read(conn,job));
        }
        String protocol=p.getString("protocol");
        JSONObject body=m.getJSONObject("body");
        if(body.toString().getBytes(StandardCharsets.UTF_8).length>8_388_608)throw new IOException("本次上下文过大，请减少附带内容");
        if("codex_cli".equals(protocol)){
            if(!base.startsWith("https://")||token.isEmpty())throw new IOException("Codex CLI 需要 HTTPS 和密钥；本地无密钥网关请选择 Chat Completions 或 Responses");
            job.cli=new CodexCliClient(context,base,token,p.getString("model"),p.optString("effort"));
            if(job.stopped)throw new InterruptedException();
            JSONObject result=job.cli.chat(body.getJSONArray("messages"),body.getJSONArray("tools"));
            return new JSONObject().put("raw",result.toString()).put("format","cli");
        }
        if(!"responses".equals(protocol)&&!"chat_completions".equals(protocol)&&!"images".equals(protocol))throw new IOException();
        HttpURLConnection conn=(HttpURLConnection)new URL(base+("images".equals(protocol)?"/images/generations":"responses".equals(protocol)?"/responses":"/chat/completions")).openConnection();
        job.http=conn;
        if(job.stopped)throw new InterruptedException();
        conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(20000);conn.setReadTimeout("images".equals(protocol)?300000:120000);
        job.responseLimit="images".equals(protocol)?33_554_432:8_388_608;
        conn.setDoOutput(true);conn.setRequestMethod("POST");
        if(!token.isEmpty())conn.setRequestProperty("Authorization","Bearer "+token);conn.setRequestProperty("Content-Type","application/json");
        conn.setRequestProperty("Accept","text/event-stream, application/json");
        try(OutputStream out=conn.getOutputStream()){out.write(body.toString().getBytes(StandardCharsets.UTF_8));}
        int code=conn.getResponseCode();if(code<200||code>=300)throw new IOException(serviceError(conn,code,token));
        return new JSONObject().put("raw",read(conn,job)).put("format",ResponseBody.isEventStream(conn.getContentType())?"sse":"json");
    }
    private static String serviceError(HttpURLConnection conn,int code,String token) {
        String prefix="模型服务 HTTP "+code;
        try(InputStream in=conn.getErrorStream()) {
            if(in==null)return prefix;
            ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] bytes=new byte[4096];int n;
            while((n=in.read(bytes))!=-1){if(out.size()+n>65536)return prefix;out.write(bytes,0,n);}
            JSONObject root=new JSONObject(out.toString("UTF-8")),error=root.optJSONObject("error");if(error==null)error=root;
            String detail=error.optString("message",root.optString("message",root.optString("detail","")));
            String errorCode=error.optString("code",""),param=error.optString("param","");
            if(!errorCode.isEmpty()&&!detail.contains(errorCode))detail+=" ["+errorCode+"]";
            if(!param.isEmpty())detail+="（参数："+param+"）";
            if(!token.isEmpty())detail=detail.replace(token,"[密钥已隐藏]");
            detail=detail.replaceAll("(?i)Bearer\\s+[^\\s\"'<>]+","Bearer [密钥已隐藏]")
                .replaceAll("\\bsk-[A-Za-z0-9_-]{8,}","[密钥已隐藏]").replaceAll("[\\s\\p{Cc}]+"," ").trim();
            return detail.isEmpty()?prefix:prefix+"："+detail.substring(0,Math.min(700,detail.length()));
        }catch(Exception ignored){return prefix;}
    }
    private static String read(HttpURLConnection conn,Job job)throws IOException {
        try(InputStream in=conn.getInputStream()){
            return ResponseBody.read(in,ResponseBody.isEventStream(conn.getContentType()),()->job.stopped);
        }
    }
    private void reply(String id,JSONObject result,String error){
        try{
            String js="window.tutorNativeEvent("+new JSONObject().put("id",id).put("result",result).put("error",error)+")";
            view.post(()->{if(!closed)view.evaluateJavascript(js,null);});
        }catch(Exception ignored){}
    }
    void close(){closed=true;for(Job job:jobs.values())job.cancel();workers.shutdownNow();}
}
