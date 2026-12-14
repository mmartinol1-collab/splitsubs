from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "Entregables" / "Video Pitch SplitSubs" / "frames"
CAPTURES = ROOT / "Entregables" / "Capturas app"
LOGO = ROOT / "Entregables" / "CD04" / "assets" / "splitsubs-icon.png"
OUT.mkdir(parents=True, exist_ok=True)

W, H = 1920, 1080
NAVY = "#123E73"
PURPLE = "#6558E8"
GREEN = "#079982"
ORANGE = "#FF6842"
INK = "#17263A"
MUTED = "#657285"
BG = "#F8F8FC"

FONT_REGULAR = Path("C:/Windows/Fonts/arial.ttf")
FONT_BOLD = Path("C:/Windows/Fonts/arialbd.ttf")


def font(size, bold=False):
    return ImageFont.truetype(str(FONT_BOLD if bold else FONT_REGULAR), size)


def rounded(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def fit_text(draw, text, xy, max_width, size, color=INK, bold=False, spacing=12):
    words = text.split()
    lines, current = [], ""
    f = font(size, bold)
    for word in words:
        candidate = (current + " " + word).strip()
        if draw.textbbox((0, 0), candidate, font=f)[2] <= max_width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    draw.multiline_text(xy, "\n".join(lines), font=f, fill=color, spacing=spacing)
    line_height = draw.textbbox((0, 0), "Ag", font=f)[3]
    return xy[1] + len(lines) * (line_height + spacing)


def screenshot_card(canvas, filename, box):
    image = Image.open(CAPTURES / filename).convert("RGB")
    x1, y1, x2, y2 = box
    max_w, max_h = x2 - x1, y2 - y1
    image.thumbnail((max_w - 40, max_h - 40), Image.Resampling.LANCZOS)
    shadow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    px = x1 + (max_w - image.width) // 2
    py = y1 + (max_h - image.height) // 2
    sd.rounded_rectangle((px + 12, py + 18, px + image.width + 12, py + image.height + 18), radius=32, fill=(26, 33, 58, 55))
    canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(18)))
    mask = Image.new("L", image.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, image.width, image.height), radius=28, fill=255)
    canvas.paste(image, (px, py), mask)


def base(kicker, title, subtitle=""):
    canvas = Image.new("RGBA", (W, H), BG)
    draw = ImageDraw.Draw(canvas)
    draw.ellipse((1510, -310, 2150, 330), fill="#EEEAFE")
    draw.ellipse((-250, 830, 250, 1330), fill="#E8F7F3")
    draw.rounded_rectangle((90, 74, 260, 84), radius=5, fill=ORANGE)
    draw.text((90, 110), kicker.upper(), font=font(26, True), fill=PURPLE)
    y = fit_text(draw, title, (90, 170), 1040, 64, NAVY, True, 16)
    if subtitle:
        fit_text(draw, subtitle, (90, y + 26), 1000, 31, MUTED, False, 12)
    return canvas, draw


def save(canvas, index):
    canvas.convert("RGB").save(OUT / f"scene-{index:02d}.png", quality=95)


def brand_lockup(canvas, draw, x, y, icon_size=240, text_size=78):
    logo = Image.open(LOGO).convert("RGBA")
    logo = logo.resize((icon_size, icon_size), Image.Resampling.LANCZOS)
    canvas.alpha_composite(logo, (x, y))
    draw.text((x + icon_size + 35, y + icon_size * 0.27), "SplitSubs", font=font(text_size, True), fill=PURPLE)
    draw.text((x + icon_size + 40, y + icon_size * 0.66), "GASTOS COMPARTIDOS", font=font(20, True), fill=MUTED)


# 1. Portada
canvas, draw = base("Video pitch", "SplitSubs", "Gastos compartidos claros, desde una salida hasta una suscripción.")
brand_lockup(canvas, draw, 1120, 370, 260, 80)
rounded(draw, (90, 680, 980, 840), 30, "#EEEAFE")
draw.text((135, 718), "Cada persona, su monto y su fecha.", font=font(39, True), fill=PURPLE)
draw.text((135, 780), "Trujillo, Perú", font=font(27), fill=MUTED)
save(canvas, 1)

# 2. Problema
canvas, draw = base("El problema", "Una persona paga. Luego empieza el desorden.", "Entre chats, transferencias, notas y fechas distintas, cobrar una cuenta grupal consume tiempo y genera confusión.")
for i, (num, label, color) in enumerate([("01", "¿Quién consumió qué?", ORANGE), ("02", "¿Cuánto debe cada uno?", PURPLE), ("03", "¿Cuándo pagará?", GREEN)]):
    y = 610 + i * 115
    rounded(draw, (90, y, 1040, y + 88), 22, "#FFFFFF", "#E4E6EF", 2)
    rounded(draw, (115, y + 17, 175, y + 72), 18, color)
    draw.text((128, y + 28), num, font=font(20, True), fill="white")
    draw.text((205, y + 27), label, font=font(29, True), fill=INK)
