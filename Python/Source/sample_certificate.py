# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The one certificate of all samples, for localhost only.

localhost.pfx (for .NET and Java), localhost.pem and localhost-key.pem (for Python) are in the folder Certificate of the
repository. The first server that starts makes them, whatever its language, and every other sample on this machine uses the
same. The folder's files are not in git.
"""
import datetime
import ipaddress
import ssl
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import pkcs12

FOLDER = Path(__file__).resolve().parents[2] / "Certificate"
"""Where the files are."""
_PASSWORD = b"samples"
"""The password of localhost.pfx. A sample: a real key has a real one."""


def server_context():
    """TLS for a server, which shows the certificate."""
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(_certificate(), FOLDER / "localhost-key.pem")
    return context


def client_context():
    """TLS for a client, which trusts the certificate and no other."""
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    context.load_verify_locations(_certificate())
    return context


def _certificate():
    """The path of localhost.pem, made now if it is missing or ends within a day."""
    path = FOLDER / "localhost.pem"
    # localhost.pfx is written last: its presence says that the others are there.
    if (FOLDER / "localhost.pfx").exists():
        ends = x509.load_pem_x509_certificate(path.read_bytes()).not_valid_after_utc
        if ends > datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=1):
            return path
    _create()
    print(f"Made the certificate of the samples: {FOLDER / 'localhost.pfx'}")
    print("Browsers and .NET clients refuse it until this machine trusts it. Trust it once (see the README):")
    print(f'  certutil -user -addstore Root "{path}"', flush=True)
    return path


def _create():
    """Makes a key and a certificate for localhost, good for two years. It is no authority: it can sign nothing else."""
    key = rsa.generate_private_key(65537, 2048)
    name = x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME, "localhost"), x509.NameAttribute(x509.NameOID.ORGANIZATION_NAME, "WebSocketLite samples")])
    now = datetime.datetime.now(datetime.timezone.utc)
    usage = dict.fromkeys(("content_commitment", "data_encipherment", "key_agreement", "key_cert_sign", "crl_sign", "encipher_only", "decipher_only"), False)
    certificate = (
        x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(days=1)).not_valid_after(now + datetime.timedelta(days=730))
        .add_extension(x509.SubjectAlternativeName([x509.DNSName("localhost"), x509.IPAddress(ipaddress.ip_address("127.0.0.1")),
                                                    x509.IPAddress(ipaddress.ip_address("::1"))]), False)
        .add_extension(x509.BasicConstraints(False, None), True)
        .add_extension(x509.KeyUsage(digital_signature=True, key_encipherment=True, **usage), True)
        .add_extension(x509.ExtendedKeyUsage([x509.ExtendedKeyUsageOID.SERVER_AUTH]), False)
        .add_extension(x509.SubjectKeyIdentifier.from_public_key(key.public_key()), False)
        .sign(key, hashes.SHA256()))
    (FOLDER / "localhost-key.pem").write_bytes(
        key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    (FOLDER / "localhost.pem").write_bytes(certificate.public_bytes(serialization.Encoding.PEM))
    (FOLDER / "localhost.pfx").write_bytes(
        pkcs12.serialize_key_and_certificates(b"localhost", key, certificate, None, serialization.BestAvailableEncryption(_PASSWORD)))
