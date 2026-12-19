#!/usr/bin/env python3
"""Add content-hash cache-busting versions to local CSS, JS and image URLs.

Rewrites relative references in every HTML file (href/src) and in CSS url()
values to include ?v=<first 8 chars of sha256>. Safe to run repeatedly.
"""

from __future__ import annotations

import hashlib
import re
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode

ROOT = Path(__file__).resolve().parent.parent
VERSIONED_PREFIXES = ("css/", "js/", "assets/")


def short_hash(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()[:8]


def with_version(url: str, version: str) -> str:
    """Replace/add the v query parameter while preserving other parts."""
    parts = urlsplit(url)
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if k != "v"]
    query.append(("v", version))
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))


def version_css_urls() -> None:
    """Version local asset url(...) references inside CSS files."""
    css_files = sorted((ROOT / "css").glob("*.css"))
    for css_file in css_files:
        text = css_file.read_text(encoding="utf-8")
        changed = False

        def repl(match: re.Match[str]) -> str:
            nonlocal changed
            quote = match.group(1)
            url = match.group(2).strip()
            if url.startswith(("data:", "http:", "https:", "//", "#", "/")):
                return match.group(0)
            path_part = urlsplit(url).path
            target = (css_file.parent / path_part).resolve()
            try:
                rel = target.relative_to(ROOT).as_posix()
            except ValueError:
                return match.group(0)
            if not target.is_file() or not rel.startswith(VERSIONED_PREFIXES):
                return match.group(0)
            new_url = with_version(url, short_hash(target))
            if new_url != url:
                changed = True
            return f"url({quote}{new_url}{quote})"

        new_text = re.sub(r"url\((['\"]?)([^)'\"]+)\1\)", repl, text)
        if changed:
            css_file.write_text(new_text, encoding="utf-8")


def build_versions() -> dict[str, str]:
    versions: dict[str, str] = {}
    for prefix in VERSIONED_PREFIXES:
        base = ROOT / prefix
        for path in base.rglob("*"):
            if path.is_file():
                versions[path.relative_to(ROOT).as_posix()] = short_hash(path)
    return versions


def version_html(versions: dict[str, str]) -> None:
    attr_re = re.compile(r'(?P<attr>\b(?:href|src|data-gsap|data-scrolltrigger))=(?P<q>["\'])(?P<url>[^"\']+)(?P=q)')
    for html_file in sorted(ROOT.glob("*.html")):
        text = html_file.read_text(encoding="utf-8")
        changed = False

        def repl(match: re.Match[str]) -> str:
            nonlocal changed
            url = match.group("url")
            if url.startswith(("http:", "https:", "//", "mailto:", "tel:", "data:", "#", "/")):
                return match.group(0)
            path_part = urlsplit(url).path
            if path_part not in versions:
                return match.group(0)
            new_url = with_version(url, versions[path_part])
            if new_url != url:
                changed = True
            return f'{match.group("attr")}={match.group("q")}{new_url}{match.group("q")}'

        new_text = attr_re.sub(repl, text)
        if changed:
            html_file.write_text(new_text, encoding="utf-8")


def main() -> None:
    version_css_urls()
    versions = build_versions()
    version_html(versions)
    print(f"Versioned {len(versions)} local assets across HTML/CSS files.")


if __name__ == "__main__":
    main()
