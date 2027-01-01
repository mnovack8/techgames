#!/usr/bin/env python3
"""Build the fillable OTM guide with Chromium and pypdf.

Install: python3 -m pip install -r guides/requirements-otm.txt
Run: python3 guides/build-otm-guide.py [path/to/chrome]
The browser argument can be omitted if Chromium, Google Chrome, or Microsoft
Edge on macOS is available. guides/otm-guide.html is the source of truth.
"""

import re
import shutil
import subprocess
import sys
import tempfile
from html.parser import HTMLParser
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from pypdf.generic import (
    ArrayObject, BooleanObject, DictionaryObject, FloatObject, NameObject,
    NumberObject, TextStringObject,
)

GUIDES = Path(__file__).resolve().parent
MAC_EDGE = Path("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge")
SOURCE = GUIDES / "otm-guide.html"
OUTPUT = GUIDES.parent / "downloads" / "otm-guide.pdf"


class FormFields(HTMLParser):
    def __init__(self):
        super().__init__()
        self.page = -1
        self.fields = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = attrs.get("class", "").split()
        if tag == "section" and "page" in classes:
            self.page += 1
        if tag == "div" and "answer" in classes:
            style = attrs.get("style", "")
            top = re.search(r"\btop:\s*(\d+)pt", style)
            height = re.search(r"\bheight:\s*(\d+)pt", style)
            if not top or not height or not attrs.get("data-field") or not attrs.get("data-label"):
                raise ValueError(f"Incomplete PDF field on page {self.page + 1}")
            self.fields.append((self.page, attrs["data-field"], attrs["data-label"],
                                int(top.group(1)), int(height.group(1))))


def add_form_fields(source_pdf, output_pdf):
    parser = FormFields()
    parser.feed(SOURCE.read_text(encoding="utf-8"))
    names = [name for _, name, _, _, _ in parser.fields]
    if not names or len(names) != len(set(names)):
        raise ValueError("PDF fields must have unique, nonempty names")

    writer = PdfWriter(clone_from=PdfReader(source_pdf))
    font = writer._add_object(DictionaryObject({
        NameObject("/Type"): NameObject("/Font"),
        NameObject("/Subtype"): NameObject("/Type1"),
        NameObject("/BaseFont"): NameObject("/Helvetica"),
    }))
    fields = ArrayObject()
    form = DictionaryObject({
        NameObject("/Fields"): fields,
        NameObject("/NeedAppearances"): BooleanObject(True),
        NameObject("/DA"): TextStringObject("/Helv 10 Tf 0.14 0.2 0.16 rg"),
        NameObject("/DR"): DictionaryObject({
            NameObject("/Font"): DictionaryObject({NameObject("/Helv"): font}),
        }),
    })
    writer.root_object[NameObject("/AcroForm")] = writer._add_object(form)

    for page_index, name, label, top, height in parser.fields:
        page = writer.pages[page_index]
        page_height = float(page.mediabox.height)
        rect = ArrayObject([FloatObject(44), FloatObject(page_height - top - height),
                            FloatObject(568), FloatObject(page_height - top)])
        widget = DictionaryObject({
            NameObject("/Type"): NameObject("/Annot"),
            NameObject("/Subtype"): NameObject("/Widget"),
            NameObject("/FT"): NameObject("/Tx"),
            NameObject("/T"): TextStringObject(name),
            NameObject("/TU"): TextStringObject(label),
            NameObject("/F"): NumberObject(4),
            NameObject("/Ff"): NumberObject(4096),
            NameObject("/Rect"): rect,
            NameObject("/V"): TextStringObject(""),
            NameObject("/DA"): TextStringObject("/Helv 10 Tf 0.14 0.2 0.16 rg"),
            NameObject("/P"): page.indirect_reference,
        })
        reference = writer._add_object(widget)
        if "/Annots" not in page:
            page[NameObject("/Annots")] = ArrayObject()
        page["/Annots"].append(reference)
        fields.append(reference)
    with output_pdf.open("wb") as stream:
        writer.write(stream)


def main():
    browser = (sys.argv[1] if len(sys.argv) > 1 else
               shutil.which("chromium") or shutil.which("chromium-browser") or
               shutil.which("google-chrome") or (str(MAC_EDGE) if MAC_EDGE.is_file() else None))
    if not browser:
        raise SystemExit("Pass the path to a Chromium-based browser as the first argument.")
    with tempfile.TemporaryDirectory(prefix="otm-guide-pdf-") as temporary:
        temp = Path(temporary)
        printed = temp / "printed.pdf"
        finished = temp / "finished.pdf"
        subprocess.run([
            browser, "--headless", "--disable-gpu", "--no-pdf-header-footer",
            f"--user-data-dir={temp / 'profile'}",
            f"--print-to-pdf={printed}",
            SOURCE.as_uri(),
        ], check=True)
        add_form_fields(printed, finished)
        shutil.copyfile(finished, OUTPUT)


if __name__ == "__main__":
    main()
