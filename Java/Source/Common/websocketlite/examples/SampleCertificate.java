// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples;

import java.io.IOException;
import java.io.InputStream;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.cert.Certificate;
import java.security.cert.X509Certificate;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import javax.net.ssl.KeyManagerFactory;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManagerFactory;

/**
 * The one certificate of all samples, for localhost only: localhost.pfx (for .NET and Java), localhost.pem and localhost-key.pem
 * (for Python) in the folder Certificate of the repository. The first server that starts makes it, whatever its language, and
 * every other sample on this machine uses the same. The folder's files are not in git.
 */
public final class SampleCertificate {
    /** The password of localhost.pfx. A sample: a real key has a real one. */
    private static final char[] PASSWORD = "samples".toCharArray();

    /** Never made. */
    private SampleCertificate() {
    }

    /** TLS with the certificate, for servers (who show it) and clients (who trust it and no other). Makes it if it is missing or ends within a day. */
    public static SSLContext context() throws IOException, GeneralSecurityException {
        Path folder = findFolder();
        Path path = folder.resolve("localhost.pfx");
        KeyStore store = Files.exists(path) ? load(path) : null;
        if (store == null || !isUsable(store)) {
            create(folder);
            store = load(path);
            System.out.println("Made the certificate of the samples: " + path);
            System.out.println("Browsers and .NET clients refuse it until this machine trusts it. Trust it once (see the README):");
            System.out.println("  certutil -user -addstore Root \"" + folder.resolve("localhost.pem") + "\"");
        }
        var keys = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
        keys.init(store, PASSWORD);
        var trusted = KeyStore.getInstance("PKCS12");
        trusted.load(null, null);
        trusted.setCertificateEntry("localhost", certificate(store));
        var trust = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        trust.init(trusted);
        var context = SSLContext.getInstance("TLS");
        context.init(keys.getKeyManagers(), trust.getTrustManagers(), null);
        return context;
    }

    /** Whether the certificate is good for another day. */
    private static boolean isUsable(KeyStore store) throws GeneralSecurityException {
        return ((X509Certificate) certificate(store)).getNotAfter().after(Date.from(Instant.now().plus(Duration.ofDays(1))));
    }

    /** Makes a key and a certificate for localhost, good for two years, with the JDK's keytool. It is no authority: it can sign nothing else. */
    private static void create(Path folder) throws IOException, GeneralSecurityException {
        Path made = folder.resolve("localhost.new");
        Files.deleteIfExists(made);
        String password = new String(PASSWORD);
        Process keytool = new ProcessBuilder(Path.of(System.getProperty("java.home"), "bin", "keytool").toString(), "-genkeypair", "-alias", "localhost",
            "-keyalg", "RSA", "-keysize", "2048", "-sigalg", "SHA256withRSA", "-startdate", "-1d", "-validity", "731", "-dname", "CN=localhost, O=WebSocketLite samples",
            "-ext", "BC:critical=ca:false", "-ext", "KU:critical=digitalSignature,keyEncipherment", "-ext", "EKU=serverAuth",
            "-ext", "SAN=dns:localhost,ip:127.0.0.1,ip:0:0:0:0:0:0:0:1", "-storetype", "PKCS12", "-keystore", made.toString(), "-storepass", password)
            .redirectErrorStream(true).start();
        String said = new String(keytool.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        try {
            if (keytool.waitFor() != 0) {
                throw new IOException("keytool made no certificate: " + said);
            }
        } catch (InterruptedException stopped) {
            Thread.currentThread().interrupt();
            throw new IOException("Stopped while the certificate was made", stopped);
        }
        KeyStore store = load(made);
        writePem(folder.resolve("localhost-key.pem"), "PRIVATE KEY", store.getKey(store.aliases().nextElement(), PASSWORD).getEncoded());
        writePem(folder.resolve("localhost.pem"), "CERTIFICATE", certificate(store).getEncoded());
        // Last: its presence says that the others are there.
        Files.move(made, folder.resolve("localhost.pfx"), StandardCopyOption.REPLACE_EXISTING);
    }

    /** Writes a key or a certificate as text. */
    private static void writePem(Path file, String kind, byte[] content) throws IOException {
        Files.writeString(file, "-----BEGIN " + kind + "-----\n" + Base64.getMimeEncoder(64, new byte[] {'\n'}).encodeToString(content) + "\n-----END " + kind + "-----\n");
    }

    /** Reads the key and the certificate. */
    private static KeyStore load(Path path) throws IOException, GeneralSecurityException {
        var store = KeyStore.getInstance("PKCS12");
        try (InputStream file = Files.newInputStream(path)) {
            store.load(file, PASSWORD);
        }
        return store;
    }

    /** The certificate; the name of its entry depends on the language that made the file. */
    private static Certificate certificate(KeyStore store) throws GeneralSecurityException {
        return store.getCertificate(store.aliases().nextElement());
    }

    /** The folder Certificate, looked for from this jar upwards. */
    private static Path findFolder() throws IOException {
        Path jar;
        try {
            jar = Path.of(SampleCertificate.class.getProtectionDomain().getCodeSource().getLocation().toURI());
        } catch (URISyntaxException error) {
            throw new IOException(error);
        }
        for (Path at = jar.toAbsolutePath().getParent(); at != null; at = at.getParent()) {
            Path folder = at.resolve("Certificate");
            if (Files.exists(folder.resolve(".gitignore"))) {
                return folder;
            }
        }
        throw new IOException("The folder Certificate of the samples repository is not above " + jar);
    }
}
