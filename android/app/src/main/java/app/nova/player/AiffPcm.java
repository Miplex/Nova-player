package app.nova.player;

import java.io.File;
import java.io.RandomAccessFile;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

final class AiffPcm {
    private AiffPcm(){}
    private static String tag(RandomAccessFile in) throws IOException {
        byte[] s=new byte[4];in.readFully(s);return new String(s,StandardCharsets.US_ASCII);
    }
    private static void u32(RandomAccessFile out,long value) throws IOException {out.writeInt(Integer.reverseBytes((int)value));}
    private static void u16(RandomAccessFile out,int value) throws IOException {out.writeShort(Short.reverseBytes((short)value));}
    static boolean convertIfAiff(File source, File wav) throws IOException {
        try(RandomAccessFile in=new RandomAccessFile(source,"r")){
            if(in.length()<12 || !"FORM".equals(tag(in)))return false;
            in.skipBytes(4); String type=tag(in);
            if(!type.equals("AIFF")&&!type.equals("AIFC"))return false;
            int channels=0,bits=0,rate=0;long start=-1,length=0;boolean little=false;
            while(in.getFilePointer()+8<=in.length()){
                String chunk=tag(in);long size=Integer.toUnsignedLong(in.readInt());long pos=in.getFilePointer(), end=pos+size;
                if(end>in.length())throw new IOException("Truncated AIFF.");
                if(chunk.equals("COMM")&&size>=18){
                    channels=in.readUnsignedShort();in.skipBytes(4);bits=in.readUnsignedShort();
                    int exp=(in.readUnsignedShort()&0x7fff)-16383;
                    double first=Integer.toUnsignedLong(in.readInt())/2147483648d;
                    double second=Integer.toUnsignedLong(in.readInt())/Math.pow(2,63);
                    rate=(int)Math.round(Math.scalb(first+second,exp));
                    if(type.equals("AIFC")){
                        if(size<22)throw new IOException("Corrupt AIFC.");
                        String codec=tag(in);little=codec.equals("sowt");
                        if(!little&&!codec.equals("NONE")&&!codec.equals("twos"))throw new IOException("Compressed AIFC is not supported.");
                    }
                } else if(chunk.equals("SSND")&&size>=8){
                    long offset=Integer.toUnsignedLong(in.readInt());in.skipBytes(4);start=pos+8+offset;length=end-start;
                }
                in.seek(end+(size&1));
            }
            if(channels<1||channels>8||rate<1000||rate>384000||start<0||length<1||length>Integer.MAX_VALUE-60||!(bits==8||bits==16||bits==24||bits==32))throw new IOException("Unsupported AIFF PCM parameters.");
            int bytes=bits/8;length-=length%(channels*bytes);
            try(RandomAccessFile out=new RandomAccessFile(wav,"rw")){
                out.setLength(0);out.writeBytes("RIFF");u32(out,36+length+(length&1));out.writeBytes("WAVEfmt ");
                u32(out,16);u16(out,1);u16(out,channels);u32(out,rate);u32(out,(long)rate*channels*bytes);
                u16(out,channels*bytes);u16(out,bits);out.writeBytes("data");u32(out,length);
                in.seek(start);byte[] buffer=new byte[49152];long remaining=length;
                while(remaining>0){
                    int count=(int)Math.min(remaining,buffer.length);in.readFully(buffer,0,count);
                    if(bytes==1){for(int i=0;i<count;i++)buffer[i]^=(byte)128;}
                    else if(!little){for(int i=0;i<count;i+=bytes)for(int j=0;j<bytes/2;j++){byte t=buffer[i+j];buffer[i+j]=buffer[i+bytes-1-j];buffer[i+bytes-1-j]=t;}}
                    out.write(buffer,0,count);remaining-=count;
                }
                if((length&1)==1)out.write(0);
            }
            return true;
        }
    }
}
