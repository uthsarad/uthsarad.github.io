"""Regenerate the five study share cards (optional tooling: Pillow and DejaVu Sans)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
CARDS = {
    'megis': ('PYTHON / GIS', 'What counts as a\ngeofence crossing?', 'Nine synthetic GPS samples. One boundary rule.'),
    'forensics': ('DIGITAL FORENSICS', 'What can a timeline\nactually prove?', 'Three fictional records, with observations separated from inference.'),
    'neos': ('LINUX SYSTEMS', 'What does a root\nsnapshot cover?', 'A source-level reading of the NeOS disk layout.'),
    'boundaries': ('FIELD NOTE / GEOMETRY', 'One point, two ways\nto define inside.', 'Why a point on the boundary changes the event count.'),
    'lookup': ('FIELD NOTE / WEBGL', 'Inside a smaller\nlookup table.', 'Reading the header, dimensions and digest of a renderer asset.'),
}

def font(size, bold=False):
    for family in (('DejaVuSans-Bold.ttf', 'arialbd.ttf') if bold else ('DejaVuSans.ttf', 'arial.ttf')):
        try:
            return ImageFont.truetype(family, size)
        except OSError:
            continue
    raise RuntimeError('Install DejaVu Sans or Arial before regenerating share cards.')

out = ROOT / 'public' / 'social'
out.mkdir(exist_ok=True)
for key, (category, title, caption) in CARDS.items():
    image = Image.new('RGB', (1200, 630), '#091521')
    draw = ImageDraw.Draw(image)
    draw.rectangle((68, 76, 125, 81), fill='#80d3e8')
    draw.text((68, 108), category, font=font(25, True), fill='#80d3e8')
    draw.multiline_text((64, 174), title, font=font(72, True), spacing=4, fill='#f3f6fa')
    draw.text((70, 389), caption, font=font(27), fill='#b7cbd6')
    draw.line((70, 500, 1130, 500), fill='#3d5261', width=2)
    draw.text((70, 530), 'Uthsara Dahanaike', font=font(28), fill='#f3f6fa')
    draw.text((1130, 537), 'uthsarad.github.io', anchor='ra', font=font(22), fill='#b7cbd6')
    image.save(out / f'{key}.png', optimize=True)
