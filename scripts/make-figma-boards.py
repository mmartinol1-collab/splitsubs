from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "Entregables" / "Capturas app"
OUT = SRC

FONT_BOLD = Path(r"C:\Windows\Fonts\segoeuib.ttf")
FONT_REG = Path(r"C:\Windows\Fonts\segoeui.ttf")

def font(path, size):
    return ImageFont.truetype(str(path), size)

def gradient(size):
    w, h = size
    img = Image.new("RGB", size)
    px = img.load()
    for y in range(h):
        t = y / max(h - 1, 1)
        for x in range(w):
            s = x / max(w - 1, 1)
            px[x, y] = (
                int(248 - 10 * t + 3 * s),
                int(247 - 8 * t + 1 * s),
                int(255 - 2 * t),
            )
    return img

def phone(canvas, image_path, x, y, width, label, accent="#6558E8"):
    source = Image.open(image_path).convert("RGB")
    height = round(width * source.height / source.width)
    source = source.resize((width, height), Image.Resampling.LANCZOS)

    shadow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((x - 10, y - 10, x + width + 10, y + height + 10), radius=46, fill=(30, 28, 65, 58))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    canvas.alpha_composite(shadow)

    mask = Image.new("L", (width, height), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, width, height), radius=36, fill=255)
    canvas.paste(source, (x, y), mask)
    draw = ImageDraw.Draw(canvas)
    draw.rounded_rectangle((x - 4, y - 4, x + width + 4, y + height + 4), radius=40, outline="#24213D", width=7)
    label_font = font(FONT_BOLD, 27)
    bbox = draw.textbbox((0, 0), label, font=label_font)
    tw = bbox[2] - bbox[0]
    pill_y = y + height + 24
    draw.rounded_rectangle((x + width / 2 - tw / 2 - 22, pill_y, x + width / 2 + tw / 2 + 22, pill_y + 54), radius=27, fill=accent)
    draw.text((x + width / 2, pill_y + 27), label, font=label_font, fill="white", anchor="mm")

def make_board(filename, title, subtitle, items, phone_width, start_x, gap):
    canvas = gradient((1920, 1080)).convert("RGBA")
    draw = ImageDraw.Draw(canvas)
    draw.rounded_rectangle((74, 54, 118, 98), radius=12, fill="#6558E8")
    draw.text((96, 76), "S", font=font(FONT_BOLD, 27), fill="white", anchor="mm")
    draw.text((136, 52), title, font=font(FONT_BOLD, 54), fill="#20213A")
    draw.text((136, 118), subtitle, font=font(FONT_REG, 27), fill="#696B82")
    for index, (image_name, label) in enumerate(items):
        phone(canvas, SRC / image_name, start_x + index * (phone_width + gap), 190, phone_width, label)
    canvas.convert("RGB").save(OUT / filename, quality=96)

make_board(
    "SplitSubs - Capturas principales estilo Figma.png",
    "SplitSubs · experiencia principal",
    "Suscripciones y salidas compartidas, en un solo lugar.",
    [
        ("01-bienvenida.png", "Bienvenida"),
        ("04-inicio-con-suscripcion.png", "Inicio"),
        ("05-detalle-suscripcion.png", "Cobros"),
        ("06-salidas.png", "Salidas"),
    ],
    350,
    145,
    72,
)

make_board(
    "SplitSubs - Flujo de registro estilo Figma.png",
    "SplitSubs · flujo de registro",
    "Del perfil al gasto compartido, con pasos claros.",
    [
        ("02-crear-perfil.png", "Perfil"),
        ("03-nueva-suscripcion.png", "Suscripción"),
        ("07-boleta-y-consumos.png", "Boleta"),
    ],
    360,
    320,
    105,
)

print(OUT)
