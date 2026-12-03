# Gera o fundo limpo do card de Divulgação de Vagas (RH) e a camada da frente.
#
# A arte veio só como JPG com o texto aplicado (RH/RH - Divulgação de Vagas.jpg).
# Este script tira o texto e a caixa azul do painel, refaz o painel como vidro
# fosco (preservando o mascote), troca a logo do rodapé pela atual e separa o
# snorkel numa camada própria, que o sistema desenha POR CIMA da caixa de vagas.
#
# Uso: python tools/rh-vagas-fundo.py "RH/RH - Divulgação de Vagas.jpg" #        assets/logo/logo-grupo-branca-web.png <pasta de saída>
# Saída: vagas.png (fundo), vagas-frente.png (snorkel) e mascara.png (conferência).
import cv2, numpy as np, sys
src, logo_path, out_dir = sys.argv[1], sys.argv[2], sys.argv[3]
im = cv2.imdecode(np.fromfile(src, np.uint8), cv2.IMREAD_COLOR)
H, W = im.shape[:2]

# ---- área do mascote dentro do painel: nunca é tocada
mascote = np.zeros((H, W), np.uint8)
P = np.array([(0,640),(240,640),(262,622),(300,615),(345,630),(372,680),(378,760),(360,800),
              (340,860),(322,930),(316,990),(316,1092),(330,1100),(338,1160),(0,1160)], np.int32)
cv2.fillPoly(mascote, [P], 255)

# ---- texto: o que foge do fundo local do painel
bg = cv2.medianBlur(im, 45)
diff = cv2.absdiff(im, bg).max(axis=2)
texto = (diff > 28).astype(np.uint8) * 255
regiao = np.zeros_like(texto); regiao[84:1146, 108:972] = 255
texto = cv2.bitwise_and(texto, regiao)
texto = cv2.dilate(texto, np.ones((7, 7), np.uint8))

# ---- caixa azul + placa branca atrás dela (inclui o snorkel que passa por cima)
caixa = np.zeros_like(texto)
cv2.rectangle(caixa, (150, 368), (940, 650), 255, -1)
# os óculos do mascote encostam na base da placa: preservados
amarelo = cv2.inRange(cv2.cvtColor(im, cv2.COLOR_BGR2HSV), (12, 80, 120), (40, 255, 255))
oculos = np.zeros_like(texto); oculos[636:660, 60:260] = 255
oculos = cv2.bitwise_and(oculos, cv2.dilate(amarelo, np.ones((5, 5), np.uint8)))

# ---- snorkel: ciano, entre a placa e os óculos
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
# matiz do tubo ~97-100 (a caixa azul-marinho é 106): faixa estreita
ciano = cv2.inRange(hsv, (88, 150, 120), (102, 255, 255))
janela = np.zeros_like(ciano); janela[560:632, 165:225] = 255
snorkel = cv2.bitwise_and(ciano, janela)
snorkel = cv2.morphologyEx(snorkel, cv2.MORPH_CLOSE, np.ones((5, 3), np.uint8))

apagar = cv2.bitwise_or(texto, caixa)
apagar = cv2.bitwise_and(apagar, cv2.bitwise_not(cv2.bitwise_and(mascote, cv2.bitwise_not(caixa))))
apagar = cv2.bitwise_and(apagar, cv2.bitwise_not(oculos))
# abaixo de y 651 o snorkel faz parte do mascote (área preservada)

# 1) perto do mascote: só o texto sai (inpaint local), o resto é o original
perto = cv2.inpaint(im, apagar, 9, cv2.INPAINT_TELEA)

# 2) no resto do painel: vidro fosco limpo. As cores do mascote ficam fora da
#    fonte do preenchimento para não vazarem (o ciano do snorkel, o amarelo).
fonte = im.copy()
mascote_largo = cv2.dilate(mascote, np.ones((15, 15), np.uint8))
fora = cv2.bitwise_or(apagar, mascote_largo)
# fora do painel (céu, mar) também não entra: senão o blur tinge as bordas de azul
painel_int = np.zeros((H, W), np.uint8)
cv2.rectangle(painel_int, (104, 76), (976, 1148), 255, -1)
fora = cv2.bitwise_or(fora, cv2.bitwise_not(painel_int))
fonte = cv2.inpaint(fonte, fora, 15, cv2.INPAINT_TELEA)
fosco = cv2.GaussianBlur(fonte, (0, 0), 26)
rng = np.random.default_rng(7)
grao = cv2.GaussianBlur(rng.normal(0, 3.0, im.shape).astype(np.float32), (0, 0), 0.55)
fosco = np.clip(fosco.astype(np.float32) + grao, 0, 255)

