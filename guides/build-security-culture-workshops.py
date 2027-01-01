#!/usr/bin/env python3
"""Print the standalone workshop guide to PDF with a Chromium-based browser.

Run: python3 guides/build-security-culture-workshops.py /path/to/chrome
The browser argument can be omitted if chromium, google-chrome, or Microsoft
Edge on macOS is available. The HTML file is the source of truth.
"""

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

GUIDES = Path(__file__).resolve().parent
MAC_EDGE = Path("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge")


def main():
    browser = (sys.argv[1] if len(sys.argv) > 1 else
               shutil.which("chromium") or shutil.which("chromium-browser") or
               shutil.which("google-chrome") or (str(MAC_EDGE) if MAC_EDGE.is_file() else None))
    if not browser:
        raise SystemExit("Pass the path to a Chromium-based browser as the first argument.")
    with tempfile.TemporaryDirectory(prefix="workshop-pdf-") as profile:
        subprocess.run([
            browser, "--headless", "--disable-gpu", "--no-pdf-header-footer",
            f"--user-data-dir={profile}",
            f"--print-to-pdf={GUIDES / 'ai-security-workshop.pdf'}",
            (GUIDES / "security-culture-workshops.html").as_uri(),
        ], check=True)


if __name__ == "__main__":
    main()
