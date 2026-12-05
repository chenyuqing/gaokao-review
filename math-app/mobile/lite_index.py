#!/usr/bin/env python3
"""Create the mobile math index without the offline textbook bundle."""
from pathlib import Path
import argparse
import re

BOOK_LINES = (
    '  <script defer src="book.js"></script>\n',
    '  <script defer src="book-text-index.js"></script>\n',
    '  <script defer src="book-render.js"></script>\n',
    '  <script defer src="book-text.js"></script>\n',
    '  <script defer src="book-ui.js"></script>\n',
    '  <script defer src="book-offline.js"></script>\n',
)

def render(source: str) -> str:
    source = re.sub(r'<link rel="stylesheet" href="textbook-guide\.css">', '', source)
    source = re.sub(r'\s*<script src="textbook-data\.js"></script>\s*<script src="textbook-guide\.js"></script>', '', source)
    for line in BOOK_LINES:
        source = source.replace(line, '')
    source = source.replace(
        '  <script defer src="learning-content.js"></script>\n',
        '  <script defer src="math-lite.js"></script>\n  <script defer src="learning-content.js"></script>\n',
    )
    return source

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    args.output.write_text(render(args.source.read_text()), encoding='utf-8')

if __name__ == '__main__':
    main()
