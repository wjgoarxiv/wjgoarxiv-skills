"""Made-up inputs for the harvester: a PPTX, a PDF, a folder and a zip bomb. usage: harvest_files.py <empty folder>"""
import io
import os
import sys
import zipfile

import pymupdf
from PIL import Image, ImageDraw
from pptx import Presentation
from pptx.util import Inches

root = sys.argv[1]
os.makedirs(root, exist_ok=True)


def picture(colour, size=(400, 300)):
    im = Image.new("RGB", size, "white")
    d = ImageDraw.Draw(im)
    d.rectangle((4, 4, size[0] - 5, size[1] - 5), outline=colour, width=8)
    d.ellipse((size[0] // 4, size[1] // 4, size[0] * 3 // 4, size[1] * 3 // 4), fill=colour)
    b = io.BytesIO()
    im.save(b, "PNG")
    return b.getvalue()


red, green, blue, gold = (picture(c) for c in ("#d1495b", "#3a7d44", "#1f7a8c", "#edae49"))

prs = Presentation()
for title, items in (("Pump room", [red, green]), ("Filter bench", [blue, red]), ("Tank", [gold])):
    slide = prs.slides.add_slide(prs.slide_layouts[5])
    slide.shapes.title.text = title
    for i, data in enumerate(items):
        shape = slide.shapes.add_picture(io.BytesIO(data), Inches(0.5 + 4.5 * i), Inches(2), width=Inches(4))
        if data is blue:
            shape.crop_left = 0.3
prs.save(os.path.join(root, "old-talk.pptx"))

# The same deck with one picture part under a name that a browser would run
with zipfile.ZipFile(os.path.join(root, "old-talk.pptx")) as a, zipfile.ZipFile(os.path.join(root, "odd-name.pptx"), "w") as b:
    for name in a.namelist():
        data = a.read(name)
        if name.endswith((".rels", "[Content_Types].xml")):
            data = data.replace(b"image1.png", b"image1.html").replace(b'Extension="png"', b'Extension="html" ContentType="image/png"/><Default Extension="png"')
        b.writestr(name.replace("image1.png", "image1.html"), data)

doc = pymupdf.open()
page = doc.new_page()
page.draw_rect(page.rect, color=None, fill=(1, 1, 0.97))  # a coloured ground, as some publishers print it
page.insert_textbox((72, 40, 520, 90), "The loop was watched for one season. As shown in Fig. 2, the filter clogs in summer.", fontsize=11)
page.insert_image((72, 110, 272, 260), stream=green)
page.insert_text((72, 278), "Figure 1. The bench before the change.", fontsize=9)
# Fig. 2: axes, bars and labels, drawn
for x, h in ((130, 60), (180, 110), (230, 85)):
    page.draw_rect((x, 500 - h, x + 30, 500), color=(0, 0.3, 0.5), fill=(0.2, 0.5, 0.6))
page.draw_line((110, 370), (110, 500))
page.draw_line((110, 500), (290, 500))
page.insert_text((128, 512), "May", fontsize=8)
page.insert_text((180, 512), "June", fontsize=8)
page.insert_text((232, 512), "July", fontsize=8)
page.insert_text((72, 534), "Fig. 2. Pressure drop over the filter by month.", fontsize=9)
page = doc.new_page()
page.insert_image((72, 80, 272, 230), stream=gold)
page.insert_text((72, 248), "Fig. 3. The storage tank.", fontsize=9)
page.draw_circle((180, 400), 60, color=(0.8, 0.2, 0.3), width=3)
page.draw_line((120, 400), (240, 400), width=2)
page.draw_line((180, 340), (180, 460), width=2)
page.insert_text((72, 484), "Figure 4. The rotor, seen from above.", fontsize=9)
doc.save(os.path.join(root, "paper.pdf"))

folder = os.path.join(root, "photos")
os.makedirs(os.path.join(folder, "sub"))
os.makedirs(os.path.join(root, "elsewhere"))
for name, data in (("photos/a.png", picture("#555555")), ("photos/sub/b.png", picture("#7b5ea7")), ("elsewhere/secret.png", picture("#000000"))):
    with open(os.path.join(root, name), "wb") as f:
        f.write(data)
with open(os.path.join(folder, "notes.txt"), "w") as f:
    f.write("not a picture")
os.symlink(os.path.join(root, "elsewhere"), os.path.join(folder, "linked"))
os.symlink(os.path.join(root, "elsewhere/secret.png"), os.path.join(folder, "secret.png"))

with zipfile.ZipFile(os.path.join(root, "bomb.pptx"), "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("ppt/presentation.xml", b"0" * 50_000_000)
