/* Baú Agrícola — app de manutenção para o celular.
   O celular ESCREVE na caixa de entrada (tabela "lancamentos").
   Desde 20/12/2026 o próprio banco online confere com as mesmas regras do programa
   e grava na hora (o programa do computador usa o mesmo banco). */
'use strict';

var SUPABASE_URL = 'https://ikctmapqmjfcmxmllvnz.supabase.co';
var SUPABASE_KEY = 'sb_publishable_-3Pc3iKVVPlM_Br6ypHxwg_u75ox4Q8'; // chave pública (segura com as regras do banco)
var DOMINIO = 'bauagricola.example';
var LIMITE_SALTO = { h: 300, km: 8000 };
var LOGO = '<img class="logo" src="logo-marca.png" alt="" width="26" height="26">';
var LINK_APK = 'https://github.com/Geanbau/manutencao/releases/latest/download/BauAgricola-Manutencao.apk';
var DENTRO_DO_APK = /BauAgricolaApp/.test(navigator.userAgent);
function linkApk(escuro) { return DENTRO_DO_APK ? '' : '<a href="' + LINK_APK + '" style="font-size:13px;font-weight:600;' + (escuro ? 'color:#9FE0B4' : 'color:#1E6B3A') + '">⬇ Baixar app para Android (APK)</a>'; } // acima disso numa leitura, pede para conferir

var S = {
  sessao: lerSessao(), perfil: ler('perfil'), dados: ler('dados') || null, estdef: ler('estdef') || null,
  est: { loc: -1, busca: '', mudou: false },
  fila: ler('fila') || [], online: navigator.onLine,
  fazSel: null, folha: null, filtroMaq: null,
  leit: { data: hojeISO(), valores: {}, extras: [] },
  man: null
};

/* ---------------- utilidades ---------------- */
function ler(k) { try { return JSON.parse(localStorage.getItem('bau_' + k)); } catch (e) { return null; } }
function manterConectado() { try { return localStorage.getItem('bau_manter') !== '0'; } catch (e) { return true; } }
function lerSessao() { var s = ler('sessao'); if (s) return s; try { return JSON.parse(sessionStorage.getItem('bau_sessao')); } catch (e) { return null; } }
function grava(k, v) { try { localStorage.setItem('bau_' + k, JSON.stringify(v)); } catch (e) {} }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function hojeISO() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
function segundaISO() { var d = new Date(); var dia = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dia); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
function dataBR(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p[2] + '/' + p[1]; }
function fmt(n) { if (n == null || n === '') return '—'; return Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 }); }
function quando(ts) {
  if (!ts) return '';
  var d = new Date(ts), h = new Date(), ontem = new Date(); ontem.setDate(h.getDate() - 1);
  var hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === h.toDateString()) return 'Hoje, ' + hora;
  if (d.toDateString() === ontem.toDateString()) return 'Ontem, ' + hora;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ', ' + hora;
}
function numero(s) {
  s = String(s == null ? '' : s).trim().replace(/\s/g, '');
  if (!s) return null;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else { var p = s.split('.'); if (p.length > 2 || (p.length === 2 && p[1].length === 3)) s = p.join(''); }
  var n = Number(s);
  return isFinite(n) ? n : NaN;
}
function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
}
function saudacao() { var h = new Date().getHours(); return h < 12 ? 'Bom dia' : (h < 18 ? 'Boa tarde' : 'Boa noite'); }
var timerAviso;
function aviso(txt, ms) {
  var el = document.getElementById('aviso'); el.textContent = txt; el.hidden = false;
  clearTimeout(timerAviso); timerAviso = setTimeout(function () { el.hidden = true; }, ms || 3500);
}
var ICON = {
  carrinho: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.4 11.2a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 2-1.5L22 7H6"/></svg>',
  zap: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.3.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.8-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.7-.1 1.3z"/></svg>',
  mais: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  sair: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>',
  folha: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#5CC27A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l7-7"/></svg>',
  chave: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/></svg>',
  relogio: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 13l4-3"/><path d="M9 2h6"/></svg>',
  casa: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
  trator: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="12" rx="2"/><circle cx="8" cy="19" r="2"/><circle cx="17" cy="19" r="2"/></svg>',
  lista: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  voltar: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  seta: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5B6675" stroke-width="2.2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>',
  chegou: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h12"/><path d="M12 6l6 6-6 6"/></svg>',
  caixa: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2E8B4E" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>'
};

/* ---------------- servidor ---------------- */
function SemInternet() { this.semInternet = true; this.message = 'Sem internet'; }
function ErroServidor(status, txt) { this.status = status; this.message = txt; }

function req(metodo, caminho, corpo, extras) {
  var cab = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
  if (S.sessao && S.sessao.access && !(extras && extras.semToken)) cab.Authorization = 'Bearer ' + S.sessao.access;
  if (extras && extras.prefer) cab.Prefer = extras.prefer;
  return fetch(SUPABASE_URL + caminho, { method: metodo, headers: cab, body: corpo == null ? undefined : JSON.stringify(corpo) })
    .catch(function () { throw new SemInternet(); })
    .then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) throw new ErroServidor(r.status, (j && (j.message || j.msg || j.error_description || j.error)) || t || ('Erro ' + r.status));
        return j;
      });
    });
}
function guardarSessao(j) {
  S.sessao = { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, uid: j.user && j.user.id };
  if (manterConectado()) { grava('sessao', S.sessao); try { sessionStorage.removeItem('bau_sessao'); } catch (e) {} }
  else { try { sessionStorage.setItem('bau_sessao', JSON.stringify(S.sessao)); } catch (e) {} localStorage.removeItem('bau_sessao'); }
}
var renovando = null;
function garantirToken() {
  if (!S.sessao) return Promise.reject(new ErroServidor(401, 'Sem login'));
  if (Date.now() < S.sessao.exp - 60000) return Promise.resolve();
  if (renovando) return renovando;          // uma renovação por vez; os outros pedidos esperam ela
  var antes = S.sessao.refresh;
  renovando = req('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: antes }, { semToken: true })
    .then(guardarSessao)
    .catch(function (e) {
      if (e.semInternet) throw e;
      // só desloga se o servidor recusou o login de verdade (não por erro passageiro)
      if ((e.status === 400 || e.status === 401) && S.sessao && S.sessao.refresh === antes) { sair(true); render(); }
      throw e;
    })
    .then(function (r) { renovando = null; return r; }, function (e) { renovando = null; throw e; });
  return renovando;
}
function api(metodo, caminho, corpo, prefer) {
  return garantirToken().then(function () { return req(metodo, caminho, corpo, { prefer: prefer }); });
}

function entrar(usuario, senha) {
  var email = usuario.trim().toLowerCase();
  if (email.indexOf('@') < 0) email = email + '@' + DOMINIO;
  return req('POST', '/auth/v1/token?grant_type=password', { email: email, password: senha }, { semToken: true })
    .then(function (j) {
      guardarSessao(j);
      return req('GET', '/rest/v1/perfis?select=nome,papel,fazenda_id,ativo&user_id=eq.' + S.sessao.uid);
    })
    .then(function (p) {
      if (!p || !p.length || p[0].ativo === false || ['admin', 'gerente', 'estoque'].indexOf(p[0].papel) < 0) { sair(true); throw new ErroServidor(403, 'Este usuário não está liberado no app.'); }
      S.perfil = p[0]; grava('perfil', S.perfil);
    });
}
function sair(silencioso) {
  S.sessao = null; S.perfil = null; S.dados = null; S.rt = undefined; TRANSF = {}; S.transfSemPerm = false; S.trBusca = ''; RELS = { lista: null, em: 0, carregando: false, erro: null };
  Object.keys(localStorage).forEach(function (k) { if (k.indexOf('bau_hist_') === 0) localStorage.removeItem(k); }); HIST = {};
  S.estdef = null; ['sessao', 'perfil', 'dados', 'estdef'].forEach(function (k) { localStorage.removeItem('bau_' + k); });
  try { sessionStorage.removeItem('bau_sessao'); } catch (e) {}
  if (!silencioso) render();
}

function carregarEstoque() {
  return api('POST', '/rest/v1/rpc/estoque_defensivos_atual', {}).then(function (j) { S.estdef = j; S.estdefErro = null; grava('estdef', j); })
    .catch(function (e) { if (e.semInternet) throw e; S.estdefErro = e.message; });
}
function carregar() {
  if (!S.sessao) return Promise.resolve();
  if (soEstoque()) {
    return carregarEstoque().then(function () { S.online = true; }).catch(function (e) { if (e.semInternet) S.online = false; else throw e; });
  }
  var q = [
    'fazendas?select=id,nome,usa_app,cobranca_desde&order=id',
    'maquinas?select=*&ativo=eq.true&order=patrimonio',
    'servicos?select=id,nome&ativo=eq.true&order=nome',
    'estoque?select=*&order=descricao',
    'alertas?select=*',
    'sincronizacao?select=*',
    'lancamentos?select=*&order=criado_em.desc&limit=300',
    'perfis?select=user_id,nome,papel,fazenda_id,whatsapp'
  ];
  return Promise.all(q.map(function (c) { return api('GET', '/rest/v1/' + c); })).then(function (r) {
    S.dados = { fazendas: r[0], maquinas: r[1], servicos: r[2], estoque: r[3], alertas: r[4], sinc: r[5][0] || null, lancs: r[6], perfis: r[7], em: Date.now() };
    grava('dados', S.dados); S.online = true;
    return carregarEstoque();
  }).catch(function (e) { if (e.semInternet) S.online = false; else throw e; });
}

/* ---------------- fotos das manutenções ---------------- */
var BUCKET = 'fotos-manutencao', MAX_FOTOS = 6, FOTOURL = {};
function comprimirFoto(arquivo) {
  // diminui para no máximo 1600 px e salva em JPEG (~200-400 KB), respeitando a posição da foto
  function desenhar(img, w, h) {
    var esc_ = Math.min(1, 1600 / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * esc_); c.height = Math.round(h * esc_);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise(function (ok, erro) { c.toBlob(function (b) { b ? ok(b) : erro(new Error('Não consegui ler a foto.')); }, 'image/jpeg', 0.75); });
  }
  if (window.createImageBitmap) {
    return createImageBitmap(arquivo, { imageOrientation: 'from-image' })
      .catch(function () { return createImageBitmap(arquivo); })
      .then(function (bmp) { return desenhar(bmp, bmp.width, bmp.height); });
  }
  return new Promise(function (ok, erro) {
    var img = new Image(), u = URL.createObjectURL(arquivo);
    img.onload = function () { URL.revokeObjectURL(u); desenhar(img, img.naturalWidth, img.naturalHeight).then(ok, erro); };
    img.onerror = function () { erro(new Error('Não consegui ler a foto.')); };
    img.src = u;
  });
}
function idb(modo, fn) {
  return new Promise(function (ok, erro) {
    var r = indexedDB.open('bau_fotos', 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('fotos'); };
    r.onerror = function () { erro(r.error); };
    r.onsuccess = function () {
      var tx = r.result.transaction('fotos', modo), st = tx.objectStore('fotos'), q = fn(st);
      tx.oncomplete = function () { ok(q && q.result); }; tx.onerror = function () { erro(tx.error); };
    };
  });
}
function guardarFotoNoCelular(caminho, blob) { return idb('readwrite', function (st) { return st.put(blob, caminho); }); }
function lerFotoDoCelular(caminho) { return idb('readonly', function (st) { return st.get(caminho); }); }
function apagarFotoDoCelular(caminho) { return idb('readwrite', function (st) { return st.delete(caminho); }).catch(function () {}); }
function enviarFoto(caminho, blob) {
  return garantirToken().then(function () {
    return fetch(SUPABASE_URL + '/storage/v1/object/' + BUCKET + '/' + caminho, {
      method: 'POST', body: blob,
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + S.sessao.access, 'Content-Type': 'image/jpeg', 'x-upsert': 'false' }
    }).catch(function () { throw new SemInternet(); });
  }).then(function (r) {
    if (r.ok) return;
    return r.text().then(function (t) {
      if (/exist|duplicate/i.test(t)) return;          // já tinha subido numa tentativa anterior
      throw new ErroServidor(r.status, 'Foto não enviada: ' + (t || r.status));
    });
  });
}
function assinarFotos(caminhos) {
  var agora = Date.now(), faltam = caminhos.filter(function (c) { return !FOTOURL[c] || agora - FOTOURL[c].em > 50 * 60000; });
  if (!faltam.length) return Promise.resolve(false);
  return api('POST', '/storage/v1/object/sign/' + BUCKET, { expiresIn: 3600, paths: faltam }).then(function (r) {
    (r || []).forEach(function (x) { if (x.signedURL) FOTOURL[x.path] = { url: SUPABASE_URL + '/storage/v1' + x.signedURL, em: agora }; });
    return true;
  });
}
// sobe as fotos que ficaram guardadas no celular (sem internet) antes de mandar o lançamento
function subirFotosPendentes(f) {
  if (!f.fotosPendentes || !f.fotosPendentes.length) return Promise.resolve();
  return f.fotosPendentes.slice().reduce(function (p, caminho) {
    return p.then(function () {
      return lerFotoDoCelular(caminho).then(function (blob) {
        if (!blob) throw new ErroServidor(0, 'foto perdida');
        return enviarFoto(caminho, blob).then(function () { return apagarFotoDoCelular(caminho); });
      }).then(function () {
        f.fotosPendentes = f.fotosPendentes.filter(function (c) { return c !== caminho; }); grava('fila', S.fila);
      }).catch(function (e) {
        if (e.semInternet) throw e;                        // sem sinal: tenta tudo de novo depois
        f.linha.fotos = (f.linha.fotos || []).filter(function (c) { return c !== caminho; });   // foto com problema: vai sem ela
        f.fotosPendentes = f.fotosPendentes.filter(function (c) { return c !== caminho; });
        f.erroFoto = 'Uma foto não pôde ser enviada.'; grava('fila', S.fila);
      });
    });
  }, Promise.resolve());
}

/* fila: o que foi lançado sem internet fica guardado e sai sozinho depois */
var enviandoFila = false;
function enviarFila() {
  if (enviandoFila || !S.fila.length || !S.sessao) return Promise.resolve(0);
  enviandoFila = true;
  var lote = S.fila.slice();
  return lote.reduce(function (p, f) { return p.then(function () { return subirFotosPendentes(f); }); }, Promise.resolve())
    .then(function () { return api('POST', '/rest/v1/lancamentos', lote.map(function (f) { return normalizar(f.linha); }), 'return=minimal'); })
    .then(function () { return lote.length; })
    .catch(function (e) {
      if (e.semInternet) throw e;
      // manda um por um para achar o problemático
      var ok = 0;
      return lote.reduce(function (p, f) {
        return p.then(function () {
          return api('POST', '/rest/v1/lancamentos', [normalizar(f.linha)], 'return=minimal')
            .then(function () { ok++; f.feito = true; })
            .catch(function (e2) {
              if (e2.semInternet) throw e2;
              if (e2.status === 409) { f.feito = true; return; } // já tinha chegado
              f.erro = e2.message;
            });
        });
      }, Promise.resolve()).then(function () {
        lote.forEach(function (f) { if (!f.erro) f.feito = true; });
        return ok;
      });
    })
    .then(function (n) {
      S.fila = S.fila.filter(function (f) { return lote.indexOf(f) < 0 || (!f.feito && f.erro); });
      grava('fila', S.fila); enviandoFila = false; return n;
    }, function (e) { enviandoFila = false; if (e.semInternet) { S.online = false; return 0; } throw e; });
}

var CAMPOS = ['id', 'tipo', 'fazenda_id', 'frota_id', 'data', 'leitura', 'unidade', 'proxima_manutencao', 'servicos', 'insumos', 'observacao', 'corrige_id', 'fotos'];
function normalizar(l) {
  // todas as linhas com as mesmas colunas (o servidor exige isso quando vão várias juntas)
  var r = {};
  CAMPOS.forEach(function (c) { r[c] = l[c] === undefined ? null : l[c]; });
  r.id = r.id || uuid(); r.servicos = r.servicos || []; r.insumos = r.insumos || []; r.fotos = r.fotos || [];
  return r;
}
function lancar(linhas) {
  linhas = linhas.map(normalizar);
  return api('POST', '/rest/v1/lancamentos', linhas, 'return=minimal')
    .then(function () { return { enviado: true }; })
    .catch(function (e) {
      if (!e.semInternet) throw e;
      linhas.forEach(function (l) { S.fila.push({ linha: l, criado: Date.now(), nome: S.perfil.nome }); });
      grava('fila', S.fila); S.online = false;
      return { enviado: false };
    })
    .then(function (r) { return carregar().then(function () { return r; }); });
}

/* ---------------- dados de apoio ---------------- */
function D() { return S.dados || { fazendas: [], maquinas: [], servicos: [], estoque: [], alertas: [], lancs: [], perfis: [] }; }
function admin() { return S.perfil && S.perfil.papel === 'admin'; }
function soEstoque() { return S.perfil && S.perfil.papel === 'estoque'; }
function minhaFazenda() { return admin() ? S.fazSel : S.perfil.fazenda_id; }
function fazenda(id) { return D().fazendas.filter(function (f) { return f.id === id; })[0]; }
function nomeFaz(id) { var f = fazenda(id); return f ? f.nome : ''; }
function curtoFaz(id) { return nomeFaz(id).replace('Bom Futuro Agrícola', 'Bom Futuro').replace('Fazenda ', ''); }
function maquina(id) { return D().maquinas.filter(function (m) { return m.id === id; })[0]; }
function nomeMaq(m) { if (!m) return ''; var e = (m.equipamento || '').replace(/\s*\([^)]*\)\s*$/, ''); return e; }
function lancsVivos() {
  var fila = S.fila.map(function (f) { var l = Object.assign({}, f.linha); l.status = 'fila'; l.criado_em = new Date(f.criado).toISOString(); l.criado_por_nome = f.nome; l.erroFila = f.erro; return l; });
  return fila.concat(D().lancs);
}
function ultimaConhecida(m) {
  var v = m.ultima_leitura != null ? Number(m.ultima_leitura) : null;
  lancsVivos().forEach(function (l) {
    if (l.frota_id === m.id && l.unidade === m.unidade && l.leitura != null && ['pendente', 'importado', 'fila'].indexOf(l.status) >= 0) {
      if (v == null || Number(l.leitura) > v) v = Number(l.leitura);
    }
  });
  return v;
}
function maquinasDaFazenda(fid, paraLeitura) {
  var semana = segundaISO();
  var lista = D().maquinas.filter(function (m) { return m.fazenda_atual_id === fid; });
  // máquinas que o gerente já disse que chegaram (ainda não gravadas)
  lancsVivos().forEach(function (l) {
    if (l.fazenda_id === fid && ['pendente', 'fila'].indexOf(l.status) >= 0) {
      var m = maquina(l.frota_id);
      if (m && lista.indexOf(m) < 0 && (!m.ultima_data || l.data >= m.ultima_data)) lista.push(m);
    }
  });
  if (paraLeitura) lista = lista.filter(function (m) { return !m.fora_do_lancamento; });
  return lista.sort(function (a, b) { return a.patrimonio.localeCompare(b.patrimonio, 'pt-BR', { numeric: true }); });
}
function lidaNaSemana(m, fid) {
  var seg = segundaISO();
  if (m.ultima_data && m.ultima_data >= seg) return { valor: m.ultima_leitura, data: m.ultima_data };
  var achou = null;
  lancsVivos().forEach(function (l) {
    if (!achou && l.tipo === 'leitura' && l.frota_id === m.id && l.data >= seg && ['pendente', 'importado', 'fila'].indexOf(l.status) >= 0) achou = { valor: l.leitura, data: l.data };
  });
  return achou;
}
function progressoSemana(fid) {
  var lista = maquinasDaFazenda(fid, true);
  var feitas = lista.filter(function (m) { return lidaNaSemana(m, fid); }).length;
  return { feitas: feitas, total: lista.length };
}
var ORDEM = { 'Vencida': 0, 'Crítica': 1, 'Atenção': 2 };
function faltandoNaSemana(fid) { return maquinasDaFazenda(fid, true).filter(function (m) { return !lidaNaSemana(m, fid); }); }
function linkCobranca(g) {
  var falta = faltandoNaSemana(g.fazenda_id).map(function (m) { return m.patrimonio; });
  var txt = saudacao() + ', ' + g.nome + '! Faltam as leituras desta semana de ' + falta.length + (falta.length === 1 ? ' máquina' : ' máquinas') +
    ' na ' + curtoFaz(g.fazenda_id) + ': ' + falta.join(', ') + '. Consegue lançar hoje pelo app? https://geanbau.github.io/manutencao/';
  return 'https://wa.me/' + String(g.whatsapp).replace(/\D/g, '') + '?text=' + encodeURIComponent(txt);
}
function cobrancaLigada(fid) { var f = fazenda(fid); return !!(f && f.cobranca_desde); }
function alertasDe(fid) {
  if (!admin() && S.perfil && !cobrancaLigada(S.perfil.fazenda_id)) return [];   // fase de implantação: gerente ainda não vê avisos
  return D().alertas.filter(function (a) { return fid == null || a.fazenda_id === fid; })
    .sort(function (a, b) { return (ORDEM[a.situacao] - ORDEM[b.situacao]) || ((a.faltam || 0) - (b.faltam || 0)); });
}
function fazendasDoApp() { return D().fazendas.filter(function (f) { return f.usa_app; }); }

/* ---------------- telas ---------------- */
function tela() { return (location.hash || '#inicio').slice(1).split('?')[0] || 'inicio'; }
function paramHash(k) { var m = (location.hash || '').match(new RegExp('[?&]' + k + '=([^&]+)')); return m ? decodeURIComponent(m[1]) : null; }
function abrirHistorico(id) { location.hash = 'maquina?id=' + id; }
function ir(t) { if (location.hash !== '#' + t) location.hash = t; else render(); }

function render() {
  var app = document.getElementById('app');
  if (!S.sessao || !S.perfil) { app.innerHTML = telaLogin(); return; }
  var t = tela(), html;
  if (soEstoque() && ['mais', 'est-produto', 'transferencias'].indexOf(t) < 0) t = 'estoque';
  if (t === 'estoque') { app.innerHTML = telaEstoque() + menu(t) + folha(); return; }
  if (t === 'est-produto') { app.innerHTML = telaEstProduto() + menu(t) + folha(); return; }
  if (t === 'transferencias') { app.innerHTML = telaTransferencias() + menu(t) + folha(); return; }
  if (t === 'mais') { app.innerHTML = telaMais() + menu(t) + folha(); return; }
  if (t === 'manutencao' && !S.man) novaManutencao();
  if (admin() && (t === 'leituras' || t === 'manutencao') && !formFazenda(t)) t = 'escolher-' + t;
  if (t === 'leituras') html = telaLeituras();
  else if (t === 'manutencao') html = telaManutencao();
  else if (t === 'maquinas') html = telaMaquinas();
  else if (t === 'maquina') html = telaHistorico();
  else if (t === 'frota-editar') html = admin() ? telaFrotaEditar() : telaMaquinas();
  else if (t === 'manutencoes') html = telaManutencoesGean();
  else if (t === 'compras') html = telaCompras();
  else if (t === 'relatorios') html = podeRelatorio() ? telaRelatorios() : telaInicio();
  else if (t === 'relatorio') html = podeRelatorio() ? telaRelatorioEditar() : telaInicio();
  else if (t === 'relatorio-talhao') html = podeRelatorio() ? telaRelatorioTalhao() : telaInicio();
  else if (t === 'relatorio-ver') html = podeRelatorio() ? telaRelatorioVer() : telaInicio();
  else if (t === 'compra') html = telaCompraNova();
  else if (t === 'compra-ver') html = telaCompraVer();
  else if (t === 'enviados') html = telaEnviados();
  else if (t.indexOf('escolher-') === 0) html = telaEscolherFazenda(t.slice(9));
  else html = admin() ? telaGean() : telaInicio();
  app.innerHTML = html + menu(t) + folha();
  if (t === 'leituras') atualizarResumoLeituras();
}
function formFazenda(t) {
  if (t === 'manutencao') return S.man && S.man.fazenda_id;
  return S.leit.fazenda_id || S.fazSel;
}

