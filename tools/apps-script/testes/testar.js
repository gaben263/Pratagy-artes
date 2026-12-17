// Testes do código da planilha (os .gs de tools/apps-script) numa planilha simulada.
// Rodar antes de publicar uma versão nova:  node tools/apps-script/testes/testar.js
const assert = require('assert');
const { criar } = require('./ambiente-falso.js');
const { ctx, sheets } = criar();

const get = (q) => JSON.parse(ctx.doGet({ parameter: q }).texto);
const post = (d) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(d) } }).texto);
let ok = 0;
const t = (nome, fn) => { fn(); ok++; console.log('ok -', nome); };

t('compat: GET sem ação lista provisórios', () => {
  const r = get({});
  assert.deepStrictEqual(r, { ok: true, pratos: [] });
  assert.deepStrictEqual(get({ acao: 'listar' }), { ok: true, pratos: [] });
});
t('compat: POST sem ação cadastra prato', () => {
  assert.strictEqual(post({ id: 'a1', pt: 'Arroz', es: 'Arroz' }).ok, true);
  assert.strictEqual(post({ id: 'a1', pt: 'Arroz', es: 'Arroz' }).duplicado, true);
  assert.strictEqual(get({ acao: 'provisorios.listar' }).pratos.length, 1);
  assert.match(post({ pt: '', es: '' }).erro, /obrigatórios/);
});
t('provisorios.cadastrar com ação', () => {
  assert.strictEqual(post({ acao: 'provisorios.cadastrar', id: 'b2', pt: '=Feijão', es: 'Frijoles' }).ok, true);
  const p = get({ acao: 'provisorios.listar' }).pratos.find((x) => x.id === 'b2');
  assert.strictEqual(p.pt, '=Feijão'); // protegido com apóstrofo e devolvido limpo
});
t('ação desconhecida', () => {
  assert.match(post({ acao: 'xyz' }).erro, /Ação desconhecida/);
  assert.match(get({ acao: 'lazer.salvar' }).erro, /Ação desconhecida/); // método errado
});

// ---- Lazer
const prog = (extra = '') => JSON.stringify({ teatral: { linhas: [] }, musica: {}, cine: { poster: 'data:image/jpeg;base64,' + 'A'.repeat(130000) + extra } });
t('lazer.ler sem nada', () => assert.deepStrictEqual(get({ acao: 'lazer.ler', chave: '2026-12' }), { ok: true, encontrada: false, revisao: 0 }));
t('lazer.salvar primeira vez + ler em partes', () => {
  const r = post({ acao: 'lazer.salvar', chave: '2026-12', revisaoBase: 0, dados: prog(), por: 'Gabriel' });
  assert.strictEqual(r.ok, true); assert.strictEqual(r.revisao, 1);
  const l = get({ acao: 'lazer.ler', chave: '2026-12' });
  assert.strictEqual(l.encontrada, true); assert.strictEqual(l.revisao, 1); assert.strictEqual(l.por, 'Gabriel');
  assert.strictEqual(l.dados, prog());
  assert.ok(sheets['Lazer'].getLastColumn() >= 8, 'dados em várias colunas');
});
t('lazer.salvar com revisão certa avança; menor reaproveita colunas', () => {
  const r = post({ acao: 'lazer.salvar', chave: '2026-12', revisaoBase: 1, dados: JSON.stringify({ teatral: {}, musica: {} }), por: 'Ana' });
  assert.strictEqual(r.revisao, 2);
  assert.strictEqual(get({ acao: 'lazer.ler', chave: '2026-12' }).dados, JSON.stringify({ teatral: {}, musica: {} }));
});
t('lazer.salvar conflito e forçar guarda a substituída', () => {
  const c = post({ acao: 'lazer.salvar', chave: '2026-12', revisaoBase: 1, dados: prog('x'), por: 'Bia' });
  assert.strictEqual(c.conflito, true); assert.strictEqual(c.revisao, 2); assert.strictEqual(c.por, 'Ana');
  const f = post({ acao: 'lazer.salvar', chave: '2026-12', revisaoBase: 1, dados: prog('x'), por: 'Bia', forcar: true });
  assert.strictEqual(f.revisao, 3);
  assert.strictEqual(get({ acao: 'lazer.ler', chave: '2026-12' }).dados, prog('x'));
  const sub = sheets['Lazer – versões substituídas'];
  assert.ok(sub && sub.getLastRow() === 2, 'versão da Ana guardada');
  assert.strictEqual(sub.get(2, 5), 'Ana');
});
t('lazer: chave inválida, JSON inválido, outro mês separado', () => {
  assert.match(post({ acao: 'lazer.salvar', chave: 'dez', dados: '{}' }).erro, /inválida/);
  assert.strictEqual(post({ acao: 'lazer.salvar', chave: '2027-01', dados: '{oops' }).ok, false);
  assert.strictEqual(post({ acao: 'lazer.salvar', chave: '2027-01', revisaoBase: 0, dados: '{"a":1}' }).revisao, 1);
  assert.strictEqual(get({ acao: 'lazer.ler', chave: '2026-12' }).revisao, 3);
});
t('lazer: parte que começa com "=" não vira fórmula', () => {
  const d = JSON.stringify({ s: 'x'.repeat(44990) + '=1+1' + 'y'.repeat(100) });
  post({ acao: 'lazer.salvar', chave: '2027-02', revisaoBase: 0, dados: d });
  assert.strictEqual(get({ acao: 'lazer.ler', chave: '2027-02' }).dados, d);
});

