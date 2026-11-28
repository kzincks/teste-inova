from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from PIL import Image, ImageDraw, ImageFont

# Preserve the supplied font; change only the ambiguous lowercase a.
font = TTFont('fonts/Optien.ttf')
pen = TTGlyphPen(None)
pen.moveTo((500, 500))
pen.lineTo((500, 0)); pen.lineTo((372, 0)); pen.lineTo((372, 35))
pen.qCurveTo((316, 0), (250, 0))
pen.qCurveTo((146, 0), (73, 73))
pen.qCurveTo((0, 146), (0, 250))
pen.qCurveTo((0, 354), (73, 427))
pen.qCurveTo((146, 500), (250, 500))
pen.qCurveTo((316, 500), (372, 465))
pen.lineTo((372, 500)); pen.closePath()
pen.moveTo((250, 128))
pen.qCurveTo((301, 128), (336, 164))
pen.qCurveTo((372, 199), (372, 250))
pen.qCurveTo((372, 301), (336, 336))
pen.qCurveTo((301, 372), (250, 372))
pen.qCurveTo((199, 372), (164, 336))
pen.qCurveTo((128, 301), (128, 250))
pen.qCurveTo((128, 199), (164, 164))
pen.qCurveTo((199, 128), (250, 128)); pen.closePath()
font['glyf']['a'] = pen.glyph()
for record in font['name'].names:
    if record.nameID in (1, 4, 6, 16):
        value = 'OptienInova' if record.nameID == 6 else 'Optien Inova'
        record.string = value.encode(record.getEncoding())
font.save('fonts/Optien-Inova.ttf')
im = Image.new('RGB', (1500, 430), '#f7f9f7')
d = ImageDraw.Draw(im)
f = ImageFont.truetype('fonts/Optien-Inova.ttf', 55)
for y, line in enumerate(['Olá, vamos conectar?', 'Camaçari · inovação · empresas', 'a á à â ã ä / e é ê / i í / o ó ô õ / u ú / ç', 'Ações, conexões e diagnóstico']):
    d.text((30, y * 100 + 10), line, font=f, fill='#142f34')
im.save('.tools/font-repaired.png')