screenshot_card(canvas, "06-salidas.png", (1170, 180, 1810, 940))
save(canvas, 2)

# 3. Solución
canvas, draw = base("La solución", "Una sola app para organizar y cobrar", "SplitSubs registra suscripciones y salidas, divide los importes y conserva el historial de pago de cada persona.")
screenshot_card(canvas, "04-inicio-con-suscripcion.png", (1030, 160, 1420, 950))
screenshot_card(canvas, "06-salidas.png", (1390, 160, 1780, 950))
rounded(draw, (90, 620, 890, 860), 28, "#FFFFFF", "#E3E1F6", 2)
draw.text((135, 665), "• Suscripciones compartidas", font=font(29, True), fill=NAVY)
draw.text((135, 725), "• Salidas, viajes y boletas", font=font(29, True), fill=NAVY)
draw.text((135, 785), "• Fechas y pagos por persona", font=font(29, True), fill=NAVY)
save(canvas, 3)

# 4. Flujo
canvas, draw = base("Cómo funciona", "Fotografía, revisa y reparte", "El OCR propone los consumos. El organizador revisa los importes y elige si divide por igual o por plato.")
screenshot_card(canvas, "07-boleta-y-consumos.png", (1040, 160, 1780, 950))
steps = [("1", "Fotografía la boleta"), ("2", "Corrige la lectura"), ("3", "Asigna cada consumo"), ("4", "Controla los pagos")]
for i, (number, label) in enumerate(steps):
    y = 580 + i * 92
    draw.ellipse((100, y, 158, y + 58), fill=PURPLE)
    draw.text((119, y + 12), number, font=font(23, True), fill="white")
    draw.text((190, y + 11), label, font=font(29, True), fill=INK)
save(canvas, 4)

# 5. Mercado
canvas, draw = base("Mercado inicial", "Empezamos en Trujillo", "Nos enfocamos en estudiantes y jóvenes trabajadores que organizan gastos grupales y cobran después.")
metrics = [("7.87 M", "TAM · jóvenes en Perú", PURPLE), ("285 mil", "SAM · jóvenes en Trujillo", GREEN), ("470", "SOM inicial · estudiantes UPAO", ORANGE)]
for i, (value, label, color) in enumerate(metrics):
    x = 90 + i * 580
    rounded(draw, (x, 570, x + 520, 810), 32, "#FFFFFF", "#E5E6EF", 2)
    draw.text((x + 40, 615), value, font=font(54, True), fill=color)
    fit_text(draw, label, (x + 40, 700), 430, 27, INK, True)
draw.text((90, 850), "EARLY ADOPTER", font=font(23, True), fill=PURPLE)
fit_text(draw, "Estudiante de 18 a 25 años de la UPAO Trujillo que organiza salidas, adelanta el pago y cobra a los demás.", (90, 892), 1650, 29, NAVY, True, 9)
save(canvas, 5)

# 6. Modelo
canvas, draw = base("Modelo de negocio", "Freemium para probar. Premium para organizar sin límites.", "El usuario puede comenzar gratis; el organizador que necesita mayor capacidad accede al plan Premium.")
rounded(draw, (170, 550, 830, 860), 34, "#FFFFFF", "#DEDFF0", 2)
draw.text((220, 600), "GRATIS", font=font(28, True), fill=GREEN)
draw.text((220, 660), "Hasta 3 suscripciones", font=font(34, True), fill=NAVY)
draw.text((220, 720), "1 escaneo diario", font=font(30), fill=MUTED)
rounded(draw, (980, 510, 1700, 900), 34, PURPLE)
draw.text((1030, 565), "PREMIUM", font=font(28, True), fill="#DCD7FF")
draw.text((1030, 625), "S/ 5.90 al mes", font=font(49, True), fill="white")
draw.text((1030, 710), "Suscripciones ilimitadas", font=font(29), fill="white")
draw.text((1030, 765), "Escaneos ilimitados", font=font(29), fill="white")
save(canvas, 6)

# 7. Cierre
canvas, draw = base("SplitSubs", "Compartir gastos no debería significar perseguir pagos.", "Centralizamos el registro, el reparto y el seguimiento para que cada persona sepa cuánto debe y cuándo pagar.")
rounded(draw, (90, 620, 1040, 820), 32, PURPLE)
draw.text((140, 665), "Cada persona,", font=font(43, True), fill="white")
draw.text((140, 725), "su monto y su fecha.", font=font(43, True), fill="white")
brand_lockup(canvas, draw, 1110, 420, 270, 82)
draw.text((90, 900), "splitsubs.pages.dev", font=font(32, True), fill=PURPLE)
save(canvas, 7)

print(OUT)
