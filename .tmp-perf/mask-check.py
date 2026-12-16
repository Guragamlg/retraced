from PIL import Image
import base64, io

im = Image.open('public/samples/sample-01.jpg').convert("L")
w, h = im.size
side = min(w, h)
im = im.crop(((w-side)//2, (h-side)//2, (w-side)//2+side, (h-side)//2+side)).resize((360, 360))

px = list(im.getdata())
mean = sum(px)/len(px)
inverted = mean < 96
out = Image.new("RGBA", (360, 360))
data = []
for v in px:
    ink = v if inverted else 255 - v
    a = 0 if ink < 26 else min(255, int((ink - 26) * 1.32))
    data.append((255, 255, 255, a))
out.putdata(data)
print("mean", round(mean, 1), "inverted", inverted, "opaque px", sum(1 for d in data if d[3] > 40))

# composite onto a teal panel the way the page does, then onto the hand outline
teal = Image.new("RGBA", (360, 360), (34, 211, 238, 255))
teal.alpha_composite(out)
canvas = Image.new("RGBA", (400, 580), (10, 16, 24, 255))
canvas.alpha_composite(teal.resize((228, 228)), (86, 122))
canvas.convert("RGB").resize((330, 478)).save('.tmp-perf/mask-preview.png')
print("saved")
