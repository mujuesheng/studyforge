#!/usr/bin/env python3
"""
Local Agent Companion Toolkit for Open Course Package v1.1 (study-course-package/v1)

Commands:
  1. Render PDF exam pages to crisp PNGs (requires PyMuPDF `pip install pymupdf`):
       python course_pack_helper.py render-pdf exam.pdf --out ./pages --dpi 200

  2. Safe figure crop with auto white padding & 2px edge-clipping ink check (requires Pillow):
       python course_pack_helper.py crop-safe ./pages/page_01.png --box 120,300,980,760 --out ./pack/images/fig-01.png --pad 18

  3. Validate a single-file JSON or unpacked course folder (dual-mode answers, KaTeX balance, images):
       python course_pack_helper.py validate ./pack

  4. Validate & pack a course folder into an import-ready `.zip` Course Package:
       python course_pack_helper.py pack-zip ./pack --out ./my-course-v1.zip
"""

import argparse
import json
import re
import sys
import zipfile
from pathlib import Path
from typing import Any, Dict, List, Tuple


VALID_TYPES = {"单选", "多选", "填空", "判断", "简答", "综合大题"}
VALID_BLOCKS = {"h3", "p", "table", "img", "callout"}
SWALLOWED_CTRL_RE = re.compile(r"[\x08\x0c\r]|\t(?:imes|heta|ext|an|au|frac|o\b)")


def cmd_render_pdf(args: argparse.Namespace) -> int:
    try:
        import fitz  # PyMuPDF
    except ImportError:
        print("[ERR] PyMuPDF not installed. Run: pip install pymupdf", file=sys.stderr)
        return 1

    pdf_path = Path(args.pdf)
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    doc = fitz.open(str(pdf_path))
    zoom = args.dpi / 72.0
    mat = fitz.Matrix(zoom, zoom)

    for i, page in enumerate(doc, start=1):
        pix = page.get_pixmap(matrix=mat, alpha=False)
        dest = out_dir / f"page_{i:02d}.png"
        pix.save(str(dest))
        print(f"  [OK] {dest.name} ({pix.width}x{pix.height})")
    print(f"Rendered {len(doc)} page(s) to {out_dir}")
    doc.close()
    return 0


def check_edge_ink(img_rgb, threshold: int = 220) -> List[str]:
    w, h = img_rgb.size
    if w < 6 or h < 6:
        return []
    px = img_rgb.load()

    def is_ink(x: int, y: int) -> bool:
        r, g, b = px[x, y][:3]
        lum = 0.299 * r + 0.587 * g + 0.114 * b
        return lum < threshold

    clipped: List[str] = []
    if sum(1 for x in range(w) if is_ink(x, 0) or is_ink(x, 1)) >= 4:
        clipped.append("TOP")
    if sum(1 for x in range(w) if is_ink(x, h - 1) or is_ink(x, h - 2)) >= 4:
        clipped.append("BOTTOM")
    if sum(1 for y in range(h) if is_ink(0, y) or is_ink(1, y)) >= 4:
        clipped.append("LEFT")
    if sum(1 for y in range(h) if is_ink(w - 1, y) or is_ink(w - 2, y)) >= 4:
        clipped.append("RIGHT")
    return clipped


def cmd_crop_safe(args: argparse.Namespace) -> int:
    try:
        from PIL import Image
    except ImportError:
        print("[ERR] Pillow not installed. Run: pip install pillow", file=sys.stderr)
        return 1

    src = Path(args.image)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)

    parts = [int(v.strip()) for v in args.box.split(",")]
    if len(parts) != 4:
        print("[ERR] --box must be x1,y1,x2,y2 (4 integers)", file=sys.stderr)
        return 1
    x1, y1, x2, y2 = parts

    im = Image.open(src).convert("RGB")
    w, h = im.size
    x1, y1 = max(0, x1), max(0, y1)
    x2, y2 = min(w, x2), min(h, y2)
    if x2 <= x1 or y2 <= y1:
        print(f"[ERR] Invalid crop box ({x1},{y1},{x2},{y2}) for image {w}x{h}", file=sys.stderr)
        return 1

    cropped = im.crop((x1, y1, x2, y2))
    clipped = check_edge_ink(cropped)

    pad = max(0, int(args.pad))
    cw, ch = cropped.size
    padded = Image.new("RGB", (cw + pad * 2, ch + pad * 2), (255, 255, 255))
    padded.paste(cropped, (pad, pad))
    padded.save(out, format="PNG", optimize=True)

    if clipped:
        print(
            f"[WARN] Raw 2px edge ink detected on {clipped} before padding! "
            f"Consider expanding --box slightly to prevent clipped strokes/text."
        )
    else:
        print("[PASS] 2px edge ink check clean (0 clipped edges).")
    print(f"[OK] Saved {out} ({cw + pad * 2}x{ch + pad * 2}, pad={pad}px)")
    return 0


