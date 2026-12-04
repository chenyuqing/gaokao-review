package cn.gaokao.chemistry;

/** User-selected file export; no shared-storage permission or model credentials. */
final class ImageExport {
    static final int REQUEST = 713;
    private final android.app.Activity activity;
    private final java.util.concurrent.ExecutorService worker = java.util.concurrent.Executors.newSingleThreadExecutor();
    private java.util.function.BiConsumer<Boolean,String> reply;
    private byte[] pending;
    private boolean busy, closed;
    ImageExport(android.app.Activity activity) { this.activity=activity; }
    void start(String dataUrl, java.util.function.BiConsumer<Boolean,String> callback) {
        activity.runOnUiThread(()->{
            if(busy){callback.accept(false,"请先完成上一次图片保存");return;}
            busy=true;reply=callback;
            worker.execute(()->{
                try {
                    if(dataUrl.length()>22_369_700)throw new java.io.IOException("图片超过16 MB");
                    int comma=dataUrl.indexOf(',');if(comma<0)throw new java.io.IOException("图片格式无效");
                    String header=dataUrl.substring(0,comma),mime,ext;
                    switch(header){
                        case "data:image/png;base64": mime="image/png";ext="png";break;
                        case "data:image/jpeg;base64": mime="image/jpeg";ext="jpg";break;
                        case "data:image/webp;base64": mime="image/webp";ext="webp";break;
                        default:throw new java.io.IOException("不支持的图片格式");
                    }
                    byte[] bytes=android.util.Base64.decode(dataUrl.substring(comma+1),android.util.Base64.DEFAULT);
                    if(bytes.length>16_777_216)throw new java.io.IOException("图片超过16 MB");
                    android.graphics.BitmapFactory.Options options=new android.graphics.BitmapFactory.Options();options.inJustDecodeBounds=true;
                    android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.length,options);
                    if(options.outWidth<=0||options.outHeight<=0||(long)options.outWidth*options.outHeight>40_000_000)throw new java.io.IOException("图片尺寸无效或过大");
                    activity.runOnUiThread(()->{
                        if(closed)return;pending=bytes;
                        try {activity.startActivityForResult(new android.content.Intent(android.content.Intent.ACTION_CREATE_DOCUMENT)
                            .addCategory(android.content.Intent.CATEGORY_OPENABLE).setType(mime)
                            .putExtra(android.content.Intent.EXTRA_TITLE,"西瓜助教-"+System.currentTimeMillis()+"."+ext),REQUEST);}
                        catch(Exception error){finish(false,"此设备没有文件保存应用");}
                    });
                }catch(Exception error){activity.runOnUiThread(()->finish(false,"图片保存准备失败，请重试"));}
            });
        });
    }
    void result(int result, android.content.Intent data) {
        if(!busy||pending==null){android.widget.Toast.makeText(activity,"图片保存已中断，请重新保存",android.widget.Toast.LENGTH_LONG).show();return;}
        if(result!=android.app.Activity.RESULT_OK||data==null||data.getData()==null){finish(false,null);return;}
        byte[] bytes=pending;pending=null;android.net.Uri uri=data.getData();
        worker.execute(()->{
            try(java.io.OutputStream out=activity.getContentResolver().openOutputStream(uri,"wt")){
                if(out==null)throw new java.io.IOException();out.write(bytes);out.flush();activity.runOnUiThread(()->finish(true,null));
            }catch(Exception error){activity.runOnUiThread(()->finish(false,"图片保存失败，请检查目标位置"));}
        });
    }
    private void finish(boolean saved,String error){pending=null;busy=false;var callback=reply;reply=null;if(!closed&&callback!=null)callback.accept(saved,error);}
    void close(){closed=true;pending=null;reply=null;worker.shutdown();}
}
