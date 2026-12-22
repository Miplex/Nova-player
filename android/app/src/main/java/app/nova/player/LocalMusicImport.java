package app.nova.player;

import android.content.Context;
import android.database.Cursor;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import com.getcapacitor.JSObject;
import java.io.*;
import java.util.UUID;

final class LocalMusicImport {
    private LocalMusicImport(){}
    static File files(Context c){File dir=new File(c.getFilesDir(),"nova-music");if(!dir.isDirectory()&&!dir.mkdirs())throw new IllegalStateException("Music storage could not be opened");return dir;}
    static JSObject copy(Context c, Uri uri) throws IOException {
        if(!"content".equals(uri.getScheme()))throw new IOException("Only Android document picker audio is accepted.");
        String name="Track";long reported=-1;
        try(Cursor cursor=c.getContentResolver().query(uri,new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE},null,null,null)){
            if(cursor!=null&&cursor.moveToFirst()){
                if(!cursor.isNull(0))name=cursor.getString(0);
                if(!cursor.isNull(1))reported=cursor.getLong(1);
            }
        }
        String mime=c.getContentResolver().getType(uri);
        boolean audioMime=mime!=null&&(mime.startsWith("audio/")||mime.equals("application/ogg"));
        if(!audioMime&&!name.toLowerCase(java.util.Locale.ROOT).matches(".*\\.(mp3|wav|wave|ogg|oga|flac|m4a|aac|opus|aif|aifc|aiff|mp4|webm|xm)$"))throw new IOException("Select a supported audio file.");
        if(reported>0 && reported>files(c).getUsableSpace())throw new IOException("Not enough space to import audio.");
        String id=UUID.randomUUID().toString();
        File dir=files(c), source=new File(dir,id+".audio"), wav=new File(dir,id+".wav"), art=new File(dir,id+".jpg");
        boolean committed=false;
        try {
            long size=0;
            try(InputStream in=c.getContentResolver().openInputStream(uri);OutputStream out=new BufferedOutputStream(new FileOutputStream(source))){
                if(in==null)throw new IOException("File could not be opened.");
                byte[] chunk=new byte[65536];int n;
                while((n=in.read(chunk))!=-1){size+=n;out.write(chunk,0,n);}
            }
            if(size==0)throw new IOException("Empty audio file.");
            JSObject track = new JSObject();track.put("id",id);track.put("size",size);
            track.put("title",name.replaceFirst("\\.[^.]+$",""));track.put("artist","Unknown artist");
            track.put("album","Unknown album");track.put("genre","Uncategorized");track.put("duration",0);
            try(RandomAccessFile signature=new RandomAccessFile(source,"r")){
                byte[] magic=new byte[17];signature.readFully(magic);
                if(new String(magic,java.nio.charset.StandardCharsets.US_ASCII).equals("Extended Module: ")){
                    track.put("genre","Tracker");track.put("nativeFile",source.getName());track.put("moduleUri",Uri.fromFile(source).toString());committed=true;return track;
                }
            }catch(EOFException ignored){}
            // Read original tags before an AIFF PCM container conversion can remove them.
            try(MediaMetadataRetriever metadata=new MediaMetadataRetriever()){
                metadata.setDataSource(source.getAbsolutePath());
                tag(track,metadata,"title",MediaMetadataRetriever.METADATA_KEY_TITLE);tag(track,metadata,"artist",MediaMetadataRetriever.METADATA_KEY_ARTIST);
                tag(track,metadata,"album",MediaMetadataRetriever.METADATA_KEY_ALBUM);tag(track,metadata,"genre",MediaMetadataRetriever.METADATA_KEY_GENRE);
                number(track,metadata,"duration",MediaMetadataRetriever.METADATA_KEY_DURATION,1000);
                number(track,metadata,"year",MediaMetadataRetriever.METADATA_KEY_YEAR,1);
                number(track,metadata,"trackNumber",MediaMetadataRetriever.METADATA_KEY_CD_TRACK_NUMBER,1);
                byte[] data=metadata.getEmbeddedPicture();
                if(data!=null&&data.length<=5_000_000&&writeCover(data,art))track.put("artwork",Uri.fromFile(art).toString());
            }catch(RuntimeException|IOException e){ /* Extractor in Media3 may handle streams that don't carry Android metadata. */ }
            File playable=AiffPcm.convertIfAiff(source,wav)?wav:source;
            if(playable==wav)source.delete();
            track.put("nativeFile",playable.getName());
            committed=true;
            return track;
        }finally{if(!committed){source.delete();wav.delete();art.delete();}}
    }
    private static boolean writeCover(byte[] data,File file) throws IOException {
        BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;
        BitmapFactory.decodeByteArray(data,0,data.length,o);
        if(o.outWidth<=0||o.outHeight<=0||o.outWidth>18000||o.outHeight>18000)return false;
        o.inJustDecodeBounds=false;o.inSampleSize=1;
        while(Math.max(o.outWidth,o.outHeight)/o.inSampleSize>700)o.inSampleSize*=2;
        Bitmap bitmap=BitmapFactory.decodeByteArray(data,0,data.length,o);
        if(bitmap==null)return false;
        try(OutputStream out=new FileOutputStream(file)){return bitmap.compress(Bitmap.CompressFormat.JPEG,88,out);}
        finally{bitmap.recycle();}
    }
    private static void tag(JSObject track,MediaMetadataRetriever r,String key,int type){
        String text=r.extractMetadata(type);if(text!=null&&!text.isBlank())track.put(key,text.strip().substring(0,Math.min(text.strip().length(),280)));
    }
    private static void number(JSObject track,MediaMetadataRetriever r,String key,int type,int denominator){
        try{String val=r.extractMetadata(type);if(val!=null){double n=Double.parseDouble(val.split("/")[0])/denominator;if(n>0)track.put(key,n);}}
        catch(NumberFormatException ignored){}
    }
}
