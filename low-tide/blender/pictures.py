"""Paper props: posters, children's drawings, scrawls. Painted with Pillow."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import random, math, sys, os
O = sys.argv[1]; R = random.Random(3); F = lambda s: ImageFont.truetype(os.path.dirname(os.path.abspath(__file__)) + '/stencil.ttf', s)
def paper(w, h, c):
    i = Image.new('RGB', (w, h), c); d = ImageDraw.Draw(i, 'RGBA')
    for _ in range(60): x, y, r = R.randrange(w), R.randrange(h), R.randrange(8, 70); d.ellipse((x-r, y-r, x+r, y+r), fill=(80, 55, 20, R.randrange(4, 22)))
    return i, d
def wob(d, pts, c, w): 
    for _ in range(2): d.line([(x + R.randint(-3, 3), y + R.randint(-3, 3)) for x, y in pts], fill=c, width=w, joint='curve')
def circ(x, y, r, n=22, a0=0): return [(x + math.cos(a0 + i / n * 6.5) * r, y + math.sin(a0 + i / n * 6.5) * r) for i in range(n + 1)]
def save(i, n): i.save(f'{O}/{n}.png')
# visitor poster
i, d = paper(512, 700, '#e6d9ae'); d.rectangle((24, 24, 488, 500), fill='#1f7f80')
for k in range(5): d.polygon([(256, 520), (k * 128 - 60, 24), (k * 128, 24)], fill=(230, 217, 174, 50))
d.ellipse((126, 250, 386, 440), fill='#cf5038'); 
for s in (-1, 1): d.line((256+s*50, 280, 256+s*60, 180), fill='#cf5038', width=16); d.ellipse((256+s*60-32, 140, 256+s*60+32, 204), fill='#fff3d6'); d.ellipse((256+s*60-11, 162, 256+s*60+11, 184), fill='#111'); d.ellipse((256+s*175-48, 180, 256+s*175+48, 290), fill='#cf5038'); d.polygon([(256+s*175, 240), (256+s*150, 170), (256+s*200, 170)], fill='#1f7f80'); d.line((256+s*110, 320, 256+s*170, 270), fill='#cf5038', width=18)
d.chord((186, 310, 326, 420), 0, 180, fill='#40110b')
for k in range(7): d.rectangle((194+k*18, 366, 208+k*18, 384), fill='#fff3d6')
d.text((256, 560), 'TIDEPOOL REVUE', font=F(66), fill='#1b3435', anchor='mm'); d.text((256, 630), 'SHOWS ON THE HOUR, EVERY HOUR', font=F(32), fill='#b8452f', anchor='mm'); save(i, 'poster')
# rules sign
i, d = paper(640, 420, '#b8452f'); d.rectangle((16, 16, 624, 404), outline='#ecdfb8', width=8)
for y, t, s in ((110, 'PLEASE DO NOT', 82), (200, 'TAP ON THE GLASS', 82), (310, 'she taps back', 62)): d.text((320, y), t, font=F(s), fill='#ecdfb8' if s > 70 else '#200a06', anchor='mm')
save(i, 'rules')
# kids' drawings
i, d = paper(400, 300, '#efe9d6'); wob(d, circ(200, 170, 60), '#d0402a', 8); wob(d, circ(175, 90, 14), '#d0402a', 6); wob(d, circ(225, 90, 14), '#d0402a', 6); wob(d, [(140, 170), (70, 120), (50, 70)], '#d0402a', 8); wob(d, [(260, 170), (330, 120), (350, 70)], '#d0402a', 8); wob(d, [(170, 185), (185, 200), (215, 200), (232, 185)], '#d0402a', 6); wob(d, [(330, 200), (330, 250), (320, 290)], '#2255aa', 5); wob(d, circ(330, 185, 16), '#2255aa', 5); d.text((130, 28), 'ME AND PINCH', font=F(34), fill='#334', anchor='mm'); save(i, 'kid1')
i, d = paper(400, 300, '#e9e6da'); 
for k in range(30): wob(d, [(0, 20 + k * 9), (400, 14 + k * 9)], (25, 60, 110, 190), 6)
wob(d, circ(210, 140, 80), '#101418', 14); 
for k in range(9): d.polygon([(150 + k * 14, 150), (164 + k * 14, 150), (157 + k * 14, 185)], fill='#f3efdc')
wob(d, [(210, 60), (240, 20), (300, 40)], '#101418', 7); d.ellipse((290, 34, 320, 64), fill='#ffb03a'); d.text((200, 270), 'SHE LIVES UNDER THE FLOOR', font=F(30), fill='#fff', anchor='mm'); save(i, 'kid2')
i, d = paper(400, 300, '#ece4cc')
for k in range(4): x = 60 + k * 90; wob(d, circ(x, 110, 20), '#222', 5); wob(d, [(x, 130), (x, 210)], '#222', 5); wob(d, [(x - 25, 250), (x, 210), (x + 25, 250)], '#222', 5); wob(d, [(x - 25, 160), (x + 25, 160)], '#222', 5)
wob(d, [(300, 70), (370, 260)], '#c01810', 12); wob(d, [(370, 70), (300, 260)], '#c01810', 12); d.text((200, 30), 'THE KEEPERS', font=F(36), fill='#222', anchor='mm'); save(i, 'kid3')
# missing notice, keeper board, scratched mural, tally wall
i, d = paper(420, 560, '#ddd4b8'); d.text((210, 60), 'MISSING', font=F(96), fill='#8d1c12', anchor='mm'); d.rectangle((90, 120, 330, 370), fill='#6c6a5c'); d.ellipse((160, 160, 260, 280), fill='#2b2b28'); d.rectangle((130, 285, 290, 370), fill='#2b2b28'); d.text((210, 420), 'NIGHT KEEPER', font=F(50), fill='#222', anchor='mm'); d.text((210, 480), 'last seen feeding the tank', font=F(32), fill='#222', anchor='mm'); save(i, 'missing')
i, d = paper(640, 360, '#24464a'); d.text((320, 50), 'KEEPERS OF THE MONTH', font=F(48), fill='#ecdfb8', anchor='mm')
for k in range(5): 
    x = 40 + k * 115; d.rectangle((x, 100, x + 98, 240), fill='#d9cfae' if k < 4 else '#0b1c1e')
    if k < 4: d.ellipse((x + 25, 118, x + 73, 180), fill='#3a352c'); d.rectangle((x + 12, 186, x + 86, 240), fill='#3a352c'); d.line((x + 26, 140, x + 72, 152), fill='#c01810', width=9); d.line((x + 26, 152, x + 72, 140), fill='#c01810', width=9)
d.text((548, 290), 'YOU', font=F(50), fill='#e2694c', anchor='mm'); save(i, 'board')
i, d = paper(1200, 420, '#2f8f8c')
for k, c in enumerate(('#e08a4a', '#d7c25a', '#c9553f', '#9a78b8', '#e08a4a')):
    x = 130 + k * 235; y = 210 + (k % 2) * 30; d.polygon([(x + math.cos(a * .6283 - 1.57) * (115 if a % 2 == 0 else 52), y + math.sin(a * .6283 - 1.57) * (115 if a % 2 == 0 else 52)) for a in range(10)], fill=c); d.arc((x - 32, y - 18, x + 32, y + 34), 15, 165, fill='#20120c', width=7)
    for s in (-1, 1):
        d.ellipse((x + s * 20 - 11, y - 26, x + s * 20 + 11, y - 4), fill='#fff')
        for _ in range(9): a, b = R.randint(-26, 26), R.randint(-26, 26); d.line((x + s * 20 + a, y - 15 + b, x + s * 20 - a, y - 15 - b), fill='#15100c', width=4)
save(i, 'mural')
i = Image.new('RGB', (600, 400), '#8f8a70'); d = ImageDraw.Draw(i)
for r in range(4):
    for g in range(6 if r < 3 else 2): 
        x, y = 40 + g * 92, 40 + r * 70
        for q in range(4): wob(d, [(x + q * 14, y), (x + q * 14 + 3, y + 46)], '#241c12', 4)
        wob(d, [(x - 8, y + 34), (x + 58, y + 10)], '#241c12', 4)
d.text((300, 350), 'IT IS NOT LOW TIDE', font=F(54), fill='#5b130b', anchor='mm'); save(i, 'tally')