def has_unbalanced_dollar(text: str) -> bool:
    if not text or "$" not in text:
        return False
    cleaned = re.sub(r"\\\$", "", text)
    cleaned = re.sub(r"\$\$[\s\S]*?\$\$", "", cleaned)
    return cleaned.count("$") % 2 != 0


def validate_package(target: Path) -> Tuple[List[str], List[str], Dict[str, Any]]:
    errors: List[str] = []
    warnings: List[str] = []
    questions: List[Dict[str, Any]] = []
    docs: List[Dict[str, Any]] = []
    videos: List[Dict[str, Any]] = []
    available_imgs = set()

    if target.is_file():
        data = json.loads(target.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            questions = data.get("questions", [])
            docs = data.get("guides", data.get("docs", []))
            videos = data.get("videos", [])
        else:
            errors.append("Root JSON must be an object.")
    elif target.is_dir():
        img_dir = target / "images"
        if img_dir.exists():
            for fp in img_dir.rglob("*"):
                if fp.is_file():
                    available_imgs.add(fp.name.lower())
                    available_imgs.add(f"images/{fp.name}".lower())

        for name in ("quizzes.json", "course.json", "videos.json", "manifest.json"):
            fp = target / name
            if not fp.exists():
                continue
            try:
                obj = json.loads(fp.read_text(encoding="utf-8"))
            except Exception as exc:
                errors.append(f"{name}: invalid JSON ({exc})")
                continue
            if name == "quizzes.json":
                questions = obj.get("questions", []) if isinstance(obj, dict) else obj
            elif name == "course.json":
                docs = obj.get("docs", obj.get("guides", [])) if isinstance(obj, dict) else []
            elif name == "videos.json":
                videos = obj.get("items", obj) if isinstance(obj, dict) else obj
    else:
        errors.append(f"Target not found: {target}")
        return errors, warnings, {}

    if not questions and not docs:
        errors.append("Package must contain at least one question or one guide doc.")

    seen_ids = set()
    obj_total = obj_opt_reasons = big_total = big_fg = big_tpl = 0

    for idx, q in enumerate(questions, start=1):
        qid = str(q.get("id") or f"q-{idx}")
        if qid in seen_ids:
            errors.append(f"Duplicate question id: {qid}")
        seen_ids.add(qid)
        for req in ("chapter", "type", "stem", "correctAnswer"):
            if not q.get(req):
                errors.append(f"{qid}: missing required field '{req}'")
        qtype = q.get("type", "")
        if qtype and qtype not in VALID_TYPES:
            warnings.append(f"{qid}: non-standard type '{qtype}' (prefer one of {sorted(VALID_TYPES)})")

        em = q.get("examMode") or {}
        if qtype in ("综合大题", "简答"):
            big_total += 1
            if q.get("formulaGuide"):
                big_fg += 1
            if em.get("template") or em.get("steps"):
                big_tpl += 1
        else:
            obj_total += 1
            if em.get("optionReasons"):
                obj_opt_reasons += 1

        for field_name in ("stem", "correctAnswer", "analysis"):
            val = str(q.get(field_name) or "")
            if has_unbalanced_dollar(val):
                errors.append(f"{qid}.{field_name}: unbalanced '$' math delimiter")
            if SWALLOWED_CTRL_RE.search(val):
                errors.append(f"{qid}.{field_name}: detected swallowed JSON control char (unescaped \\frac/\\times/\\beta/\\right)")

        for img_field in ("stemImages", "answerImages"):
            for img in q.get(img_field) or []:
                src = str(img.get("src") or "").strip()
                if src and not re.match(r"^(?:https?:|data:)", src, re.I):
                    base = src.replace("\\", "/").split("/")[-1].lower()
                    if target.is_dir() and base not in available_imgs:
                        errors.append(f"{qid}.{img_field}: missing image file '{src}' in images/")

    for d_i, doc in enumerate(docs, start=1):
        for ch in doc.get("chapters") or []:
            for sec in ch.get("sections") or []:
                for blk in sec.get("blocks") or []:
                    btype = blk.get("type")
                    if btype not in VALID_BLOCKS:
                        errors.append(f"doc[{d_i}]/{sec.get('id')}: invalid block type '{btype}'")
                    if btype == "img":
                        src = str(blk.get("src") or "").strip()
                        base = src.replace("\\", "/").split("/")[-1].lower()
                        if target.is_dir() and base not in available_imgs:
                            errors.append(f"doc[{d_i}]/{sec.get('id')}: missing guide image '{src}'")
                    if blk.get("text") and has_unbalanced_dollar(str(blk["text"])):
                        errors.append(f"doc[{d_i}]/{sec.get('id')}: unbalanced '$' in guide block")

    stats = {
        "questions": len(questions),
        "guides": len(docs),
        "videos": len(videos),
        "images": len([x for x in available_imgs if x.startswith("images/")]),
        "objOptionReasons": f"{obj_opt_reasons}/{obj_total}",
        "bigFormulaGuide": f"{big_fg}/{big_total}",
        "bigTemplateOrSteps": f"{big_tpl}/{big_total}",
    }
    return errors, warnings, stats


def cmd_validate(args: argparse.Namespace) -> int:
    errors, warnings, stats = validate_package(Path(args.target))
    print(f"Summary: {stats}")
    for w in warnings:
        print(f"  [WARN] {w}")
    for e in errors:
        print(f"  [ERR]  {e}")
    if errors:
        print(f"FAILED: {len(errors)} error(s), {len(warnings)} warning(s)")
        return 1
    print(f"PASSED: 0 errors, {len(warnings)} warning(s)")
    return 0


def cmd_pack_zip(args: argparse.Namespace) -> int:
    folder = Path(args.folder)
    errors, warnings, stats = validate_package(folder)
    for w in warnings:
        print(f"  [WARN] {w}")
    if errors:
        for e in errors:
            print(f"  [ERR]  {e}")
        print(f"Aborted packing due to {len(errors)} validation error(s).", file=sys.stderr)
        return 1

    out_zip = Path(args.out)
    out_zip.parent.mkdir(parents=True, exist_ok=True)
    added = 0
    with zipfile.ZipFile(out_zip, "w", zipfile.ZIP_DEFLATED) as zf:
        for name in ("manifest.json", "course.json", "quizzes.json", "videos.json"):
            fp = folder / name
            if fp.exists():
                zf.write(fp, name)
                added += 1
        img_dir = folder / "images"
        if img_dir.exists():
            for fp in sorted(img_dir.rglob("*")):
                if fp.is_file() and fp.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"):
                    zf.write(fp, f"images/{fp.name}")
                    added += 1

    print(f"[OK] Packed {added} file(s) into {out_zip} ({out_zip.stat().st_size // 1024} KB) | {stats}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Open Course Package v1.1 Local Agent Helper")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p1 = sub.add_parser("render-pdf", help="Render PDF exam pages to PNG")
    p1.add_argument("pdf")
    p1.add_argument("--out", default="./pages")
    p1.add_argument("--dpi", type=int, default=200)
    p1.set_defaults(func=cmd_render_pdf)

    p2 = sub.add_parser("crop-safe", help="Crop figure with white padding & 2px edge ink check")
    p2.add_argument("image")
    p2.add_argument("--box", required=True, help="x1,y1,x2,y2 in pixels")
    p2.add_argument("--out", required=True)
    p2.add_argument("--pad", type=int, default=18)
    p2.set_defaults(func=cmd_crop_safe)

    p3 = sub.add_parser("validate", help="Validate course JSON or unpacked folder")
    p3.add_argument("target")
    p3.set_defaults(func=cmd_validate)

    p4 = sub.add_parser("pack-zip", help="Validate and pack course folder into .zip")
    p4.add_argument("folder")
    p4.add_argument("--out", required=True)
    p4.set_defaults(func=cmd_pack_zip)

    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
