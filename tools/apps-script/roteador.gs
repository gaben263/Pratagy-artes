/**
 * Sistema de Artes — ponte entre o sistema e a planilha "Sistema de Artes – dados".
 *
 * Uma planilha só, uma aba por uso, e um endereço só (/exec) para todos. Cada
 * pedido diz a ação ("lazer.salvar", "downloads.registrar"...) e este arquivo o
 * entrega a quem cuida dela; cada uso fica no seu arquivo:
 *
 *   provisorios.gs  aba "Provisórios"     pratos de última hora do A&B
 *   lazer.gs        aba "Lazer"           programação de lazer editada no sistema
 *   correcoes.gs    aba "Correções A&B"   sugestões de correção de pratos
 *   downloads.gs    aba "Downloads"       registro de quem baixou o quê
 *
 * Ninguém edita a planilha à mão: quem escreve é este código, com a conta de
 * quem o publicou. Por isso a planilha pode (e deve) ficar com acesso Restrito.
 *
 * COMO PUBLICAR: ver tools/apps-script/COMO-PUBLICAR.md.
 *
 * Compatibilidade: versões antigas do sistema pedem a lista de provisórios sem
 * ação (ou com ?acao=listar) e cadastram prato com um POST sem ação. Continua
 * funcionando, para nenhum computador com a página aberta há dias quebrar.
 */

/** Tabela de ações. Montada numa função: os outros arquivos já estão carregados quando ela roda. */
function acoes_() {
  return {
    'provisorios.listar': { metodo: 'GET', fn: listarProvisorios_ },
    'provisorios.cadastrar': { metodo: 'POST', fn: cadastrarProvisorio_ },
    'lazer.ler': { metodo: 'GET', fn: lerLazer_ },
    'lazer.salvar': { metodo: 'POST', fn: salvarLazer_ },
    'correcoes.enviar': { metodo: 'POST', fn: enviarCorrecao_ },
    'downloads.registrar': { metodo: 'POST', fn: registrarDownloads_ },
  };
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  const acao = p.acao && p.acao !== 'listar' ? p.acao : 'provisorios.listar';
  return executar_(acao, p, 'GET');
}

/** POST com corpo em JSON, enviado como text/plain (evita a consulta prévia de CORS). */
function doPost(e) {
  let dados;
  try {
    dados = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (erro) {
    return resposta_({ ok: false, erro: 'Pedido em formato inválido.' });
  }
  return executar_(dados.acao || 'provisorios.cadastrar', dados, 'POST');
}

function executar_(acao, dados, metodo) {
  const a = acoes_()[acao];
  if (!a || a.metodo !== metodo) return resposta_({ ok: false, erro: 'Ação desconhecida: ' + acao });
  // Gravações em fila: dois computadores salvando juntos não se atropelam.
  const trava = metodo === 'POST' ? LockService.getScriptLock() : null;
  try {
    if (trava) trava.waitLock(20000);
    return resposta_(Object.assign({ ok: true }, a.fn(dados) || {}));
  } catch (erro) {
    return resposta_({ ok: false, erro: String((erro && erro.message) || erro) });
  } finally {
    if (trava) trava.releaseLock();
  }
}

// ------------------------------------------------------------------ comuns

function resposta_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}

/** Aba pelo nome; criada com cabeçalho em negrito e larguras na primeira vez. */
function aba_(nome, cabecalho, larguras) {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  let aba = planilha.getSheetByName(nome);
  if (!aba) aba = planilha.insertSheet(nome);
  if (aba.getLastRow() === 0) {
    aba.appendRow(cabecalho);
    aba.getRange(1, 1, 1, cabecalho.length).setFontWeight('bold').setBackground('#E0F2FE');
    aba.setFrozenRows(1);
    Object.keys(larguras || {}).forEach((col) => aba.setColumnWidth(Number(col), larguras[col]));
  }
  return aba;
}

/** Texto limpo, curto e que nunca vira fórmula na planilha. */
function limpo_(valor, max) {
  let s = String(valor == null ? '' : valor).replace(/\s+/g, ' ').trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

/** Valor lido da planilha de volta para texto (tira o apóstrofo de proteção). */
const texto_ = (v) => String(v == null ? '' : v).replace(/^'/, '');

const chave_ = (s) =>
  String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Data enviada pelo sistema (ISO), ou agora se vier vazia ou inválida. */
function data_(iso) {
  const d = iso ? new Date(iso) : new Date();
  return isNaN(d.getTime()) ? new Date() : d;
}

/** IDs já gravados numa coluna, olhando só as últimas `n` linhas (reenvios são sempre recentes). */
function idsRecentes_(aba, coluna, n) {
  const ultima = aba.getLastRow();
  if (ultima < 2) return {};
  const inicio = Math.max(2, ultima - n + 1);
  const ids = {};
  aba.getRange(inicio, coluna, ultima - inicio + 1, 1).getValues().forEach((l) => {
    if (l[0]) ids[String(l[0])] = true;
  });
  return ids;
}