function telaLogin() {
  return '<div class="login"><div style="display:flex;align-items:center;gap:10px">' + LOGO.replace(/26/g, '34') + '<b style="font-size:17px">Baú Agrícola</b></div>' +
    '<div><h1>Manutenção das máquinas</h1><p>Lançamentos de manutenção e leituras direto da fazenda.</p></div>' +
    '<form class="cx" id="form-login">' +
    '<div class="campo"><label class="lbl" for="usu">Usuário</label><input class="inp" id="usu" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="ex.: tiago"></div>' +
    '<div class="campo"><label class="lbl" for="sen">Senha</label><input class="inp" id="sen" type="password" autocomplete="current-password"></div>' +
    '<label class="manter"><input type="checkbox" id="manter"' + (manterConectado() ? ' checked' : '') + '> Manter conectado neste celular</label>' +
    '<div id="login-erro" class="msg-ruim"></div>' +
    '<button class="btn" id="btn-entrar" type="submit">Entrar</button></form>' +
    '<p style="font-size:12px">Esqueceu a senha? Fale com o Gean.</p>' + linkApk(true) + '</div>';
}

function menu(t) {
  var abas = soEstoque() ? [['estoque', 'Estoque', ICON.caixa]]
    : [['inicio', 'Início', ICON.casa], ['leituras', 'Leituras', ICON.relogio], ['manutencoes', 'Manutenção', ICON.chave], ['estoque', 'Estoque', ICON.caixa]];
  abas.push(['mais', 'Mais', ICON.mais]);
  var pend = S.fila.length;
  return '<nav class="menu"><div class="menu-in">' + abas.map(function (a) {
    var on = t === a[0] || t === 'escolher-' + a[0] || (a[0] === 'manutencoes' && (t === 'manutencao' || t === 'escolher-manutencao')) || (a[0] === 'estoque' && (t === 'est-produto' || t === 'transferencias')) || (a[0] === 'mais' && ['maquinas', 'maquina', 'frota-editar', 'enviados', 'compras', 'compra', 'compra-ver', 'relatorios', 'relatorio', 'relatorio-talhao', 'relatorio-ver'].indexOf(t) >= 0);
    return '<button class="aba' + (on ? ' on' : '') + '" data-a="aba" data-t="' + a[0] + '">' + a[2] +
      (a[0] === 'mais' && pend ? '<span class="badge">' + pend + '</span>' : '') + a[1] + '</button>';
  }).join('') + '</div></nav>';
}

function topoDireita() { return topoOnline(); }
function topoOnline() {
  var off = !S.online || S.fila.length;
  var txt = !S.online ? 'Sem internet' : (S.fila.length ? S.fila.length + ' para enviar' : 'Online');
  return '<button class="online" data-a="atualizar"><span class="ponto' + (off ? ' off' : '') + '"></span>' + txt + '</button>';
}

function linhaAlerta(a, mostrarFaz) {
  var m = maquina(a.frota_id); if (!m) return '';
  return '<button class="linha" data-a="historico" data-id="' + m.id + '">' +
    '<span class="pilula p-' + esc(a.situacao) + '">' + esc(a.situacao) + '</span>' +
    '<span class="meio"><span class="t1">' + esc(m.patrimonio) + ' · ' + esc(nomeMaq(m)) + '</span>' +
    '<span class="t2">' + esc(a.servico) + (mostrarFaz ? ' · ' + esc(curtoFaz(a.fazenda_id)) : '') + '</span></span>' +
    '<span class="prazo' + (a.situacao === 'Vencida' ? ' vencida' : '') + '">' + esc(a.prazo_texto || '') + '</span></button>';
}

function telaInicio() {
  var fid = S.perfil.fazenda_id, p = progressoSemana(fid), al = alertasDe(fid);
  var pct = p.total ? Math.round(100 * p.feitas / p.total) : 0;
  var ultimoRecebido = D().lancs.filter(function (l) { return l.importado_em; }).map(function (l) { return l.importado_em; }).sort().pop();
  return '<header class="topo"><div class="topo-linha"><span class="marca">' + LOGO + 'Baú Agrícola</span>' + topoDireita() + '</div>' +
    '<div><div class="ola">' + saudacao() + ', ' + esc(S.perfil.nome) + '</div><div class="sub">' + esc(nomeFaz(fid)) + ' · ' + maquinasDaFazenda(fid).length + ' máquinas</div></div></header>' +
    '<main><div class="grade2">' +
    '<button class="atalho verde" data-a="nova-man">' + ICON.chave + 'Lançar manutenção</button>' +
    '<button class="atalho" data-a="aba" data-t="leituras">' + ICON.relogio + 'Leituras da semana</button></div>' +
    '<button class="btn2 btn-compra" data-a="nova-compra">' + ICON.carrinho + 'Solicitação de compra</button>' +
    '<div class="cartao pad" style="flex-direction:row;align-items:center;gap:12px"><div style="flex:1;display:flex;flex-direction:column;gap:6px">' +
    '<span style="font-size:13px;color:#3E4A59"><b>Leituras desta semana:</b> ' + p.feitas + ' de ' + p.total + '</span>' +
    '<div class="progresso"><div style="width:' + pct + '%"></div></div></div>' +
    '<button class="btn-mini" data-a="aba" data-t="leituras">Lançar →</button></div>' +
    (cobrancaLigada(fid)
      ? '<section class="cartao"><div class="cab"><h2>Precisa de atenção</h2><span class="peq">na sua fazenda</span></div>' +
        (al.length ? al.map(function (a) { return linhaAlerta(a); }).join('') : '<div class="vazio">Nada vencido. Tudo em dia ✓</div>') + '</section>'
      : '<section class="cartao pad" style="background:#EEF4F0;border-color:#CFE3D6"><h2 style="font-size:15px;color:#1E5631">Começando a usar o app</h2>' +
        '<span style="font-size:14px;color:#1E5631;line-height:1.5">Por enquanto é só uma coisa: <b>toda semana, lance o horímetro de todas as máquinas</b> da fazenda em <b>Leituras</b>. ' +
        'Fez alguma manutenção? Lance em <b>Manutenção</b>. Os avisos de manutenção vencida vão aparecer aqui quando o Gean liberar.</span></section>') +
    avisoSemDados() +
    '<div class="rodape-info">' + ICON.check + (ultimoRecebido ? 'Último lançamento gravado: ' + quando(ultimoRecebido) : 'Sistema atualizado: ' + (D().sinc ? quando(D().sinc.ultima_do_computador) : '—')) + '</div>' +
    '</main>';
}
function avisoSemDados() {
  if (!S.dados) return '<div class="alerta-box">Sem dados ainda. Abra com internet uma vez para carregar as máquinas.</div>';
  if (!D().maquinas.length) return '<div class="alerta-box">A lista de máquinas não carregou. Confira a internet e toque em <b>Atualizar</b>.</div>';
  return '';
}

function telaGean() {
  var f = S.fazSel, fazs = fazendasDoApp();
  var chips = '<button class="chip-faz' + (f == null ? ' on' : '') + '" data-a="faz" data-id="">Todas</button>' +
    fazs.map(function (z) { return '<button class="chip-faz' + (f === z.id ? ' on' : '') + '" data-a="faz" data-id="' + z.id + '">' + esc(curtoFaz(z.id)) + '</button>'; }).join('');
  var gerentes = D().perfis.filter(function (p) { return p.papel === 'gerente' && (f == null || p.fazenda_id === f); });
  var al = alertasDe(f);
  var feed = lancsVivos().filter(function (l) { return f == null || l.fazenda_id === f; }).slice(0, 15);
  var sinc = D().sinc && D().sinc.ultima_do_computador;
  return '<header class="topo"><div class="topo-linha"><span class="marca">' + LOGO + 'Baú Agrícola</span>' + topoDireita() + '</div>' +
    '<div><div class="ola">' + saudacao() + ', ' + esc(S.perfil.nome) + '</div><div class="sub">' + (f == null ? 'Todas as fazendas' : esc(nomeFaz(f))) + ' · sistema atualizado ' + (sinc ? quando(sinc).toLowerCase() : '—') + '</div></div>' +
    '<div class="chips-faz" role="tablist">' + chips + '</div></header>' +
    '<main><div class="grade2">' +
    '<button class="atalho verde" data-a="nova-man">' + ICON.chave + 'Lançar manutenção</button>' +
    '<button class="atalho" data-a="aba" data-t="leituras">' + ICON.relogio + 'Lançar leituras</button></div>' +
    '<button class="btn2 btn-compra" data-a="nova-compra">' + ICON.carrinho + 'Solicitação de compra</button>' +
    '<section class="cartao pad"><h2 style="font-size:15px">Leituras desta semana</h2>' +
    (gerentes.length ? gerentes.map(function (g) {
      var p = progressoSemana(g.fazenda_id), ok = p.total && p.feitas >= p.total;
      var st = p.feitas === 0 ? 'nenhuma ainda' : p.feitas + ' de ' + p.total + ' enviadas';
      var liga = cobrancaLigada(g.fazenda_id), fz = fazenda(g.fazenda_id);
      var zap = (!ok && g.whatsapp) ? '<a class="btn-zap" href="' + linkCobranca(g) + '">' + ICON.zap + 'Cobrar</a>' : '';
      return '<div class="ger"><div style="display:flex;align-items:center;gap:10px;min-height:36px"><div style="flex:1;display:flex;flex-direction:column"><span style="font-size:14px;font-weight:600">' + esc(g.nome) + '</span><span class="peq">' + esc(curtoFaz(g.fazenda_id)) + '</span></div>' +
        '<span class="st" style="font-size:12px;padding:5px 10px;' + (ok ? 'background:#EEF4F0;color:#1E5631' : 'background:#FFF7DB;color:#7A5600') + '">' + st + '</span>' + zap + '</div>' +
        '<button class="cobr' + (liga ? ' on' : '') + '" data-a="cobranca" data-id="' + g.fazenda_id + '"><span class="chave-liga"><span></span></span>' +
        (liga ? 'Cobrança ligada desde ' + dataBR(fz.cobranca_desde) : 'Cobrança desligada · fase de implantação') + '</button></div>';
    }).join('') : '<span class="peq">Nenhum gerente nesta fazenda.</span>') + '</section>' +
    '<section class="cartao"><div class="cab"><h2 style="font-size:15px">Precisa de atenção</h2><span class="peq">' + al.length + (al.length === 1 ? ' máquina' : ' máquinas') + '</span></div>' +
    (al.length ? al.map(function (a) { return linhaAlerta(a, f == null); }).join('') : '<div class="vazio">Nada vencido ✓</div>') + '</section>' +
    '<section class="cartao"><div class="cab"><h2 style="font-size:15px">Últimos lançamentos dos gerentes</h2><button class="btn-mini" data-a="aba" data-t="enviados">Ver todos</button></div>' +
    (feed.length ? feed.map(itemLanc).join('') : '<div class="vazio">Nenhum lançamento ainda.</div>') + '</section>' +
    avisoSemDados() +
    '</main>';
}

function telaEscolherFazenda(destino) {
  return barra(destino === 'leituras' ? 'Lançar leituras' : 'Lançar manutenção', 'Escolha a fazenda') +
    '<main><section class="cartao">' + fazendasDoApp().map(function (z) {
      return '<button class="linha" data-a="escolhe-faz" data-id="' + z.id + '" data-t="' + destino + '"><span class="meio"><span class="t1">' + esc(z.nome) + '</span></span>' + ICON.seta + '</button>';
    }).join('') + '</section></main>';
}

function barra(titulo, sub) {
  return '<header class="barra"><button class="voltar" data-a="voltar" aria-label="Voltar">' + ICON.voltar + '</button>' +
    '<div style="flex:1;display:flex;flex-direction:column"><h1>' + esc(titulo) + '</h1><span class="sub">' + esc(sub || '') + '</span></div>' + topoOnline().replace('class="online"', 'class="online" style="color:#5B6675"') + '</header>';
}

/* ---------- leituras da semana ---------- */
function fidLeitura() { return admin() ? (S.leit.fazenda_id || S.fazSel) : S.perfil.fazenda_id; }
function maquinasLeitura() {
  var fid = fidLeitura(), lista = maquinasDaFazenda(fid, !admin());   // o administrador vê também as que o gerente não lança
  S.leit.extras.forEach(function (id) { var m = maquina(id); if (m && lista.indexOf(m) < 0) lista.push(m); });
  return lista;
}
function telaLeituras() {
  var fid = fidLeitura(), lista = maquinasLeitura();
  var linhas = lista.map(function (m) {
    var ja = lidaNaSemana(m, fid), ult = ultimaConhecida(m), extra = m.fazenda_atual_id !== fid;
    return '<div class="lei" id="lei-' + m.id + '"><div class="meio">' +
      '<span class="nome">' + esc(m.patrimonio) + ' <span>' + esc(nomeMaq(m)) + '</span>' + (extra ? '<span class="tag-out">veio de ' + esc(curtoFaz(m.fazenda_atual_id) || 'outra') + '</span>' : '') +
      (m.fora_do_lancamento && !extra ? '<span class="tag-out" style="background:#EEF1F6;color:#3E4A59">gerente não lança</span>' : '') + '</span>' +
      '<span class="t2">Última: ' + fmt(ult) + ' ' + m.unidade + (m.ultima_data ? ' (' + dataBR(m.ultima_data) + ')' : '') + (ja ? ' · <b style="color:#1E6B3A">já lida na semana ✓</b>' : '') + '</span>' +
      '<span class="msg" id="msg-' + m.id + '"></span></div>' +
      '<label><span class="sr">Leitura de hoje da ' + esc(m.patrimonio) + '</span><input type="text" inputmode="decimal" placeholder="—" data-in="leit" data-id="' + m.id + '" value="' + esc(S.leit.valores[m.id] || '') + '"></label></div>';
  }).join('');
  return barra('Leituras da semana', nomeFaz(fid)) +
    '<main>' + (admin() ? '<button class="btn-mini" style="align-self:flex-start" data-a="trocar-faz" data-t="leituras">⇄ Trocar fazenda</button>' : '') + '<p style="margin:0;font-size:13px;color:#3E4A59;line-height:1.45">Digite o horímetro (ou km) de cada máquina. Deixe em branco a que não foi lida.</p>' +
    '<div class="campo"><label class="lbl" for="leit-data">Data da leitura</label><input class="inp" type="date" id="leit-data" data-in="leit-data" value="' + esc(S.leit.data) + '" max="' + hojeISO() + '"></div>' +
    avisoSemDados() +
    '<section class="cartao">' + (linhas || '<div class="vazio">Nenhuma máquina nesta fazenda.</div>') + '</section>' +
    '<button class="btn2" data-a="chegou">' + ICON.chegou + 'Chegou máquina de outra fazenda</button>' +
    '<div id="leit-resumo"></div>' +
    '<button class="btn" id="btn-leit" data-a="enviar-leit" disabled>Enviar leituras</button></main>';
}
function avaliarLeitura(m, txt) {
  if (!txt || !String(txt).trim()) return null;
  var v = numero(txt), ult = ultimaConhecida(m), un = m.unidade;
  if (isNaN(v) || v < 0) return { cls: 'ruim', msg: 'Número inválido', erro: true };
  if (ult != null && v < ult) return { cls: 'ruim', msg: 'Menor que a anterior (' + fmt(ult) + ')', erro: true, v: v };
  if (ult != null && v === ult) return { cls: 'ok', msg: 'Parada (mesmo número)', v: v };
  var dif = ult != null ? v - ult : null, r = { cls: 'ok', msg: dif != null ? '+' + fmt(dif) + ' ' + un : 'Primeira leitura', v: v };
  if (dif != null && dif > (LIMITE_SALTO[un] || 300)) { r.cls = 'conf'; r.msg = 'Subiu ' + fmt(dif) + ' ' + un + ' — confira se está certo'; r.alerta = true; }
  if (m.proxima_manutencao != null && v >= Number(m.proxima_manutencao)) { r.msg += ' · passou da manutenção (' + fmt(m.proxima_manutencao) + ')'; r.alerta = true; }
  return r;
}
function atualizarLinhaLeitura(id) {
  var m = maquina(Number(id)); if (!m) return;
  var r = avaliarLeitura(m, S.leit.valores[id]);
  var inp = document.querySelector('input[data-in="leit"][data-id="' + id + '"]'), msg = document.getElementById('msg-' + id), row = document.getElementById('lei-' + id);
  if (!inp) return;
  inp.className = r ? r.cls : '';
  row.className = 'lei' + (r && r.erro ? ' ruim' : '');
  msg.className = r ? (r.erro ? 'msg-ruim' : (r.alerta ? 'msg-alerta' : 'msg-ok')) : '';
  msg.textContent = r ? r.msg : '';
}
function atualizarResumoLeituras() {
  var lista = maquinasLeitura(), n = 0, erros = [];
  lista.forEach(function (m) {
    atualizarLinhaLeitura(m.id);
    var r = avaliarLeitura(m, S.leit.valores[m.id]);
    if (r) { n++; if (r.erro) erros.push(m.patrimonio); }
  });
  var box = document.getElementById('leit-resumo'), btn = document.getElementById('btn-leit');
  if (!box) return;
  box.innerHTML = erros.length ? '<div class="erro-box"><b>' + erros.length + (erros.length === 1 ? ' leitura com problema: ' : ' leituras com problema: ') + '</b>' + esc(erros.join(', ')) + '. Corrija antes de enviar.</div>' : '';
  btn.disabled = !n || erros.length > 0 || !S.leit.data;
  btn.textContent = n ? 'Enviar ' + n + (n === 1 ? ' leitura' : ' leituras') : 'Enviar leituras';
}
function enviarLeituras(btn) {
  var fid = fidLeitura(), linhas = [];
  maquinasLeitura().forEach(function (m) {
    var r = avaliarLeitura(m, S.leit.valores[m.id]);
    if (r && !r.erro) linhas.push({ tipo: 'leitura', fazenda_id: fid, frota_id: m.id, data: S.leit.data, leitura: r.v, unidade: m.unidade,
      observacao: m.fazenda_atual_id !== fid ? 'Máquina chegou de ' + (nomeFaz(m.fazenda_atual_id) || 'outra fazenda') : null });
  });
  if (!linhas.length) return;
  btn.disabled = true; btn.textContent = 'Enviando…';
  lancar(linhas).then(function (r) {
    S.leit.valores = {}; S.leit.extras = []; if (admin()) S.leit.fazenda_id = null;
    aviso(r.enviado ? linhas.length + (linhas.length === 1 ? ' leitura enviada ✓' : ' leituras enviadas ✓') : 'Sem internet: guardado no celular. Envia sozinho quando voltar o sinal.', 4500);
    ir('inicio');
  }).catch(function (e) { btn.disabled = false; atualizarResumoLeituras(); aviso('Não deu certo: ' + e.message, 6000); });
}