# 3) mistura: 0 no mascote e nas bordas do painel, 1 a ~28px delas
painel = np.zeros((H, W), np.uint8)
cv2.rectangle(painel, (104, 76), (976, 1148), 255, -1)
# distância ao mascote (transição longa, 28px) e à borda do painel (curta, 8px)
d_mascote = cv2.distanceTransform(cv2.bitwise_not(mascote), cv2.DIST_L2, 5)
d_borda = cv2.distanceTransform(painel, cv2.DIST_L2, 5)
alfa = np.minimum(np.clip(d_mascote / 28.0, 0, 1), np.clip(d_borda / 8.0, 0, 1))
# dentro da placa da caixa tudo é refeito, menos os óculos (o snorkel volta na camada da frente)
alfa[368:651, 150:941] = np.where(cv2.dilate(oculos, np.ones((3, 3), np.uint8))[368:651, 150:941] > 0, 0, 1)
alfa = cv2.GaussianBlur(alfa.astype(np.float32), (0, 0), 1.2)[..., None]
limpo = (perto.astype(np.float32) * (1 - alfa) + fosco * alfa).astype(np.uint8)

# ---- logo do rodapé: apaga a antiga e põe a atual (branca, com o Traíras)
velho = np.zeros_like(texto); cv2.rectangle(velho, (336, 1228), (572, 1318), 255, -1)
limpo = cv2.inpaint(limpo, velho, 7, cv2.INPAINT_TELEA)
logo = cv2.imdecode(np.fromfile(logo_path, np.uint8), cv2.IMREAD_UNCHANGED)
lw = 232; lh = round(logo.shape[0] * lw / logo.shape[1])
logo = cv2.resize(logo, (lw, lh), interpolation=cv2.INTER_AREA)
x0, y0 = 340, 1273 - lh // 2
a = logo[..., 3:4] / 255.0
roi = limpo[y0:y0+lh, x0:x0+lw].astype(np.float32)
limpo[y0:y0+lh, x0:x0+lw] = (roi * (1 - a) + logo[..., :3] * a).astype(np.uint8)

# largura 1079 -> 1080 (o padrão das peças do RH)
limpo = cv2.resize(limpo, (1080, 1350), interpolation=cv2.INTER_CUBIC)
cv2.imencode('.png', limpo)[1].tofile(out_dir + '/vagas.png')

# ---- camada da frente: o snorkel sobre a placa. No original a faixa branca da
# placa cobria o tubo entre y 630 e 647; sem ela, o trecho é refeito seguindo a
# inclinação do tubo (~0,21 px por linha), para ele chegar inteiro aos óculos.
frente = np.zeros((H, W, 4), np.uint8)
frente[..., :3] = im
alfa_f = snorkel.copy()
passo_y, passo_x = 28, 6
for y in range(629, 657):
    sy = y - passo_y
    frente[y, 165 + passo_x:240, :3] = im[sy, 165:240 - passo_x]
    alfa_f[y, 165 + passo_x:240] = snorkel[sy, 165:240 - passo_x]
alfa_f = cv2.GaussianBlur(alfa_f, (0, 0), 0.7)
frente[..., 3] = alfa_f
frente = cv2.resize(frente, (1080, 1350), interpolation=cv2.INTER_CUBIC)
frente[frente[..., 3] == 0] = 0  # cor dos pixels transparentes zerada: PNG de poucos KB
cv2.imencode('.png', frente)[1].tofile(out_dir + '/vagas-frente.png')
cv2.imencode('.png', apagar)[1].tofile(out_dir + '/mascara.png')
print('ok', lw, lh, x0, y0)
