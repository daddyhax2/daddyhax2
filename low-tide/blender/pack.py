"""Wrap the Blender exports as scripts so the game also runs straight from disk. usage: python pack.py <outdir>"""
import sys, base64, os; from PIL import Image, ImageOps
O = sys.argv[1]; A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
for n in ('map', 'pinch', 'dottie', 'fathom', 'inkwell'): open(f'{A}/{n}.glb.js', 'w').write(f"ASSETS.{n}='{base64.b64encode(open(f'{O}/{n}.glb', 'rb').read()).decode()}';\n")
open(f'{A}/map-info.js', 'w').write('window.MAP_INFO = ' + open(f'{O}/map.json').read() + ';\n')
ImageOps.colorize(ImageOps.autocontrast(ImageOps.grayscale(Image.open(f'{O}/overview.png').convert('RGB')).point(lambda v: int(255 * (v / 255) ** .55)), cutoff=(30, 1)), '#021012', '#a8f5de', '#17554f').resize((900, 900), Image.LANCZOS).save(f'{A}/plan.jpg', quality=84)