/* ---------- manutenção ---------- */
function novaManutencao(frotaId, fid) {
  var m = frotaId ? maquina(frotaId) : null;
  S.man = { fazenda_id: fid || (admin() ? (S.fazSel || (m && m.fazenda_atual_id)) : S.perfil.fazenda_id) || null, frota_id: m ? m.id : null, data: hojeISO(),
    leitura: '', servicos: [], outro: '', insumos: [], proxima: '', obs: '', fotos: [], corrige_id: null, salvando: false };
}
function obrig() { return '<span class="obrig" aria-label="obrigatório">*</span>'; }
function telaManutencao() {
  var F = S.man, m = F.frota_id ? maquina(F.frota_id) : null, un = m ? m.unidade : 'h';
  var corr = !!F.corrige_id;
  var nomes = D().servicos.map(function (s) { return s.nome; });
  F.servicos.forEach(function (s) { if (nomes.indexOf(s) < 0) nomes.push(s); });
  var estoqueFaz = D().estoque.filter(function (e) { return e.fazenda_id === F.fazenda_id; });
  var ins = F.insumos.map(function (i, k) {
    var e = i.insumo_id ? estoqueFaz.filter(function (x) { return x.insumo_id === i.insumo_id; })[0] : null;
    return '<div style="display:flex;align-items:center;gap:8px"><div style="flex:1;display:flex;flex-direction:column;gap:2px;min-width:0">' +
      '<span style="font-size:14px;font-weight:600">' + esc(i.descricao) + '</span>' +
      '<span class="peq">' + (i.insumo_id ? 'Estoque na fazenda: ' + (e ? fmt(e.saldo) + ' ' + esc(e.unidade || '') : '—') : '<b style="color:#A6450B">peça nova, fora do estoque</b>') + '</span></div>' +
      '<button class="step" data-a="qtd" data-k="' + k + '" data-d="-1" aria-label="Diminuir">−</button>' +
      '<input class="qtd" inputmode="decimal" data-in="qtd" data-k="' + k + '" value="' + esc(String(i.qtd).replace('.', ',')) + '" aria-label="Quantidade">' +
      '<span class="peq" style="min-width:18px">' + esc(i.unidade || '') + '</span>' +
      '<button class="step" data-a="qtd" data-k="' + k + '" data-d="1" aria-label="Aumentar">+</button></div>';
  }).join('');
  var ult = m ? ultimaConhecida(m) : null;
  return barra(corr ? 'Corrigir manutenção' : 'Lançar manutenção', nomeFaz(F.fazenda_id)) +
    '<main>' + (admin() && !corr ? '<button class="btn-mini" style="align-self:flex-start" data-a="trocar-faz" data-t="manutencao">⇄ Trocar fazenda</button>' : '') + '' + (corr ? '<div class="alerta-box">Você está <b>corrigindo</b> um lançamento. O Gean vai ver que foi corrigido e o que era antes.</div>' : '') +
    avisoSemDados() +
    '<div class="campo"><span class="lbl">Máquina' + obrig() + '</span><button class="seletor' + (m ? '' : ' vazio-sel') + '" data-a="escolher-maq" ' + (corr ? 'disabled' : '') + '>' +
    '<span style="flex:1;display:flex;flex-direction:column;gap:2px">' + (m ? '<span style="font-size:16px;font-weight:700">' + esc(m.patrimonio) + ' · ' + esc(nomeMaq(m)) + '</span><span class="t2">Última leitura: ' + fmt(ult) + ' ' + un + (m.ultima_data ? ' (' + dataBR(m.ultima_data) + ')' : '') + '</span>' : '<span style="font-size:16px">Toque para escolher a máquina</span>') +
    '</span>' + ICON.seta + '</button>' + (m ? '<button class="btn-mini" style="align-self:flex-start" data-a="historico" data-id="' + m.id + '">Ver histórico desta máquina</button>' : '') + '</div>' +
    '<div class="grade2"><div class="campo"><label class="lbl" for="man-data">Data' + obrig() + '</label><input class="inp" type="date" id="man-data" data-in="man" data-f="data" value="' + esc(F.data) + '" max="' + hojeISO() + '"></div>' +
    '<div class="campo"><label class="lbl" for="man-lei">' + (un === 'km' ? 'Hodômetro (km)' : 'Horímetro (h)') + obrig() + '</label><input class="inp" id="man-lei" inputmode="decimal" data-in="man" data-f="leitura" value="' + esc(F.leitura) + '" placeholder="' + (ult != null ? fmt(ult) : '') + '"></div></div>' +
    '<div class="msg-ruim" id="man-lei-msg"></div>' +
    '<div class="campo"><span class="lbl">O que foi feito' + obrig() + '</span><div class="chips">' +
    nomes.map(function (n) { return '<button class="chip' + (F.servicos.indexOf(n) >= 0 ? ' on' : '') + '" data-a="serv" data-n="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') +
    '</div><input class="inp" id="man-outro" data-in="man" data-f="outro" value="' + esc(F.outro || '') + '" placeholder="Outro serviço? Escreva aqui (ex.: troca da correia)"></div>' +
    '<section class="cartao pad"><div style="display:flex;justify-content:space-between;align-items:baseline"><h2 style="font-size:15px">Peças e óleo usados</h2><span class="peq">dá baixa no estoque</span></div>' +
    ins + '<button class="add" data-a="add-insumo">+ Adicionar peça ou óleo (da lista ou digitar nova)</button></section>' +
    '<div class="campo"><label class="lbl" for="man-prox">Próxima manutenção em (' + un + ')' + obrig() + '</label><input class="inp" id="man-prox" inputmode="decimal" data-in="man" data-f="proxima" value="' + esc(F.proxima) + '" placeholder="' + (m && m.proxima_manutencao != null ? 'hoje está em ' + fmt(m.proxima_manutencao) : 'ex.: ' + (ult != null ? fmt(Math.round(ult + (un === 'km' ? 10000 : 250))) : '')) + '"></div>' +
    '<div class="campo"><label class="lbl" for="man-obs">Observação (opcional)</label><textarea class="inp" id="man-obs" rows="3" data-in="man" data-f="obs">' + esc(F.obs) + '</textarea></div>' +
    '<section class="cartao pad"><div style="display:flex;justify-content:space-between;align-items:baseline"><h2 style="font-size:15px">Fotos da manutenção</h2><span class="peq">opcional · até ' + MAX_FOTOS + '</span></div>' +
    (F.fotos.length ? '<div class="fotos">' + F.fotos.map(function (f, k) {
      return '<div class="foto">' + (f.url ? '<img src="' + f.url + '" alt="Foto ' + (k + 1) + '">' : '<span class="foto-ja">📷<br>já enviada</span>') +
        '<button class="foto-tirar" data-a="foto-tirar" data-k="' + k + '" aria-label="Tirar foto">×</button></div>';
    }).join('') + '</div>' : '') +
    (F.fotos.length < MAX_FOTOS ? '<label class="add" style="display:flex;align-items:center;justify-content:center;gap:8px">📷 ' + (F.preparando ? 'Preparando foto…' : 'Adicionar fotos (câmera ou galeria)') +
      '<input type="file" accept="image/*" multiple data-in="fotos" style="display:none"></label>' : '') + '</section>' +
    '<p class="peq" style="margin:0"><span class="obrig">*</span> campos obrigatórios</p>' +
    '<div id="man-erro"></div>' +
    '<button class="btn" data-a="salvar-man"' + (F.salvando ? ' disabled' : '') + '>' + (F.salvando ? 'Enviando…' : (corr ? 'Salvar correção' : 'Salvar manutenção')) + '</button></main>';
}
function salvarManutencao() {
  var F = S.man, m = F.frota_id ? maquina(F.frota_id) : null, erros = [];
  if (!m) erros.push('Escolha a máquina.');
  if (!F.data) erros.push('Informe a data.');
  var servicos = F.servicos.slice(), outro = (F.outro || '').trim();
  if (outro && servicos.indexOf(outro) < 0) servicos.push(outro);
  if (!servicos.length) erros.push('Marque pelo menos um serviço em "O que foi feito" (ou escreva no campo "Outro serviço").');
  var lei = numero(F.leitura), prox = numero(F.proxima);
  if (m && lei == null) erros.push('Informe o ' + (m.unidade === 'km' ? 'hodômetro (km)' : 'horímetro') + ' de hoje.');
  if (prox == null) erros.push('Informe a próxima manutenção.');
  if (F.preparando) erros.push('Espere a foto terminar de carregar.');
  if (isNaN(lei)) erros.push('Leitura inválida.');
  if (isNaN(prox)) erros.push('Próxima manutenção inválida.');
  if (m && lei != null && !isNaN(lei) && !F.corrige_id) { var ult = ultimaConhecida(m); if (ult != null && lei < ult) erros.push('A leitura está menor que a última (' + fmt(ult) + ' ' + m.unidade + ').'); }
  if (prox != null && lei != null && prox <= lei) erros.push('A próxima manutenção precisa ser maior que a leitura de hoje.');
  var box = document.getElementById('man-erro');
  if (erros.length) { box.innerHTML = '<div class="erro-box">' + erros.map(esc).join('<br>') + '</div>'; box.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  var linha = { tipo: 'manutencao', fazenda_id: F.fazenda_id, frota_id: m.id, data: F.data, leitura: lei, unidade: m.unidade,
    proxima_manutencao: prox, servicos: servicos, observacao: F.obs.trim() || null, corrige_id: F.corrige_id || null,
    insumos: F.insumos.filter(function (i) { return Number(i.qtd) > 0; }).map(function (i) { return { insumo_id: i.insumo_id || null, descricao: i.descricao, quantidade: Number(i.qtd), unidade: i.unidade || 'un' }; }) };
  // fotos: as que já estavam (correção) continuam; as novas sobem antes do lançamento
  linha.id = uuid();
  var mantidas = F.fotos.filter(function (f) { return f.caminho && !f.blob; }).map(function (f) { return f.caminho; });
  var novas = F.fotos.filter(function (f) { return f.blob; }).map(function (f, k) {
    return { blob: f.blob, caminho: F.fazenda_id + '/' + linha.id + '/' + (mantidas.length + k + 1) + '.jpg' };
  });
  linha.fotos = mantidas.concat(novas.map(function (n) { return n.caminho; }));
  F.salvando = true; render();
  var faltam = novas.slice();
  function terminar(r, comFotosGuardadas) {
    novas.forEach(function (n) { var f = F.fotos.filter(function (x) { return x.blob === n.blob; })[0]; if (f && f.url) URL.revokeObjectURL(f.url); });
    S.man = null;
    aviso(r.enviado ? (linha.corrige_id ? 'Correção enviada ✓' : 'Manutenção enviada ✓')
      : 'Sem internet: guardado no celular' + (comFotosGuardadas ? ', com as fotos' : '') + '. Envia sozinho quando voltar o sinal.', 4500);
    HM.em = 0; ir(linha.corrige_id ? 'enviados' : 'manutencoes');
  }
  faltam.reduce(function (p, n) {
    return p.then(function () { return enviarFoto(n.caminho, n.blob).then(function () { faltam = faltam.filter(function (x) { return x !== n; }); }); });
  }, Promise.resolve())
    .then(function () { return lancar([linha]).then(function (r) { terminar(r, false); }); })
    .catch(function (e) {
      if (e.semInternet) {
        // sem sinal no meio das fotos: guarda o que falta no celular e põe o lançamento na fila
        return Promise.all(faltam.map(function (n) { return guardarFotoNoCelular(n.caminho, n.blob); })).then(function () {
          S.fila.push({ linha: normalizar(linha), criado: Date.now(), nome: S.perfil.nome, fotosPendentes: faltam.map(function (n) { return n.caminho; }) });
          grava('fila', S.fila); S.online = false; terminar({ enviado: false }, true);
        });
      }
      throw e;
    })
    .catch(function (e) { F.salvando = false; render(); var b = document.getElementById('man-erro'); if (b) b.innerHTML = '<div class="erro-box">Não deu certo: ' + esc(e.message) + '</div>'; });
}

/* ---------- máquinas ---------- */
/* ---------- transferências de defensivos (Gerente Rural) ---------- */
var TRANSF = {};
function carregarTransf(chave, forcar) {
  var c = TRANSF[chave] || (TRANSF[chave] = { lista: null, em: 0, carregando: false, erro: null });
  if (S.transfSemPerm || c.carregando || (!forcar && c.em && Date.now() - c.em < 60000)) return c;
  c.carregando = true; c.erro = null;
  api('POST', '/rest/v1/rpc/transferencias_defensivos', { p_produto: chave === '*' ? null : chave, p_dias: 90 })
    .then(function (r) { c.lista = Array.isArray(r) ? r : []; c.em = Date.now(); })
    .catch(function (e) {
      if (/sem permiss/i.test(e.message || '')) S.transfSemPerm = true;
      else c.erro = e.semInternet ? 'Sem internet agora. Toque em "Online" para tentar de novo.' : e.message;
    })
    .then(function () { c.carregando = false; if (['est-produto', 'transferencias', 'estoque'].indexOf(tela()) >= 0 || soEstoque()) render(); });
  return c;
}
function qtdTr(q) { return q == null || q === '' ? '—' : Number(q).toLocaleString('pt-BR', { maximumFractionDigits: 3 }); }
function ddmm(d) { var p = String(d || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] : String(d || ''); }
function linhaTransf(t, comProduto) {
  var obs = String(t.observacao || '').trim();
  return '<div class="tr-item"><div class="tr-lin"><span class="meio">' +
    (comProduto ? '<span class="t1">' + esc(t.produto) + '</span>' : '') +
    '<span class="tr-rota"><b>' + esc(ddmm(t.data)) + '</b> · ' + esc(t.origem || '?') + ' <span class="tr-seta">→</span> ' + esc(t.destino || '?') + '</span></span>' +
    '<span class="tr-qtd">' + qtdTr(t.quantidade) + ' ' + esc(t.unidade || '') + '</span></div>' +
    (obs ? '<div class="tr-obs">' + esc(obs) + '</div>' : '<div class="tr-obs sem">sem observação</div>') +
    (t.usuario || t.lancamento ? '<span class="peq">' + (t.usuario ? 'Lançado por ' + esc(t.usuario) : '') + (t.lancamento ? (t.usuario ? ' · ' : '') + 'lançamento ' + esc(t.lancamento) : '') + '</span>' : '') + '</div>';
}
function listaTransf(c, lista, comProduto, vazio) {
  if (!c.lista && c.carregando) return '<div class="vazio">Carregando transferências…</div>';
  if (!c.lista && c.erro) return '<div class="vazio">Não deu para abrir as transferências: ' + esc(c.erro) + '</div>';
  if (!lista.length) return '<div class="vazio">' + vazio + '</div>';
  return lista.map(function (t) { return linhaTransf(t, comProduto); }).join('');
}
function telaEstProduto() {
  var n = paramHash('n') || '', E = S.estdef, locais = (E && E.locais) || [];
  var x = itensEstoque().filter(function (i) { return i.n === n; })[0];
  var qtds = x ? '<section class="cartao pad" style="gap:8px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="peq">Estoque · ' + (E && E.data ? esc(E.data) : 'hoje') + '</span>' +
    '<span class="est-tot">' + fmt(soma(x.q)) + ' no total</span></div><div class="est-locs">' + locais.map(function (l, i) {
      return '<span class="' + (x.q[i] ? '' : 'zero') + '"><b>' + esc(l) + '</b>' + (x.q[i] ? fmt(x.q[i]) : '–') + difEst(x.d[i]) + '</span>';
    }).join('') + '</div></section>' : '';
  var tr = '';
  if (!S.transfSemPerm) {
    var c = carregarTransf(n);
    var lista = c.lista || [];
    tr = '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:4px"><h2 style="font-size:15px">Transferências</h2><span class="peq">últimos 90 dias' + (c.lista ? ' · ' + lista.length : '') + '</span></div>' +
      '<section class="cartao">' + listaTransf(c, lista, false, 'Nenhuma transferência nos últimos 90 dias') + '</section>' +
      '<button class="btn2" data-a="aba" data-t="transferencias">⇄ Ver todas as transferências</button>';
  }
  return barra(n || 'Produto', x ? (x.p || '') : '') + '<main>' + qtds + tr + '</main>';
}
function telaTransferencias() {
  if (S.transfSemPerm) return barra('Transferências', '') + '<main><div class="vazio">Seu usuário não tem acesso às transferências.</div></main>';
  var c = carregarTransf('*'), todas = c.lista || [], b = semAcento(S.trBusca || '').trim();
  var lista = !b ? todas : todas.filter(function (t) { return semAcento((t.produto || '') + ' ' + (t.observacao || '')).indexOf(b) >= 0; });
  return barra('Transferências', 'todos os produtos · últimos 90 dias') + '<main>' +
    '<input class="inp" data-in="busca-tr" placeholder="Procurar produto ou observação (ex.: Sérgio)" value="' + esc(S.trBusca || '') + '">' +
    (c.lista ? '<span class="peq">' + lista.length + (lista.length === 1 ? ' transferência' : ' transferências') + (b ? ' encontradas' : '') + '</span>' : '') +
    '<section class="cartao">' + listaTransf(c, lista, true, b && todas.length ? 'Nada encontrado para essa busca.' : 'Nenhuma transferência nos últimos 90 dias') + '</section>' +
    '<p class="peq" style="margin:0">As transferências chegam do Gerente Rural junto com o estoque, 3 vezes por dia (8h40, 14h40 e 19h40).</p></main>';
}

/* ---------- estoque de defensivos (relatório do Gerente Rural) ---------- */
var CATS_EST = ['HERBICIDAS', 'INSETICIDAS', 'FUNGICIDAS', 'ADJUVANTES / NUTRIENTES'];
function soma(a) { return a.reduce(function (x, y) { return x + Number(y || 0); }, 0); }
function r3(n) { return Math.round(n * 1000) / 1000; }
function itensEstoque() {
  var E = S.estdef; if (!E || !E.items) return [];
  var ant = E.itens_anteriores, temAnt = !!ant, mapa = {};
  (ant || []).forEach(function (x) { mapa[x.n] = x; });
  var lista = E.items.map(function (x) {
    var a = mapa[x.n]; if (a) a.visto = true;
    var pq = a ? a.q : null;
    return { n: x.n, p: x.p, c: x.c, q: x.q.map(Number), pq: pq ? pq.map(Number) : null, novo: temAnt && !a };
  });
  (ant || []).forEach(function (a) { if (!a.visto) lista.push({ n: a.n, p: a.p, c: a.c, q: a.q.map(function () { return 0; }), pq: a.q.map(Number), acabou: true }); });
  lista.forEach(function (x) {
    x.d = x.q.map(function (v, i) { return x.pq ? r3(v - x.pq[i]) : (x.novo ? v : 0); });
    x.mudou = temAnt && (x.novo || x.acabou || x.d.some(function (v) { return v; }));
  });
  return lista;
}
function difEst(d) {
  if (!d) return '';
  return '<span class="est-dif ' + (d > 0 ? 'mais' : 'menos') + '">' + (d > 0 ? '+' : '−') + fmt(Math.abs(d)) + '</span>';
}
function telaEstoque() {
  var E = S.estdef, locais = (E && E.locais) || [], L = locais.length > 1 ? S.est.loc : 0;
  if (L >= locais.length) L = S.est.loc = -1;
  var temAnt = !!(E && E.itens_anteriores);
  var todos = itensEstoque(), b = (S.est.busca || '').toLowerCase();
  var lista = todos.filter(function (x) {
    var tem = L >= 0 ? (x.q[L] || x.d[L]) : (soma(x.q) || x.mudou);
    if (!tem) return false;
    if (S.est.mudou && !(L >= 0 ? x.d[L] : x.mudou)) return false;
    return !b || (x.n + ' ' + (x.p || '')).toLowerCase().indexOf(b) >= 0;
  });
  var chips = locais.length > 1 ? '<div class="chips-faz" role="tablist">' + [{ i: -1, nome: 'Todos' }].concat(locais.map(function (l, i) { return { i: i, nome: l }; })).map(function (z) {
    return '<button class="chip-faz' + (L === z.i ? ' on' : '') + '" data-a="est-loc" data-i="' + z.i + '">' + esc(z.nome) + '</button>';
  }).join('') + '</div>' : '';
  var cab = '<header class="topo"><div class="topo-linha"><span class="marca">' + LOGO + 'Baú Agrícola</span>' + topoDireita() + '</div>' +
    '<div><div class="ola">' + (soEstoque() ? saudacao() + ', ' + esc(S.perfil.nome) : 'Estoque de defensivos') + '</div><div class="sub">' +
    (E && E.data ? 'Relatório do Gerente Rural de ' + esc(E.data) : 'Ainda não chegou nenhum relatório') +
    (locais.length === 1 ? ' · ' + esc(locais[0]) : '') + '</div></div>' + chips + '</header>';
  var corpo;
  if (!E) corpo = '<div class="cartao pad"><span class="peq">' + (S.estdefErro ? 'Não deu para abrir o estoque: ' + esc(S.estdefErro) : 'Carregando o estoque… Se demorar, toque em "Online" lá em cima.') + '</span></div>';
  else if (!locais.length) corpo = '<div class="cartao pad"><span class="peq">O estoque da sua fazenda ainda não aparece aqui. Fale com o Gean.</span></div>';
  else {
    corpo = '<input class="inp" data-in="busca-est" placeholder="Procurar produto ou princípio ativo" value="' + esc(S.est.busca || '') + '">' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' + (temAnt ? '<button class="chip' + (S.est.mudou ? ' on' : '') + '" data-a="est-mudou">' + (S.est.mudou ? '✓ ' : '') + 'Só o que mudou desde ' + esc(E.anterior) + '</button>' : '') +
      (S.transfSemPerm ? '' : '<button class="chip" data-a="aba" data-t="transferencias">⇄ Todas as transferências</button>') + '</div>' +
      '<p class="peq" style="margin:0">Toque num produto para ver as transferências dele.</p>' +
      CATS_EST.map(function (c) {
        var its = lista.filter(function (x) { return x.c === c; });
        if (!its.length) return '';
        return '<section class="cartao"><div class="cab"><h2 style="font-size:15px">' + esc(c.charAt(0) + c.slice(1).toLowerCase()) + '</h2><span class="peq">' + its.length + (its.length === 1 ? ' produto' : ' produtos') + '</span></div>' +
          its.map(function (x) {
            var tot = L >= 0 ? x.q[L] : soma(x.q), dt = L >= 0 ? x.d[L] : r3(soma(x.d));
            var etiqueta = x.acabou ? '<span class="est-tag acabou">acabou</span>' : (x.novo ? '<span class="est-tag novo">novo</span>' : '');
            var locs = (L < 0 && locais.length > 1) ? '<div class="est-locs">' + locais.map(function (l, i) {
              return '<span class="' + (x.q[i] ? '' : 'zero') + '"><b>' + esc(l) + '</b>' + (x.q[i] ? fmt(x.q[i]) : '–') + difEst(x.d[i]) + '</span>';
            }).join('') + '</div>' : '';
            return '<div class="est-item" role="button" tabindex="0" data-a="est-prod" data-n="' + esc(x.n) + '"><div class="est-lin"><span class="meio"><span class="t1">' + esc(x.n) + ' ' + etiqueta + '</span><span class="t2">' + esc(x.p || '') + '</span></span>' +
              '<span class="est-tot">' + fmt(tot) + difEst(dt) + '</span></div>' + locs + '</div>';
          }).join('') + '</section>';
      }).join('') +
      (lista.length ? '' : '<div class="cartao pad"><span class="peq">Nenhum produto encontrado.</span></div>') +
      (E.recebido_em ? '<p class="peq" style="margin:0">Atualizado no app ' + esc(quando(E.recebido_em).toLowerCase()) + '. As quantidades vêm do Gerente Rural.</p>' : '');
  }
  var rod = '';
  return cab + '<main>' + corpo + rod + '</main>';
}

function telaMais() {
  var P = S.perfil, pend = S.fila.length;
  var quem = P.papel === 'admin' ? 'Administrador · todas as fazendas' : (P.papel === 'estoque' ? 'Acesso ao estoque' : nomeFaz(P.fazenda_id));
  var nLanc = D().lancs.length;
  var item = function (acao, extra, icone, titulo, sub, direita) {
    return '<button class="linha" data-a="' + acao + '"' + (extra || '') + '><span class="ini" style="background:#EEF4F0;color:#1E6B3A">' + icone + '</span>' +
      '<span class="meio"><span class="t1">' + titulo + '</span>' + (sub ? '<span class="t2">' + sub + '</span>' : '') + '</span>' + (direita || '') + ICON.seta + '</button>';
  };
  var pequeno = function (svg) { return svg.replace(/width="2\d" height="2\d"/, 'width="18" height="18"'); };
  var opcoes = '';
  if (!soEstoque()) {
    opcoes += item('ver-novidades', '', '✨', 'Novidades do app', 'O que mudou na última atualização');
    if (podeRelatorio()) opcoes += item('aba', ' data-t="relatorios"', '📝', 'Relatório técnico', 'Visita na lavoura: talhões, observações e fotos, em PDF');
    opcoes += item('aba', ' data-t="compras"', pequeno(ICON.carrinho), 'Solicitações de compra', admin() ? 'Pedidos de compra dos gerentes, com o PDF' : 'Pedir compra e ver os pedidos já feitos');
    opcoes += item('ver-maquinas', '', pequeno(ICON.trator), 'Máquinas e histórico', 'Lista das máquinas, manutenções e leituras de cada uma');
    opcoes += item('aba', ' data-t="enviados"', pequeno(ICON.lista), admin() ? 'Lançamentos dos gerentes' : 'Meus lançamentos',
      pend ? '<b style="color:#A6450B">' + pend + ' guardado(s) no celular, falta enviar</b>' : 'O que foi enviado e se já foi gravado',
      pend ? '<span class="badge" style="position:static;margin:0">' + pend + '</span>' : '');
  }
  if (!DENTRO_DO_APK) {
    opcoes += '<a class="linha" href="' + LINK_APK + '"><span class="ini" style="background:#EEF4F0;color:#1E6B3A">⬇</span>' +
      '<span class="meio"><span class="t1">Baixar app para Android</span><span class="t2">Instala o app de verdade no celular (arquivo APK)</span></span>' + ICON.seta + '</a>';
  } else {
    var v = (navigator.userAgent.match(/BauAgricolaApp\/(\d+)/) || [])[1];
    opcoes += '<a class="linha" href="' + LINK_APK + '"><span class="ini" style="background:#EEF4F0;color:#1E6B3A">⬇</span>' +
      '<span class="meio"><span class="t1">Baixar a versão mais nova do app</span><span class="t2">Você está na versão ' + esc(v || '1') + ' do app Android</span></span>' + ICON.seta + '</a>';
  }
  return '<header class="topo"><div class="topo-linha"><span class="marca">' + LOGO + 'Baú Agrícola</span>' + topoOnline() + '</div>' +
    '<div style="display:flex;align-items:center;gap:12px"><span class="ini" style="width:44px;height:44px;font-size:18px;background:#2E3D6B;color:#fff">' + esc((P.nome || '?').charAt(0).toUpperCase()) + '</span>' +
    '<div><div class="ola" style="font-size:20px">' + esc(P.nome) + '</div><div class="sub">' + esc(quem) + '</div></div></div></header>' +
    '<main><section class="cartao">' + opcoes + '</section>' +
    '<button class="btn2" style="color:#A61B1B;border-color:#F1C4C4" data-a="sair">' + ICON.sair + 'Sair da conta</button>' +
    '<p class="peq" style="margin:0;text-align:center">Baú Agrícola · ' + (manterConectado() ? 'conectado neste celular' : 'sai ao fechar o app') + '</p></main>';
}

/* ---------- histórico de manutenções (só o Gean) ---------- */
var HM = { linhas: null, fotos: {}, em: 0, carregando: false, erro: null };
function carregarManutencoesGean(forcar) {
  if (HM.carregando || (!forcar && HM.em && Date.now() - HM.em < 60000)) return;
  HM.carregando = true; HM.erro = null;
  Promise.all([
    api('GET', '/rest/v1/historico?select=*&tipo=eq.manutencao' + (admin() ? '' : '&fazenda_id=eq.' + S.perfil.fazenda_id) + '&order=data.desc,id.desc&limit=400'),
    api('GET', '/rest/v1/lancamentos?select=id_no_computador,fotos,criado_por_nome,criado_em&tipo=eq.manutencao&status=in.(importado,substituido)&id_no_computador=not.is.null&order=criado_em.asc&limit=1000')
  ]).then(function (r) {
    HM.linhas = r[0]; HM.fotos = {};
    r[1].forEach(function (l) { HM.fotos[l.id_no_computador] = { fotos: l.fotos || [], quem: l.criado_por_nome }; });   // a mais recente vale (correções)
    HM.em = Date.now();
  }).catch(function (e) { HM.erro = e.semInternet ? 'Sem internet agora.' : e.message; })
    .then(function () { HM.carregando = false; if (tela() === 'manutencoes') { render(); pedirFotosVisiveis(); } });
}
function pedirFotosVisiveis() {
  var cs = []; document.querySelectorAll('img[data-foto]').forEach(function (i) { if (!i.getAttribute('src')) cs.push(i.dataset.foto); });
  if (!cs.length) return;
  assinarFotos(cs).then(function () {
    document.querySelectorAll('img[data-foto]').forEach(function (i) { var u = FOTOURL[i.dataset.foto]; if (u && !i.getAttribute('src')) i.src = u.url; });
  }).catch(function () {});
}
function telaManutencoesGean() {
  if (!HM.em && !HM.carregando) carregarManutencoesGean();
  var f = S.hmFaz == null ? null : S.hmFaz, b = (S.hmBusca || '').toLowerCase(), soFotos = !!S.hmFotos;
  var lista = (HM.linhas || []).filter(function (x) {
    var m = maquina(x.frota_id), mid = Number(String(x.id).slice(1)), fo = HM.fotos[mid];
    if (f != null && x.fazenda_id !== f) return false;
    if (soFotos && !(fo && fo.fotos.length)) return false;
    if (b && !((m ? m.patrimonio + ' ' + m.equipamento : '') + ' ' + (x.servicos || []).join(' ')).toLowerCase().includes(b)) return false;
    return true;
  });
  var mostrar = S.hmMais ? lista.length : 40;
  var chips = '<div class="chips">' + (!admin() ? [] : [{ id: null, nome: 'Todas' }].concat(fazendasDoApp().map(function (z) { return { id: z.id, nome: curtoFaz(z.id) }; })).map(function (z) {
    return '<button class="chip' + (f === z.id ? ' on' : '') + '" data-a="hm-faz" data-id="' + (z.id == null ? '' : z.id) + '">' + esc(z.nome) + '</button>';
  })).join('') + '<button class="chip' + (soFotos ? ' on' : '') + '" data-a="hm-fotos">📷 Só com fotos</button></div>';
  var cards = lista.slice(0, mostrar).map(function (x) {
    var m = maquina(x.frota_id), mid = Number(String(x.id).slice(1)), fo = HM.fotos[mid] || { fotos: [] }, o = semOrigem(x.observacao), quem = fo.quem || o.quem;
    var fotos = fo.fotos.length ? '<div class="fotos">' + fo.fotos.map(function (c, k) {
      var u = FOTOURL[c];
      return '<button class="foto" data-a="ver-foto" data-k="' + k + '" data-lista="' + esc(JSON.stringify(fo.fotos)) + '"><img data-foto="' + esc(c) + '"' + (u ? ' src="' + u.url + '"' : '') + ' alt="Foto ' + (k + 1) + '"></button>';
    }).join('') + '</div>' : '';
    return '<div class="linha" style="align-items:flex-start;flex-direction:column;gap:4px">' +
      '<div style="display:flex;justify-content:space-between;width:100%;gap:8px"><span class="t1">' + esc(m ? m.patrimonio + ' · ' + nomeMaq(m) : 'Máquina ' + x.frota_id) + '</span>' +
      '<span class="peq" style="white-space:nowrap">' + dataBR(x.data) + '/' + String(x.data).slice(0, 4) + '</span></div>' +
      '<span class="t2">' + esc(curtoFaz(x.fazenda_id) || '—') + (x.leitura != null ? ' · ' + fmt(x.leitura) + ' ' + esc(x.unidade || '') : '') +
      (x.proxima_manutencao != null ? ' · próxima em ' + fmt(x.proxima_manutencao) : '') + '</span>' +
      '<span style="font-size:15px;font-weight:700">' + esc((x.servicos || []).join(', ') || 'Manutenção') + '</span>' +
      (x.insumos && x.insumos.length ? '<span class="t2">Peças: ' + x.insumos.map(function (i) { return esc(i.descricao) + ' ' + fmt(i.quantidade) + ' ' + esc(i.unidade || ''); }).join('; ') + '</span>' : '') +
      (o.resto ? '<span class="t2">“' + esc(o.resto) + '”</span>' : '') +
      (quem ? '<span class="st" style="background:#EAF0FB;color:#1F3A73;align-self:flex-start">celular · ' + esc(quem) + '</span>' : '') +
      fotos + '</div>';
  }).join('');
  var naFila = S.fila.filter(function (q) { return q.linha.tipo === 'manutencao'; }).map(function (q) {
    var m = maquina(q.linha.frota_id);
    return '<div class="linha" style="align-items:flex-start;flex-direction:column;gap:4px;background:#FFFBEB">' +
      '<div style="display:flex;justify-content:space-between;width:100%;gap:8px"><span class="t1">' + esc(m ? m.patrimonio + ' · ' + nomeMaq(m) : '') + '</span><span class="peq">' + dataBR(q.linha.data) + '</span></div>' +
      '<span style="font-size:15px;font-weight:700">' + esc((q.linha.servicos || []).join(', ')) + '</span>' +
      '<span class="st st-fila" style="align-self:flex-start">No celular, falta enviar (sem internet)</span></div>';
  }).join('');
  cards = naFila + cards;
  var vazio = HM.carregando && !HM.linhas ? 'Carregando…' : 'Nenhuma manutenção encontrada.';
  return barra('Manutenções', (admin() ? (f == null ? 'todas as fazendas' : curtoFaz(f)) : nomeFaz(S.perfil.fazenda_id)) + ' · ' + lista.length + (lista.length === 1 ? ' lançada' : ' lançadas')) + '<main>' +
    '<button class="btn" data-a="nova-man">+ Lançar manutenção</button>' + chips +
    '<input class="inp" data-in="hm-busca" placeholder="Procurar máquina ou serviço (ex.: TR-12, óleo)" value="' + esc(S.hmBusca || '') + '">' +
    (HM.erro ? '<div class="alerta-box">' + esc(HM.erro) + '</div>' : '') +
    '<section class="cartao">' + (cards || '<div class="vazio">' + vazio + '</div>') + '</section>' +
    (lista.length > mostrar ? '<button class="btn2" data-a="hm-mais">Mostrar mais ' + (lista.length - mostrar) + '</button>' : '') + '</main>';
}

/* ---------- solicitação de compra ---------- */
var UNIDADES = ['un', 'L', 'kg', 'g', 'm', 'cx', 'pç', 'par', 'jogo', 'galão', 'tambor', 'balde', 'saco', 'rolo'];
var COMPRAS = { lista: null, em: 0, carregando: false, erro: null };
function carregarCompras(forcar) {
  if (COMPRAS.carregando || (!forcar && COMPRAS.em && Date.now() - COMPRAS.em < 30000)) return;
  COMPRAS.carregando = true; COMPRAS.erro = null;
  api('GET', '/rest/v1/solicitacoes_compra?select=*&order=criado_em.desc&limit=150')
    .then(function (r) { COMPRAS.lista = r; COMPRAS.em = Date.now(); grava('compras', r); })
    .catch(function (e) { COMPRAS.erro = e.semInternet ? 'Sem internet: mostrando o que ficou guardado.' : e.message; if (!COMPRAS.lista) COMPRAS.lista = ler('compras') || []; })
    .then(function () { COMPRAS.carregando = false; if (['compras', 'compra-ver'].indexOf(tela()) >= 0) render(); });
}
function novaCompra() {
  S.compra = { fazenda_id: admin() ? (S.fazSel || null) : S.perfil.fazenda_id, data: hojeISO(), itens: [{ quantidade: '', unidade: 'un', produto: '' }], obs: '', salvando: false };
}
function sugestoesProdutos() {
  var nomes = {};
  D().estoque.forEach(function (e) { if (e.descricao) nomes[e.descricao] = 1; });
  ((S.estdef && (S.estdef.items || (S.estdef.atual && S.estdef.atual.items))) || []).forEach(function (i) { if (i.n) nomes[i.n] = 1; });
  return Object.keys(nomes).sort();
}
var ST_COMPRA = { enviada: ['Enviada', 'st-pendente'], comprada: ['Comprada ✓', 'st-importado'], cancelada: ['Cancelada', 'st-substituido'] };
function numCompra(c) { return 'Nº ' + String(c.numero).padStart(4, '0'); }
function telaCompras() {
  if (!COMPRAS.em && !COMPRAS.carregando) carregarCompras();
  var lista = COMPRAS.lista || [];
  return barra('Solicitações de compra', admin() ? 'todas as fazendas' : nomeFaz(S.perfil.fazenda_id)) + '<main>' +
    '<button class="btn" data-a="nova-compra">+ Nova solicitação de compra</button>' +
    (COMPRAS.erro ? '<div class="alerta-box">' + esc(COMPRAS.erro) + '</div>' : '') +
    '<section class="cartao">' + (lista.length ? lista.map(function (c) {
      var st = ST_COMPRA[c.status] || [c.status, ''];
      var prods = (c.itens || []).slice(0, 3).map(function (i) { return i.produto; }).join(', ') + ((c.itens || []).length > 3 ? '…' : '');
      return '<button class="linha" data-a="ver-compra" data-id="' + c.id + '"><span class="meio">' +
        '<span class="t1">' + numCompra(c) + ' · ' + esc(curtoFaz(c.fazenda_id)) + '</span>' +
        '<span class="t2">' + dataBR(c.data) + '/' + String(c.data).slice(0, 4) + ' · ' + esc(c.criado_por_nome || '') + ' · ' + (c.itens || []).length + ((c.itens || []).length === 1 ? ' item' : ' itens') + '</span>' +
        '<span class="t2">' + esc(prods) + '</span></span><span class="st ' + st[1] + '">' + st[0] + '</span>' + ICON.seta + '</button>';
    }).join('') : '<div class="vazio">' + (COMPRAS.carregando ? 'Carregando…' : 'Nenhuma solicitação ainda.') + '</div>') + '</section></main>';
}
function telaCompraNova() {
  if (!S.compra) novaCompra();
  var C = S.compra, sug = sugestoesProdutos();
  var escolheFaz = admin() ? '<div class="campo"><span class="lbl">Fazenda' + obrig() + '</span><div class="chips">' + fazendasDoApp().map(function (z) {
    return '<button class="chip' + (C.fazenda_id === z.id ? ' on' : '') + '" data-a="compra-faz" data-id="' + z.id + '">' + esc(curtoFaz(z.id)) + '</button>';
  }).join('') + '</div></div>' : '';
  var itens = C.itens.map(function (it, k) {
    return '<div class="item-compra"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:13px;color:#3E4A59">Item ' + (k + 1) + '</b>' +
      (C.itens.length > 1 ? '<button class="btn-mini" style="background:none;color:#A61B1B" data-a="compra-tirar" data-k="' + k + '">Tirar</button>' : '') + '</div>' +
      '<label class="lbl">Produto' + obrig() + '</label><input class="inp" list="sug-produtos" data-in="compra-item" data-k="' + k + '" data-f="produto" value="' + esc(it.produto) + '" placeholder="Ex.: filtro de óleo RE504836">' +
      '<div class="grade2"><div class="campo"><label class="lbl">Quantidade' + obrig() + '</label><input class="inp" inputmode="decimal" data-in="compra-item" data-k="' + k + '" data-f="quantidade" value="' + esc(it.quantidade) + '" placeholder="Ex.: 2"></div>' +
      '<div class="campo"><label class="lbl">Unidade</label><select class="inp" data-in="compra-item" data-k="' + k + '" data-f="unidade">' +
      UNIDADES.map(function (u) { return '<option' + (it.unidade === u ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select></div></div></div>';
  }).join('');
  return barra('Solicitação de compra', C.fazenda_id ? nomeFaz(C.fazenda_id) : 'escolha a fazenda') + '<main>' + escolheFaz +
    '<div class="campo"><label class="lbl" for="compra-data">Data' + obrig() + '</label><input class="inp" type="date" id="compra-data" data-in="compra" data-f="data" value="' + esc(C.data) + '"></div>' +
    '<section class="cartao pad"><h2 style="font-size:15px">O que precisa comprar</h2>' + itens +
    '<button class="add" data-a="compra-item-novo">+ Adicionar outro item</button></section>' +
    '<div class="campo"><label class="lbl" for="compra-obs">Observações (opcional)</label><textarea class="inp" id="compra-obs" rows="3" data-in="compra" data-f="obs" placeholder="Ex.: urgente, máquina parada; comprar na loja X">' + esc(C.obs) + '</textarea></div>' +
    '<datalist id="sug-produtos">' + sug.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
    '<p class="peq" style="margin:0"><span class="obrig">*</span> campos obrigatórios</p><div id="compra-erro"></div>' +
    '<button class="btn" data-a="salvar-compra"' + (C.salvando ? ' disabled' : '') + '>' + (C.salvando ? 'Salvando…' : 'Salvar e gerar PDF') + '</button></main>';
}
function salvarCompra() {
  var C = S.compra, erros = [];
  if (!C.fazenda_id) erros.push('Escolha a fazenda.');
  if (!C.data) erros.push('Informe a data.');
  var itens = [];
  C.itens.forEach(function (it, k) {
    var vazio = !String(it.produto).trim() && !String(it.quantidade).trim();
    if (vazio && C.itens.length > 1) return;          // linha em branco é ignorada
    var q = numero(it.quantidade);
    if (!String(it.produto).trim()) erros.push('Item ' + (k + 1) + ': escreva o produto.');
    if (q == null || isNaN(q) || q <= 0) erros.push('Item ' + (k + 1) + ': informe a quantidade.');
    itens.push({ quantidade: q, unidade: it.unidade || 'un', produto: String(it.produto).trim() });
  });
  var box = document.getElementById('compra-erro');
  if (erros.length) { box.innerHTML = '<div class="erro-box">' + erros.map(esc).join('<br>') + '</div>'; box.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  C.salvando = true; render();
  api('POST', '/rest/v1/solicitacoes_compra', { fazenda_id: C.fazenda_id, data: C.data, itens: itens, observacao: C.obs.trim() || null }, 'return=representation')
    .then(function (r) {
      var nova = r[0]; S.compra = null;
      COMPRAS.lista = [nova].concat(COMPRAS.lista || []); COMPRAS.em = 0;
      location.hash = 'compra-ver?id=' + nova.id + '&nova=1';
    })
    .catch(function (e) {
      C.salvando = false; render();
      var b = document.getElementById('compra-erro');
      if (b) b.innerHTML = '<div class="erro-box">' + (e.semInternet ? 'Sem internet agora. A solicitação continua aqui na tela; tente de novo quando tiver sinal.' : 'Não deu certo: ' + esc(e.message)) + '</div>';
    });
}
function compraAtual() { var id = paramHash('id'); return (COMPRAS.lista || []).filter(function (c) { return c.id === id; })[0]; }
function telaCompraVer() {
  var c = compraAtual();
  if (!c) { if (!COMPRAS.carregando) carregarCompras(true); return barra('Solicitação de compra', '') + '<main><div class="vazio">' + (COMPRAS.carregando ? 'Carregando…' : 'Solicitação não encontrada.') + '</div></main>'; }
  var st = ST_COMPRA[c.status] || [c.status, ''], nova = paramHash('nova');
  return barra('Solicitação ' + numCompra(c), curtoFaz(c.fazenda_id)) + '<main>' +
    (nova ? '<div class="dica"><b>Solicitação salva ✓</b> Agora é só enviar o PDF pelo WhatsApp.</div>' : '') +
    '<section class="cartao pad">' +
    '<div style="display:flex;justify-content:space-between;align-items:center"><span class="t1">' + numCompra(c) + '</span><span class="st ' + st[1] + '">' + st[0] + '</span></div>' +
    '<span class="t2">' + esc(nomeFaz(c.fazenda_id)) + ' · ' + dataBR(c.data) + '/' + String(c.data).slice(0, 4) + ' · pedido por ' + esc(c.criado_por_nome || '') + '</span>' +
    '<table class="tab-compra"><thead><tr><th>Quant.</th><th>Un.</th><th>Produto</th></tr></thead><tbody>' + (c.itens || []).map(function (i) {
      return '<tr><td>' + fmt(i.quantidade) + '</td><td>' + esc(i.unidade) + '</td><td>' + esc(i.produto) + '</td></tr>';
    }).join('') + '</tbody></table>' +
    (c.observacao ? '<span class="t2"><b>Observações:</b> ' + esc(c.observacao) + '</span>' : '') + '</section>' +
    '<button class="btn" data-a="compra-pdf" data-id="' + c.id + '">' + ICON.zap.replace('width="15" height="15"', 'width="18" height="18"') + ' Enviar PDF (WhatsApp)</button>' +
    '<button class="btn2" data-a="compra-texto" data-id="' + c.id + '">Enviar como texto no WhatsApp</button>' +
    (admin() ? '<div class="grade2">' +
      (c.status !== 'comprada' ? '<button class="btn2" data-a="compra-status" data-st="comprada" data-id="' + c.id + '">✓ Marcar comprada</button>' : '<button class="btn2" data-a="compra-status" data-st="enviada" data-id="' + c.id + '">Voltar para aberta</button>') +
      (c.status !== 'cancelada' ? '<button class="btn2" style="color:#A61B1B" data-a="compra-status" data-st="cancelada" data-id="' + c.id + '">Cancelar</button>' : '') + '</div>' : '') +
    '</main>';
}
function textoCompra(c) {
  return '*Solicitação de compra ' + numCompra(c) + '*\n' + nomeFaz(c.fazenda_id) + ' · ' + dataBR(c.data) + '/' + String(c.data).slice(0, 4) + ' · ' + (c.criado_por_nome || '') + '\n\n' +
    (c.itens || []).map(function (i) { return '• ' + fmt(i.quantidade) + ' ' + i.unidade + ' — ' + i.produto; }).join('\n') +
    (c.observacao ? '\n\nObs.: ' + c.observacao : '');
}
// ---- PDF (carrega o gerador só quando precisa)
var PDFLIB = null;
function carregarScript(src) {
  return new Promise(function (ok, erro) { var t = document.createElement('script'); t.src = src; t.onload = ok; t.onerror = function () { erro(new Error('Não consegui carregar o gerador de PDF (precisa de internet na primeira vez).')); }; document.head.appendChild(t); });
}
function prepararPdf() {
  if (PDFLIB) return PDFLIB;
  PDFLIB = carregarScript('lib/jspdf.umd.min.js?v=1').then(function () { return carregarScript('lib/jspdf.plugin.autotable.min.js?v=1'); })
    .then(function () {
      return fetch('logo-marca.png').then(function (r) { return r.blob(); }).then(function (b) {
        return new Promise(function (ok) { var fr = new FileReader(); fr.onload = function () { ok(fr.result); }; fr.onerror = function () { ok(null); }; fr.readAsDataURL(b); });
      }).catch(function () { return null; });
    })
    .catch(function (e) { PDFLIB = null; throw e; });
  return PDFLIB;
}
function gerarPdfCompra(c) {
  return prepararPdf().then(function (logo) {
    var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), L = 15, W = 210 - 2 * L, y = 15;
    var verde = [30, 107, 58], azul = [22, 35, 74];
    if (logo) doc.addImage(logo, 'PNG', L, y - 2, 16, 16);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor.apply(doc, azul); doc.text('Baú Agrícola', L + 20, y + 5);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(91, 102, 117); doc.text('Solicitação de compra', L + 20, y + 11);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor.apply(doc, verde); doc.text(numCompra(c), L + W, y + 5, { align: 'right' });
    y += 20; doc.setDrawColor(213, 218, 225); doc.line(L, y, L + W, y); y += 7;
    var info = [['Fazenda', nomeFaz(c.fazenda_id)], ['Data', dataBR(c.data) + '/' + String(c.data).slice(0, 4)], ['Solicitante', c.criado_por_nome || '—']];
    doc.setFontSize(10);
    info.forEach(function (par, k) {
      var x = L + k * (W / 3);
      doc.setFont('helvetica', 'normal'); doc.setTextColor(91, 102, 117); doc.text(par[0].toUpperCase(), x, y);
      doc.setFont('helvetica', 'bold'); doc.setTextColor(31, 41, 51); doc.text(doc.splitTextToSize(String(par[1]), W / 3 - 4), x, y + 5.5);
    });
    y += 14;
    doc.autoTable({
      startY: y, margin: { left: L, right: L },
      head: [['Item', 'Quant.', 'Unidade', 'Produto']],
      body: (c.itens || []).map(function (i, k) { return [String(k + 1), fmt(i.quantidade), i.unidade, i.produto]; }),
      styles: { font: 'helvetica', fontSize: 10, cellPadding: 2.6, textColor: [31, 41, 51], lineColor: [227, 231, 236], lineWidth: 0.2 },
      headStyles: { fillColor: azul, textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [243, 245, 247] },
      columnStyles: { 0: { cellWidth: 14, halign: 'center' }, 1: { cellWidth: 22, halign: 'right' }, 2: { cellWidth: 24 } }
    });
    y = doc.lastAutoTable.finalY + 8;
    if (c.observacao) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(31, 41, 51); doc.text('Observações', L, y); y += 5;
      doc.setFont('helvetica', 'normal'); var linhas = doc.splitTextToSize(c.observacao, W); doc.text(linhas, L, y); y += linhas.length * 5 + 4;
    }
    y = Math.max(y + 18, 250);
    if (y > 280) { doc.addPage(); y = 40; }
    doc.setDrawColor(150, 150, 150); doc.line(L, y, L + 75, y); doc.line(L + W - 75, y, L + W, y);
    doc.setFontSize(9); doc.setTextColor(91, 102, 117); doc.setFont('helvetica', 'normal');
    doc.text('Solicitante', L, y + 4.5); doc.text('Aprovado por', L + W - 75, y + 4.5);
    doc.setFontSize(8); doc.text('Gerado pelo app Baú Agrícola em ' + new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }), L, 290);
    var nome = 'Solicitacao_compra_' + String(c.numero).padStart(4, '0') + '_' + curtoFaz(c.fazenda_id).replace(/[^A-Za-z0-9]+/g, '') + '_' + String(c.data).split('-').reverse().join('-') + '.pdf';
    return { doc: doc, nome: nome };
  });
}
function compartilharPdfCompra(c, btn) {
  var txt = btn.innerHTML; btn.disabled = true; btn.textContent = 'Gerando PDF…';
  gerarPdfCompra(c).then(function (g) {
    // 1) dentro do APK: o próprio app abre a lista de envio (WhatsApp etc.)
    if (window.AppBau && window.AppBau.compartilharPdf) {
      window.AppBau.compartilharPdf(g.doc.output('datauristring').split(',')[1], g.nome); return;
    }
    var blob = g.doc.output('blob'), arq = null;
    try { arq = new File([blob], g.nome, { type: 'application/pdf' }); } catch (e) {}
    // 2) iPhone / Android pelo navegador: lista de envio do celular
    if (arq && navigator.canShare && navigator.canShare({ files: [arq] })) {
      return navigator.share({ files: [arq], title: 'Solicitação de compra ' + numCompra(c) }).catch(function (e) { if (e && e.name !== 'AbortError') throw e; });
    }
    // 3) computador: baixa o arquivo
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = g.nome; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    aviso('PDF baixado: ' + g.nome, 5000);
  }).catch(function (e) { aviso(e.message || 'Não consegui gerar o PDF.', 6000); })
    .then(function () { btn.disabled = false; btn.innerHTML = txt; });
}

function telaMaquinas() {
  var fid = admin() ? S.fazSel : S.perfil.fazenda_id;
  var lista = fid != null ? maquinasDaFazenda(fid) : D().maquinas.slice().sort(function (a, b) { return a.patrimonio.localeCompare(b.patrimonio, 'pt-BR', { numeric: true }); });
  var b = (S.buscaMaq || '').toLowerCase();
  if (b) lista = lista.filter(function (m) { return (m.patrimonio + ' ' + m.equipamento).toLowerCase().indexOf(b) >= 0; });
  var chips = admin() ? '<div class="chips">' + [{ id: null, nome: 'Todas' }].concat(fazendasDoApp().map(function (z) { return { id: z.id, nome: curtoFaz(z.id) }; })).map(function (z) {
    return '<button class="chip' + (S.fazSel === z.id ? ' on' : '') + '" data-a="faz" data-id="' + (z.id == null ? '' : z.id) + '">' + esc(z.nome) + '</button>';
  }).join('') + '</div>' : '';
  var adm = '', tiradas = '';
  if (admin()) {
    carregarFrota();
    var semFaz = D().maquinas.filter(function (m) { return m.fazenda_atual_id == null; });
    adm = '<button class="btn" data-a="frota-nova">+ Incluir máquina na frota</button>' +
      (semFaz.length ? '<div class="alerta-box"><b>' + semFaz.length + (semFaz.length === 1 ? ' máquina está sem fazenda' : ' máquinas estão sem fazenda') + '</b> e por isso não aparecem nas leituras. Toque para escolher a fazenda:' +
        '<div class="chips" style="margin-top:8px">' + semFaz.map(function (m) { return '<button class="chip" data-a="frota-editar" data-id="' + m.id + '">' + esc(m.patrimonio) + '</button>'; }).join('') + '</div></div>' : '');
    var inat = (FROTA.lista || []).filter(function (f) { return !f.ativo; });
    if (inat.length) tiradas = '<h2 style="font-size:15px;margin:6px 0 0">Máquinas desligadas (' + inat.length + ')</h2><section class="cartao">' + inat.map(function (f) {
      return '<button class="linha" data-a="frota-editar" data-id="' + f.id + '"><span class="meio"><span class="t1" style="color:#5B6675">' + esc(f.patrimonio) + ' · ' + esc(nomeMaq(f)) + '</span>' +
        '<span class="t2">Desligada' + (f.fazenda_atual_id ? ' · ' + esc(curtoFaz(f.fazenda_atual_id)) : '') + ' · toque para religar</span></span>' + ICON.seta + '</button>';
    }).join('') + '</section>';
  }
  return barra('Máquinas', fid != null ? nomeFaz(fid) : 'todas as fazendas') + '<main>' + avisoSemDados() + adm + chips +
    '<input class="inp" data-in="busca-maq" placeholder="Procurar (ex.: TR-12, Hilux)" value="' + esc(S.buscaMaq || '') + '">' +
    '<p class="peq" style="margin:0">Toque na máquina para ver o histórico.</p>' +
    '<section class="cartao">' + (lista.length ? lista.map(function (m) {
    var a = alertasDe(null).filter(function (x) { return x.frota_id === m.id; })[0];
    return '<button class="linha" data-a="historico" data-id="' + m.id + '"><span class="meio"><span class="t1">' + esc(m.patrimonio) + ' · ' + esc(nomeMaq(m)) + '</span>' +
      '<span class="t2">' + (fid == null ? esc(curtoFaz(m.fazenda_atual_id) || 'sem fazenda') + ' · ' : '') + 'Última: ' + fmt(ultimaConhecida(m)) + ' ' + m.unidade + (m.ultima_data ? ' (' + dataBR(m.ultima_data) + ')' : '') +
      (m.proxima_manutencao != null ? ' · próxima: ' + fmt(m.proxima_manutencao) : '') + '</span></span>' +
      (a ? '<span class="pilula p-' + esc(a.situacao) + '">' + esc(a.situacao) + '</span>' : '') + ICON.seta + '</button>';
  }).join('') : '<div class="vazio">Nenhuma máquina encontrada.</div>') + '</section>' + tiradas + '</main>';
}

/* ---------- relatório técnico (visita na lavoura) ---------- */
var RELS = { lista: null, em: 0, carregando: false, erro: null }, MAX_FOTOS_TALHAO = 6;
var CULTURAS = ['Soja', 'Milho', 'Milho safrinha', 'Algodão', 'Feijão', 'Sorgo', 'Milheto', 'Arroz', 'Trigo', 'Braquiária', 'Pousio'];
function podeRelatorio() { return S.perfil && (S.perfil.papel === 'admin' || S.perfil.papel === 'gerente'); }
function chaveRt(k) { return k + '_' + ((S.sessao && S.sessao.uid) || ''); }
function rasc() { if (S.rt === undefined) S.rt = ler(chaveRt('rt_rascunho')); return S.rt; }
function gravarRasc() { grava(chaveRt('rt_rascunho'), S.rt || null); }
function filaRt() { return ler(chaveRt('rt_fila')) || []; }
function gravarFilaRt(f) { grava(chaveRt('rt_fila'), f); }
function fazendasRelatorio() { return D().fazendas.filter(function (z) { return !/^(geral|administra)/i.test(z.nome); }).sort(function (a, b) { return (b.usa_app ? 1 : 0) - (a.usa_app ? 1 : 0) || a.id - b.id; }); }
function numRt(r) { return r.numero ? 'Nº ' + String(r.numero).padStart(4, '0') : 'Nº —'; }
function dataLonga(iso) { return iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : ''; }
function novoRelatorio() {
  S.rt = { id: uuid(), fazenda_id: admin() ? (S.fazSel || null) : S.perfil.fazenda_id, data: hojeISO(), talhoes: [], obs: '', salvo: false };
  gravarRasc();
}
function talhaoVazio(t) { return !String(t.talhao || '').trim() && !String(t.obs || '').trim() && !String(t.cultura || '').trim() && !(t.fotos || []).length; }
function carregarRelatorios(forcar) {
  if (RELS.carregando || (!forcar && RELS.em && Date.now() - RELS.em < 30000)) return;
  RELS.carregando = true; RELS.erro = null;
  api('GET', '/rest/v1/relatorios_tecnicos?select=*&order=data.desc,numero.desc&limit=200')
    .then(function (r) { RELS.lista = r; RELS.em = Date.now(); grava(chaveRt('rt_lista'), r); })
    .catch(function (e) { RELS.erro = e.semInternet ? 'Sem internet: mostrando o que ficou guardado.' : e.message; if (!RELS.lista) RELS.lista = ler(chaveRt('rt_lista')) || []; })
    .then(function () { RELS.carregando = false; if (/^relatorio/.test(tela())) render(); });
}
// fotos guardadas no celular (rascunho ou relatório esperando internet) ganham um endereço local para aparecer na tela
var CARREGANDO_LOCAL = {};
function mostrarFotosLocais(lista) {
  var faltam = lista.filter(function (c) { return /^local\//.test(c) && !FOTOURL[c] && !CARREGANDO_LOCAL[c]; });
  if (!faltam.length) return;
  faltam.forEach(function (c) { CARREGANDO_LOCAL[c] = 1; });
  Promise.all(faltam.map(function (c) {
    return lerFotoDoCelular(c).then(function (b) { if (b) FOTOURL[c] = { url: URL.createObjectURL(b), em: Date.now() + 1e12 }; }).catch(function () {});
  })).then(function () { if (/^relatorio/.test(tela())) render(); });
}
function urlFotoRt(c) { return FOTOURL[c] ? FOTOURL[c].url : null; }
function miniaturas(fotos, tirar) {
  if (!fotos || !fotos.length) return '';
  var remotas = fotos.filter(function (c) { return !/^local\//.test(c); });
  mostrarFotosLocais(fotos);
  if (remotas.length) assinarFotos(remotas).then(function (ok) { if (ok && /^relatorio/.test(tela())) render(); }).catch(function () {});
  var lista = esc(JSON.stringify(fotos));
  return '<div class="fotos">' + fotos.map(function (c, k) {
    var u = urlFotoRt(c);
    return '<div class="foto"><button class="foto" style="width:100%;height:100%" data-a="ver-foto" data-k="' + k + '" data-lista="' + lista + '">' +
      (u ? '<img src="' + u + '" alt="Foto ' + (k + 1) + '">' : '<span class="foto-ja">📷</span>') + '</button>' +
      (tirar ? '<button class="foto-tirar" data-a="rt-foto-tirar" data-k="' + k + '" aria-label="Tirar foto">×</button>' : '') + '</div>';
  }).join('') + '</div>';
}
function telaRelatorios() {
  carregarRelatorios();
  var R = rasc(), fila = filaRt(), idsFila = fila.map(function (r) { return r.id; });
  var lista = (RELS.lista || []).filter(function (r) { return idsFila.indexOf(r.id) < 0; });
  var linha = function (r, pend) {
    var nomes = (r.talhoes || []).map(function (t) { return t.talhao; }).join(', ');
    return '<button class="linha" data-a="rt-ver" data-id="' + r.id + '"><span class="meio">' +
      '<span class="t1">' + (pend ? 'Relatório' : numRt(r)) + ' · ' + esc(curtoFaz(r.fazenda_id)) + '</span>' +
      '<span class="t2">' + dataLonga(r.data) + ' · ' + esc(r.criado_por_nome || S.perfil.nome) + ' · ' + (r.talhoes || []).length + ((r.talhoes || []).length === 1 ? ' talhão' : ' talhões') + '</span>' +
      '<span class="t2">' + esc(nomes) + '</span>' + (pend ? '<span class="t2" style="color:#A6450B;font-weight:600">' + (r.erro ? 'Não enviado: ' + esc(r.erro) : 'Guardado no celular · envia quando tiver internet') + '</span>' : '') +
      '</span>' + ICON.seta + '</button>';
  };
  return barra('Relatórios técnicos', admin() ? 'todas as fazendas' : nomeFaz(S.perfil.fazenda_id)) + '<main>' +
    (R ? '<div class="dica" style="display:flex;flex-direction:column;gap:8px"><span><b>Relatório em andamento</b> · ' + esc(R.fazenda_id ? curtoFaz(R.fazenda_id) : 'sem fazenda') + ' · ' + dataLonga(R.data) + ' · ' +
        R.talhoes.length + (R.talhoes.length === 1 ? ' talhão' : ' talhões') + '</span><button class="btn" data-a="aba" data-t="relatorio">Continuar relatório</button></div>'
      : '<button class="btn" data-a="rt-novo">+ Novo relatório técnico</button>') +
    (RELS.erro ? '<div class="alerta-box">' + esc(RELS.erro) + '</div>' : '') +
    '<section class="cartao">' + (fila.length || lista.length ? fila.map(function (r) { return linha(r, true); }).join('') + lista.map(function (r) { return linha(r, false); }).join('')
      : '<div class="vazio">' + (RELS.carregando ? 'Carregando…' : 'Nenhum relatório ainda. Toque em “Novo relatório técnico” quando for rodar os talhões.') + '</div>') + '</section></main>';
}
function telaRelatorioEditar() {
  var R = rasc(); if (!R) { novoRelatorio(); R = S.rt; }
  var fazs = admin() ? '<div class="campo"><span class="lbl">Fazenda' + obrig() + '</span><div class="chips">' + fazendasRelatorio().map(function (z) {
    return '<button class="chip' + (R.fazenda_id === z.id ? ' on' : '') + '" data-a="rt-faz" data-id="' + z.id + '">' + esc(curtoFaz(z.id)) + '</button>';
  }).join('') + '</div></div>' : '';
  var tals = R.talhoes.map(function (t, k) {
    var sub = [t.cultura, t.estadio ? 'Estádio ' + t.estadio : ''].filter(Boolean).join(' · ');
    return '<section class="cartao pad" style="gap:6px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="t1">' + esc(t.talhao || 'Talhão sem nome') + '</span>' +
      '<button class="btn-mini" data-a="rt-talhao" data-k="' + k + '">✏️ Editar</button></div>' +
      (sub ? '<span class="t2">' + esc(sub) + '</span>' : '') + (t.obs ? '<span class="t2" style="white-space:pre-wrap">' + esc(t.obs) + '</span>' : '') +
      miniaturas(t.fotos, false) + '</section>';
  }).join('');
  return barra(R.salvo ? 'Editar relatório' : 'Relatório técnico', R.fazenda_id ? nomeFaz(R.fazenda_id) : 'escolha a fazenda') + '<main>' + fazs +
    '<div class="campo"><label class="lbl" for="rt-data">Data' + obrig() + '</label><input class="inp" type="date" id="rt-data" data-in="rt" data-f="data" value="' + esc(R.data) + '"></div>' +
    '<h2 style="font-size:15px;margin:4px 0 0">Talhões visitados (' + R.talhoes.length + ')</h2>' + tals +
    '<button class="add" data-a="rt-talhao" data-k="novo">+ Adicionar talhão</button>' +
    '<div class="campo"><label class="lbl" for="rt-obs">Considerações gerais (opcional)</label><textarea class="inp" id="rt-obs" rows="3" data-in="rt" data-f="obs" placeholder="Resumo da visita, recomendações para a fazenda…">' + esc(R.obs) + '</textarea></div>' +
    '<p class="peq" style="margin:0">O relatório fica guardado no celular enquanto você preenche, mesmo sem internet ou se fechar o app.</p><div id="rt-erro"></div>' +
    '<button class="btn" data-a="rt-finalizar">' + (R.salvo ? 'Salvar alterações' : 'Finalizar relatório') + '</button>' +
    '<button class="btn2" style="color:#A61B1B;border-color:#F1C4C4" data-a="rt-descartar">' + (R.salvo ? 'Desistir da edição' : 'Descartar relatório') + '</button></main>';
}
function telaRelatorioTalhao() {
  var R = rasc(), k = Number(paramHash('k'));
  if (!R || !R.talhoes[k]) { setTimeout(function () { location.replace('#relatorio'); }, 0); return barra('Talhão', '') + '<main></main>'; }
  var T = R.talhoes[k];
  var campo = function (f, rotulo, ph, extra) {
    return '<div class="campo"><label class="lbl" for="rtt-' + f + '">' + rotulo + '</label><input class="inp" id="rtt-' + f + '" data-in="rtt" data-f="' + f + '" value="' + esc(T[f] || '') + '" placeholder="' + esc(ph) + '"' + (extra || '') + '></div>';
  };
  return barra('Talhão', (R.fazenda_id ? curtoFaz(R.fazenda_id) + ' · ' : '') + dataLonga(R.data)) + '<main>' +
    campo('talhao', 'Talhão' + obrig(), 'Ex.: Talhão 5 ou T-12') +
    '<div class="grade2">' + campo('cultura', 'Cultura', 'Ex.: Soja', ' list="sug-culturas"') + campo('estadio', 'Estádio da planta', 'Ex.: V4, R5.1') + '</div>' +
    '<datalist id="sug-culturas">' + CULTURAS.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>' +
    '<div class="campo"><label class="lbl" for="rtt-obs">Observações' + obrig() + '</label><textarea class="inp" id="rtt-obs" rows="6" data-in="rtt" data-f="obs" placeholder="Pragas, doenças, plantas daninhas, falhas de stand, umidade, recomendações…">' + esc(T.obs || '') + '</textarea></div>' +
    '<section class="cartao pad"><div style="display:flex;justify-content:space-between;align-items:baseline"><h2 style="font-size:15px">Fotos do talhão</h2><span class="peq">até ' + MAX_FOTOS_TALHAO + '</span></div>' +
    miniaturas(T.fotos, true) +
    ((T.fotos || []).length < MAX_FOTOS_TALHAO ? '<label class="add" style="display:flex;align-items:center;justify-content:center;gap:8px">📷 ' + (S.rtPreparando ? 'Preparando foto…' : 'Adicionar fotos (câmera ou galeria)') +
      '<input type="file" accept="image/*" multiple data-in="rt-fotos" style="display:none"></label>' : '') + '</section>' +
    '<p class="peq" style="margin:0"><span class="obrig">*</span> obrigatório</p><div id="rtt-erro"></div>' +
    '<button class="btn" data-a="rt-talhao-ok">Pronto</button>' +
    '<button class="btn2" style="color:#A61B1B;border-color:#F1C4C4" data-a="rt-talhao-tirar" data-k="' + k + '">Tirar este talhão</button></main>';
}
function relatorioPorId(id) {
  return filaRt().filter(function (r) { return r.id === id; })[0] || (RELS.lista || []).filter(function (r) { return r.id === id; })[0];
}
function telaRelatorioVer() {
  var id = paramHash('id'), r = relatorioPorId(id), pend = filaRt().some(function (x) { return x.id === id; });
  if (!r) { carregarRelatorios(true); return barra('Relatório técnico', '') + '<main><div class="vazio">' + (RELS.carregando ? 'Carregando…' : 'Relatório não encontrado.') + '</div></main>'; }
  var podeEditar = admin() || r.criado_por === (S.sessao && S.sessao.uid) || pend;
  return barra('Relatório ' + (pend ? '' : numRt(r)), curtoFaz(r.fazenda_id)) + '<main>' +
    (paramHash('nova') ? '<div class="dica"><b>Relatório salvo ✓</b> Agora é só gerar o PDF e mandar pelo WhatsApp.</div>' : '') +
    (pend ? '<div class="alerta-box">' + (r.erro ? 'Ainda não foi para o servidor: ' + esc(r.erro) : 'Guardado no celular. Vai para o servidor sozinho quando tiver internet. O PDF já pode ser gerado.') + '</div>' : '') +
    '<section class="cartao pad"><span class="t1">' + esc(nomeFaz(r.fazenda_id)) + '</span><span class="t2">' + dataLonga(r.data) + ' · por ' + esc(r.criado_por_nome || S.perfil.nome) + ' · ' +
      r.talhoes.length + (r.talhoes.length === 1 ? ' talhão' : ' talhões') + '</span></section>' +
    r.talhoes.map(function (t) {
      var sub = [t.cultura, t.estadio ? 'Estádio ' + t.estadio : ''].filter(Boolean).join(' · ');
      return '<section class="cartao pad" style="gap:6px"><span class="t1">' + esc(t.talhao) + '</span>' + (sub ? '<span class="t2">' + esc(sub) + '</span>' : '') +
        '<span style="font-size:14px;white-space:pre-wrap;line-height:1.45">' + esc(t.obs || '') + '</span>' + miniaturas(t.fotos, false) + '</section>';
    }).join('') +
    (r.observacao || r.obs ? '<section class="cartao pad"><span class="t1">Considerações gerais</span><span style="font-size:14px;white-space:pre-wrap;line-height:1.45">' + esc(r.observacao || r.obs) + '</span></section>' : '') +
    '<button class="btn" data-a="rt-pdf" data-id="' + r.id + '">' + ICON.zap.replace('width="15" height="15"', 'width="18" height="18"') + ' Gerar PDF e enviar (WhatsApp)</button>' +
    (podeEditar ? '<button class="btn2" data-a="rt-editar" data-id="' + r.id + '">✏️ Editar relatório</button>' : '') + '</main>';
}
function finalizarRelatorio() {
  var R = rasc(), erros = [];
  R.talhoes = R.talhoes.filter(function (t) { return !talhaoVazio(t); });
  if (!R.fazenda_id) erros.push('Escolha a fazenda.');
  if (!R.data) erros.push('Informe a data.');
  if (!R.talhoes.length) erros.push('Adicione pelo menos um talhão.');
  R.talhoes.forEach(function (t, k) {
    if (!String(t.talhao || '').trim()) erros.push('Talhão ' + (k + 1) + ': escreva o nome do talhão.');
    if (!String(t.obs || '').trim()) erros.push((t.talhao || 'Talhão ' + (k + 1)) + ': escreva as observações.');
  });
  gravarRasc();
  if (erros.length) { render(); var box = document.getElementById('rt-erro'); if (box) { box.innerHTML = '<div class="erro-box">' + erros.map(esc).join('<br>') + '</div>'; box.scrollIntoView({ behavior: 'smooth', block: 'center' }); } return; }
  var r = JSON.parse(JSON.stringify(R));
  r.criado_por_nome = r.criado_por_nome || S.perfil.nome; r.observacao = String(r.obs || '').trim() || null;
  var fila = filaRt().filter(function (x) { return x.id !== r.id; }); fila.push(r); gravarFilaRt(fila);
  if (RELS.lista) RELS.lista = RELS.lista.filter(function (x) { return x.id !== r.id; });
  S.rt = null; gravarRasc();
  location.replace('#relatorio-ver?id=' + r.id + '&nova=1');
  enviarRelatorios().then(function (n) { if (n) carregarRelatorios(true); }).catch(function () {});
}
// manda para o servidor os relatórios finalizados (fotos primeiro); sem internet, ficam guardados
var enviandoRt = false;
function enviarRelatorios() {
  var fila = filaRt();
  if (enviandoRt || !fila.length || !S.sessao) return Promise.resolve(0);
  enviandoRt = true; var n = 0;
  return fila.reduce(function (p, r0) {
    return p.then(function () {
      var r = JSON.parse(JSON.stringify(r0)), locais = [];
      r.talhoes.forEach(function (t) {
        t.fotos = (t.fotos || []).map(function (c) {
          if (!/^local\//.test(c)) return c;
          var fim = r.fazenda_id + '/rt-' + r.id + '/' + c.split('/').pop(); locais.push([c, fim]); return fim;
        });
      });
      return locais.reduce(function (q, par) {
        return q.then(function () { return lerFotoDoCelular(par[0]).then(function (b) { if (b) return enviarFoto(par[1], b); }); });
      }, Promise.resolve()).then(function () {
        var corpo = { fazenda_id: r.fazenda_id, data: r.data, observacao: r.observacao || null,
          talhoes: r.talhoes.map(function (t) { return { talhao: String(t.talhao).trim(), cultura: String(t.cultura || '').trim(), estadio: String(t.estadio || '').trim(), obs: String(t.obs || '').trim(), fotos: t.fotos }; }) };
        if (r.salvo) return api('PATCH', '/rest/v1/relatorios_tecnicos?id=eq.' + r.id, corpo, 'return=minimal');
        corpo.id = r.id;
        return api('POST', '/rest/v1/relatorios_tecnicos', corpo, 'resolution=ignore-duplicates,return=minimal');
      }).then(function () {
        n++; gravarFilaRt(filaRt().filter(function (x) { return x.id !== r.id; }));
        locais.forEach(function (par) { if (FOTOURL[par[0]]) FOTOURL[par[1]] = FOTOURL[par[0]]; apagarFotoDoCelular(par[0]); });
      }).catch(function (e) {
        if (e.semInternet) throw e;
        gravarFilaRt(filaRt().map(function (x) { if (x.id === r.id) x.erro = e.message; return x; }));
      });
    });
  }, Promise.resolve())
    .then(function () { enviandoRt = false; return n; }, function (e) { enviandoRt = false; if (n) return n; throw e; });
}
// ---- PDF do relatório
function fotoParaPdf(c) {
  var pegar = /^local\//.test(c) ? lerFotoDoCelular(c)
    : assinarFotos([c]).then(function () { if (!FOTOURL[c]) throw new Error('sem foto'); return fetch(FOTOURL[c].url).then(function (r) { if (!r.ok) throw new Error('sem foto'); return r.blob(); }); });
  return pegar.then(function (b) {
    if (!b) return null;
    return (window.createImageBitmap ? createImageBitmap(b) : new Promise(function (ok, erro) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = erro; i.src = URL.createObjectURL(b); }))
      .then(function (img) {
        var w = img.width || img.naturalWidth, h = img.height || img.naturalHeight, f = Math.min(1, 1100 / Math.max(w, h)), cv = document.createElement('canvas');
        cv.width = Math.round(w * f); cv.height = Math.round(h * f); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        return { data: cv.toDataURL('image/jpeg', 0.72), w: cv.width, h: cv.height };
      });
  }).catch(function () { return null; });
}
function gerarPdfRelatorio(r) {
  var todas = []; r.talhoes.forEach(function (t) { todas = todas.concat(t.fotos || []); });
  return prepararPdf().then(function (logo) {
    return todas.reduce(function (p, c) { return p.then(function (m) { return fotoParaPdf(c).then(function (x) { m[c] = x; return m; }); }); }, Promise.resolve({}))
      .then(function (IMG) {
        var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), L = 15, W = 180, FIM = 278, y = 15;
        var verde = [30, 107, 58], azul = [22, 35, 74], cinza = [91, 102, 117], texto = [31, 41, 51];
        var cabecalho = function () {
          if (logo) doc.addImage(logo, 'PNG', L, y - 2, 16, 16);
          doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor.apply(doc, azul); doc.text('Baú Agrícola', L + 20, y + 5);
          doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor.apply(doc, cinza); doc.text('Relatório técnico de campo', L + 20, y + 11);
          if (r.numero) { doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor.apply(doc, verde); doc.text(numRt(r), L + W, y + 5, { align: 'right' }); }
          y += 20; doc.setDrawColor(213, 218, 225); doc.line(L, y, L + W, y); y += 7;
        };
        var cabe = function (alt) { if (y + alt > FIM) { doc.addPage(); y = 18; } };
        cabecalho();
        var info = [['Fazenda', nomeFaz(r.fazenda_id)], ['Data da visita', dataLonga(r.data)], ['Responsável', r.criado_por_nome || S.perfil.nome], ['Talhões', String(r.talhoes.length)]];
        var larg = [62, 36, 52, 30], x = L;
        info.forEach(function (par, k) {
          doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor.apply(doc, cinza); doc.text(par[0].toUpperCase(), x, y);
          doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor.apply(doc, texto); doc.text(doc.splitTextToSize(String(par[1]), larg[k] - 3), x, y + 5.5);
          x += larg[k];
        });
        y += 15;
        r.talhoes.forEach(function (t, k) {
          var obs = doc.splitTextToSize(String(t.obs || ''), W - 8);
          cabe(22 + Math.min(obs.length, 6) * 5);
          doc.setFillColor(238, 244, 240); doc.roundedRect(L, y, W, 10, 2, 2, 'F');
          doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor.apply(doc, verde); doc.text((k + 1) + '. ' + String(t.talhao), L + 4, y + 6.7);
          var sub = [t.cultura ? 'Cultura: ' + t.cultura : '', t.estadio ? 'Estádio: ' + t.estadio : ''].filter(Boolean).join('   ·   ');
          if (sub) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor.apply(doc, texto); doc.text(sub, L + W - 4, y + 6.7, { align: 'right' }); }
          y += 16;
          doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor.apply(doc, cinza); doc.text('OBSERVAÇÕES', L + 4, y); y += 5;
          doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor.apply(doc, texto);
          obs.forEach(function (lin) { cabe(6); doc.text(lin, L + 4, y); y += 5; });
          y += 3;
          var fotos = (t.fotos || []).map(function (c) { return IMG[c]; }).filter(Boolean), CW = (W - 6) / 2, MAXH = 68;
          for (var i = 0; i < fotos.length; i += 2) {
            var par = fotos.slice(i, i + 2), dims = par.map(function (f) { var w = CW, h = w * f.h / f.w; if (h > MAXH) { h = MAXH; w = h * f.w / f.h; } return [w, h]; });
            var alt = Math.max.apply(null, dims.map(function (d) { return d[1]; }));
            cabe(alt + 4);
            par.forEach(function (f, j) { var x0 = L + j * (CW + 6) + (CW - dims[j][0]) / 2; doc.addImage(f.data, 'JPEG', x0, y, dims[j][0], dims[j][1]); });
            y += alt + 5;
          }
          y += 5;
        });
        if (r.observacao || r.obs) {
          var ger = doc.splitTextToSize(String(r.observacao || r.obs), W - 8);
          cabe(16); doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor.apply(doc, azul); doc.text('Considerações gerais', L, y); y += 6;
          doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor.apply(doc, texto);
          ger.forEach(function (lin) { cabe(6); doc.text(lin, L, y); y += 5; });
          y += 4;
        }
        cabe(30); y = Math.max(y + 16, Math.min(FIM - 8, y + 16));
        doc.setDrawColor(150, 150, 150); doc.line(L, y, L + 80, y);
        doc.setFontSize(9); doc.setTextColor.apply(doc, cinza); doc.text((r.criado_por_nome || S.perfil.nome) + ' · Responsável pela visita', L, y + 4.5);
        var total = doc.getNumberOfPages(), quando = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
        for (var pg = 1; pg <= total; pg++) {
          doc.setPage(pg); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, cinza);
          doc.text('Relatório técnico · ' + curtoFaz(r.fazenda_id) + ' · ' + dataLonga(r.data) + ' · gerado pelo app Baú Agrícola em ' + quando, L, 290);
          doc.text('Página ' + pg + ' de ' + total, L + W, 290, { align: 'right' });
        }
        var nome = 'Relatorio_tecnico_' + (r.numero ? String(r.numero).padStart(4, '0') + '_' : '') + curtoFaz(r.fazenda_id).replace(/[^A-Za-z0-9]+/g, '') + '_' + dataLonga(r.data).replace(/\//g, '-') + '.pdf';
        return { doc: doc, nome: nome, faltou: todas.length - Object.keys(IMG).filter(function (c) { return IMG[c]; }).length };
      });
  });
}
function compartilharPdfGerado(g, titulo) {
  if (window.AppBau && window.AppBau.compartilharPdf) { window.AppBau.compartilharPdf(g.doc.output('datauristring').split(',')[1], g.nome); return Promise.resolve(); }
  var blob = g.doc.output('blob'), arq = null;
  try { arq = new File([blob], g.nome, { type: 'application/pdf' }); } catch (e) {}
  if (arq && navigator.canShare && navigator.canShare({ files: [arq] })) {
    return navigator.share({ files: [arq], title: titulo }).catch(function (e) { if (e && e.name !== 'AbortError') throw e; });
  }
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = g.nome; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  aviso('PDF baixado: ' + g.nome, 5000); return Promise.resolve();
}
function pdfRelatorio(r, btn) {
  var txt = btn.innerHTML; btn.disabled = true; btn.textContent = 'Montando o PDF com as fotos…';
  gerarPdfRelatorio(r).then(function (g) {
    if (g.faltou) aviso(g.faltou + ' foto(s) não entraram no PDF (sem internet para baixar).', 6000);
    return compartilharPdfGerado(g, 'Relatório técnico ' + curtoFaz(r.fazenda_id) + ' ' + dataLonga(r.data));
  }).catch(function (e) { aviso(e.message || 'Não consegui gerar o PDF.', 6000); })
    .then(function () { btn.disabled = false; btn.innerHTML = txt; });
}

/* ---------- cadastro da frota (só administrador) ---------- */
var FROTA = { lista: null, em: 0, carregando: false, erro: null };
function carregarFrota(forcar) {
  if (!admin() || FROTA.carregando || (!forcar && FROTA.em && Date.now() - FROTA.em < 30000)) return;
  FROTA.carregando = true; FROTA.erro = null;
  Promise.all([api('GET', '/rest/v1/frota?select=*&order=patrimonio'), api('GET', '/rest/v1/maquinas?select=id,fazenda_atual_id,fora_do_lancamento&ativo=eq.false')])
    .then(function (r) {
      var info = {}; r[1].forEach(function (m) { info[m.id] = m; });
      r[0].forEach(function (f) { if (info[f.id]) { f.fazenda_atual_id = info[f.id].fazenda_atual_id; f.fora_do_lancamento = info[f.id].fora_do_lancamento; } });
      FROTA.lista = r[0]; FROTA.em = Date.now();
    })
    .catch(function (e) { FROTA.erro = e.semInternet ? 'Sem internet agora.' : e.message; })
    .then(function () { FROTA.carregando = false; if (['maquinas', 'frota-editar'].indexOf(tela()) >= 0) render(); });
}
function cadastroMaq(id) { return (FROTA.lista || []).filter(function (f) { return f.id === id; })[0]; }
function semAcento(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(); }
function categoriasFrota() {
  var cats = {};
  (FROTA.lista || []).concat(D().maquinas).forEach(function (m) {
    if (!m.categoria) return;
    var k = semAcento(m.categoria);
    if (!cats[k] || m.categoria !== k) cats[k] = m.categoria;   // prefere o nome com acento
  });
  return Object.keys(cats).sort().map(function (k) { return cats[k]; });
}
function nomeSemPat(e, pat) {
  e = String(e || ''); var p = semAcento(pat).replace(/[-\s]/g, '');
  var r = e.replace(/\s*\(([^()]*)\)?\s*$/, function (tudo, dentro) { return p && semAcento(dentro).replace(/[-\s]/g, '').indexOf(p) >= 0 ? '' : tudo; });
  if (r === e) r = e.replace(/\s+([A-Za-z]{1,4}-?\d+)\)\s*$/, function (tudo, x) { return semAcento(x).replace('-', '') === p ? '' : tudo; });
  return r.trim();
}
function abrirEdicaoMaq(id) {
  var m = id ? maquina(id) : null, c = id ? cadastroMaq(id) : null, base = c || m || {};
  S.fe = { id: id || null, patrimonio: base.patrimonio || '', nome: nomeSemPat(base.equipamento, base.patrimonio), categoria: base.categoria || '', outraCat: '',
    marca: (c && c.marca) || '', modelo: (c && c.modelo) || '', ano: (c && c.ano) || '', placa: (c && c.placa) || '', chassi: (c && c.chassi) || '', numero_serie: (c && c.numero_serie) || '',
    fazenda_id: m ? m.fazenda_atual_id : (c ? (c.fazenda_atual_id || null) : (S.fazSel || null)), nas_leituras: !(m || c || {}).fora_do_lancamento,
    ativo: c ? c.ativo !== false : true, salvando: false };
}
function telaFrotaEditar() {
  var id = paramHash('id') ? Number(paramHash('id')) : null;
  if (!S.fe || S.fe.id !== id) {
    if (id && !cadastroMaq(id)) {
      carregarFrota(true);
      return barra('Máquina', '') + '<main><div class="vazio">' + (FROTA.erro ? esc(FROTA.erro) : 'Carregando…') + '</div></main>';
    }
    abrirEdicaoMaq(id);
  }
  var F = S.fe, cats = categoriasFrota(), outra = F.categoria === '__outra';
  if (F.categoria && !outra && cats.indexOf(F.categoria) < 0) cats.push(F.categoria);
  var fazs = D().fazendas.slice().sort(function (a, b) { return (b.usa_app ? 1 : 0) - (a.usa_app ? 1 : 0) || a.id - b.id; });
  var campo = function (f, rotulo, ph, extra) {
    return '<div class="campo"><label class="lbl" for="fe-' + f + '">' + rotulo + '</label><input class="inp" id="fe-' + f + '" data-in="fe" data-f="' + f + '" value="' + esc(F[f]) + '" placeholder="' + esc(ph) + '"' + (extra || '') + '></div>';
  };
  return barra(F.id ? 'Cadastro da máquina' : 'Incluir máquina', F.id ? F.patrimonio : 'nova na frota') + '<main>' +
    (!F.ativo ? '<div class="alerta-box"><b>Esta máquina está desligada.</b> Todos os dados dela continuam guardados. Para voltar a usar, confira a fazenda e toque em “Religar máquina”.</div>' : '') +
    '<div class="grade2">' + campo('patrimonio', 'Patrimônio' + obrig(), 'Ex.: TR-22', ' autocapitalize="characters"') +
    '<div class="campo"><label class="lbl" for="fe-categoria">Categoria' + obrig() + '</label><select class="inp" id="fe-categoria" data-in="fe" data-f="categoria">' +
    '<option value="">Escolha…</option>' + cats.map(function (c) { return '<option' + (F.categoria === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') +
    '<option value="__outra"' + (outra ? ' selected' : '') + '>Outra…</option></select></div></div>' +
    (outra ? campo('outraCat', 'Nome da nova categoria' + obrig(), 'Ex.: PLANTADEIRA', ' autocapitalize="characters"') : '') +
    campo('nome', 'Nome da máquina' + obrig(), 'Ex.: JD 6125J ou Hilux Graúna') +
    '<div class="campo"><span class="lbl">Fazenda onde está' + obrig() + '</span><div class="chips">' + fazs.map(function (z) {
      return '<button class="chip' + (F.fazenda_id === z.id ? ' on' : '') + '" data-a="fe-faz" data-id="' + z.id + '">' + esc(curtoFaz(z.id)) + '</button>';
    }).join('') + '</div></div>' +
    '<button class="cobr' + (F.nas_leituras ? ' on' : '') + '" style="width:100%;justify-content:space-between" data-a="fe-leit"><span style="text-align:left"><b>O gerente lança nas leituras semanais</b><br>' +
    '<small style="color:#5B6675;font-weight:400">Desligue para os tratores acompanhados por outro app. Você sempre vê todas nas suas leituras.</small></span><span class="chave-liga"><span></span></span></button>' +
    '<div class="grade2">' + campo('marca', 'Marca', 'Ex.: John Deere') + campo('modelo', 'Modelo', 'Ex.: 6125J') + '</div>' +
    '<div class="grade2">' + campo('ano', 'Ano', 'Ex.: 2021', ' inputmode="numeric"') + campo('placa', 'Placa', 'Só veículos', ' autocapitalize="characters"') + '</div>' +
    '<div class="grade2">' + campo('chassi', 'Chassi', 'Ex.: 1BM6125J…', ' autocapitalize="characters"') + campo('numero_serie', 'Nº de série', 'Ex.: 1984163', ' autocapitalize="characters"') + '</div>' +
    '<p class="peq" style="margin:0">Veículo, caminhão e moto usam km; as outras categorias usam horímetro (h). <span class="obrig">*</span> obrigatório</p><div id="fe-erro"></div>' +
    '<button class="btn" data-a="salvar-maq"' + (F.salvando ? ' disabled' : '') + '>' + (F.salvando ? 'Salvando…' : (!F.ativo ? 'Religar máquina' : (F.id ? 'Salvar alterações' : 'Incluir na frota'))) + '</button>' +
    (F.id && F.ativo ? '<button class="btn2" style="color:#A61B1B;border-color:#F1C4C4" data-a="tirar-maq">Desligar máquina</button>' : '') + '</main>';
}
function salvarMaq(ativo) {
  var F = S.fe, erros = [], cat = F.categoria === '__outra' ? String(F.outraCat || '').trim() : F.categoria;
  if (!String(F.patrimonio).trim()) erros.push('Informe o patrimônio.');
  if (!cat) erros.push('Escolha a categoria.');
  if (!String(F.nome).trim()) erros.push('Informe o nome da máquina.');
  if (ativo && !F.fazenda_id) erros.push('Escolha a fazenda onde a máquina está.');
  var box = document.getElementById('fe-erro');
  if (erros.length) { if (box) { box.innerHTML = '<div class="erro-box">' + erros.map(esc).join('<br>') + '</div>'; box.scrollIntoView({ behavior: 'smooth', block: 'center' }); } return; }
  var novo = !F.id, devolveu = F.id && !F.ativo && ativo;
  F.salvando = true; render();
  api('POST', '/rest/v1/rpc/salvar_maquina', { dados: { id: F.id, patrimonio: F.patrimonio, nome: F.nome, categoria: cat, fazenda_id: F.fazenda_id,
    nas_leituras: F.nas_leituras, ativo: ativo, marca: F.marca, modelo: F.modelo, ano: F.ano, placa: F.placa, chassi: F.chassi, numero_serie: F.numero_serie } })
    .then(function (r) {
      S.fe = null; FROTA.em = 0; HIST = {};
      return carregar().then(function () {
        carregarFrota(true);
        aviso(r.patrimonio + (novo ? ' incluída na frota ✓' : (!ativo ? ' desligada' : (devolveu ? ' religada ✓' : ' salva ✓'))), 4000);
        if (ativo && !novo) history.back(); else location.replace('#maquinas');
      });
    })
    .catch(function (e) {
      F.salvando = false; render();
      var b = document.getElementById('fe-erro');
      if (b) b.innerHTML = '<div class="erro-box">' + (e.semInternet ? 'Sem internet agora. Tente de novo quando tiver sinal.' : 'Não deu certo: ' + esc(e.message)) + '</div>';
    });
}

/* ---------- histórico da máquina ---------- */
var HIST = {};   // frota_id -> {linhas, em, carregando, erro}
function carregarHistorico(id, forcar) {
  var h = HIST[id] || (HIST[id] = { linhas: ler('hist_' + id), em: null });
  if (h.carregando || (!forcar && h.em && Date.now() - h.em < 60000)) return;
  h.carregando = true; h.erro = null;
  api('GET', '/rest/v1/historico?select=*&frota_id=eq.' + id + '&order=data.desc,id.desc&limit=400')
    .then(function (r) { h.linhas = r; h.em = Date.now(); grava('hist_' + id, r); })
    .catch(function (e) { h.erro = e.semInternet ? 'Sem internet: mostrando o que ficou guardado no celular.' : e.message; })
    .then(function () { h.carregando = false; if (tela() === 'maquina' && Number(paramHash('id')) === id) render(); });
}
function semOrigem(obs) {
  // tira o "Lançado pelo celular por X — " do começo e devolve quem lançou
  var m = /^Lançado pelo celular por ([^—]+?)(?: — |$)/.exec(obs || '');
  return m ? { quem: m[1].trim(), resto: (obs || '').slice(m[0].length).trim() } : { quem: null, resto: (obs || '').trim() };
}
function telaHistorico() {
  var id = Number(paramHash('id')), m = maquina(id);
  if (!m) return barra('Máquina', '') + '<main><div class="vazio">Máquina não encontrada.</div></main>';
  var h = HIST[id] || {}; if (!h.em && !h.carregando) { carregarHistorico(id); h = HIST[id]; }
  var filtro = S.filtroHist || 'tudo';
  // o que o celular mandou e ainda não foi gravado
  var pend = lancsVivos().filter(function (l) { return l.frota_id === id && (l.status === 'pendente' || l.status === 'fila'); }).map(function (l) {
    return { id: 'p' + l.id, tipo: l.tipo, data: l.data, leitura: l.leitura, unidade: l.unidade, proxima_manutencao: l.proxima_manutencao,
      servicos: l.servicos || [], insumos: l.insumos || [], observacao: l.observacao, pendente: true, quem: l.criado_por_nome, correcao: !!l.corrige_id };
  });
  var todas = pend.concat(h.linhas || []).sort(function (a, b) { return a.data < b.data ? 1 : (a.data > b.data ? -1 : (a.tipo === 'manutencao' ? -1 : 1)); });
  // diferença para a leitura anterior (mesma unidade)
  for (var i = 0; i < todas.length; i++) {
    var x = todas[i]; if (x.leitura == null) continue;
    for (var j = i + 1; j < todas.length; j++) { var y = todas[j]; if (y.leitura != null && y.unidade === x.unidade) { x.dif = Number(x.leitura) - Number(y.leitura); break; } }
  }
  var manuts = todas.filter(function (x) { return x.tipo === 'manutencao'; });
  var lista = todas.filter(function (x) { return filtro === 'tudo' || x.tipo === filtro; });
  var mostrar = S.histMais ? lista.length : 40;
  var ult = ultimaConhecida(m), al = alertasDe(null).filter(function (a) { return a.frota_id === id; });
  var falta = m.proxima_manutencao != null && ult != null ? Number(m.proxima_manutencao) - ult : null;
  var resumo = '<section class="cartao pad">' +
    '<div class="grade2"><div><span class="peq">Última leitura</span><div class="t1">' + fmt(ult) + ' ' + m.unidade + '</div><span class="peq">' + (m.ultima_data ? dataBR(m.ultima_data) + '/' + m.ultima_data.slice(0, 4) : '') + '</span></div>' +
    '<div><span class="peq">Próxima manutenção</span><div class="t1">' + (m.proxima_manutencao != null ? fmt(m.proxima_manutencao) + ' ' + m.unidade : '—') + '</div>' +
    (falta != null ? '<span class="' + (falta < 0 ? 'msg-ruim' : 'peq') + '">' + (falta < 0 ? 'passou ' + fmt(-falta) : 'faltam ' + fmt(falta)) + ' ' + m.unidade + '</span>' : '') + '</div></div>' +
    (al.length ? '<div style="display:flex;flex-direction:column;gap:6px">' + al.map(function (a) {
      return '<div style="display:flex;align-items:center;gap:8px"><span class="pilula p-' + esc(a.situacao) + '">' + esc(a.situacao) + '</span><span class="t2" style="flex:1">' + esc(a.servico) + '</span><span class="prazo' + (a.situacao === 'Vencida' ? ' vencida' : '') + '">' + esc(a.prazo_texto || '') + '</span></div>';
    }).join('') + '</div>' : '') +
    '<span class="peq">' + manuts.length + (manuts.length === 1 ? ' manutenção registrada' : ' manutenções registradas') + (manuts[0] ? ' · última em ' + dataBR(manuts[0].data) + '/' + manuts[0].data.slice(0, 4) : '') + '</span></section>';
  var chips = '<div class="chips">' + [['tudo', 'Tudo'], ['manutencao', 'Manutenções'], ['leitura', 'Leituras']].map(function (c) {
    return '<button class="chip' + (filtro === c[0] ? ' on' : '') + '" data-a="filtro-hist" data-f="' + c[0] + '">' + c[1] + '</button>';
  }).join('') + '</div>';
  var itens = lista.slice(0, mostrar).map(itemHistorico).join('');
  var vazio = h.carregando && !h.linhas ? 'Carregando o histórico…' : (h.linhas || pend.length ? 'Nada aqui.' : 'Ainda sem histórico desta máquina.');
  return barra(m.patrimonio + ' · ' + nomeMaq(m), nomeFaz(m.fazenda_atual_id) || 'sem fazenda') + '<main>' +
    (admin() ? (carregarFrota(), '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn-mini" data-a="frota-editar" data-id="' + id + '">✏️ Editar cadastro e fazenda</button>' +
      '<button class="btn-mini" style="color:#A61B1B;background:#FBEDED" data-a="desligar-direto" data-id="' + id + '">⏸️ Desligar máquina</button></div>') : '') + resumo +
    '<button class="btn" data-a="man-maq" data-id="' + id + '">Lançar manutenção desta máquina</button>' +
    (h.erro ? '<div class="alerta-box">' + esc(h.erro) + '</div>' : '') + chips +
    '<section class="cartao">' + (itens || '<div class="vazio">' + vazio + '</div>') + '</section>' +
    (lista.length > mostrar ? '<button class="btn2" data-a="hist-mais">Mostrar mais ' + (lista.length - mostrar) + '</button>' : '') + '</main>';
}
function itemHistorico(x) {
  var o = semOrigem(x.observacao), quem = x.quem || o.quem;
  var cab = '<span class="t2"><b style="color:#1F2933">' + dataBR(x.data) + '/' + String(x.data).slice(0, 4) + '</b>' +
    (x.leitura != null ? ' · ' + fmt(x.leitura) + ' ' + esc(x.unidade || '') : '') +
    (x.dif != null && x.dif > 0 && x.tipo === 'leitura' ? ' <span style="color:#1E6B3A">(+' + fmt(x.dif) + ')</span>' : '') + '</span>';
  var tags = (x.pendente ? '<span class="st st-' + (x.id.indexOf('p') === 0 && x.correcao ? 'pendente' : 'pendente') + '">' + (x.correcao ? 'Correção · ' : '') + 'aguardando gravação</span>' : '') +
    (quem ? '<span class="st" style="background:#EAF0FB;color:#1F3A73">celular · ' + esc(quem) + '</span>' : '');
  if (x.tipo === 'manutencao') {
    return '<div class="linha" style="align-items:flex-start"><span class="ini" style="background:#E8F3EC;color:#1E6B3A">' + ICON.chave.replace(/width="26" height="26"/, 'width="18" height="18"') + '</span><span class="meio">' + cab +
      '<span style="font-size:15px;font-weight:700">' + (x.servicos && x.servicos.length ? esc(x.servicos.join(', ')) : 'Manutenção') + '</span>' +
      (x.insumos && x.insumos.length ? '<span class="t2">Peças: ' + x.insumos.map(function (i) { return esc(i.descricao) + ' ' + fmt(i.quantidade) + ' ' + esc(i.unidade || ''); }).join('; ') + '</span>' : '') +
      (x.proxima_manutencao != null ? '<span class="t2">Próxima: ' + fmt(x.proxima_manutencao) + ' ' + esc(x.unidade || '') + '</span>' : '') +
      (o.resto ? '<span class="t2">“' + esc(o.resto) + '”</span>' : '') +
      (tags ? '<span style="display:flex;gap:6px;flex-wrap:wrap;margin-top:2px">' + tags + '</span>' : '') + '</span></div>';
  }
  return '<div class="linha" style="align-items:flex-start;padding-top:9px;padding-bottom:9px"><span class="ini" style="background:#F3F5F7;color:#5B6675">' + ICON.relogio.replace(/width="26" height="26"/, 'width="16" height="16"') + '</span><span class="meio">' + cab +
    (o.resto ? '<span class="t2">' + esc(o.resto) + '</span>' : '') +
    (tags ? '<span style="display:flex;gap:6px;flex-wrap:wrap;margin-top:2px">' + tags + '</span>' : '') + '</span></div>';
}

/* ---------- enviados (histórico + correções) ---------- */
var ROTULO = { fila: 'No celular, falta enviar', pendente: 'Enviado · aguardando gravação', importado: 'Gravado ✓', rejeitado: 'Não entrou', substituido: 'Corrigido depois' };
function descLanc(l) {
  var m = maquina(l.frota_id), pat = m ? m.patrimonio : ('máquina ' + l.frota_id), un = l.unidade || '';
  if (l.tipo === 'leitura') return 'leitura da ' + esc(pat) + ': <b>' + fmt(l.leitura) + ' ' + un + '</b>';
  var serv = (l.servicos || []).join(', ');
  return 'manutenção da ' + esc(pat) + (serv ? ' (' + esc(serv) + ')' : '') + (l.leitura != null ? ' com ' + fmt(l.leitura) + ' ' + un : '');
}
function itemLanc(l) {
  var orig = l.corrige_id ? lancsVivos().filter(function (x) { return x.id === l.corrige_id; })[0] : null;
  var jaCorrigido = lancsVivos().some(function (x) { return x.corrige_id === l.id && x.status !== 'rejeitado'; });
  var pode = (l.status === 'pendente' || l.status === 'importado') && !jaCorrigido && (admin() || l.criado_por === (S.sessao && S.sessao.uid));
  var nome = l.criado_por_nome || '—';
  return '<div class="linha" style="align-items:flex-start"><span class="ini">' + esc(nome.charAt(0).toUpperCase()) + '</span>' +
    '<span class="meio">' + (l.corrige_id ? '<span class="tag-cor">CORREÇÃO</span>' : '') +
    '<span style="font-size:14px"><b>' + esc(nome) + '</b> ' + (l.corrige_id ? 'corrigiu a ' : 'lançou ') + descLanc(l) + '</span>' +
    (orig ? '<span class="t2">Antes era: ' + descLanc(orig) + '</span>' : '') +
    (l.observacao ? '<span class="t2">“' + esc(l.observacao) + '”</span>' : '') +
    (l.insumos && l.insumos.length ? '<span class="t2">Peças: ' + l.insumos.map(function (i) { return esc(i.descricao) + ' ' + fmt(i.quantidade) + ' ' + esc(i.unidade || ''); }).join('; ') + '</span>' : '') +
    '<span class="t2">' + quando(l.criado_em) + ' · ' + esc(curtoFaz(l.fazenda_id)) + ' · data ' + dataBR(l.data) + '</span>' +
    '<span style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px"><span class="st st-' + l.status + '">' + (ROTULO[l.status] || l.status) + '</span>' +
    (pode ? '<button class="btn-mini" data-a="corrigir" data-id="' + l.id + '">Corrigir</button>' : '') +
    (l.status === 'rejeitado' && !admin() ? '<button class="btn-mini" data-a="de-novo" data-id="' + l.id + '">Lançar de novo</button>' : '') + '</span>' +
    (l.status === 'rejeitado' && l.motivo ? '<span class="msg-ruim">Motivo: ' + esc(l.motivo) + '</span>' : '') +
    (l.erroFila ? '<span class="msg-ruim">Erro: ' + esc(l.erroFila) + '</span>' : '') +
    '</span></div>';
}
function telaEnviados() {
  var lista = lancsVivos();
  if (S.filtroMaq) lista = lista.filter(function (l) { return l.frota_id === S.filtroMaq; });
  var m = S.filtroMaq ? maquina(S.filtroMaq) : null;
  return barra(admin() ? 'Lançamentos dos gerentes' : 'Meus lançamentos', m ? m.patrimonio + ' · ' + nomeMaq(m) : 'últimos enviados') + '<main>' +
    (m ? '<button class="btn-mini" data-a="limpa-filtro">Mostrar todas as máquinas</button>' : '') +
    (S.fila.length ? '<div class="alerta-box">' + S.fila.length + ' lançamento(s) guardado(s) no celular. Vão sozinhos quando tiver internet. <button class="btn-mini" data-a="atualizar">Tentar agora</button></div>' : '') +
    '<section class="cartao">' + (lista.length ? lista.map(itemLanc).join('') : '<div class="vazio">Nada enviado ainda.</div>') + '</section></main>';
}
function corrigir(id) {
  var l = lancsVivos().filter(function (x) { return x.id === id; })[0]; if (!l) return;
  if (l.tipo === 'leitura') { S.folha = { tipo: 'corr-leit', lanc: l }; render(); return; }
  S.man = { fazenda_id: l.fazenda_id, frota_id: l.frota_id, data: l.data, leitura: l.leitura != null ? fmt(l.leitura) : '', servicos: (l.servicos || []).slice(),
    insumos: (l.insumos || []).map(function (i) { return { insumo_id: i.insumo_id, descricao: i.descricao, unidade: i.unidade, qtd: i.quantidade }; }),
    proxima: l.proxima_manutencao != null ? fmt(l.proxima_manutencao) : '', obs: l.observacao || '', outro: '',
    fotos: (l.fotos || []).map(function (c) { return { caminho: c }; }), corrige_id: l.id, salvando: false };
  ir('manutencao');
}
function deNovo(id) {
  var l = lancsVivos().filter(function (x) { return x.id === id; })[0]; if (!l) return;
  if (l.tipo === 'leitura') { S.leit.valores = {}; S.leit.valores[l.frota_id] = fmt(l.leitura); S.leit.data = l.data; if (maquina(l.frota_id) && maquina(l.frota_id).fazenda_atual_id !== l.fazenda_id) S.leit.extras.push(l.frota_id); ir('leituras'); return; }
  corrigir(id); S.man.corrige_id = null; S.man.fotos = []; render();
}

/* ---------- folhas (escolhas que abrem de baixo) ---------- */
function folha() {
  var f = S.folha; if (!f) return '';
  var corpo = '', titulo = '';
  if (f.tipo === 'foto') {
    var cam = f.lista[f.k], u = FOTOURL[cam];
    if (!u) assinarFotos([cam]).then(function (ok) { if (ok && S.folha === f) render(); }).catch(function () {});
    return '<div class="visor" data-a="fecha-fundo"><div class="visor-topo"><span>' + (f.k + 1) + ' de ' + f.lista.length + '</span><button class="fechar" style="color:#fff" data-a="fecha">Fechar</button></div>' +
      (u ? '<img src="' + u.url + '" alt="Foto da manutenção">' : '<span style="color:#C9D1E6">Carregando…</span>') +
      (f.lista.length > 1 ? '<button class="visor-seta esq" data-a="foto-mudar" data-d="-1" aria-label="Anterior">‹</button><button class="visor-seta dir" data-a="foto-mudar" data-d="1" aria-label="Próxima">›</button>' : '') + '</div>';
  }
  if (f.tipo === 'cobranca') {
    var lig = cobrancaLigada(f.id), ger = D().perfis.filter(function (p) { return p.papel === 'gerente' && p.fazenda_id === f.id; }).map(function (p) { return p.nome; }).join(' e ') || 'o gerente';
    titulo = (lig ? 'Desligar' : 'Ligar') + ' a cobrança · ' + curtoFaz(f.id);
    corpo = lig
      ? '<p style="margin:0;font-size:15px;line-height:1.45">' + esc(ger) + ' deixa de ver os avisos de manutenção vencida e volta para a fase de implantação.</p>'
      : '<p style="margin:0;font-size:15px;line-height:1.45">A partir de hoje, <b>' + esc(ger) + '</b> passa a ver na tela inicial os avisos de manutenção vencida da ' + esc(curtoFaz(f.id)) + '.</p>' +
        '<div class="alerta-box">Ligue quando o acerto inicial dessa fazenda estiver feito, para ele não receber uma lista de atrasos antigos.</div>';
    corpo += '<button class="btn" data-a="cobranca-ok">' + (lig ? 'Desligar cobrança' : 'Ligar cobrança') + '</button><button class="btn2" data-a="fecha">Cancelar</button>';
  } else if (f.tipo === 'sair') {
    titulo = 'Sair da conta';
    corpo = '<p style="margin:0;font-size:15px;line-height:1.45">Sair da conta de <b>' + esc(S.perfil ? S.perfil.nome : '') + '</b> neste celular? Depois é só entrar com outro usuário.</p>' +
      (S.fila.length ? '<div class="erro-box"><b>Atenção:</b> ' + S.fila.length + ' lançamento(s) ainda não foram enviados (falta internet). Se sair agora, eles vão junto com a próxima pessoa que entrar. Melhor enviar antes.</div>' : '') +
      '<button class="btn" style="background:#A61B1B" data-a="sair-ok">Sair</button><button class="btn2" data-a="fecha">Cancelar</button>';
  } else if (f.tipo === 'rt-descartar') {
    var ed = S.rt && S.rt.salvo;
    titulo = ed ? 'Desistir da edição' : 'Descartar relatório';
    corpo = '<p style="margin:0;font-size:15px;line-height:1.45">' + (ed ? 'As mudanças feitas agora são perdidas. O relatório salvo continua como estava.' : 'O relatório em andamento e as fotos dele serão apagados deste celular.') + '</p>' +
      '<button class="btn" style="background:#A61B1B" data-a="rt-descartar-ok">' + (ed ? 'Desistir' : 'Descartar') + '</button><button class="btn2" data-a="fecha">Voltar</button>';
  } else if (f.tipo === 'tirar-maq') {
    titulo = 'Desligar ' + (S.fe ? S.fe.patrimonio : '');
    corpo = '<p style="margin:0;font-size:15px;line-height:1.45">Ela sai das listas, das leituras e dos avisos de manutenção. <b>Nada é apagado:</b> cadastro, fazenda, leituras, manutenções e fotos ficam guardados. Para religar, é só ir em Máquinas → Máquinas desligadas.</p>' +
      '<button class="btn" style="background:#A61B1B" data-a="tirar-maq-ok">Desligar máquina</button><button class="btn2" data-a="fecha">Cancelar</button>';
  } else if (f.tipo === 'maq' || f.tipo === 'chegou') {
    titulo = f.tipo === 'chegou' ? 'Qual máquina chegou?' : 'Escolha a máquina';
    var fid = f.tipo === 'chegou' ? fidLeitura() : S.man.fazenda_id;
    var lista = f.todas || f.tipo === 'chegou' ? D().maquinas.slice() : maquinasDaFazenda(fid);
    if (f.tipo === 'chegou') lista = lista.filter(function (m) { return maquinasLeitura().indexOf(m) < 0; });
    var b = (f.busca || '').toLowerCase();
    if (b) lista = lista.filter(function (m) { return (m.patrimonio + ' ' + m.equipamento).toLowerCase().indexOf(b) >= 0; });
    corpo = '<input class="inp" data-in="busca" placeholder="Procurar (ex.: TR-12, Fendt)" value="' + esc(f.busca || '') + '">' +
      lista.map(function (m) {
        return '<button class="opcao" data-a="' + (f.tipo === 'chegou' ? 'chegou-maq' : 'pega-maq') + '" data-id="' + m.id + '"><span class="meio"><b>' + esc(m.patrimonio) + ' · ' + esc(nomeMaq(m)) + '</b>' +
          '<span class="t2">' + esc(curtoFaz(m.fazenda_atual_id) || 'sem fazenda') + ' · última ' + fmt(ultimaConhecida(m)) + ' ' + m.unidade + '</span></span></button>';
      }).join('') +
      (f.tipo === 'maq' && !f.todas ? '<button class="add" data-a="maq-todas">A máquina não está na lista (veio de outra fazenda)</button>' : '');
  } else if (f.tipo === 'insumo') {
    titulo = 'Peça ou óleo';
    var est = D().estoque.filter(function (e) { return e.fazenda_id === S.man.fazenda_id; });
    var bb = (f.busca || '').toLowerCase();
    if (bb) est = est.filter(function (e) { return (e.descricao || '').toLowerCase().indexOf(bb) >= 0; });
    corpo = '<input class="inp" data-in="busca" placeholder="Procurar no estoque da fazenda" value="' + esc(f.busca || '') + '">' +
      (est.length ? est.map(function (e) {
        return '<button class="opcao" data-a="pega-insumo" data-id="' + e.insumo_id + '"><span class="meio"><b>' + esc(e.descricao) + '</b><span class="t2">Estoque: ' + fmt(e.saldo) + ' ' + esc(e.unidade || '') + '</span></span></button>';
      }).join('') : '<span class="peq">Nada no estoque com esse nome.</span>') +
      '<div class="cartao pad" style="margin-top:6px"><b style="font-size:14px">Não está na lista? Digite a peça nova</b>' +
      '<input class="inp" id="nova-desc" placeholder="Nome da peça (ex.: correia do alternador)" value="' + esc(f.busca || '') + '">' +
      '<div class="grade2"><input class="inp" id="nova-qtd" inputmode="decimal" placeholder="Quantidade" value="1">' +
      '<select class="inp" id="nova-un"><option value="un">unidade</option><option value="L">litro (L)</option><option value="kg">kg</option><option value="m">metro</option></select></div>' +
      '<button class="btn2" data-a="nova-peca">Adicionar peça nova</button><span class="peq">Ela não baixa do estoque. O Gean vê a lista de peças novas no computador.</span></div>';
  } else if (f.tipo === 'outro') {
    titulo = 'Outro serviço';
    corpo = '<input class="inp" id="outro-serv" placeholder="O que foi feito? (ex.: troca da correia)"><button class="btn" data-a="outro-ok">Adicionar</button>';
  } else if (f.tipo === 'corr-leit') {
    var l = f.lanc, mm = maquina(l.frota_id);
    titulo = 'Corrigir leitura';
    corpo = '<div class="alerta-box">Era <b>' + fmt(l.leitura) + ' ' + esc(l.unidade) + '</b> na ' + esc(mm ? mm.patrimonio : '') + ' em ' + dataBR(l.data) + '. O Gean vai ver que foi corrigido.</div>' +
      '<div class="campo"><label class="lbl" for="corr-val">Leitura certa (' + esc(l.unidade) + ')</label><input class="inp" id="corr-val" inputmode="decimal" value="' + esc(fmt(l.leitura)) + '"></div>' +
      '<div class="campo"><label class="lbl" for="corr-data">Data</label><input class="inp" type="date" id="corr-data" value="' + esc(l.data) + '" max="' + hojeISO() + '"></div>' +
      '<div class="campo"><label class="lbl" for="corr-obs">Por que corrigiu? (opcional)</label><input class="inp" id="corr-obs" placeholder="ex.: digitei errado"></div>' +
      '<div id="corr-erro"></div><button class="btn" data-a="corr-leit-ok">Enviar correção</button>';
  }
  return '<div class="fundo-folha" data-a="fecha-fundo"><div class="folha" role="dialog" aria-label="' + esc(titulo) + '"><div class="folha-cab"><h3>' + esc(titulo) + '</h3><button class="fechar" data-a="fecha">Fechar</button></div><div class="folha-corpo">' + corpo + '</div></div></div>';
}
function reabrirBusca() {
  var el = document.querySelector('[data-in="busca"]'); if (el) { el.focus(); var v = el.value; el.value = ''; el.value = v; }
}

/* ---------------- ações ---------------- */
var A = {
  aba: function (el) {
    var t = el.dataset.t;
    if (t === 'manutencao' && (!S.man || S.man.corrige_id)) novaManutencao();
    if (admin() && S.fazSel == null) {
      var digitou = Object.keys(S.leit.valores).some(function (k) { return String(S.leit.valores[k] || '').trim(); });
      if (t === 'leituras' && !digitou) { S.leit.fazenda_id = null; S.leit.extras = []; }
      if (t === 'manutencao' && S.man && !S.man.frota_id && !S.man.corrige_id) S.man.fazenda_id = null;
    }
    if (t === 'enviados') S.filtroMaq = null;
    if (t === 'compras') carregarCompras(true);
    if (t === 'relatorios') carregarRelatorios(true);
    ir(t);
  },
  voltar: function () { if (history.length > 1) history.back(); else ir('inicio'); },
  atualizar: function () { aviso('Atualizando…', 1500); if (['compras', 'compra-ver'].indexOf(tela()) >= 0) carregarCompras(true); if (tela() === 'manutencoes') carregarManutencoesGean(true); if (tela() === 'maquina') carregarHistorico(Number(paramHash('id')), true); if (tela() === 'maquinas') carregarFrota(true); if (tela() === 'relatorios') carregarRelatorios(true); TRANSF = {}; sincronizarTudo(true); },
  sair: function () { S.folha = { tipo: 'sair' }; render(); },
  cobranca: function (el) { S.folha = { tipo: 'cobranca', id: Number(el.dataset.id) }; render(); },
  'cobranca-ok': function (el) {
    var id = S.folha.id, ligar = !cobrancaLigada(id);
    el.disabled = true; el.textContent = 'Salvando…';
    api('PATCH', '/rest/v1/fazendas?id=eq.' + id, { cobranca_desde: ligar ? hojeISO() : null }, 'return=minimal')
      .then(function () { return carregar(); })
      .then(function () { S.folha = null; aviso(ligar ? 'Cobrança ligada ✓' : 'Cobrança desligada'); render(); })
      .catch(function (e) { el.disabled = false; el.textContent = 'Tentar de novo'; aviso(e.semInternet ? 'Sem internet agora.' : 'Erro: ' + e.message, 5000); });
  },
  'sair-ok': function () { S.folha = null; sair(); location.hash = 'inicio'; },
  faz: function (el) { S.fazSel = el.dataset.id ? Number(el.dataset.id) : null; S.leit.fazenda_id = null; S.leit.valores = {}; S.leit.extras = []; render(); },
  'escolhe-faz': function (el) {
    var id = Number(el.dataset.id);
    if (el.dataset.t === 'leituras') { S.leit.fazenda_id = id; S.leit.valores = {}; S.leit.extras = []; }
    else { if (!S.man) novaManutencao(); S.man.fazenda_id = id; }
    render();
  },
  'trocar-faz': function (el) {
    S.fazSel = null;   // senão a fazenda filtrada na tela inicial volta a ser escolhida sozinha
    if (el.dataset.t === 'leituras') { S.leit.fazenda_id = null; S.leit.valores = {}; S.leit.extras = []; }
    else { S.man.fazenda_id = null; S.man.frota_id = null; S.man.insumos = []; }
    render(); window.scrollTo(0, 0);
  },
  'nov-ok': function () { marcarNovidadesVistas(); var d = document.getElementById('novidades'); if (d) d.remove(); },
  'ver-novidades': function () {
    var com = NOVIDADES.filter(function (n) { return n.tipo !== 'correcao' && novItens(n).length; });
    if (com.length) mostrarNovidades([com[com.length - 1]], true); else aviso('Nenhuma novidade por enquanto.');
  },
  'nova-compra': function () { novaCompra(); ir('compra'); },
  'compra-faz': function (el) { S.compra.fazenda_id = Number(el.dataset.id); render(); },
  'compra-item-novo': function () { S.compra.itens.push({ quantidade: '', unidade: 'un', produto: '' }); render(); var q = document.querySelectorAll('[data-f="produto"]'); if (q.length) q[q.length - 1].focus(); },
  'compra-tirar': function (el) { S.compra.itens.splice(Number(el.dataset.k), 1); render(); },
  'salvar-compra': salvarCompra,
  'ver-compra': function (el) { location.hash = 'compra-ver?id=' + el.dataset.id; },
  'compra-pdf': function (el) { var c = compraAtual(); if (c) compartilharPdfCompra(c, el); },
  'compra-texto': function (el) { var c = compraAtual(); if (c) window.open('https://wa.me/?text=' + encodeURIComponent(textoCompra(c)), '_blank'); },
  'compra-status': function (el) {
    var c = compraAtual(), st = el.dataset.st; el.disabled = true;
    api('PATCH', '/rest/v1/solicitacoes_compra?id=eq.' + c.id, { status: st }, 'return=minimal')
      .then(function () { c.status = st; aviso(st === 'comprada' ? 'Marcada como comprada ✓' : (st === 'cancelada' ? 'Solicitação cancelada' : 'Voltou para aberta')); render(); })
      .catch(function (e) { el.disabled = false; aviso(e.semInternet ? 'Sem internet agora.' : 'Erro: ' + e.message, 5000); });
  },
  'nova-man': function () { novaManutencao(); ir('manutencao'); },
  'man-maq': function (el) { var m = maquina(Number(el.dataset.id)); S.folha = null; novaManutencao(m.id, admin() ? m.fazenda_atual_id : null); ir('manutencao'); },
  historico: function (el) { S.folha = null; S.filtroHist = 'tudo'; S.histMais = false; abrirHistorico(Number(el.dataset.id)); },
  'filtro-hist': function (el) { S.filtroHist = el.dataset.f; S.histMais = false; render(); },
  'hist-mais': function () { S.histMais = true; render(); },
  'rt-novo': function () { novoRelatorio(); ir('relatorio'); },
  'rt-faz': function (el) { S.rt.fazenda_id = Number(el.dataset.id); gravarRasc(); render(); },
  'rt-talhao': function (el) {
    var R = rasc(), k = el.dataset.k;
    if (k === 'novo') { R.talhoes.push({ talhao: '', cultura: (R.talhoes.length ? R.talhoes[R.talhoes.length - 1].cultura : ''), estadio: '', obs: '', fotos: [] }); k = R.talhoes.length - 1; gravarRasc(); }
    ir('relatorio-talhao?k=' + k);
  },
  'rt-talhao-ok': function () {
    var R = rasc(), T = R.talhoes[Number(paramHash('k'))], erros = [];
    if (!String(T.talhao || '').trim()) erros.push('Escreva o nome do talhão.');
    if (!String(T.obs || '').trim()) erros.push('Escreva as observações.');
    if (erros.length) { var b = document.getElementById('rtt-erro'); if (b) { b.innerHTML = '<div class="erro-box">' + erros.join('<br>') + '</div>'; b.scrollIntoView({ behavior: 'smooth', block: 'center' }); } return; }
    gravarRasc(); history.back();
  },
  'rt-talhao-tirar': function (el) {
    var R = rasc(), T = R.talhoes.splice(Number(el.dataset.k), 1)[0];
    (T && T.fotos || []).forEach(function (c) { if (/^local\//.test(c)) apagarFotoDoCelular(c); });
    gravarRasc(); history.back();
  },
  'rt-foto-tirar': function (el) {
    var T = rasc().talhoes[Number(paramHash('k'))], c = T.fotos.splice(Number(el.dataset.k), 1)[0];
    if (/^local\//.test(c)) apagarFotoDoCelular(c);
    gravarRasc(); render();
  },
  'rt-finalizar': function () { finalizarRelatorio(); },
  'rt-descartar': function () { S.folha = { tipo: 'rt-descartar' }; render(); },
  'rt-descartar-ok': function () {
    var R = rasc(); S.folha = null;
    if (R) R.talhoes.forEach(function (t) { (t.fotos || []).forEach(function (c) { if (/^local\//.test(c)) apagarFotoDoCelular(c); }); });
    S.rt = null; gravarRasc(); location.replace('#relatorios');
  },
  'rt-ver': function (el) { ir('relatorio-ver?id=' + el.dataset.id); },
  'rt-pdf': function (el) { var r = relatorioPorId(el.dataset.id); if (r) pdfRelatorio(r, el); },
  'rt-editar': function (el) {
    var R = rasc(), r = relatorioPorId(el.dataset.id);
    if (R && R.id !== r.id) { aviso('Termine ou descarte o relatório em andamento antes de editar outro.', 5000); return; }
    var pend = filaRt().some(function (x) { return x.id === r.id; });
    S.rt = JSON.parse(JSON.stringify(r)); S.rt.obs = r.observacao || r.obs || ''; S.rt.salvo = pend ? !!r.salvo : true; delete S.rt.erro;
    if (pend) gravarFilaRt(filaRt().filter(function (x) { return x.id !== r.id; }));
    gravarRasc(); location.replace('#relatorio');
  },
  'frota-nova': function () { S.fe = null; abrirEdicaoMaq(null); location.hash = 'frota-editar'; },
  'frota-editar': function (el) { S.fe = null; location.hash = 'frota-editar?id=' + el.dataset.id; },
  'desligar-direto': function (el) {
    var id = Number(el.dataset.id);
    var abrir = function () { abrirEdicaoMaq(id); location.hash = 'frota-editar?id=' + id; setTimeout(function () { S.folha = { tipo: 'tirar-maq' }; render(); }, 60); };
    if (cadastroMaq(id)) { abrir(); return; }
    el.disabled = true; el.textContent = 'Carregando…'; FROTA.em = 0; carregarFrota(true);
    var tentar = function (n) { if (cadastroMaq(id)) abrir(); else if (n > 0) setTimeout(function () { tentar(n - 1); }, 300); else aviso('Sem internet agora. Tente de novo.', 4000); };
    tentar(20);
  },
  'fe-faz': function (el) { S.fe.fazenda_id = Number(el.dataset.id); render(); },
  'fe-leit': function () { S.fe.nas_leituras = !S.fe.nas_leituras; render(); },
  'salvar-maq': function () { salvarMaq(true); },
  'tirar-maq': function () { S.folha = { tipo: 'tirar-maq' }; render(); },
  'tirar-maq-ok': function () { S.folha = null; salvarMaq(false); },
  'ver-maquinas': function () { S.buscaMaq = ''; ir('maquinas'); },
  'ver-maq': function (el) { S.folha = null; S.filtroMaq = Number(el.dataset.id); ir('enviados'); },
  'limpa-filtro': function () { S.filtroMaq = null; render(); },
  'escolher-maq': function () { S.folha = { tipo: 'maq' }; render(); },
  'maq-todas': function () { S.folha.todas = true; render(); },
  'pega-maq': function (el) { S.man.frota_id = Number(el.dataset.id); S.folha = null; render(); },
  chegou: function () { S.folha = { tipo: 'chegou' }; render(); },
  'chegou-maq': function (el) { S.leit.extras.push(Number(el.dataset.id)); S.folha = null; render(); var i = document.querySelector('input[data-in="leit"][data-id="' + el.dataset.id + '"]'); if (i) i.focus(); },
  serv: function (el) { var n = el.dataset.n, s = S.man.servicos, k = s.indexOf(n); if (k >= 0) s.splice(k, 1); else s.push(n); render(); },
  'serv-outro': function () { S.folha = { tipo: 'outro' }; render(); var i = document.getElementById('outro-serv'); if (i) i.focus(); },
  'outro-ok': function () { var v = document.getElementById('outro-serv').value.trim(); if (v && S.man.servicos.indexOf(v) < 0) S.man.servicos.push(v); S.folha = null; render(); },
  'add-insumo': function () { S.folha = { tipo: 'insumo' }; render(); },
  'pega-insumo': function (el) {
    var id = Number(el.dataset.id), e = D().estoque.filter(function (x) { return x.insumo_id === id && x.fazenda_id === S.man.fazenda_id; })[0];
    var ja = S.man.insumos.filter(function (i) { return i.insumo_id === id; })[0];
    if (ja) ja.qtd = Number(ja.qtd) + 1; else S.man.insumos.push({ insumo_id: id, descricao: e.descricao, unidade: e.unidade, qtd: 1 });
    S.folha = null; render();
  },
  'nova-peca': function () {
    var d = document.getElementById('nova-desc').value.trim(), q = numero(document.getElementById('nova-qtd').value), u = document.getElementById('nova-un').value;
    if (!d) { aviso('Escreva o nome da peça.'); return; }
    if (!q || isNaN(q) || q <= 0) { aviso('Quantidade inválida.'); return; }
    S.man.insumos.push({ insumo_id: null, descricao: d, unidade: u, qtd: q }); S.folha = null; render();
  },
  qtd: function (el) {
    var i = S.man.insumos[Number(el.dataset.k)]; i.qtd = Math.max(0, Math.round((Number(i.qtd) + Number(el.dataset.d)) * 100) / 100);
    if (i.qtd === 0) S.man.insumos.splice(Number(el.dataset.k), 1);
    render();
  },
  'salvar-man': salvarManutencao,
  'hm-faz': function (el) { S.hmFaz = el.dataset.id ? Number(el.dataset.id) : null; S.hmMais = false; render(); pedirFotosVisiveis(); },
  'hm-fotos': function () { S.hmFotos = !S.hmFotos; S.hmMais = false; render(); pedirFotosVisiveis(); },
  'hm-mais': function () { S.hmMais = true; render(); pedirFotosVisiveis(); },
  'foto-tirar': function (el) { var f = S.man.fotos.splice(Number(el.dataset.k), 1)[0]; if (f && f.url) URL.revokeObjectURL(f.url); render(); },
  'ver-foto': function (el) { S.folha = { tipo: 'foto', lista: JSON.parse(el.dataset.lista), k: Number(el.dataset.k) }; render(); },
  'foto-mudar': function (el) { var f = S.folha; f.k = (f.k + Number(el.dataset.d) + f.lista.length) % f.lista.length; render(); },
  'enviar-leit': function (el) { enviarLeituras(el); },
  corrigir: function (el) { corrigir(el.dataset.id); },
  'de-novo': function (el) { deNovo(el.dataset.id); },
  'corr-leit-ok': function (el) {
    var l = S.folha.lanc, v = numero(document.getElementById('corr-val').value), d = document.getElementById('corr-data').value, o = document.getElementById('corr-obs').value.trim();
    var box = document.getElementById('corr-erro');
    if (v == null || isNaN(v) || v < 0) { box.innerHTML = '<div class="erro-box">Leitura inválida.</div>'; return; }
    if (v === Number(l.leitura) && d === l.data) { box.innerHTML = '<div class="erro-box">Nada mudou.</div>'; return; }
    el.disabled = true; el.textContent = 'Enviando…';
    lancar([{ tipo: 'leitura', fazenda_id: l.fazenda_id, frota_id: l.frota_id, data: d, leitura: v, unidade: l.unidade, corrige_id: l.id, observacao: o || null }])
      .then(function (r) { S.folha = null; aviso(r.enviado ? 'Correção enviada ✓' : 'Sem internet: guardado no celular.'); render(); })
      .catch(function (e) { el.disabled = false; el.textContent = 'Enviar correção'; box.innerHTML = '<div class="erro-box">' + esc(e.message) + '</div>'; });
  },
  'est-loc': function (el) { S.est.loc = Number(el.dataset.i); render(); },
  'est-mudou': function () { S.est.mudou = !S.est.mudou; render(); },
  'est-prod': function (el) { ir('est-produto?n=' + encodeURIComponent(el.dataset.n)); },
  fecha: function () { S.folha = null; render(); },
  'fecha-fundo': function (el, ev) { if (ev.target === el) { S.folha = null; render(); } }
};

document.addEventListener('click', function (ev) {
  var el = ev.target.closest('[data-a]'); if (!el) return;
  var f = A[el.dataset.a]; if (!f) return;
  if (el.dataset.a !== 'fecha-fundo') ev.preventDefault();
  f(el, ev);
});
document.addEventListener('input', function (ev) {
  var el = ev.target, t = el.dataset && el.dataset.in; if (!t) return;
  if (t === 'leit') { S.leit.valores[el.dataset.id] = el.value; atualizarResumoLeituras(); }
  else if (t === 'leit-data') { S.leit.data = el.value; atualizarResumoLeituras(); }
  else if (t === 'man') { S.man[el.dataset.f] = el.value; if (el.dataset.f === 'leitura') checarLeituraMan(); }
  else if (t === 'qtd') { var q = numero(el.value); if (q != null && !isNaN(q)) S.man.insumos[Number(el.dataset.k)].qtd = q; }
  else if (t === 'hm-busca') { S.hmBusca = el.value; S.hmMais = false; render(); pedirFotosVisiveis(); var hb = document.querySelector('[data-in="hm-busca"]'); if (hb) { hb.focus(); hb.setSelectionRange(hb.value.length, hb.value.length); } }
  else if (t === 'compra') { S.compra[el.dataset.f] = el.value; }
  else if (t === 'rt' && S.rt) { S.rt[el.dataset.f] = el.value; gravarRasc(); }
  else if (t === 'rtt' && S.rt) { var tt = S.rt.talhoes[Number(paramHash('k'))]; if (tt) { tt[el.dataset.f] = el.value; gravarRasc(); } }
  else if (t === 'fe' && S.fe) { S.fe[el.dataset.f] = el.value; if (el.dataset.f === 'categoria') render(); }
  else if (t === 'compra-item') { S.compra.itens[Number(el.dataset.k)][el.dataset.f] = el.value; }
  else if (t === 'busca') { S.folha.busca = el.value; render(); reabrirBusca(); }
  else if (t === 'busca-tr') { S.trBusca = el.value; render(); var bt = document.querySelector('[data-in="busca-tr"]'); if (bt) { bt.focus(); bt.setSelectionRange(bt.value.length, bt.value.length); } }
  else if (t === 'busca-est') { S.est.busca = el.value; render(); var be = document.querySelector('[data-in="busca-est"]'); if (be) { be.focus(); be.setSelectionRange(be.value.length, be.value.length); } }
  else if (t === 'busca-maq') { S.buscaMaq = el.value; render(); var bm = document.querySelector('[data-in="busca-maq"]'); if (bm) { bm.focus(); bm.setSelectionRange(bm.value.length, bm.value.length); } }
});
function checarLeituraMan() {
  var m = S.man.frota_id ? maquina(S.man.frota_id) : null, el = document.getElementById('man-lei-msg'); if (!el || !m || S.man.corrige_id) return;
  var v = numero(S.man.leitura), ult = ultimaConhecida(m);
  el.textContent = isNaN(v) ? 'Número inválido' : (v != null && ult != null && v < ult ? 'Menor que a última leitura (' + fmt(ult) + ')' : '');
}
document.addEventListener('change', function (ev) {
  var el0 = ev.target;
  if (el0.dataset && el0.dataset.in === 'compra-item' && S.compra) { S.compra.itens[Number(el0.dataset.k)][el0.dataset.f] = el0.value; return; }
  if (el0.dataset && el0.dataset.in === 'rt-fotos' && S.rt) {
    var R = S.rt, T = R.talhoes[Number(paramHash('k'))]; if (!T) return;
    var novas = Array.prototype.slice.call(el0.files || []).slice(0, MAX_FOTOS_TALHAO - T.fotos.length); if (!novas.length) return;
    S.rtPreparando = true; render();
    novas.reduce(function (p, a) {
      return p.then(function () {
        return comprimirFoto(a).then(function (b) {
          var c = 'local/rt-' + R.id + '/' + uuid().slice(0, 8) + '.jpg';
          return guardarFotoNoCelular(c, b).then(function () { FOTOURL[c] = { url: URL.createObjectURL(b), em: Date.now() + 1e12 }; T.fotos.push(c); gravarRasc(); });
        });
      });
    }, Promise.resolve())
      .catch(function (e) { aviso(e.message || 'Não consegui guardar a foto.', 5000); })
      .then(function () { S.rtPreparando = false; if (tela() === 'relatorio-talhao') render(); });
    return;
  }
  var el = ev.target; if (!el.dataset || el.dataset.in !== 'fotos' || !S.man) return;
  var arqs = Array.prototype.slice.call(el.files || []).slice(0, MAX_FOTOS - S.man.fotos.length);
  if (!arqs.length) return;
  var F = S.man; F.preparando = true; render();
  arqs.reduce(function (p, a) {
    return p.then(function () { return comprimirFoto(a).then(function (b) { F.fotos.push({ blob: b, url: URL.createObjectURL(b) }); }); });
  }, Promise.resolve())
    .catch(function (e) { aviso(e.message || 'Não consegui ler a foto.', 5000); })
    .then(function () { F.preparando = false; if (S.man === F && tela() === 'manutencao') render(); });
});
document.addEventListener('submit', function (ev) {
  if (ev.target.id !== 'form-login') return;
  ev.preventDefault();
  var u = document.getElementById('usu').value, s = document.getElementById('sen').value, err = document.getElementById('login-erro'), b = document.getElementById('btn-entrar');
  if (!u.trim() || !s) { err.textContent = 'Preencha usuário e senha.'; return; }
  b.disabled = true; b.textContent = 'Entrando…'; err.textContent = '';
  try { localStorage.setItem('bau_manter', document.getElementById('manter').checked ? '1' : '0'); } catch (e2) {}
  entrar(u, s).then(function () { S.fazSel = null; location.hash = 'inicio'; render(); setTimeout(verificarNovidades, 600); return sincronizarTudo(); })
    .catch(function (e) {
      b.disabled = false; b.textContent = 'Entrar';
      err.textContent = e.semInternet ? 'Sem internet. Para entrar a primeira vez precisa de sinal.' : (/invalid|credentials|400/i.test(e.message + e.status) ? 'Usuário ou senha errados.' : e.message);
    });
});
window.addEventListener('hashchange', function () { S.folha = null; render(); window.scrollTo(0, 0); if (tela() === 'manutencoes') { carregarManutencoesGean(); pedirFotosVisiveis(); } });

/* ---------------- sincronização do celular ---------------- */
var ultimaAtualizacao = 0;
function sincronizarTudo(forcar) {
  if (!S.sessao) return Promise.resolve();
  if (!forcar && Date.now() - ultimaAtualizacao < 20000) return Promise.resolve();
  ultimaAtualizacao = Date.now();
  return enviarFila()
    .then(function (n) { if (n) aviso(n + ' lançamento(s) guardado(s) foram enviados ✓'); return enviarRelatorios().catch(function () { return 0; }); })
    .then(function (n) { if (n) { aviso(n + ' relatório(s) técnico(s) enviado(s) ✓'); carregarRelatorios(true); } return carregar(); })
    .catch(function (e) { if (!e.semInternet && e.status !== 401) aviso('Erro: ' + e.message, 5000); })
    .then(function () { var foco = document.activeElement; if (!document.querySelector('.folha') && tela() !== 'leituras' && tela() !== 'manutencao' && !/^relatorio(-talhao)?$/.test(tela()) && !(foco && foco.dataset && foco.dataset.in === 'busca-est')) render(); else atualizarTopo(); });
}
function atualizarTopo() { document.querySelectorAll('.online').forEach(function (el) { var d = document.createElement('div'); d.innerHTML = topoOnline(); el.replaceWith(d.firstChild); }); }
window.addEventListener('online', function () { S.online = true; sincronizarTudo(true); });
window.addEventListener('offline', function () { S.online = false; atualizarTopo(); });
document.addEventListener('visibilitychange', function () { if (!document.hidden) sincronizarTudo(); });
setInterval(function () { if (!document.hidden) sincronizarTudo(); }, 120000);

/* ---------------- aviso de APK novo ----------------
   Só aparece dentro do app Android. Compara a versão instalada (que o APK conta para o site)
   com a do último APK publicado no GitHub (linha "código da versão" na página de download). */
function verificarApkNovo() {
  if (!DENTRO_DO_APK || document.getElementById('apk-novo')) return;
  var m = navigator.userAgent.match(/BauAgricolaApp\/(\d+)/);
  var instalada = m ? Number(m[1]) : 1;
  fetch('https://api.github.com/repos/Geanbau/manutencao/releases/latest', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (rel) {
      var v = rel && String(rel.body || '').match(/código da versão: (\d+)/);
      var j = { versao: v ? Number(v[1]) : 0 };
      if (!(j.versao > instalada) || document.getElementById('apk-novo')) return;
      if (ler('apk_depois') === j.versao + '|' + hojeISO()) return; // tocou "Depois" hoje
      var el = document.createElement('div');
      el.id = 'apk-novo'; el.className = 'apk-novo';
      el.innerHTML = '<span>Tem versão nova do app.</span><a href="' + LINK_APK + '">Baixar</a><button type="button">Depois</button>';
      el.querySelector('button').onclick = function () { grava('apk_depois', j.versao + '|' + hojeISO()); el.remove(); };
      document.body.appendChild(el);
    })
    .catch(function () {}); // sem internet: tenta de novo na próxima vez
}
document.addEventListener('visibilitychange', function () { if (!document.hidden) verificarApkNovo(); });


/* ---------------- avisos de novidades ----------------
   A CADA mudança publicada, acrescente uma entrada no FIM da lista, com o número seguinte (v).
   tipo 'melhoria' (descreve o que mudou) ou 'correcao' (só "Correções de erros").
   'para' (opcional) limita quem vê: ['admin'], ['gerente'], ['estoque'] ou combinações. */
var NOVIDADES = [
  { v: 1, data: '2026-12-26', tipo: 'melhoria', itens: [
    { icone: '🔧', titulo: 'Lista de manutenções', texto: 'A aba Manutenção agora mostra tudo o que já foi lançado na fazenda. O botão “+ Lançar manutenção” fica no topo.', para: ['gerente'] },
    { icone: '🔧', titulo: 'Manutenções na aba Manutenção', texto: 'O histórico de manutenções de todas as fazendas, com as fotos, agora fica direto na aba Manutenção.', para: ['admin'] },
    { icone: '📷', titulo: 'Fotos na manutenção', texto: 'Agora dá para anexar até 6 fotos em cada manutenção, pela câmera ou pela galeria.', para: ['admin', 'gerente'] },
    { icone: '🛒', titulo: 'Solicitação de compra', texto: 'Peça compras pelo app e envie o PDF pronto pelo WhatsApp.', para: ['gerente'] },
    { icone: '🛒', titulo: 'Solicitações de compra', texto: 'Os pedidos dos gerentes ficam em Mais → Solicitações de compra, com o PDF; dá para marcar como comprada.', para: ['admin'] },
    { icone: '✳️', titulo: 'Campos obrigatórios', texto: 'Os campos com * precisam ser preenchidos para salvar a manutenção.', para: ['admin', 'gerente'] }
  ] },
  { v: 2, data: '2026-12-29', tipo: 'melhoria', itens: [
    { icone: '🚜', titulo: 'Incluir e tirar máquinas', texto: 'Em Mais → Máquinas e histórico dá para incluir máquina nova e mudar a fazenda de uma máquina.', para: ['admin'] },
    { icone: '📋', titulo: 'Leituras completas', texto: 'Nas suas leituras aparecem todas as máquinas da fazenda, inclusive os tratores que o gerente não lança.', para: ['admin'] }
  ] },
  { v: 3, data: '2026-12-29', tipo: 'melhoria', itens: [
    { icone: '⏸️', titulo: 'Desligar e religar máquina', texto: 'Máquina desligada sai das listas, mas guarda tudo (fazenda, leituras, manutenções). Dá para religar quando quiser.', para: ['admin'] }
  ] },
  { v: 4, data: '2026-12-29', tipo: 'correcao' },
  { v: 5, data: '2026-12-29', tipo: 'melhoria', itens: [
    { icone: '🔢', titulo: 'Chassi e número de série', texto: 'O cadastro da máquina agora tem campos para chassi e número de série.', para: ['admin'] }
  ] },
  { v: 6, data: '2026-12-30', tipo: 'melhoria', itens: [
    { icone: '📝', titulo: 'Relatório técnico', texto: 'Em Mais → Relatório técnico: anote cada talhão visitado com cultura, estádio, observações e fotos, e mande o PDF pelo WhatsApp.', para: ['admin', 'gerente'] }
  ] },
  { v: 7, data: '2026-12-30', tipo: 'melhoria', itens: [
    { icone: '⏸️', titulo: 'Desligar mais fácil', texto: 'Na tela da máquina agora tem o botão “Desligar máquina”, ao lado de “Editar cadastro”.', para: ['admin'] }
  ] },
  { v: 8, data: '2026-12-31', tipo: 'melhoria', itens: [
    { icone: '⇄', titulo: 'Transferências de defensivos', texto: 'No Estoque, toque num produto para ver para onde ele foi e quem levou. Em “Todas as transferências” dá para procurar por produto ou por nome.', para: ['admin', 'gerente', 'estoque'] }
  ] },
  { v: 9, data: '2026-12-31', tipo: 'correcao' }
];
var NOV_ULTIMA = NOVIDADES[NOVIDADES.length - 1].v;
var NOV_JA_LOGADO = !!(S.sessao && S.perfil);   // quem já usava o app antes desta atualização vê as novidades
function novItens(n) {
  var papel = S.perfil && S.perfil.papel;
  return (n.itens || []).filter(function (i) { return !i.para || i.para.indexOf(papel) >= 0; });
}
function novidadesPendentes() {
  var visto = Number(localStorage.getItem('bau_nov_visto'));
  if (!localStorage.getItem('bau_nov_visto')) visto = NOV_JA_LOGADO ? 0 : NOV_ULTIMA;   // instalou agora: começa sem aviso
  return NOVIDADES.filter(function (n) { return n.v > visto && (n.tipo === 'correcao' || novItens(n).length); });
}
function marcarNovidadesVistas() { try { localStorage.setItem('bau_nov_visto', String(NOV_ULTIMA)); } catch (e) {} }
function mostrarNovidades(lista, rever) {
  if (!lista.length) return;
  var melhorias = lista.filter(function (n) { return n.tipo !== 'correcao'; });
  var ultima = lista[lista.length - 1].data.split('-').reverse().join('/');
  var html;
  if (melhorias.length) {
    var itens = [];
    melhorias.forEach(function (n) { itens = itens.concat(novItens(n)); });
    if (melhorias.length < lista.length && !rever) itens.push({ icone: '🛠️', titulo: 'Correções de erros', texto: 'E também corrigimos alguns problemas para o app funcionar melhor.' });
    html = '<div class="nov-cab"><div class="nov-icone" style="background:#E8F3EC">✨</div><h2>' + (rever ? 'Últimas novidades' : 'Novidades no app') + '</h2><span>Atualizado em ' + ultima + '</span></div>' +
      '<ul class="nov-lista">' + itens.map(function (i) {
        return '<li><span class="nov-ponto">' + i.icone + '</span><div><b>' + esc(i.titulo) + '</b><small>' + esc(i.texto) + '</small></div></li>';
      }).join('') + '</ul><div class="nov-rod"><button data-a="nov-ok">Entendi</button></div>';
  } else {
    html = '<div class="nov-cab"><div class="nov-icone" style="background:#EAF0FB">🛠️</div><h2>Correções de erros</h2><span>Atualizado em ' + ultima + '</span></div>' +
      '<p class="nov-txt">Corrigimos alguns problemas para o app funcionar melhor.</p><div class="nov-rod"><button data-a="nov-ok">Ok</button></div>';
  }
  var velho = document.getElementById('novidades'); if (velho) velho.remove();
  var d = document.createElement('div'); d.id = 'novidades'; d.className = 'nov-fundo';
  d.innerHTML = '<div class="nov" role="dialog" aria-label="Novidades do app">' + html + '</div>';
  document.body.appendChild(d);
}
function verificarNovidades() {
  if (!S.sessao || !S.perfil) return;
  var lista = novidadesPendentes();
  if (lista.length) mostrarNovidades(lista); else marcarNovidadesVistas();
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
render();
sincronizarTudo(true);
verificarApkNovo();
setTimeout(verificarNovidades, 600);
