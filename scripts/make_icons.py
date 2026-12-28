"""Generate the icons of On Time: a ring of time that has almost run out, with a check inside.

Run: python3 scripts/make_icons.py  → public/icons/*.png + favicon.svg
After a change raise ?v= in index.html and vite.config.ts: phones keep an icon cached by its address.
"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
INK, TRACK, TIME, CHECK = "#22201C", "#45413A", "#B2A3E2", "#F6F4EF"
GRID = 180  # the drawing below is in a 180 × 180 grid; it stays inside the 80% safe zone of maskable icons
CENTER, RADIUS, STROKE = 90, 52, 15
TICK = [(68, 92), (84, 108), (114, 74)]
SS = 4  # supersampling


def render(size: int) -> Image.Image:
    k = size * SS / GRID
    img = Image.new("RGB", (size * SS, size * SS), INK)
    d = ImageDraw.Draw(img)

    def dot(x: float, y: float, color: str) -> None:
        r = STROKE / 2
        d.ellipse([v * k for v in (x - r, y - r, x + r, y + r)], fill=color)

    outer = RADIUS + STROKE / 2
    box = [v * k for v in (CENTER - outer, CENTER - outer, CENTER + outer, CENTER + outer)]
    width = round(STROKE * k)
    d.arc(box, 0, 360, fill=TRACK, width=width)
    d.arc(box, -90, 180, fill=TIME, width=width)  # from the top clockwise, three quarters
    dot(CENTER, CENTER - RADIUS, TIME)
    dot(CENTER - RADIUS, CENTER, TIME)
    d.line([(x * k, y * k) for x, y in TICK], fill=CHECK, width=width)
    for x, y in TICK:
        dot(x, y, CHECK)
    return img.resize((size, size), Image.LANCZOS)


def favicon() -> str:
    tick = "M" + "L".join(f"{x} {y}" for x, y in TICK)
    top, left = CENTER - RADIUS, CENTER - RADIUS
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {GRID} {GRID}"><rect width="{GRID}" height="{GRID}" rx="40" fill="{INK}"/>'
        f'<g fill="none" stroke-width="{STROKE}" stroke-linecap="round" stroke-linejoin="round">'
        f'<circle cx="{CENTER}" cy="{CENTER}" r="{RADIUS}" stroke="{TRACK}"/>'
        f'<path d="M{CENTER} {top}A{RADIUS} {RADIUS} 0 1 1 {left} {CENTER}" stroke="{TIME}"/>'
        f'<path d="{tick}" stroke="{CHECK}"/></g></svg>\n'
    )


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, size in (("icon-192", 192), ("icon-512", 512), ("icon-maskable-512", 512), ("apple-touch-icon", 180)):
        render(size).save(OUT / f"{name}.png")
    (OUT / "favicon.svg").write_text(favicon())
    print("icons written:", sorted(p.name for p in OUT.iterdir()))


if __name__ == "__main__":
    main()
