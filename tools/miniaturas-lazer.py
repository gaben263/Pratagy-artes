"""Gera as miniaturas do menu de peças do editor de Lazer.

Uma imagem por peça em assets/lazer/miniaturas/<id>.jpg (120x160, 3:4 do topo
do 1º formato vertical), renderizada com a programação publicada do mês mais novo.

Uso (com o servidor do projeto rodando):
    node server.js 5173
    python tools/miniaturas-lazer.py [http://localhost:5173] [id ...]

Com ids (ex.: natal reveillon), gera só essas peças e não mexe nas outras.

Precisa de: pip install playwright pillow  (usa o Edge instalado no Windows).
"""
import base64
import io
import os
import sys

from PIL import Image
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173'
IDS = sys.argv[2:]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'lazer', 'miniaturas')

JS = r"""
async (ids) => {
  await document.fonts.ready;
  for (const w of [200, 400, 600, 700, 750, 800]) await document.fonts.load(`${w} 50px "Fibra One"`);
  const P = await import('/js/lazer/pecas.js');
  const D = await import('/js/lazer/dados.js');
  const d = D.programacaoPublicada(D.mesesDisponiveis().at(-1));
  const imagem = (src) => new Promise((ok, err) => {
    const i = new Image(); i.onload = () => ok(i); i.onerror = () => err(new Error(src)); i.src = '/' + src;
  });
  const out = [];
  for (const a of P.ATRACOES.filter((x) => !ids.length || ids.includes(x.id))) {
    const f = a.formatos.find((x) => x.h > x.w) || a.formatos[0];
    const R = await P.recursos(f, d, imagem);
    const c = document.createElement('canvas');
    P.desenhar(c, f, d, R, 0);
    const k = 480 / f.w;
    const s = document.createElement('canvas'); s.width = 480; s.height = Math.round(f.h * k);
    const g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s.width, s.height);
    out.push({ id: a.id, png: s.toDataURL('image/png') });
  }
  return out;
}
"""

os.makedirs(OUT, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge')
    pg = b.new_page()
    pg.goto(URL)
    pg.wait_for_timeout(1500)
    for r in pg.evaluate(JS, IDS):
        im = Image.open(io.BytesIO(base64.b64decode(r['png'].split(',')[1]))).convert('RGB')
        h = min(im.height, int(im.width * 4 / 3))
        im.crop((0, 0, im.width, h)).resize((120, 160), Image.LANCZOS).save(
            os.path.join(OUT, f"{r['id']}.jpg"), quality=82, optimize=True)
        print('ok', r['id'])
    b.close()
