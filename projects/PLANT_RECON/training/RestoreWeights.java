import java.io.*;
import java.security.*;
import java.util.zip.*;

/** Research-only streaming decoder. Supply trusted package and output digests.
 * Write to a fresh private temporary file, then install only after success. */
public final class RestoreWeights {
    private static void check(boolean ok) throws IOException {
        if (!ok) throw new IOException("Invalid or damaged model");
    }
    private static int number(DataInputStream in) throws IOException {
        int n = Integer.reverseBytes(in.readInt());
        check(n >= 0);
        return n;
    }
    private static void copy(DataInputStream in, OutputStream out, int count) throws IOException {
        byte[] buf = new byte[32768];
        while (count > 0) {
            int n = Math.min(buf.length, count);
            in.readFully(buf, 0, n);
            out.write(buf, 0, n);
            count -= n;
        }
    }
    public static void restore(InputStream source, OutputStream dest, byte[] archiveSha, byte[] modelSha)
            throws IOException, GeneralSecurityException {
        MessageDigest archive = MessageDigest.getInstance("SHA-256");
        MessageDigest model = MessageDigest.getInstance("SHA-256");
        MessageDigest payload = MessageDigest.getInstance("SHA-256");
        DigestInputStream signed = new DigestInputStream(new BufferedInputStream(source), archive);
        byte[] header = new byte[32];
        new DataInputStream(signed).readFully(header);
        DataInputStream in = new DataInputStream(new DigestInputStream(signed, payload));
        BufferedOutputStream out = new BufferedOutputStream(new DigestOutputStream(dest, model));
        check(in.readInt() == 0x50523133);
        int left = number(in), spans = number(in);
        check(left <= 150000000 && spans <= 10000 && spans > 0);
        for (int i=0; i<spans; i++) {
            int gap = number(in), size = number(in);
            check(gap <= left && size <= left-gap && size >= 4096 && size%4 == 0);
            copy(in, out, gap);
            left -= gap + size;
            int compressed = number(in), count = size/2, width = (count+7)/8;
            check(compressed <= count+65536 && count <= 16000000);
            byte[] packed = new byte[compressed], high = new byte[count], low = new byte[5*width];
            in.readFully(packed);
            Inflater z = new Inflater();
            try {
                z.setInput(packed);
                int offset = 0;
                while (offset < count) {
                    int n = z.inflate(high, offset, count-offset);
                    check(n > 0);
                    offset += n;
                }
                check(z.inflate(new byte[1]) == 0 && z.finished() && z.getRemaining()==0);
            } catch (DataFormatException e) {
                throw new IOException(e);
            } finally { z.end(); }
            in.readFully(low);
            byte[] buffer = new byte[32768];
            for (int j=0; j<count; j++) {
                int value = 0;
                for (int bit=0; bit<5; bit++)
                    value |= ((low[bit*width+j/8] >>> (7-j%8)) & 1) << (bit+3);
                int k = 2*(j%16384);
                buffer[k] = (byte)value;
                buffer[k+1] = high[j];
                if (k+2 == buffer.length || j+1 == count) out.write(buffer,0,k+2);
            }
        }
        copy(in, out, left);
        out.flush();
        check(in.read() == -1 && MessageDigest.isEqual(header, payload.digest())
              && MessageDigest.isEqual(archiveSha, archive.digest())
              && MessageDigest.isEqual(modelSha, model.digest()));
    }
    private static byte[] parse(String hex) throws IOException {
        check(hex.length() == 64);
        byte[] result = new byte[32];
        for(int i=0; i<32; i++) result[i]=(byte)Integer.parseInt(hex.substring(i*2,i*2+2),16);
        return result;
    }
    public static void main(String[] args) throws Exception {
        try(InputStream in = new FileInputStream(args[0]);
            OutputStream out = java.nio.file.Files.newOutputStream(
                java.nio.file.Paths.get(args[1]), java.nio.file.StandardOpenOption.CREATE_NEW)) {
            restore(in, out, parse(args[2]), parse(args[3]));
        }
    }
}