t('lazer: linhas antigas com a chave virada data (defeito até dez/2026)', () => {
  // Antes do conserto a chave ia sem apóstrofo: a planilha a guardava como data e
  // cada salvamento criava uma linha nova. Planilha nova, com 3 linhas assim.
  const { ctx: c2, sheets: s2 } = criar();
  const g2 = (q) => JSON.parse(c2.doGet({ parameter: q }).texto);
  const p2 = (d) => JSON.parse(c2.doPost({ postData: { contents: JSON.stringify(d) } }).texto);
  g2({ acao: 'lazer.ler', chave: '2026-12' }); // cria a aba com o cabeçalho
  const aba = s2['Lazer'];
  ['{"v":"primeira"}', '{"v":"segunda"}', '{"v":"mais recente"}'].forEach((d, i) => {
    aba.rows[i + 1] = [new Date(2026, 11, 1), 1, new Date(2026, 11, 17, 11, 10 + i), '', d.length, '~' + d];
  });
  const l = g2({ acao: 'lazer.ler', chave: '2026-12' });
  assert.strictEqual(l.encontrada, true);
  assert.strictEqual(l.dados, '{"v":"mais recente"}');
  // o próximo salvamento atualiza essa linha, não cria outra
  const r = p2({ acao: 'lazer.salvar', chave: '2026-12', revisaoBase: 1, dados: '{"v":"nova"}' });
  assert.strictEqual(r.revisao, 2);
  assert.strictEqual(aba.getLastRow(), 4);
  assert.strictEqual(aba.get(4, 1), '2026-12'); // agora como texto
  assert.strictEqual(g2({ acao: 'lazer.ler', chave: '2026-12' }).dados, '{"v":"nova"}');
});
t('lazer: chave salva agora fica texto e é achada de novo', () => {
  const aba = sheets['Lazer'];
  assert.strictEqual(typeof aba.get(2, 1), 'string');
  assert.strictEqual(aba.get(2, 1), '2026-12');
});

// ---- Correções
t('correcoes.enviar', () => {
  assert.strictEqual(post({ acao: 'correcoes.enviar', id: 'c1', pt: 'Feijao', es: 'Frijol', sugestaoPt: 'Feijão', quem: 'Gabriel' }).ok, true);
  assert.strictEqual(post({ acao: 'correcoes.enviar', id: 'c1', pt: 'Feijao', es: 'Frijol', sugestaoPt: 'Feijão' }).duplicado, true);
  assert.match(post({ acao: 'correcoes.enviar', id: 'c2', pt: 'X', es: 'Y' }).erro, /Escreva a correção/);
  assert.strictEqual(sheets['Correções A&B'].getLastRow(), 2);
});

// ---- Downloads
t('downloads.registrar em lote, sem repetidos', () => {
  const itens = [1, 2, 3].map((i) => ({ id: 'd' + i, data: '2026-11-20T10:0' + i + ':00.000Z', quem: 'Gabriel', setor: 'A&B', peca: 'Identificação de prato', formato: '10x15 cm', tipo: 'PNG', quantidade: 1, conteudo: 'Arroz / Arroz', computador: 'AB12CD34' }));
  assert.strictEqual(post({ acao: 'downloads.registrar', itens }).registrados, 3);
  assert.strictEqual(post({ acao: 'downloads.registrar', itens }).registrados, 0);
  const aba = sheets['Downloads'];
  assert.strictEqual(aba.getLastRow(), 4);
  assert.strictEqual(Object.prototype.toString.call(aba.get(2, 1)), '[object Date]'); assert.strictEqual(aba.get(2, 1).toISOString(), '2026-11-20T10:01:00.000Z');
  assert.strictEqual(aba.get(2, 2), 'Gabriel');
  assert.strictEqual(post({ acao: 'downloads.registrar', itens: [] }).registrados, 0);
});

console.log(`\n${ok} testes ok`);
