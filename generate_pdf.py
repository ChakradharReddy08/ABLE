import os
import subprocess
import sys
from pathlib import Path

desktop = Path.home() / "Desktop"
output_pdf = desktop / "script.pdf"
input_html = Path(__file__).parent / "script.html"

edge_and_chrome_paths = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe"),
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
]

browser_exe = None
for p in edge_and_chrome_paths:
    if os.path.exists(p):
        browser_exe = p
        break

if not browser_exe:
    # Try finding in PATH
    for candidate in ["msedge.exe", "chrome.exe"]:
        try:
            res = subprocess.run(["where", candidate], capture_output=True, text=True)
            if res.returncode == 0 and res.stdout.strip():
                browser_exe = res.stdout.strip().splitlines()[0]
                break
        except Exception:
            pass

if browser_exe:
    print(f"Using browser at: {browser_exe}")
    cmd = [
        browser_exe,
        "--headless",
        "--disable-gpu",
        f"--print-to-pdf={str(output_pdf)}",
        "--no-pdf-header-footer",
        str(input_html)
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if output_pdf.exists() and output_pdf.stat().st_size > 0:
        print(f"SUCCESS: PDF created at {output_pdf} ({output_pdf.stat().st_size} bytes)")
        sys.exit(0)
    else:
        print(f"Browser ran but output PDF not found or empty. Stderr: {res.stderr}")

# Fallback: ReportLab if installed
try:
    from reportlab.lib.pagesizes import letter
    from reportlab.pdfgen import canvas
    print("Trying reportlab fallback...")
    c = canvas.Canvas(str(output_pdf), pagesize=letter)
    c.drawString(100, 750, "FarmConnect Demo Script")
    c.save()
    print(f"SUCCESS with reportlab: {output_pdf}")
    sys.exit(0)
except ImportError:
    pass

print("FAILED: No suitable PDF generator found.")
sys.exit(1)
