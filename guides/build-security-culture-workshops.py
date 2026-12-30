#!/usr/bin/env python3
"""Rebuild the editable workshop collection HTML from the two blog guides.

Run from the repository root: python3 guides/build-security-culture-workshops.py
Then print guides/security-culture-workshops.html to guides/security-culture-workshops.pdf
with a browser's print-to-PDF function (background graphics enabled).
"""

from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://cybersecgames.com"
GUIDES = [
    ("Cybersecurity Awareness Workshop", "cybersecurity-awareness-workshop"),
    ("AI Security Workshop", "ai-security-workshop"),
]


class ArticleParser(HTMLParser):
    """Keep the article's workshop content, not navigation or decorative art."""

    void = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
    omit = {"back-link", "ws-flow", "article-cta", "ws-ref-icon", "callout-icon"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth = 0
        self.skip = 0
        self.found = False
        self.output = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if not self.depth:
            if not self.found and tag == "div" and "article-wrap" in attrs.get("class", "").split():
                self.found = True
                self.depth = 1
            return
        is_void = tag in self.void
        if self.skip:
            if not is_void:
                self.skip += 1
            return
        if tag == "svg" or self.omit.intersection(attrs.get("class", "").split()):
            if not is_void:
                self.skip = 1
            return
        if not is_void:
            self.depth += 1
        kept = []
        for key in ("class", "href"):
            if key in attrs:
                value = urljoin(BASE, attrs[key]) if key == "href" else attrs[key]
                kept.append(f' {key}="{escape(value, quote=True)}"')
        self.output.append(f"<{tag}{''.join(kept)}>")

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in self.void:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if self.skip:
            self.skip -= 1
            return
        if not self.depth or tag in self.void:
            return
        self.depth -= 1
        if self.depth:
            self.output.append(f"</{tag}>")

    def handle_data(self, data):
        if self.depth and not self.skip:
            self.output.append(escape(data))


HEAD = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Workshop Facilitation Guides | SecTech Consulting</title>
<style>
@page { size: letter; margin: 0.62in 0.68in 0.65in; }
* { box-sizing: border-box; }
html { background: #e8edd8; }
body { max-width: 860px; margin: auto; background: white; color: #293125;
  font: 11pt/1.48 "Nunito", "Segoe UI", Arial, sans-serif; }
main { padding: 32px 38px; }
h1,h2,h3 { color: #1a2a0a; line-height: 1.18; }
h1 { font-size: 30pt; margin: 0 0 12px; }
h2 { font-size: 18pt; margin: 25px 0 10px; border-bottom: 2px solid #d1db24; padding-bottom: 7px; }
h3 { font-size: 12pt; margin: 18px 0 8px; }
p { margin: 0 0 11px; }
a { color: #356c0d; overflow-wrap: anywhere; }
ul,ol { padding-left: 22px; }
li { margin: 0 0 9px; }
strong { color: #1a2a0a; }
.brand { color: #4a8c11; font-size: 13pt; font-weight: 900; letter-spacing: .03em; }
.eyebrow { color: #4a8c11; font-size: 9pt; font-weight: 900; letter-spacing: .14em; text-transform: uppercase; }
.cover { min-height: 9.55in; display: flex; flex-direction: column; }
.cover-header { border-top: 7px solid #62b517; padding-top: 17px; }
.cover h1 { margin-top: 36px; max-width: 600px; }
.cover .lead { font-size: 13pt; color: #4b5c42; max-width: 620px; }
.scope { background: #f3f8ed; border-left: 4px solid #62b517; padding: 12px 16px; margin: 9px 0; }
.scope strong { display: block; font-size: 12pt; margin-bottom: 3px; }
.scope p { margin: 0; }
.cover-note { background: #fefce8; border: 1px solid #e8d888; padding: 12px 15px; margin-top: 14px; }
.cover-footer { margin-top: auto; padding-top: 18px; color: #526647; font-size: 9pt; }
.guide { break-before: page; page-break-before: always; }
.guide-heading { background: #fefce8; padding: 20px; border-bottom: 3px solid #d1db24; margin-bottom: 18px; }
.guide-heading h1 { font-size: 24pt; margin: 6px 0; }
.source-link { font-size: 9pt; }
.article-intro, .callout, .step-cta-wrap { background: #f2f8eb; border-left: 4px solid #62b517; padding: 12px 15px; margin: 14px 0; }
.option-card, .ws-ref-card, .reflection-q, .killchain { border: 1px solid #c9ddb6; border-radius: 6px; padding: 12px 15px; margin: 12px 0; }
.option-label, .step-cta-label, .rq-answer-label, .rq-correction-label, .ws-ref-hour, .kc-example-label, .killchain-title { color: #4a8c11; font-size: 9pt; font-weight: 900; text-transform: uppercase; letter-spacing: .05em; }
.option-title, .step-list-title, .rq-question, .ws-ref-title { color: #1a2a0a; font-weight: 900; margin: 3px 0; }
.option-tip, .rq-correction { background: #fefce8; padding: 8px 10px; margin-top: 8px; }
.step-list { list-style: none; padding: 0; }
.step-list li { border-bottom: 1px solid #dce8d3; padding: 8px 0; }
.step-list-num, .rq-num, .kc-num { font-weight: 900; color: #4a8c11; }
.rq-answer { margin-top: 10px; }
.kc-stage { display: inline-block; margin: 3px 12px 3px 0; }
.kc-row { margin: 8px 0; }
.kc-row-badge { font-weight: 900; color: #4a8c11; }
.nist-table { border-collapse: collapse; width: 100%; margin: 14px 0; }
.nist-table th, .nist-table td { border: 1px solid #c9ddb6; padding: 8px; text-align: left; vertical-align: top; }
.nist-table th { background: #eef5e8; }
.nist-badge { font-weight: 900; color: #356c0d; }
.nist-fn { font-weight: 700; }
.ws-ref-timing-pill { display: inline-block; margin-right: 10px; font-size: 9pt; font-weight: 700; }
tr, h1, h2, h3, .option-card, .ws-ref-card, .rq-answer, .kc-row, .step-list li { break-inside: avoid; }
h1,h2,h3, .rq-answer-label, .rq-question { break-after: avoid; }
@media (max-width: 600px) {
  main { padding: 22px 18px; }
  h1 { font-size: 25pt; }
  .cover { min-height: auto; }
  .cover-footer { margin-top: 24px; }
  .nist-table { font-size: 9pt; }
}
@media print {
  html, body { background: white; }
  main { padding: 0; }
  .cover { min-height: 9.55in; }
  .guide-heading, .scope, .cover-note, .article-intro, .callout, .step-cta-wrap, .nist-table th, .option-tip, .rq-correction {
    print-color-adjust: exact; -webkit-print-color-adjust: exact;
  }
}
</style>
</head>
<body><main>
<section class="cover">
  <div class="cover-header"><div class="brand">SecTech Consulting</div><div class="eyebrow">Trust by design. Security beside tech.</div></div>
  <h1>Workshop facilitation guides</h1>
  <p class="lead">Two hands-on workshops. Choose the scope that fits your audience and the conversations you want to start.</p>
  <div class="scope"><strong>01 &nbsp; Cybersecurity awareness · approximately 1 hour</strong><p>Play Byte Club as attackers and defenders, then map a real breach to the Cyber Kill Chain and NIST CSF 2.0.</p></div>
  <div class="scope"><strong>02 &nbsp; AI security · approximately 2 hours</strong><p>Explore AI and security with FuzzNet Labs and Byte Club, then discuss a real incident involving AI.</p></div>
  <div class="cover-note"><strong>Planning note:</strong> The AI security workshop includes an AI fundamentals session and links to the online facilitator guide for its first hour. Allow time for discussion and adjust the agenda to your audience.</div>
  <div class="cover-footer">FACILITATOR COLLECTION &nbsp; / &nbsp; cybersecgames.com<br>Complete guides follow in the order above. Links open the original online resources.</div>
</section>
"""


def main():
    parts = [HEAD]
    for number, (title, slug) in enumerate(GUIDES, 1):
        parser = ArticleParser()
        parser.feed((ROOT / "blog" / f"{slug}.html").read_text(encoding="utf-8"))
        if not parser.found or parser.depth or parser.skip:
            raise ValueError(f"Could not extract complete article: {slug}")
        url = f"{BASE}/blog/{slug}"
        parts.append(f'<section class="guide"><div class="guide-heading"><div class="eyebrow">Guide {number:02d} / Facilitation</div><h1>{escape(title)}</h1><a class="source-link" href="{url}">Original online guide</a></div>')
        parts.extend(parser.output)
        parts.append("</section>")
    parts.append("</main></body></html>\n")
    (ROOT / "guides" / "security-culture-workshops.html").write_text("".join(parts), encoding="utf-8")


if __name__ == "__main__":
    main()
