"""Local-only cover selection shared by the publisher and offline arcade renderer."""

import re
import shutil
import struct
from pathlib import Path
from typing import Iterator, Optional, Tuple

EXTENSIONS = (".jpg", ".jpeg", ".png", ".webp")
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")


def published_games(site: Path) -> Iterator[Path]:
    for folder in sorted(site.iterdir()):
        if (SLUG.fullmatch(folder.name) and not folder.is_symlink()
                and (folder / "index.html").is_file()):
            yield folder


def image_size(path: Path) -> Optional[Tuple[int, int]]:
    """Read PNG, JPEG or WebP dimensions without a desktop imaging dependency."""
    if path.is_symlink() or not path.is_file():
        return None
    try:
        with path.open("rb") as image:
            head = image.read(30)
            if head.startswith(b"\x89PNG\r\n\x1a\n") and head[12:16] == b"IHDR":
                width, height = struct.unpack(">II", head[16:24])
            elif head.startswith(b"\xff\xd8"):
                image.seek(2)
                # SOF markers carry dimensions. Skip EXIF, thumbnails and other segments.
                while image.read(1) == b"\xff":
                    marker = image.read(1)
                    while marker == b"\xff":
                        marker = image.read(1)
                    length, = struct.unpack(">H", image.read(2))
                    if length < 2 or marker in (b"\xda", b"\xd9"):
                        return None
                    if 0xC0 <= marker[0] <= 0xCF and marker[0] not in (0xC4, 0xC8, 0xCC):
                        height, width = struct.unpack(">xHH", image.read(5))
                        break
                    image.seek(length - 2, 1)
                else:
                    return None
            elif head[:4] == b"RIFF" and head[8:12] == b"WEBP" and len(head) == 30:
                if head[12:16] == b"VP8X":
                    width = int.from_bytes(head[24:27], "little") + 1
                    height = int.from_bytes(head[27:30], "little") + 1
                elif head[12:16] == b"VP8L" and head[20] == 0x2F:
                    size = int.from_bytes(head[21:25], "little")
                    width, height = (size & 0x3FFF) + 1, ((size >> 14) & 0x3FFF) + 1
                elif head[12:16] == b"VP8 " and head[23:26] == b"\x9d\x01\x2a":
                    width, height = (n & 0x3FFF for n in struct.unpack("<HH", head[26:30]))
                else:
                    return None
            else:
                return None
            if width and height:
                return width, height
    except (OSError, struct.error):
        return None
    return None


def find_cover(game: Path) -> Optional[Path]:
    for stem in ("cover", "concept_art/key_art", "concept_art/mockup_gameplay"):
        for ext in EXTENSIONS:
            candidate = game / (stem + ext)
            if not candidate.parent.is_symlink() and image_size(candidate):
                return candidate
    qa = game / "qa_report"
    if qa.is_dir() and not qa.is_symlink():
        for candidate in sorted(qa.rglob("*")):
            if candidate.suffix.lower() in EXTENSIONS:
                size = image_size(candidate)
                if size and size[0] > size[1]:
                    return candidate
    return None


def sync_card(game: Path, target: Path) -> None:
    """Update only the public card files, preserving the staged game and both source builds."""
    if not game.is_dir() or game.is_symlink():
        return
    meta = game / "GAME_META.json"
    cover = find_cover(game)
    files = []
    if meta.is_file() and not meta.is_symlink():
        files.append((meta, target / meta.name))
    if cover:
        files.append((cover, target / ("cover" + cover.suffix.lower())))
    for src, dst in files:
        if dst.is_symlink():
            raise ValueError(f"Refusing to overwrite symlink {dst}")
        shutil.copyfile(src, dst)
    if cover:
        for ext in EXTENSIONS:
            stale = target / ("cover" + ext)
            if ext != cover.suffix.lower() and stale.is_file():
                stale.unlink()
