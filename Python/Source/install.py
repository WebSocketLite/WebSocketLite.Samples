# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""Makes a Python environment for the samples from ../Binaries alone: python install.py (Python 3.11 or later).

It creates .venv next to this file, installs the packages of ../Binaries into it without asking the internet, and lets it
find the contracts of the samples (the Shared folders) and sample_certificate.py. Run a program with .venv/Scripts/python (Windows) or .venv/bin/python.
"""
import subprocess
import sys
import sysconfig
import venv
from pathlib import Path


def main():
    """Creates or refreshes the environment."""
    if sys.version_info < (3, 11):
        sys.exit("The samples need Python 3.11 or later.")
    source = Path(__file__).resolve().parent
    binaries = source.parent / "Binaries"
    folder = source / ".venv"
    venv.create(folder, with_pip=True, clear=folder.exists())
    windows = sys.platform == "win32"
    python = folder / ("Scripts/python.exe" if windows else "bin/python")
    result = subprocess.run([python, "-m", "pip", "install", "--disable-pip-version-check", "--no-index", "--find-links", binaries, "websocketlite"])
    if result.returncode:
        sys.exit("Binaries has no package for this Python version and system: see the README.")

    packages = Path(sysconfig.get_path("purelib", "nt_venv" if windows else "posix_venv", {"base": str(folder), "platbase": str(folder)}))
    shared = [str(source), *sorted(str(path) for path in source.glob("*/*.Shared"))]
    (packages / "samples.pth").write_text("\n".join(shared) + "\n", encoding="utf-8")
    print(f"Ready. Start a program with {python.relative_to(source)}, for example its GettingStarted server:")
    print(f"  {python.relative_to(source)} GettingStarted/WebSocketLite.Examples.GettingStarted.Server/program.py")


if __name__ == "__main__":
    main()
