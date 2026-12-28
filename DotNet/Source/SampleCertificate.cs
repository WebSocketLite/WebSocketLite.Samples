// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

using System.Net;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;

namespace WebSocketLite.Examples
{
    /// <summary>
    /// The one certificate of all samples, for localhost only: localhost.pfx (for .NET and Java), localhost.pem and
    /// localhost-key.pem (for Python) in the folder Certificate of the repository. The first server that starts makes it,
    /// whatever its language, and every other sample on this machine uses the same. The folder's files are not in git.
    /// </summary>
    internal static class SampleCertificate
    {
        /// <summary>The password of localhost.pfx. A sample: a real key has a real one.</summary>
        public const string Password = "samples";

        /// <summary>Returns the path of localhost.pfx, made now if it is missing or ends within a day, and says how to trust it if this machine does not.</summary>
        public static string Get()
        {
            string folder = FindFolder();
            string path = Path.Combine(folder, "localhost.pfx");
            if (!IsUsable(path))
            {
                Create(folder);
                Console.WriteLine($"Made the certificate of the samples: {path}");
            }
            using X509Certificate2 certificate = X509CertificateLoader.LoadPkcs12FromFile(path, Password);
            using var chain = new X509Chain();
            chain.ChainPolicy.RevocationMode = X509RevocationMode.NoCheck;
            if (!chain.Build(certificate))
            {
                Console.WriteLine("This machine does not trust the certificate of the samples yet, so browsers and .NET clients refuse it. Trust it once (see the README):");
                Console.WriteLine($"  certutil -user -addstore Root \"{Path.Combine(folder, "localhost.pem")}\"");
            }
            return path;
        }

        /// <summary>Whether the file is there and good for another day.</summary>
        private static bool IsUsable(string path)
        {
            if (!File.Exists(path))
            {
                return false;
            }
            using X509Certificate2 certificate = X509CertificateLoader.LoadPkcs12FromFile(path, Password);
            return certificate.NotAfter > DateTime.Now.AddDays(1);
        }

        /// <summary>Makes a key and a certificate for localhost, good for two years. It is no authority: it can sign nothing else.</summary>
        private static void Create(string folder)
        {
            using RSA key = RSA.Create(2048);
            var request = new CertificateRequest("CN=localhost, O=WebSocketLite samples", key, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
            var names = new SubjectAlternativeNameBuilder();
            names.AddDnsName("localhost");
            names.AddIpAddress(IPAddress.Loopback);
            names.AddIpAddress(IPAddress.IPv6Loopback);
            request.CertificateExtensions.Add(names.Build());
            request.CertificateExtensions.Add(new X509BasicConstraintsExtension(false, false, 0, true));
            request.CertificateExtensions.Add(new X509KeyUsageExtension(X509KeyUsageFlags.DigitalSignature | X509KeyUsageFlags.KeyEncipherment, true));
            request.CertificateExtensions.Add(new X509EnhancedKeyUsageExtension([new Oid("1.3.6.1.5.5.7.3.1")], false));
            request.CertificateExtensions.Add(new X509SubjectKeyIdentifierExtension(request.PublicKey, false));
            using X509Certificate2 certificate = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1), DateTimeOffset.UtcNow.AddDays(730));
            File.WriteAllText(Path.Combine(folder, "localhost-key.pem"), key.ExportPkcs8PrivateKeyPem() + "\n");
            File.WriteAllText(Path.Combine(folder, "localhost.pem"), certificate.ExportCertificatePem() + "\n");
            // Last: its presence says that the others are there.
            File.WriteAllBytes(Path.Combine(folder, "localhost.pfx"), certificate.Export(X509ContentType.Pfx, Password));
        }

        /// <summary>The folder Certificate, looked for from the program upwards.</summary>
        private static string FindFolder()
        {
            for (DirectoryInfo? dir = new(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
            {
                string folder = Path.Combine(dir.FullName, "Certificate");
                if (File.Exists(Path.Combine(folder, ".gitignore")))
                {
                    return folder;
                }
            }
            throw new DirectoryNotFoundException("The folder Certificate of the samples repository is not above this program.");
        }
    }
}
