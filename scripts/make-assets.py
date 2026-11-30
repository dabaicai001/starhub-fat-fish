"""Crop the whale-girl artwork into a sidebar avatar and a compact portrait.

Run once; the outputs are committed under `src/client/assets/`.
"""

from PIL import Image

SOURCE = ".tmp-art/a-icon.png"
OUT_DIR = "src/client/assets"

image = Image.open(SOURCE).convert("RGBA")
width, height = image.size

# Tighten to the visible artwork, then keep equal headroom around it.
bbox = image.getbbox()
cropped = image.crop(bbox)

# Avatar: the head sits in the upper middle of the portrait.
head = cropped.crop((
    int(cropped.width * 0.20),
    int(cropped.height * 0.07),
    int(cropped.width * 0.80),
    int(cropped.height * 0.62),
))
side = max(head.size)
avatar = Image.new("RGBA", (side, side), (0, 0, 0, 0))
avatar.paste(head, ((side - head.width) // 2, (side - head.height) // 2))
avatar = avatar.resize((192, 192), Image.LANCZOS)
avatar.save(f"{OUT_DIR}/whale-girl-avatar.webp", "WEBP", quality=88, method=6)

# Plugin icon: the same head on a 256px canvas.
icon = avatar.resize((256, 256), Image.LANCZOS)
icon.save("icon.png", "PNG", optimize=True)

# Portrait: keeps the whole chibi, transparent background.
portrait = cropped.copy()
portrait.thumbnail((520, 520), Image.LANCZOS)
portrait.save(f"{OUT_DIR}/whale-girl.webp", "WEBP", quality=90, method=6)

print("avatar", avatar.size)
print("portrait", portrait.size)
