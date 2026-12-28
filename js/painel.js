/* Sistema da Estética Automotiva AL: agenda, caixa, clientes, serviços e relatórios.
   Só a conta da AL entra (as regras do banco também garantem isso). */
(function(){
  "use strict";
  const ADMIN = "esteticaautomotivaal.manaus@gmail.com";
  const $ = id => document.getElementById(id);
  const WEEK = ["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"];
  const MONTHS = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
  const FORMAS = { pix: "Pix", dinheiro: "Dinheiro", debito: "Débito", credito: "Crédito" };
  const CAT_ENTRADA = ["Serviço", "Venda de produto", "Outros"];
  const CAT_SAIDA = ["Produtos de limpeza", "Água / Luz", "Aluguel", "Funcionários", "Equipamentos", "Manutenção", "Marketing", "Outros"];
  const LABELS = { pendente: "Aguardando", confirmado: "Confirmado", concluido: "Concluído", cancelado: "Cancelado", bloqueio: "Bloqueado" };
  const LUNCH_START = 12 * 60, LUNCH_END = 13 * 60;

  /* lista inicial: igual ao que está escrito no site */
  const DEFAULTS = [
    { key: "Lavagem Simples", grupo: "servico", tag: "", titulo: "Lavagem Simples", chip: "Lavagem Simples", passeio: 70, suv: 90, dur: 60, ativo: true, destaque: "",
      nota: "Ideal para manutenção semanal", descricao: "A lavagem essencial para manter seu carro limpo no dia a dia, com acabamento caprichado por dentro e por fora.",
      itens: ["Lavagem externa completa com espuma", "Limpeza de vidros, rodas e caixas de roda", "Aspiração e limpeza interna básica", "Pretinho nos pneus e secagem completa"] },
    { key: "Lavagem com Cera", grupo: "servico", tag: "", titulo: "Lavagem com Cera", chip: "Lavagem com Cera", passeio: 95, suv: 115, dur: 90, ativo: true, destaque: "",
      nota: "Brilho + proteção da pintura", descricao: "Tudo da lavagem simples, mais a aplicação de cera para realçar o brilho e proteger a pintura contra sol e sujeira.",
      itens: ["Lavagem completa externa e interna básica", "Aplicação de cera protetora em toda a pintura", "Brilho intenso e toque liso na lataria", "Proteção contra raios UV e contaminação leve"] },
    { key: "Lavagem com Descontaminação de Pintura + Enceramento", grupo: "servico", tag: "", titulo: "Lavagem com Descontaminação de Pintura + Enceramento", chip: "Descontaminação + Enceramento", passeio: 120, suv: 140, dur: 150, ativo: true, destaque: "",
      nota: "Descontaminação + enceramento protetor", descricao: "Remove as impurezas que a lavagem comum não tira — como resíduos de asfalto, seiva e contaminação férrea — deixando a pintura lisa de verdade, com enceramento final para proteger e realçar o brilho.",
      itens: ["Lavagem detalhada da lataria", "Descontaminação com clay bar e produtos específicos", "Remove aspereza, respingos e resíduos impregnados", "Enceramento final para proteção e brilho renovado"] },
    { key: "Lavagem Técnica do Motor", grupo: "servico", tag: "", titulo: "Lavagem Técnica do Motor", chip: "Lavagem Técnica do Motor", passeio: 100, suv: 120, dur: 60, ativo: true, destaque: "",
      nota: "Motor limpo e bem cuidado", descricao: "Limpeza cuidadosa do cofre do motor com produtos específicos, tirando a graxa e a poeira acumuladas sem descuidar da parte elétrica.",
      itens: ["Limpeza do cofre do motor com produtos específicos", "Cuidado com a parte elétrica durante a lavagem", "Remove graxa, óleo seco e poeira acumulada", "Acabamento nos plásticos e borrachas"] },
    { key: "Combo 1: Lavagem + Cera + Motor", grupo: "combo", tag: "Combo 1", titulo: "Lavagem + Cera + Lavagem Técnica do Motor", chip: "Combo 1 · Cera + Motor", passeio: 190, suv: 230, dur: 150, ativo: true, destaque: "", nota: "", descricao: "",
      itens: ["Lavagem completa", "Aplicação de cera protetora", "Lavagem técnica do motor"] },
    { key: "Combo 2: Lavagem + Cera + Vidros", grupo: "combo", tag: "Combo 2", titulo: "Lavagem + Cera + Revitalização e Impermeabilização dos Vidros", chip: "Combo 2 · Cera + Vidros", passeio: 210, suv: 220, dur: 150, ativo: true, destaque: "", nota: "", descricao: "",
      itens: ["Lavagem completa", "Aplicação de cera protetora", "Revitalização dos vidros", "Impermeabilização: a chuva escorre melhor"] },
    { key: "Combo 3: Lavagem + Cera + Higienização", grupo: "combo", tag: "Combo 3", titulo: "Lavagem + Cera + Higienização", chip: "Combo 3 · Cera + Higienização", passeio: 250, suv: 270, dur: 180, ativo: true, destaque: "Mais completo", nota: "", descricao: "",
      itens: ["Lavagem completa", "Aplicação de cera protetora", "Higienização de bancos, teto e carpetes", "Remove manchas e odores do interior"] },
    { key: "Combo 4: Lavagem + Cera + Couro", grupo: "combo", tag: "Combo 4", titulo: "Lavagem + Cera + Hidratação dos Bancos de Couro", chip: "Combo 4 · Cera + Couro", passeio: 230, suv: 250, dur: 150, ativo: true, destaque: "", nota: "", descricao: "",
      itens: ["Lavagem completa", "Aplicação de cera protetora", "Limpeza e hidratação dos bancos de couro"] }
  ];

  let db, unsubs = [];
  let pedidos = [], lanc = [], servicos = DEFAULTS.slice(), svcSalvos = false, draft = null, svcSujo = false;

  /* ---------- utilidades ---------- */
  const pad = n => String(n).padStart(2, "0");
  const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const fromIso = s => { const p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); };
  const today = () => iso(new Date());
  const toMin = t => { const p = t.split(":"); return +p[0] * 60 + +p[1]; };
  const hm = m => pad(Math.floor(m / 60)) + ":" + pad(m % 60);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
  const brl = v => (+v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const br = s => s ? s.split("-").reverse().join("/") : "";
  const digits = s => (s || "").replace(/\D/g, "");
  const normPhone = s => { let d = digits(s); if(d.length > 11 && d.indexOf("55") === 0) d = d.slice(2); return d; };
  const normPlate = s => (s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);
  const phoneFmt = p => { p = p || ""; return p.length === 11 ? "(" + p.slice(0,2) + ") " + p.slice(2,3) + " " + p.slice(3,7) + "-" + p.slice(7) : p; };
  const durTxt = m => { const h = Math.floor(m / 60), r = m % 60; return (h ? h + "h" : "") + (r ? (h ? pad(r) : r + "min") : ""); };
  const svcLabel = key => { const x = servicos.find(s => s.key === key); return x ? (x.tag ? x.tag + " · " + x.titulo : x.titulo) : key; };
  const sum = a => a.reduce((s, l) => s + (+l.valor || 0), 0);
  function msg(el, kind, text){ $(el).innerHTML = text ? '<div class="msg ' + (kind || "") + '">' + text + "</div>" : ""; }
  function fail(el){ return err => msg(el, "err", "Não deu certo: " + esc(err && (err.code || err.message) || err)); }
  function stat(label, value, kind){ return '<div class="stat ' + (kind || "") + '"><span>' + label + "</span><b>" + value + "</b></div>"; }
  /* fim previsto e blocos de 30 min, pulando o almoço (12h às 13h) — igual ao site */
  function endMin(start, dur){ let e = start + dur; if(start < LUNCH_START && e > LUNCH_START) e += LUNCH_END - LUNCH_START; return e; }
  function blocksFor(dia, start, dur){
    const out = []; let m = start, left = dur;
    while(left > 0){ if(m >= LUNCH_START && m < LUNCH_END){ m = LUNCH_END; continue; } out.push(dia + "_" + hm(m).replace(":", "")); m += 30; left -= 30; }
    return out;
  }
  function paidValue(p){ return p.pago && p.pago.valor != null ? +p.pago.valor : (p.status === "concluido" ? +p.valor || 0 : 0); }
  function nextOpenDay(){ const d = new Date(); while(d.getDay() !== 6 && d.getDay() !== 0) d.setDate(d.getDate() + 1); return iso(d); }

  /* ---------- login ---------- */
  const cfg = window.AL_FIREBASE;
  if(!cfg || !cfg.apiKey){
    $("loginBox").hidden = false; $("loginBtn").hidden = true;
    msg("loginMsg", "err", "O banco de dados ainda não foi configurado (config.js).");
    return;
  }
  firebase.initializeApp(cfg);
  db = firebase.firestore();
  if(cfg.emulador){ db.useEmulator("127.0.0.1", cfg.emulador); firebase.auth().useEmulator("http://127.0.0.1:" + cfg.emuladorAuth); }  /* só para testes */

  $("loginBtn").onclick = () => {
    const pr = new firebase.auth.GoogleAuthProvider();
    pr.setCustomParameters({ login_hint: ADMIN, prompt: "select_account" });
    firebase.auth().signInWithPopup(pr).catch(e => {
      if(["auth/popup-blocked","auth/operation-not-supported-in-this-environment","auth/cancelled-popup-request"].includes(e.code)) return firebase.auth().signInWithRedirect(pr);
      if(e.code !== "auth/popup-closed-by-user") msg("loginMsg", "err", "Não deu para entrar: " + esc(e.code));
    });
  };
  $("logoutBtn").onclick = () => firebase.auth().signOut();

  firebase.auth().onAuthStateChanged(u => {
    unsubs.forEach(f => f()); unsubs = [];
    const ok = u && u.email === ADMIN && u.emailVerified;
    $("loginBox").hidden = !!ok; $("app").hidden = !ok; $("menu").hidden = !ok; $("logoutBtn").hidden = !u;
    $("who").textContent = u ? u.email : "";
    if(u && !ok) msg("loginMsg", "err", "A conta " + esc(u.email) + " não tem acesso. Saia e entre com a conta da AL.");
    else msg("loginMsg", "", "");
    if(ok) start();
  });

  function start(){
    const onErr = what => e => msg("appMsg", "err", "Erro ao ler " + what + ": " + esc(e.code || e.message));
    unsubs.push(db.collection("pedidos").orderBy("dia").onSnapshot(s => {
      pedidos = []; s.forEach(d => { const x = d.data(); x.id = d.id; pedidos.push(x); });
      pedidos.sort((a, b) => a.dia === b.dia ? (a.hora < b.hora ? -1 : 1) : (a.dia < b.dia ? -1 : 1));
      renderAll();
    }, onErr("os agendamentos")));
    unsubs.push(db.collection("lancamentos").orderBy("dia").onSnapshot(s => {
      lanc = []; s.forEach(d => { const x = d.data(); x.id = d.id; lanc.push(x); });
      renderAll();
    }, onErr("o caixa")));
    unsubs.push(db.collection("config").doc("servicos").onSnapshot(d => {
      svcSalvos = d.exists && Array.isArray(d.data().lista);
      servicos = svcSalvos ? d.data().lista : DEFAULTS.slice();
      if(!svcSujo) draft = null;
      renderAll();
    }, onErr("os serviços")));
    route();
  }

  /* ---------- navegação ---------- */
  const VIEWS = ["inicio", "agenda", "caixa", "clientes", "servicos", "relatorios"];
  function current(){ const v = location.hash.replace("#", ""); return VIEWS.includes(v) ? v : "inicio"; }
  function route(){
    const v = current();
    VIEWS.forEach(x => { $("v-" + x).hidden = x !== v; });
    document.querySelectorAll("#menu a").forEach(a => a.toggleAttribute("aria-current", a.dataset.v === v));
    renderAll();
  }
  window.addEventListener("hashchange", route);
  window.addEventListener("beforeunload", e => { if(svcSujo){ e.preventDefault(); e.returnValue = ""; } });
  function renderAll(){
    if($("app").hidden) return;
    const v = current();
    if(v === "inicio") renderPainel();
    else if(v === "agenda") renderAgenda();
    else if(v === "caixa") renderCaixa();
    else if(v === "clientes") renderClientes();
    else if(v === "servicos") renderServicos();
    else renderRelatorios();
  }

  /* =================== PAINEL (gráficos) =================== */
  const S1 = "var(--s1)", S2 = "var(--s2)";
  const FORMA_COR = { pix: "var(--s1)", dinheiro: "var(--s2)", debito: "var(--s3)", credito: "var(--s4)" };
  const brlK = v => v >= 1000 ? "R$ " + (v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : "R$ " + Math.round(v);
  $("dbPeriodo").onchange = renderPainel;
  let resizeT; window.addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if(current() === "inicio") renderPainel(); }, 150); });
  function niceMax(v){ if(v <= 0) return 100; const p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
  function table(head, rows){ return "<table><tr>" + head.map(h => "<th>" + esc(h) + "</th>").join("") + "</tr>" + rows.map(r => "<tr>" + r.map(c => "<td>" + esc(c) + "</td>").join("") + "</tr>").join("") + "</table>"; }
  function tip(card, html, x, y){
    let t = card.querySelector(".vtip"); if(!t){ t = document.createElement("div"); t.className = "vtip"; card.appendChild(t); }
    if(!html){ t.hidden = true; return; }
    t.hidden = false; t.innerHTML = html;
    const cw = card.clientWidth, tw = t.offsetWidth;
    t.style.left = Math.max(8, Math.min(cw - tw - 8, x - tw / 2)) + "px"; t.style.top = Math.max(4, y - t.offsetHeight - 12) + "px";
  }
  /* colunas agrupadas: entradas e despesas no mesmo eixo (mesma unidade) */
  function fluxoChart(card, cats){
    tip(card, "");
    const plot = card.querySelector(".plot"), W = Math.max(300, plot.clientWidth || 600), H = 240, L = 58, R = 6, T = 10, B = 26;
    const max = niceMax(Math.max(0, ...cats.map(c => Math.max(c.ent, c.sai)))), pw = W - L - R, ph = H - T - B;
    const step = pw / cats.length, gw = Math.min(40, step * .72), bw = Math.max(2, (gw - 2) / 2);
    const y = v => T + ph - v / max * ph;
    const bar = (x, v, cor) => { if(v <= 0) return ""; const h = Math.max(2, ph - (y(v) - T)), r = Math.min(4, bw / 2, h);
      const top = T + ph - h; return '<path fill="' + cor + '" d="M' + x + "," + (T + ph) + "V" + (top + r) + "q0,-" + r + " " + r + ",-" + r + "h" + (bw - 2 * r) + "q" + r + ",0 " + r + "," + r + "V" + (T + ph) + 'z"/>'; };
    let svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Entradas e despesas">';
    for(let i = 0; i <= 4; i++){ const v = max / 4 * i, yy = y(v); svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '" stroke="var(--grid)" stroke-width="1"/><text x="' + (L - 8) + '" y="' + (yy + 4) + '" text-anchor="end">' + brlK(v) + "</text>"; }
    const every = Math.ceil(cats.length / Math.max(1, Math.floor(pw / 48)));
    cats.forEach((c, i) => {
      const x0 = L + i * step + (step - gw) / 2;
      svg += '<rect class="hit" data-i="' + i + '" x="' + (L + i * step) + '" y="' + T + '" width="' + step + '" height="' + (ph + B) + '"/><rect class="hl" x="' + (L + i * step) + '" y="' + T + '" width="' + step + '" height="' + ph + '"/>';
      svg += bar(x0, c.ent, S1) + bar(x0 + bw + 2, c.sai, S2);
      if(i % every === 0) svg += '<text x="' + (L + i * step + step / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(c.curto) + "</text>";
    });
    plot.innerHTML = svg + "</svg>";
    plot.querySelectorAll(".hit").forEach(h => {
      const show = e => { const c = cats[+h.dataset.i], r = card.getBoundingClientRect(), hr = h.getBoundingClientRect();
        tip(card, "<b>" + esc(c.longo) + '</b><i style="background:' + S1 + '"></i>Entradas ' + brl(c.ent) + '<br><i style="background:' + S2 + '"></i>Despesas ' + brl(c.sai) + "<br>Saldo " + brl(c.ent - c.sai),
          hr.left - r.left + hr.width / 2, hr.top - r.top + (y(Math.max(c.ent, c.sai)) - T) * hr.height / (ph + B)); };
      h.addEventListener("mouseenter", show); h.addEventListener("click", show);
      h.addEventListener("mouseleave", () => tip(card, ""));
    });
    card.querySelector(".tbody").innerHTML = table(["Período", "Entradas", "Despesas", "Saldo"], cats.filter(c => c.ent || c.sai).map(c => [c.longo, brl(c.ent), brl(c.sai), brl(c.ent - c.sai)]));
  }
  /* barras horizontais de uma cor: o rótulo diz o que é cada barra */
  function hbars(card, items, fmt){
    const plot = card.querySelector(".plot");
    if(!items.length){ plot.innerHTML = '<p class="hint" style="margin:0">Nada no período.</p>'; card.querySelector(".tbody").innerHTML = ""; return; }
    const W = Math.max(280, plot.clientWidth || 400), lw = Math.min(150, W * .38), vw = 92, rowH = 30, H = items.length * rowH;
    const max = Math.max(...items.map(x => x[1])), bw = W - lw - vw - 8;
    let svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img">';
    items.forEach((x, i) => {
      const yy = i * rowH, w = max ? Math.max(3, x[1] / max * bw) : 0, r = Math.min(4, w / 2);
      const nome = x[0].length > 24 ? x[0].slice(0, 23) + "…" : x[0];
      svg += '<text x="0" y="' + (yy + 19) + '" fill="var(--ink-2)" style="fill:var(--ink-2)"><title>' + esc(x[0]) + "</title>" + esc(nome) + "</text>";
      svg += '<path fill="' + (x[3] || S1) + '" d="M' + lw + "," + (yy + 8) + "h" + (w - r) + "q" + r + ",0 " + r + "," + r + "v" + (14 - 2 * r) + "q0," + r + " -" + r + "," + r + "h-" + (w - r) + 'z"/>';
      svg += '<text x="' + (lw + w + 8) + '" y="' + (yy + 19) + '" style="fill:var(--ink)">' + esc(fmt(x)) + "</text>";
    });
    plot.innerHTML = svg + "</svg>";
    card.querySelector(".tbody").innerHTML = table(["", "Total"], items.map(x => [x[0], fmt(x)]));
  }
  function renderPainel(){
    const meses = $("dbPeriodo").value === "12", t = today(), d = new Date(), cats = [];
    if(meses){
      for(let i = 11; i >= 0; i--){ const m = new Date(d.getFullYear(), d.getMonth() - i, 1), k = iso(m).slice(0, 7);
        cats.push({ k: k, curto: MONTHS[m.getMonth()], longo: MONTHS[m.getMonth()] + " de " + m.getFullYear(), ent: 0, sai: 0 }); }
    } else {
      for(let i = 29; i >= 0; i--){ const x = new Date(); x.setDate(x.getDate() - i); const k = iso(x);
        cats.push({ k: k, curto: pad(x.getDate()) + "/" + pad(x.getMonth() + 1), longo: WEEK[x.getDay()] + ", " + br(k), ent: 0, sai: 0 }); }
    }
    const de = meses ? cats[0].k + "-01" : cats[0].k, inR = s => s >= de && s <= t;
    const idx = {}; cats.forEach((c, i) => { idx[c.k] = i; });
    const L = lanc.filter(l => inR(l.dia || ""));
    L.forEach(l => { const c = cats[idx[meses ? l.dia.slice(0, 7) : l.dia]]; if(c) c[l.tipo === "entrada" ? "ent" : "sai"] += +l.valor || 0; });
    const ent = L.filter(l => l.tipo === "entrada"), sai = L.filter(l => l.tipo === "saida");
    const P = pedidos.filter(p => inR(p.dia || "") && p.status !== "bloqueio"), feitos = P.filter(p => p.status === "concluido");
    /* situação e dia da semana contam também os agendamentos que ainda vão acontecer */
    const PA = pedidos.filter(p => (p.dia || "") >= de && p.status !== "bloqueio");
    const lucro = sum(ent) - sum(sai), fat = feitos.reduce((s, p) => s + paidValue(p), 0);
    const prox = pedidos.filter(p => p.dia >= t && (p.status === "pendente" || p.status === "confirmado")).length;
    $("dbStats").innerHTML = stat("Entradas", brl(sum(ent)), "pos") + stat("Lucro", brl(lucro), lucro >= 0 ? "pos" : "neg") +
      stat("Serviços feitos", feitos.length) + stat("Ticket médio", feitos.length ? brl(fat / feitos.length) : "—") + stat("Próximos agendamentos", prox);
    fluxoChart($("vzFluxo"), cats);
    /* formas de pagamento: barra 100% empilhada + legenda com valores */
    const fm = Object.keys(FORMAS).map(k => [k, sum(ent.filter(l => l.forma === k))]).filter(x => x[1] > 0), tot = fm.reduce((s, x) => s + x[1], 0);
    const cf = $("vzFormas");
    cf.querySelector(".plot").innerHTML = !tot ? '<p class="hint" style="margin:0">Nada no período.</p>' :
      '<div class="stack" role="img" aria-label="Formas de pagamento">' + fm.map(x => '<div title="' + FORMAS[x[0]] + " " + brl(x[1]) + '" style="flex:' + x[1] + ";background:" + FORMA_COR[x[0]] + '"></div>').join("") + "</div>" +
      '<div class="stack-leg">' + fm.map(x => '<div><i style="background:' + FORMA_COR[x[0]] + '"></i><span>' + FORMAS[x[0]] + "</span><b>" + brl(x[1]) + "</b><small>" + Math.round(x[1] / tot * 100) + "%</small></div>").join("") + "</div>";
    cf.querySelector(".tbody").innerHTML = tot ? table(["Forma", "Valor", "%"], fm.map(x => [FORMAS[x[0]], brl(x[1]), Math.round(x[1] / tot * 100) + "%"])) : "";
    const ord = ["pendente", "confirmado", "concluido", "cancelado"];
    hbars($("vzSituacao"), ord.map(k => [LABELS[k], PA.filter(p => (p.status || "pendente") === k).length]).filter(x => x[1] > 0), x => String(x[1]));
    const sv = {}; feitos.forEach(p => { const k = svcLabel(p.servico); sv[k] = sv[k] || [k, 0, 0]; sv[k][1]++; sv[k][2] += paidValue(p); });
    hbars($("vzServicos"), Object.values(sv).sort((a, b) => b[1] - a[1]).slice(0, 8), x => x[1] + "× · " + brlK(x[2]));
    const sem = [0, 0, 0, 0, 0, 0, 0]; PA.filter(p => p.status !== "cancelado").forEach(p => { sem[fromIso(p.dia).getDay()]++; });
    hbars($("vzSemana"), [1, 2, 3, 4, 5, 6, 0].map(i => [WEEK[i], sem[i]]).filter(x => x[1] > 0), x => x[1] + (x[1] === 1 ? " carro" : " carros"));
  }

  /* =================== AGENDA =================== */
  $("agFiltro").onchange = renderAgenda;
  $("agStatus").onchange = renderAgenda;
  function renderAgenda(){
    const f = $("agFiltro").value, t = today();
    const d30 = new Date(); d30.setDate(d30.getDate() - 30); const from30 = iso(d30);
    const stF = $("agStatus").value;
    const rows = pedidos.filter(r => (f === "prox" ? r.dia >= t : f === "hoje" ? r.dia === t : f === "30" ? (r.dia >= from30 && r.dia <= t) : true) &&
      (!stF || (r.status || "pendente") === stF));
    if(f === "30" || f === "todos") rows.reverse();
    const fut = pedidos.filter(r => r.dia >= t);
    const hoje = pedidos.filter(r => r.dia === t && r.status !== "cancelado" && r.status !== "bloqueio");
    $("agStats").innerHTML =
      stat("Aguardando confirmação", fut.filter(r => r.status === "pendente").length) +
      stat("Confirmados", fut.filter(r => r.status === "confirmado").length) +
      stat("Carros hoje", hoje.length) +
      stat("Recebido hoje", brl(sum(lanc.filter(l => l.dia === t && l.tipo === "entrada"))), "pos");
    if(!rows.length){ $("agList").innerHTML = '<p class="empty">Nenhum agendamento aqui.' + (stF && f !== "todos" ? " Para ver os antigos, troque “" + $("agFiltro").selectedOptions[0].text + "” por “Todos”." : "") + "</p>"; return; }
    let html = "", last = "";
    rows.forEach(r => {
      if(r.dia !== last){
        last = r.dia; const d = fromIso(r.dia);
        html += '<div class="day"><h3>' + WEEK[d.getDay()] + ", " + d.getDate() + " " + MONTHS[d.getMonth()] + "</h3><span>" + br(r.dia) + (r.dia === t ? " · hoje" : "") + "</span></div>";
      }
      const st = r.status || "pendente", code = r.id.slice(0, 6).toUpperCase();
      html += '<div class="item ' + st + '"><div class="when">' + esc(r.hora) + "<small>até ~" + esc(r.fim || "") + "</small></div>";
      if(st === "bloqueio"){
        html += '<div class="info"><h4>Horário bloqueado <span class="badge s-bloqueio">Bloqueio</span></h4><p>' + esc(r.motivo || "Sem motivo informado") + "</p></div>";
        html += '<div class="actions"><button class="b-red" data-act="unblock" data-id="' + r.id + '">Liberar horário</button></div></div>';
        return;
      }
      const desc = +(r.pago && r.pago.desconto != null ? r.pago.desconto : r.desconto) || 0;
      const pago = r.pago ? '<p class="meta" style="color:#9ff0c2">Recebido ' + brl(r.pago.valor) + (desc ? " · desconto de " + brl(desc) : "") + (r.pago.forma ? " · " + (FORMAS[r.pago.forma] || r.pago.forma) : "") + "</p>"
        : (desc ? '<p class="meta" style="color:#f5b942">Desconto de ' + brl(desc) + " · a receber " + brl(Math.max(0, (+r.valor || 0) - desc)) + "</p>" : "");
      html += '<div class="info"><h4>' + esc(r.nome) + ' <span class="badge s-' + st + '">' + (LABELS[st] || st) + "</span></h4>" +
        "<p>" + esc(svcLabel(r.servico)) + " · " + esc(r.veiculo) + " · " + (r.valor ? brl(r.valor) : "valor a confirmar") + "</p>" +
        (r.carro || r.placa ? "<p>" + esc([r.carro, r.cor, r.placa ? "placa " + r.placa : ""].filter(Boolean).join(" · ")) + "</p>" : "") +
        '<p class="meta">' + (r.whatsapp ? "WhatsApp " + esc(phoneFmt(r.whatsapp)) + " · " : "") + "código " + code + (r.origem === "painel" ? " · marcado pelo painel" : "") + "</p>" + pago + "</div>";
      html += '<div class="actions">';
      if(r.whatsapp) html += '<a class="btn b-wa" target="_blank" rel="noopener" href="' + esc(waLink(r)) + '">WhatsApp do cliente</a>';
      if(st === "pendente") html += '<button class="b-blue" data-act="confirmar" data-id="' + r.id + '">Confirmar</button>';
      if(st === "pendente" || st === "confirmado") html += '<button class="b-green" data-act="concluir" data-id="' + r.id + '">Concluir e receber</button>';
      if(st === "pendente" || st === "confirmado") html += '<button data-act="desconto" data-id="' + r.id + '">Desconto</button>';
      if(st === "concluido" && !r.pago) html += '<button class="b-green" data-act="concluir" data-id="' + r.id + '">Registrar pagamento</button>';
      if(st === "pendente" || st === "confirmado") html += '<button class="b-red" data-act="cancelar" data-id="' + r.id + '">Cancelar e liberar horário</button>';
      html += '<button class="b-red" data-act="excluir" data-id="' + r.id + '">Excluir</button>';
      html += "</div></div>";
    });
    $("agList").innerHTML = html;
  }
  function waLink(r){
    const d = fromIso(r.dia), first = (r.nome || "").split(" ")[0];
    const txt = r.status === "pendente"
      ? "Olá, " + first + "! Aqui é da Estética Automotiva AL. Seu horário de " + WEEK[d.getDay()].toLowerCase() + ", " + br(r.dia) + ", às " + r.hora + " (" + svcLabel(r.servico) + ") está confirmado. Até lá!"
      : "Olá, " + first + "! Aqui é da Estética Automotiva AL.";
    return "https://wa.me/55" + r.whatsapp + "?text=" + encodeURIComponent(txt);
  }
  $("agList").addEventListener("click", e => {
    const b = e.target.closest("button[data-act]"); if(!b) return;
    const r = pedidos.find(x => x.id === b.dataset.id); if(!r) return;
    const act = b.dataset.act, ref = db.collection("pedidos").doc(r.id);
    if(act === "concluir") return openPagamento(r);
    if(act === "desconto"){
      const atual = +r.desconto || 0;
      const txt = prompt("Desconto para " + r.nome + " (serviço de " + brl(r.valor) + ").\nDigite o valor do desconto em R$ (0 para tirar):", atual ? String(atual).replace(".", ",") : "");
      if(txt === null) return;
      const d = Math.round(parseFloat(String(txt).replace(/[^0-9,.-]/g, "").replace(",", ".")) * 100) / 100;
      if(!(d >= 0)) return alert("Valor de desconto inválido.");
      if(r.valor && d > r.valor) return alert("O desconto não pode ser maior que o valor do serviço (" + brl(r.valor) + ").");
      b.disabled = true;
      ref.update({ desconto: d }).catch(err => { b.disabled = false; fail("appMsg")(err); });
      return;
    }
    if(act === "excluir") return excluir(r, b);
    let p;
    if(act === "confirmar") p = ref.update({ status: "confirmado" });
    else {
      const q = act === "cancelar" ? "Cancelar o agendamento de " + r.nome + " e liberar o horário no site?" : "Liberar este horário no site?";
      if(!confirm(q)) return;
      const batch = db.batch();
      (r.blocos || []).forEach(id => batch.delete(db.collection("horarios").doc(id)));
      if(act === "cancelar") batch.update(ref, { status: "cancelado" }); else batch.delete(ref);
      p = batch.commit();
    }
    b.disabled = true;
    p.catch(err => { b.disabled = false; fail("appMsg")(err); });
  });

  /* excluir de vez: apaga o agendamento e libera os horários que ainda são dele
     (de um cancelado, o horário já foi liberado e pode ser de outro cliente agora) */
  function excluir(r, b){
    if(!confirm("Excluir de vez o agendamento de " + r.nome + " (" + br(r.dia) + " às " + r.hora + ")? Não dá para desfazer.")) return;
    const lancId = r.pago && r.pago.lancamento, apagaCaixa = !!lancId && lanc.some(l => l.id === lancId) &&
      confirm("Esse serviço tem " + brl(r.pago.valor) + " lançado no Caixa. Apagar esse valor do Caixa também?\n\nOK = apagar do Caixa · Cancelar = manter no Caixa");
    b.disabled = true;
    const blocos = r.status === "cancelado" ? [] : (r.blocos || []);
    Promise.all(blocos.map(id => db.collection("horarios").doc(id).get())).then(snaps => {
      const batch = db.batch();
      snaps.forEach(x => { if(x.exists && x.data().pedido === r.id) batch.delete(x.ref); });
      if(apagaCaixa) batch.delete(db.collection("lancamentos").doc(lancId));
      batch.delete(db.collection("pedidos").doc(r.id));
      return batch.commit();
    }).catch(err => { b.disabled = false; fail("appMsg")(err); });
  }
  $("limparCancBtn").onclick = () => {
    const canc = pedidos.filter(r => r.status === "cancelado");
    if(!canc.length) return msg("appMsg", "", "Não há agendamentos cancelados.");
    if(!confirm("Excluir de vez " + canc.length + (canc.length === 1 ? " agendamento cancelado?" : " agendamentos cancelados?"))) return;
    const lotes = []; for(let i = 0; i < canc.length; i += 400) lotes.push(canc.slice(i, i + 400));
    Promise.all(lotes.map(l => { const batch = db.batch(); l.forEach(r => batch.delete(db.collection("pedidos").doc(r.id))); return batch.commit(); }))
      .then(() => msg("appMsg", "ok", "Cancelados excluídos."), fail("appMsg"));
  };

  /* concluir e receber: o valor entra no caixa */
  let pagPedido = null;
  $("pForma").innerHTML = Object.keys(FORMAS).map(k => '<option value="' + k + '">' + FORMAS[k] + "</option>").join("");
  function openPagamento(r){
    pagPedido = r;
    $("pagInfo").textContent = r.nome + " · " + svcLabel(r.servico) + " · " + br(r.dia) + " às " + r.hora;
    $("pServico").value = r.valor || "";
    $("pDesconto").value = +r.desconto || "";
    calcRecebido();
    $("pForma").value = "pix";
    $("pDia").value = r.dia <= today() ? today() : r.dia;
    $("pagSemValor").hidden = r.status === "concluido";
    msg("pagMsg", "", ""); $("pagDlg").showModal();
  }
  function calcRecebido(){
    const serv = parseFloat($("pServico").value) || 0, d = parseFloat($("pDesconto").value) || 0;
    $("pValor").value = serv ? Math.max(0, Math.round((serv - d) * 100) / 100) : "";
  }
  $("pServico").addEventListener("input", calcRecebido);
  $("pDesconto").addEventListener("input", calcRecebido);
  $("pagSave").onclick = e => {
    e.preventDefault();
    const r = pagPedido, valor = Math.round(parseFloat($("pValor").value) * 100) / 100;
    const servico = Math.round((parseFloat($("pServico").value) || 0) * 100) / 100;
    const desconto = Math.round((parseFloat($("pDesconto").value) || 0) * 100) / 100;
    if(!(valor > 0)) return msg("pagMsg", "err", "Digite o valor recebido.");
    if(desconto < 0 || (servico && desconto > servico)) return msg("pagMsg", "err", "Desconto inválido para esse serviço.");
    if(!$("pDia").value) return msg("pagMsg", "err", "Escolha a data.");
    const lref = db.collection("lancamentos").doc(), batch = db.batch(), forma = $("pForma").value;
    batch.set(lref, { tipo: "entrada", dia: $("pDia").value, valor: valor, forma: forma, categoria: "Serviço",
      descricao: svcLabel(r.servico) + " — " + r.nome + (desconto ? " (desconto de " + brl(desconto) + ")" : ""), pedido: r.id, criadoEm: firebase.firestore.FieldValue.serverTimestamp() });
    batch.update(db.collection("pedidos").doc(r.id), { status: "concluido", desconto: desconto, pago: { valor: valor, valorServico: servico || r.valor || null, desconto: desconto, forma: forma, lancamento: lref.id } });
    $("pagSave").disabled = true;
    batch.commit().then(() => $("pagDlg").close(), fail("pagMsg")).then(() => { $("pagSave").disabled = false; });
  };
  $("pagSemValor").onclick = () => {
    db.collection("pedidos").doc(pagPedido.id).update({ status: "concluido" }).then(() => $("pagDlg").close(), fail("pagMsg"));
  };

  /* novo agendamento pelo painel */
  const HORAS = []; for(let m = 7 * 60; m <= 17 * 60 + 30; m += 30){ if(m >= LUNCH_START && m < LUNCH_END) continue; HORAS.push(hm(m)); }
  $("nHora").innerHTML = HORAS.map(t => "<option>" + t + "</option>").join("");
  const novoSvc = () => servicos.find(s => s.key === $("nSvc").value);
  function novoPreco(){
    const s = novoSvc(), v = $("nVeic").value;
    $("nValor").value = s ? (v === "SUV / Picape" ? s.suv : v === "Carro de passeio" ? s.passeio : "") : "";
    novoFim();
  }
  function novoFim(){
    const s = novoSvc(); if(!s){ $("nFim").textContent = ""; return; }
    const ini = toMin($("nHora").value), dur = +s.dur || 60;
    $("nFim").textContent = "Duração ±" + durTxt(dur) + " · término previsto ~" + hm(endMin(ini, dur));
  }
  $("nSvc").onchange = novoPreco; $("nVeic").onchange = novoPreco; $("nHora").onchange = novoFim;
  $("nPlaca").oninput = () => { const v = normPlate($("nPlaca").value); if($("nPlaca").value !== v) $("nPlaca").value = v; };
  $("novoBtn").onclick = () => {
    $("nSvc").innerHTML = servicos.filter(s => s.ativo !== false).map(s => '<option value="' + esc(s.key) + '">' + esc(s.chip || svcLabel(s.key)) + "</option>").join("");
    ["nNome","nTel","nCarro","nCor","nPlaca"].forEach(id => { $(id).value = ""; });
    $("nDia").value = nextOpenDay(); $("nHora").value = "09:00"; $("nVeic").value = "Carro de passeio";
    novoPreco(); msg("novoMsg", "", ""); $("novoDlg").showModal();
  };
  $("novoSave").onclick = e => {
    e.preventDefault();
    const s = novoSvc(), nome = $("nNome").value.trim(), tel = normPhone($("nTel").value), dia = $("nDia").value;
    if(nome.length < 2) return msg("novoMsg", "err", "Digite o nome do cliente.");
    if(tel && (tel.length < 10 || tel.length > 11)) return msg("novoMsg", "err", "WhatsApp com DDD, por exemplo (92) 9 8590-7646. Pode deixar vazio.");
    if(!s) return msg("novoMsg", "err", "Escolha o serviço.");
    if(!dia) return msg("novoMsg", "err", "Escolha o dia.");
    const ini = toMin($("nHora").value), dur = +s.dur || 60, blocos = blocksFor(dia, ini, dur);
    const ref = db.collection("pedidos").doc(), batch = db.batch();
    batch.set(ref, { nome: nome, whatsapp: tel, servico: s.key, veiculo: $("nVeic").value, valor: parseInt($("nValor").value, 10) || null,
      carro: $("nCarro").value.trim(), cor: $("nCor").value.trim(), placa: normPlate($("nPlaca").value),
      dia: dia, hora: hm(ini), fim: hm(endMin(ini, dur)), blocos: blocos, status: "confirmado", origem: "painel",
      criadoEm: firebase.firestore.FieldValue.serverTimestamp() });
    blocos.forEach(b => batch.set(db.collection("horarios").doc(b), { dia: dia, hora: b.split("_")[1], pedido: ref.id }));
    $("novoSave").disabled = true;
    Promise.all(blocos.map(b => db.collection("horarios").doc(b).get())).then(snaps => {
      if(snaps.some(x => x.exists)) throw { code: "ocupado" };
      return batch.commit();
    }).then(() => $("novoDlg").close())
      .catch(err => err.code === "ocupado" ? msg("novoMsg", "err", "Já tem agendamento em parte desse horário. Escolha outro horário.") : fail("novoMsg")(err))
      .then(() => { $("novoSave").disabled = false; });
  };

  /* bloquear horário */
  const opts = []; for(let m = 8 * 60; m <= 17 * 60; m += 30){ if(m > LUNCH_START && m < LUNCH_END) continue; opts.push(hm(m)); }
  $("bIni").innerHTML = opts.slice(0, -1).map(t => "<option>" + t + "</option>").join("");
  $("bFim").innerHTML = opts.slice(1).map(t => "<option>" + t + "</option>").join("");
  $("bFim").value = "17:00";
  $("blockBtn").onclick = () => { $("bDia").value = nextOpenDay(); msg("blockMsg", "", ""); $("blockDlg").showModal(); };
  $("blockSave").onclick = e => {
    e.preventDefault();
    const dia = $("bDia").value, ini = toMin($("bIni").value), fim = toMin($("bFim").value);
    if(!dia) return msg("blockMsg", "err", "Escolha o dia.");
    if(fim <= ini) return msg("blockMsg", "err", "O fim precisa ser depois do início.");
    const blocos = []; for(let m = ini; m < fim; m += 30){ if(m >= LUNCH_START && m < LUNCH_END) continue; blocos.push(dia + "_" + hm(m).replace(":", "")); }
    if(!blocos.length) return msg("blockMsg", "err", "Esse intervalo é só o almoço.");
    const ref = db.collection("pedidos").doc(), batch = db.batch();
    batch.set(ref, { status: "bloqueio", motivo: $("bMotivo").value.trim(), dia: dia, hora: hm(ini), fim: hm(fim), blocos: blocos,
                     criadoEm: firebase.firestore.FieldValue.serverTimestamp() });
    blocos.forEach(b => batch.set(db.collection("horarios").doc(b), { dia: dia, hora: b.split("_")[1], pedido: ref.id }));
    $("blockSave").disabled = true;
    Promise.all(blocos.map(b => db.collection("horarios").doc(b).get())).then(snaps => {
      if(snaps.some(s => s.exists)) throw { code: "ocupado" };
      return batch.commit();
    }).then(() => { $("blockDlg").close(); $("bMotivo").value = ""; })
      .catch(err => err.code === "ocupado" ? msg("blockMsg", "err", "Já tem agendamento em parte desse horário. Cancele ou escolha outro intervalo.") : fail("blockMsg")(err))
      .then(() => { $("blockSave").disabled = false; });
  };

  /* =================== CAIXA =================== */
  $("cxMes").value = today().slice(0, 7);
  $("cxMes").onchange = renderCaixa;
  function renderCaixa(){
    const mes = $("cxMes").value || today().slice(0, 7);
    const rows = lanc.filter(l => (l.dia || "").slice(0, 7) === mes).sort((a, b) => a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : 0);
    const ent = rows.filter(l => l.tipo === "entrada"), sai = rows.filter(l => l.tipo === "saida");
    const saldo = sum(ent) - sum(sai);
    let html = stat("Entradas", brl(sum(ent)), "pos") + stat("Saídas", brl(sum(sai)), "neg") + stat("Saldo do mês", brl(saldo), saldo >= 0 ? "pos" : "neg");
    Object.keys(FORMAS).forEach(k => { const v = sum(ent.filter(l => l.forma === k)); if(v) html += stat(FORMAS[k], brl(v)); });
    $("cxStats").innerHTML = html;
    if(!rows.length){ $("cxList").innerHTML = '<p class="empty">Nenhum lançamento neste mês. Ao concluir um serviço na Agenda, o valor entra aqui sozinho.</p>'; return; }
    $("cxList").innerHTML = '<div class="table">' + rows.map(l =>
      '<div class="tr"><span class="d">' + br(l.dia) + "</span><span>" + esc(l.descricao || l.categoria) +
      "<small>" + esc(l.categoria || "") + (l.forma ? " · " + (FORMAS[l.forma] || l.forma) : "") + "</small></span>" +
      '<span class="v ' + (l.tipo === "entrada" ? "in" : "out") + '">' + (l.tipo === "entrada" ? "+ " : "− ") + brl(l.valor) + "</span>" +
      '<button class="b-sm b-red" data-del="' + l.id + '">Apagar</button></div>').join("") + "</div>";
  }
  $("cxList").addEventListener("click", e => {
    const b = e.target.closest("button[data-del]"); if(!b) return;
    const l = lanc.find(x => x.id === b.dataset.del); if(!l || !confirm("Apagar este lançamento de " + brl(l.valor) + "?")) return;
    const batch = db.batch();
    batch.delete(db.collection("lancamentos").doc(l.id));
    const p = l.pedido && pedidos.find(x => x.id === l.pedido);
    if(p && p.pago && p.pago.lancamento === l.id) batch.update(db.collection("pedidos").doc(p.id), { pago: firebase.firestore.FieldValue.delete() });
    batch.commit().catch(fail("appMsg"));
  });
  let lancTipo = "entrada";
  function openLanc(tipo){
    lancTipo = tipo;
    $("lancTitulo").textContent = tipo === "entrada" ? "Nova entrada" : "Nova saída (despesa)";
    $("lCat").innerHTML = (tipo === "entrada" ? CAT_ENTRADA : CAT_SAIDA).map(c => "<option>" + c + "</option>").join("");
    $("lForma").innerHTML = Object.keys(FORMAS).map(k => '<option value="' + k + '">' + FORMAS[k] + "</option>").join("");
    $("lValor").value = ""; $("lDesc").value = ""; $("lDia").value = today();
    msg("lancMsg", "", ""); $("lancDlg").showModal();
  }
  $("entradaBtn").onclick = () => openLanc("entrada");
  $("saidaBtn").onclick = () => openLanc("saida");
  $("lancSave").onclick = e => {
    e.preventDefault();
    const valor = Math.round(parseFloat($("lValor").value) * 100) / 100;
    if(!(valor > 0)) return msg("lancMsg", "err", "Digite o valor.");
    if(!$("lDia").value) return msg("lancMsg", "err", "Escolha a data.");
    $("lancSave").disabled = true;
    db.collection("lancamentos").add({ tipo: lancTipo, dia: $("lDia").value, valor: valor, forma: $("lForma").value, categoria: $("lCat").value,
      descricao: $("lDesc").value.trim(), criadoEm: firebase.firestore.FieldValue.serverTimestamp() })
      .then(() => $("lancDlg").close(), fail("lancMsg")).then(() => { $("lancSave").disabled = false; });
  };

  /* =================== CLIENTES =================== */
  $("cliBusca").oninput = renderClientes;
  function clientes(){
    const map = {}, t = today();
    pedidos.forEach(p => {
      if(p.status === "bloqueio") return;
      const k = p.whatsapp || ("sem-telefone:" + (p.nome || "").toLowerCase().trim());
      const c = map[k] || (map[k] = { whatsapp: p.whatsapp || "", nome: p.nome, carros: {}, pedidos: [], gasto: 0, feitos: 0, ultimo: "", proximo: "" });
      c.nome = p.nome || c.nome;
      if(p.carro || p.placa) c.carros[p.placa || p.carro] = [p.carro, p.cor, p.placa].filter(Boolean).join(" · ");
      c.pedidos.push(p);
      if(p.status === "concluido"){ c.feitos++; c.gasto += paidValue(p); if(p.dia > c.ultimo) c.ultimo = p.dia; }
      if((p.status === "pendente" || p.status === "confirmado") && p.dia >= t && (!c.proximo || p.dia < c.proximo)) c.proximo = p.dia;
    });
    return Object.values(map);
  }
  function renderClientes(){
    const q = $("cliBusca").value.trim().toLowerCase(), qd = digits(q), qa = q.replace(/[^a-z0-9]/g, "");
    let list = clientes();
    const total = list.length;
    if(q) list = list.filter(c => (c.nome || "").toLowerCase().includes(q) || (qd.length >= 3 && c.whatsapp.includes(qd)) ||
      Object.values(c.carros).some(t => t.toLowerCase().includes(q) || (qa && t.toLowerCase().replace(/[^a-z0-9]/g, "").includes(qa))));
    list.sort((a, b) => ((b.proximo || b.ultimo || "") > (a.proximo || a.ultimo || "") ? 1 : -1));
    $("cliResumo").textContent = total + (total === 1 ? " cliente" : " clientes") + (q ? " · " + list.length + " encontrado(s)" : "") + ". A lista é montada sozinha com os agendamentos.";
    if(!list.length){ $("cliList").innerHTML = '<p class="empty">' + (q ? "Nenhum cliente encontrado." : "Os clientes aparecem aqui depois do primeiro agendamento.") + "</p>"; return; }
    $("cliList").innerHTML = list.map(c => {
      const carros = Object.values(c.carros);
      const hist = c.pedidos.slice().sort((a, b) => a.dia < b.dia ? 1 : -1).map(p =>
        '<div class="hist"><span>' + br(p.dia) + "</span><span>" + esc(svcLabel(p.servico)) + ' <span class="badge s-' + esc(p.status) + '">' + (LABELS[p.status] || esc(p.status)) + "</span>" +
        (p.placa || p.carro ? '<br><small style="color:var(--ink-3)">' + esc([p.carro, p.placa].filter(Boolean).join(" · ")) + "</small>" : "") + "</span><b>" + (p.status === "concluido" ? brl(paidValue(p)) : "") + "</b></div>").join("");
      return '<details class="cli"><summary><div><h4>' + esc(c.nome) + '</h4><div class="sub">' +
        esc([c.whatsapp ? phoneFmt(c.whatsapp) : "sem WhatsApp", carros.join(" | ")].filter(Boolean).join(" · ")) + "</div>" +
        '<div class="sub">' + c.feitos + (c.feitos === 1 ? " serviço feito" : " serviços feitos") + (c.ultimo ? " · último em " + br(c.ultimo) : "") + (c.proximo ? " · próximo em " + br(c.proximo) : "") + "</div></div>" +
        '<div class="tot">' + brl(c.gasto) + "<small>total gasto</small></div></summary>" +
        '<div class="body">' + (c.whatsapp ? '<p style="margin:12px 0"><a class="btn b-wa b-sm" target="_blank" rel="noopener" href="https://wa.me/55' + esc(c.whatsapp) + '">WhatsApp</a></p>' : "") + hist + "</div></details>";
    }).join("");
  }

  /* =================== SERVIÇOS =================== */
  const DURS = []; for(let m = 30; m <= 360; m += 30) DURS.push(m);
  function renderServicos(){
    if(!draft) draft = JSON.parse(JSON.stringify(servicos));
    if(!svcSalvos && !$("svcMsg").innerHTML) msg("svcMsg", "", "O site ainda usa a lista escrita no código. Confira os serviços abaixo e clique em <strong>Salvar no site</strong> para passar a mudar preços e serviços por aqui.");
    if(!draft.length){ $("svcList").innerHTML = '<p class="empty">Nenhum serviço. Clique em “+ Novo serviço”.</p>'; return; }
    const f = (i, k, label, type, extra) => "<label>" + label + '<input data-i="' + i + '" data-k="' + k + '" type="' + (type || "text") + '" value="' + esc(draft[i][k]) + '" ' + (extra || "") + " /></label>";
    $("svcList").innerHTML = draft.map((s, i) => '<div class="svc-ed' + (s.ativo === false ? " off" : "") + '">' +
      '<div class="svc-ed-top"><b>' + esc(s.tag ? s.tag + " · " + s.titulo : s.titulo || "Novo serviço") + '</b><span class="sp"></span>' +
      '<label class="inline"><input type="checkbox" data-i="' + i + '" data-k="ativo"' + (s.ativo !== false ? " checked" : "") + " /> Ativo</label>" +
      '<button type="button" class="b-sm" data-mv="-1" data-i="' + i + '"' + (i ? "" : " disabled") + ' title="Subir">↑</button>' +
      '<button type="button" class="b-sm" data-mv="1" data-i="' + i + '"' + (i < draft.length - 1 ? "" : " disabled") + ' title="Descer">↓</button>' +
      '<button type="button" class="b-sm b-red" data-rm="' + i + '">Remover</button></div>' +
      '<div class="grid4">' +
        '<label>Tipo<select data-i="' + i + '" data-k="grupo"><option value="servico"' + (s.grupo !== "combo" ? " selected" : "") + '>Serviço</option><option value="combo"' + (s.grupo === "combo" ? " selected" : "") + ">Combo</option></select></label>" +
        f(i, "passeio", "Passeio (R$)", "number", 'min="0" step="1" inputmode="numeric"') +
        f(i, "suv", "SUV (R$)", "number", 'min="0" step="1" inputmode="numeric"') +
        '<label>Duração<select data-i="' + i + '" data-k="dur">' + DURS.map(m => '<option value="' + m + '"' + (+s.dur === m ? " selected" : "") + ">" + durTxt(m) + "</option>").join("") + "</select></label>" +
      "</div>" +
      '<div class="grid2">' + f(i, "titulo", "Nome do serviço", "text", 'maxlength="80"') + f(i, "tag", "Etiqueta (ex.: Combo 5)", "text", 'maxlength="20"') + "</div>" +
      '<div class="grid2">' + f(i, "chip", "Nome curto no agendamento", "text", 'maxlength="40"') + f(i, "destaque", "Selo de destaque (opcional)", "text", 'maxlength="20" placeholder="Ex.: Mais vendido"') + "</div>" +
      (s.grupo !== "combo" ? f(i, "nota", "Frase curta no card (opcional)", "text", 'maxlength="60"') +
        '<label>Descrição<textarea data-i="' + i + '" data-k="descricao" maxlength="400">' + esc(s.descricao || "") + "</textarea></label>" : "") +
      '<label>O que está incluso (um por linha)<textarea data-i="' + i + '" data-k="itens">' + esc((s.itens || []).join("\n")) + "</textarea></label>" +
      "</div>").join("");
  }
  function svcEdit(el){
    const i = el.dataset.i, k = el.dataset.k; if(i == null || !k) return;
    const s = draft[+i];
    if(k === "ativo") s.ativo = el.checked;
    else if(k === "itens") s.itens = el.value.split("\n").map(t => t.trim()).filter(Boolean);
    else if(k === "passeio" || k === "suv" || k === "dur") s[k] = parseInt(el.value, 10) || 0;
    else s[k] = el.value;
    svcSujo = true;
    if(k === "ativo" || k === "grupo") renderServicos();
  }
  $("svcList").addEventListener("input", e => { if(e.target.tagName !== "SELECT" && e.target.type !== "checkbox") svcEdit(e.target); });
  $("svcList").addEventListener("change", e => { if(e.target.tagName === "SELECT" || e.target.type === "checkbox") svcEdit(e.target); });
  $("svcList").addEventListener("click", e => {
    const mv = e.target.closest("[data-mv]"), rm = e.target.closest("[data-rm]");
    if(mv){ const i = +mv.dataset.i, j = i + +mv.dataset.mv; [draft[i], draft[j]] = [draft[j], draft[i]]; svcSujo = true; renderServicos(); }
    if(rm){ const i = +rm.dataset.rm; if(confirm("Remover “" + (draft[i].titulo || "serviço") + "”? Se for só tirar do ar, desmarque Ativo.")){ draft.splice(i, 1); svcSujo = true; renderServicos(); } }
  });
  $("svcNovo").onclick = () => {
    if(!draft) draft = JSON.parse(JSON.stringify(servicos));
    draft.push({ key: "", grupo: "combo", tag: "", titulo: "", chip: "", passeio: 0, suv: 0, dur: 60, ativo: true, destaque: "", nota: "", descricao: "", itens: [] });
    svcSujo = true; renderServicos();
    const eds = document.querySelectorAll(".svc-ed"); eds[eds.length - 1].scrollIntoView({ behavior: "smooth", block: "center" });
  };
  $("svcSalvar").onclick = () => {
    if(!draft) draft = JSON.parse(JSON.stringify(servicos));
    for(const s of draft){
      s.titulo = (s.titulo || "").trim(); s.tag = (s.tag || "").trim(); s.chip = (s.chip || "").trim();
      if(!s.titulo) return msg("svcMsg", "err", "Todo serviço precisa de um nome.");
      if(!(s.passeio > 0) || !(s.suv > 0)) return msg("svcMsg", "err", "Preencha os preços de passeio e SUV de “" + esc(s.titulo) + "”.");
      if(!s.chip) s.chip = s.tag ? s.tag + " · " + s.titulo : s.titulo;
    }
    if(!draft.some(s => s.ativo !== false)) return msg("svcMsg", "err", "Deixe pelo menos um serviço ativo.");
    /* o "key" é o nome guardado nos agendamentos: nunca muda depois de criado */
    const used = new Set(draft.filter(s => s.key).map(s => s.key));
    draft.forEach(s => {
      if(s.key) return;
      const base = ((s.tag ? s.tag + ": " : "") + s.titulo).slice(0, 76); let k = base, n = 2;
      while(used.has(k)) k = base + " " + n++;
      s.key = k; used.add(k);
    });
    $("svcSalvar").disabled = true;
    db.collection("config").doc("servicos").set({ lista: draft, atualizadoEm: firebase.firestore.FieldValue.serverTimestamp() })
      .then(() => { svcSujo = false; draft = null; msg("svcMsg", "ok", "Salvo. O site já mostra a lista nova."); renderServicos(); }, fail("svcMsg"))
      .then(() => { $("svcSalvar").disabled = false; });
  };

  /* =================== RELATÓRIOS =================== */
  $("rpPeriodo").onchange = () => {
    const c = $("rpPeriodo").value === "custom"; $("rpDe").hidden = !c; $("rpAte").hidden = !c;
    if(c && !$("rpDe").value){ const d = new Date(); $("rpAte").value = iso(d); d.setDate(1); $("rpDe").value = iso(d); }
    renderRelatorios();
  };
  $("rpDe").onchange = renderRelatorios; $("rpAte").onchange = renderRelatorios;
  function periodo(){
    const v = $("rpPeriodo").value, d = new Date();
    if(v === "mes") return [iso(new Date(d.getFullYear(), d.getMonth(), 1)), iso(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
    if(v === "mesant") return [iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)), iso(new Date(d.getFullYear(), d.getMonth(), 0))];
    if(v === "30"){ const a = new Date(); a.setDate(a.getDate() - 29); return [iso(a), iso(d)]; }
    if(v === "ano") return [d.getFullYear() + "-01-01", d.getFullYear() + "-12-31"];
    return [$("rpDe").value || today(), $("rpAte").value || today()];
  }
  function bars(el, items, kind){
    const max = Math.max(0, ...items.map(x => x[1]));
    $(el).innerHTML = items.length ? items.map(x => '<div class="bar"><span title="' + esc(x[0]) + '">' + esc(x[0]) + '</span><div class="track"><div class="fill ' + (kind || "") + '" style="width:' +
      (max ? Math.max(2, x[1] / max * 100) : 0) + '%"></div></div><b>' + esc(x[2] || brl(x[1])) + "</b></div>").join("")
      : '<p class="hint" style="margin:0">Nada no período.</p>';
  }
  function renderRelatorios(){
    const [de, ate] = periodo(), inR = d => d >= de && d <= ate;
    const L = lanc.filter(l => inR(l.dia || "")), P = pedidos.filter(p => inR(p.dia || "") && p.status !== "bloqueio");
    const ent = L.filter(l => l.tipo === "entrada"), sai = L.filter(l => l.tipo === "saida");
    const feitos = P.filter(p => p.status === "concluido"), canc = P.filter(p => p.status === "cancelado");
    const fatServ = feitos.reduce((s, p) => s + paidValue(p), 0), lucro = sum(ent) - sum(sai);
    $("rpStats").innerHTML = stat("Entradas", brl(sum(ent)), "pos") + stat("Despesas", brl(sum(sai)), "neg") + stat("Lucro", brl(lucro), lucro >= 0 ? "pos" : "neg") +
      stat("Serviços feitos", feitos.length) + stat("Ticket médio", feitos.length ? brl(fatServ / feitos.length) : "—") + stat("Cancelados", canc.length);
    /* por dia (até 2 meses) ou por mês */
    const porMes = (fromIso(ate) - fromIso(de)) / 864e5 > 62, byKey = {};
    ent.forEach(l => { const k = porMes ? l.dia.slice(0, 7) : l.dia; byKey[k] = (byKey[k] || 0) + (+l.valor || 0); });
    bars("rpTempo", Object.keys(byKey).sort().map(k => [porMes ? MONTHS[+k.slice(5, 7) - 1] + "/" + k.slice(2, 4) : br(k).slice(0, 5) + " " + WEEK[fromIso(k).getDay()].slice(0, 3).toLowerCase(), byKey[k]]));
    const fm = {}; ent.forEach(l => { const k = FORMAS[l.forma] || "Outro"; fm[k] = (fm[k] || 0) + (+l.valor || 0); });
    bars("rpFormas", Object.entries(fm).sort((a, b) => b[1] - a[1]));
    const sv = {}; feitos.forEach(p => { const k = svcLabel(p.servico); sv[k] = sv[k] || [0, 0]; sv[k][0]++; sv[k][1] += paidValue(p); });
    bars("rpServicos", Object.entries(sv).sort((a, b) => b[1][0] - a[1][0]).slice(0, 10).map(([k, v]) => [k, v[0], v[0] + "× · " + brl(v[1])]));
    const dp = {}; sai.forEach(l => { const k = l.categoria || "Outros"; dp[k] = (dp[k] || 0) + (+l.valor || 0); });
    bars("rpDespesas", Object.entries(dp).sort((a, b) => b[1] - a[1]), "out");
  }
})();
