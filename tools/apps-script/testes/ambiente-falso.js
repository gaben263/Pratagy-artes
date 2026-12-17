// Ambiente mínimo do Google Apps Script para rodar os .gs desta pasta em Node.
// Planilha em memória, com as operações que o código usa.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/**
 * O que o Google Planilhas faz com um texto gravado por setValues: com apóstrofo
 * no começo, guarda o texto sem o apóstrofo; com cara de data ("2026-12",
 * "2026-12-17"), converte em data. Foi essa conversão que quebrou o Lazer: a
 * chave "2026-12" virava 1º/12/2026 e a busca pelo texto nunca a achava.
 */
function comoPlanilha(v) {
  if (typeof v !== 'string') return v;
  if (v.startsWith("'")) return v.slice(1);
  const m = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(v);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3] || 1));
  return v;
}

class Range {
  constructor(sheet, r, c, nr, nc) { Object.assign(this, { sheet, r, c, nr, nc }); }
  getValues() {
    const out = [];
    for (let i = 0; i < this.nr; i++) {
      const row = [];
      for (let j = 0; j < this.nc; j++) row.push(this.sheet.get(this.r + i, this.c + j));
      out.push(row);
    }
    return out;
  }
  setValues(v) {
    if (v.length !== this.nr || v[0].length !== this.nc) throw new Error(`setValues: dimensões ${v.length}x${v[0].length} ≠ ${this.nr}x${this.nc}`);
    v.forEach((row, i) => row.forEach((x, j) => {
      if (typeof x === 'string' && x.length > 50000) throw new Error('Célula com mais de 50000 caracteres');
      if (this.c + j > this.sheet.maxCols) throw new Error('Coluna fora da planilha');
      this.sheet.set(this.r + i, this.c + j, x);
    }));
    return this;
  }
  clearContent() { for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) this.sheet.set(this.r + i, this.c + j, ''); return this; }
  setFontWeight() { return this; }
  setBackground() { return this; }
}

class Sheet {
  constructor(name) { this.name = name; this.rows = []; this.maxCols = 26; }
  get(r, c) { const v = (this.rows[r - 1] || [])[c - 1]; return v === undefined ? '' : v; }
  set(r, c, v) { while (this.rows.length < r) this.rows.push([]); this.rows[r - 1][c - 1] = comoPlanilha(v); }
  getLastRow() {
    for (let i = this.rows.length; i > 0; i--) if ((this.rows[i - 1] || []).some((x) => x !== '' && x !== undefined)) return i;
    return 0;
  }
  getLastColumn() {
    let m = 0;
    this.rows.forEach((r) => r.forEach((x, j) => { if (x !== '' && x !== undefined) m = Math.max(m, j + 1); }));
    return m;
  }
  getMaxColumns() { return this.maxCols; }
  insertColumnsAfter(_, n) { this.maxCols += n; }
  getRange(r, c, nr = 1, nc = 1) {
    if (r < 1 || c < 1 || nr < 1 || nc < 1) throw new Error(`getRange inválido ${r},${c},${nr},${nc}`);
    return new Range(this, r, c, nr, nc);
  }
  appendRow(v) { const r = this.getLastRow() + 1; v.forEach((x, j) => this.set(r, j + 1, x)); }
  setFrozenRows() {}
  setColumnWidth() {}
}

function criar() {
  const sheets = {};
  const planilha = {
    getSheetByName: (n) => sheets[n] || null,
    insertSheet: (n) => (sheets[n] = new Sheet(n)),
    getSpreadsheetTimeZone: () => 'America/Recife',
  };
  const ctx = {
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => planilha },
    // só o formato que o código usa ('yyyy-MM'), no fuso local do Node
    Utilities: {
      formatDate: (d, _fuso, formato) => formato
        .replace('yyyy', String(d.getFullYear()))
        .replace('MM', String(d.getMonth() + 1).padStart(2, '0')),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (t) => ({ texto: t, setMimeType() { return this; } }),
    },
  };
  vm.createContext(ctx);
  const pasta = path.join(__dirname, '..');
  // ordem de publicação: roteador primeiro (como no Apps Script, cada arquivo em sequência)
  for (const f of ['roteador.gs', 'provisorios.gs', 'lazer.gs', 'correcoes.gs', 'downloads.gs']) {
    vm.runInContext(fs.readFileSync(path.join(pasta, f), 'utf8'), ctx, { filename: f });
  }
  return { ctx, sheets };
}

module.exports = { criar, Sheet };
