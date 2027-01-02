{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const meses=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const mesesL=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const hoje=new Date();hoje.setHours(0,0,0,0);
const Y=hoje.getFullYear(),M=hoje.getMonth(),D=hoje.getDate();
const pd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const fmtD=s=>{const d=pd(s);return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`};
const diaNoMes=(dia,y,m)=>Math.min(dia,new Date(y,m+1,0).getDate());
// janela de confirmação do próprio site (no lugar do confirm do navegador)
const confirmar=(msg,{ok='Excluir',titulo='Confirmar exclusão',perigo=true}={})=>new Promise(res=>{
 const d=document.createElement('div');d.className='cfm';d.innerHTML=`<div class="cfb" role="alertdialog" aria-modal="true" aria-labelledby="cft" aria-describedby="cfm"><h2 id="cft">${titulo}</h2><p id="cfm">${msg}</p><div class="cff"><button type="button" data-n>Cancelar</button><button type="button" data-s class="${perigo?'dngp':'pri'}">${ok}</button></div></div>`;
 const fim=v=>{d.remove();document.removeEventListener('keydown',k,true);res(v)},k=e=>{if(e.key==='Escape'){e.stopPropagation();fim(false)}};
 d.onclick=e=>{if(e.target===d||e.target.closest('[data-n]'))fim(false);else if(e.target.closest('[data-s]'))fim(true)};
 document.addEventListener('keydown',k,true);document.body.append(d);d.querySelector('[data-n]').focus()});
const toast=t=>{const e=$('toast');e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,2600)};

const cfg=window.CONFIG||{};
if(!cfg.supabaseUrl||!cfg.supabaseKey||!window.supabase){
 document.body.innerHTML='<p style="padding:24px;font-family:sans-serif">Configuração pendente: preencha config.js com a URL e a chave pública do Supabase.</p>';
 throw new Error('config');
}
const sb=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseKey);

// ---------- estado ----------
let contratosTodos=[];let loc=null;
let imoveis=[],inquilinos=[],contratos=[],pagamentos=[],imv=[],avisos=[];
const rot={pago:'Pago',pend:'A vencer',atr:'Atrasado',vago:'Vago',fora:'Sem parcela'};
const cor={pago:'var(--ok)',pend:'var(--warn)',atr:'var(--red)',fora:'var(--mut)'};
const refMes=iso(new Date(Y,M,1));

const carregar=async()=>{
 const [a,b,c,d,lr]=await Promise.all([
  sb.from('imoveis').select('*').order('tipo').order('ordem').order('nome'),
  sb.from('inquilinos').select('*').order('nome'),
  sb.from('contratos').select('*').order('inicio',{ascending:false}),
  sb.from('pagamentos').select('*').eq('referencia',refMes),
  sb.from('locador').select('*').eq('id',1).maybeSingle()
 ]);loc=lr&&!lr.error?lr.data:null;
 const e=a.error||b.error||c.error||d.error;
 if(e){$('units').innerHTML=`<p class="err">Não foi possível carregar os dados: ${esc(e.message)}</p>`;fit();return}
 imoveis=a.data;inquilinos=b.data;contratosTodos=c.data;contratos=c.data.filter(x=>x.ativo&&!x.assinatura_pendente);pagamentos=d.data.filter(p=>!p.avulso);
 montar();
};

const montar=()=>{
 imv=imoveis.map(m=>{
  const c=contratos.find(x=>x.imovel_id===m.id);
  const q=c&&inquilinos.find(x=>x.id===c.inquilino_id);
  const o={m,c,q,n:m.nome,inq:q?q.nome:null};
  if(!c){o.st='vago';return o}
  o.dia=c.dia_vencimento;o.fim=pd(c.fim);
  const dv=diaNoMes(o.dia,Y,M);
  const k=parcelaDe(c,Y,M);
  o.st=pagamentos.some(p=>p.contrato_id===c.id)?'pago':k<1||k>parcelas(c)?'fora':(dv<D?'atr':'pend');
  o.dv=dv;o.diasFim=Math.round((o.fim-hoje)/864e5);
  return o});
 const ocup=imv.filter(i=>i.c);
 avisos=[
  ...ocup.filter(i=>i.st==='atr').map(i=>({k:'atr',i,c:'var(--red)',t:`Aluguel atrasado · ${i.n}`,d:`${i.inq}, venceu dia ${i.dv}`})),
  ...ocup.filter(i=>i.st==='pend'&&i.dv-D<=5).map(i=>({k:'venc',i,c:'var(--warn)',t:i.dv===D?`Vence hoje · ${i.n}`:`Vence em ${i.dv-D} dias · ${i.n}`,d:`${i.inq}, dia ${i.dv}`})),
  ...ocup.filter(i=>i.c.uc_pendente).map(i=>({k:'uc',i,c:'var(--warn)',t:`Registrar unidade consumidora · ${i.n}`,d:`Novo inquilino: ${i.inq}`})),
  ...ocup.filter(i=>i.diasFim<=35).map(i=>({k:'fim',i,c:i.diasFim<0?'var(--red)':'var(--warn)',t:i.diasFim<0?`Contrato vencido · ${i.n}`:`Contrato termina · ${i.n}`,d:`${i.inq}, em ${fmtD(i.c.fim)}`}))
 ].map(a=>({...a,id:a.k+':'+a.i.m.id}));
 renderPainel();renderAvisos();cal();renderCad();renderContratos();carregarRec();carregarHist();fit();notificar();
};


// ---------- painel ----------
const card=(i,ix)=>{
 const a=`class="unit" data-i="${ix}" id="u${ix}" tabindex="0" role="button" aria-haspopup="menu" aria-expanded="false"`;
 if(!i.c)return `<article ${a}><div class="h"><span class="n">${esc(i.n)}</span><span class="tag vago">Vago</span></div><div class="det"><div class="mut sm">Sem inquilino</div></div></article>`;
 return `<article ${a}>
 <div class="h"><span class="n">${esc(i.n)}</span><span class="tag ${i.st}">${rot[i.st]}</span></div>
 <div class="det"><div>${esc(i.inq)}</div>
 <div class="mut sm">Vence todo dia ${i.dia}</div>
 <div class="sm ${i.diasFim<=35?'c':'mut'}">Contrato até ${meses[i.fim.getMonth()]}/${String(i.fim.getFullYear()).slice(2)}</div></div>
</article>`};
const renderPainel=()=>{
 if(!imv.length){$('units').innerHTML='<p class="empty">Nenhum imóvel encontrado.</p>';return}
 $('units').innerHTML=[['Apartamentos','apartamento'],['Lojas','loja']].map(([t,tp])=>{
  const h=imv.map((i,ix)=>i.m.tipo===tp?card(i,ix):'').join('');
  return h?`<h2 class="gt">${t}</h2><div class="units">${h}</div>`:''}).join('');
};
// ---------- histórico de ações (fica no banco, visível para todos os usuários) ----------
const eu={email:'',nome:''};let hist=[],histTodos=false;
const rotuloCon=c=>{const m=imoveis.find(x=>x.id===c?.imovel_id),q=inquilinos.find(x=>x.id===c?.inquilino_id);return [m?.nome,q?.nome].filter(Boolean).join(' · ')};
const refCurta=r=>{const d=pd(r);return mesesL[d.getMonth()].slice(0,3)+'/'+String(d.getFullYear()).slice(2)};
const descreve=(t,d,novo,del)=>{d=d||{};const v=del?'Excluiu':novo?({inquilinos:'Cadastrou',pagamentos:'Registrou'}[t]||'Criou'):'Editou';
 if(t==='inquilinos')return `${v} inquilino · ${d.nome||''}`;
 if(t==='imoveis')return `${v} imóvel · ${d.nome||''}`;
 if(t==='lancamentos')return `${v} saída · ${d.descricao||''} · ${brl(d.valor)}`;
 if(t==='saidas_fixas')return `${v} saída fixa · ${d.nome||''} · ${regraTxt(d)}`;
 if(t==='salario_minimo')return `${v} salário mínimo · ${d.ano} · ${brl(d.valor)}`;
 if(t==='locador')return 'Editou os dados do locador';
 if(t==='contratos')return `${v} contrato · ${rotuloCon(d)}`;
 if(t==='pagamentos'){const c=contratosTodos.find(x=>x.id===d.contrato_id);return `${v} pagamento${d.avulso?' avulso':''} · ${rotuloCon(c)} · ${d.avulso?esc(d.descricao||''):refCurta(d.referencia)} · ${brl(d.valor)}`}
 return `${v} registro`};
const registrar=async acao=>{try{await sb.from('historico').insert({acao,usuario:eu.nome||eu.email})}catch(e){}carregarHist()};
const carregarHist=async()=>{const r=await sb.from('historico').select('*').order('quando',{ascending:false}).limit(50);hist=r.error?[]:r.data;renderHist()};
const quandoTxt=q=>new Date(q).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).replace(',','');
const renderHist=()=>{const l=histTodos?hist:hist.slice(0,6);
 $('hist').innerHTML=(l.length?l.map(h=>`<li><b>${esc(h.acao)}</b><span class="hl"><span>${esc(h.usuario||'')}</span><span>${esc(quandoTxt(h.quando))}</span></span></li>`).join(''):'<li class="mut">Nenhuma ação registrada ainda.</li>')
  +(hist.length>6?`<li class="hm"><button type="button" class="vmais" id="hMais">${histTodos?'Ver menos':`+ Ver mais (${hist.length-6})`}</button></li>`:'');
 if($('hMais'))$('hMais').onclick=()=>{histTodos=!histTodos;renderHist();fit()}};
const badge=(id,n)=>{const t=$('t-'+id);if(!t)return;let b=t.querySelector('.bdg');if(!n){b&&b.remove();return}if(!b){b=document.createElement('span');b.className='bdg';t.appendChild(b)}b.textContent=n>99?'99+':n;t.setAttribute('aria-label',t.textContent.replace(/\d+\+?$/,'').trim()+` (${n} pendente${n>1?'s':''})`)};
const renderAvisos=()=>{
 $('alerts').innerHTML=avisos.length?avisos.map((a,ax)=>`<li style="--c:${a.c}" data-a="${ax}" tabindex="0" role="button" aria-haspopup="menu"><b>${esc(a.t)}</b><span>${esc(a.d)}</span></li>`).join(''):'<li style="--c:var(--ok)">Nenhum aviso hoje.</li>';
};

// ---------- calendário ----------
let cy=Y,cm=M,pick=null;
const eventos=(y,m)=>{const ev=[],ini=new Date(y,m,1),fimM=new Date(y,m+1,0);
 imv.forEach((i,ix)=>{if(!i.c)return;
  const ci=pd(i.c.inicio);
  if(ci<=fimM&&i.fim>=ini){const atual=y===Y&&m===M;const d=diaNoMes(i.dia,y,m);
   ev.push({d,ix,c:atual?cor[i.st]:'var(--blue)',t:i.n,x:atual?` · aluguel ${rot[i.st].toLowerCase()}`:' · vencimento do aluguel'})}
  if(i.fim.getFullYear()===y&&i.fim.getMonth()===m)ev.push({d:i.fim.getDate(),ix,c:'var(--red)',t:'Fim contrato · '+i.n,x:''});
 });return ev};
const cal=()=>{
 $('calt').textContent=mesesL[cm][0].toUpperCase()+mesesL[cm].slice(1)+' de '+cy;
 const ev=eventos(cy,cm),ini=new Date(cy,cm,1).getDay(),dim=new Date(cy,cm+1,0).getDate(),prevDim=new Date(cy,cm,0).getDate();
 const cells=Math.ceil((ini+dim)/7)*7;let h=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(w=>`<div class="wd">${w}</div>`).join('');
 for(let k=0;k<cells;k++){const d=k-ini+1;
  if(d<1||d>dim){h+=`<div class="d out"><span class="num">${d<1?prevDim+d:d-dim}</span></div>`;continue}
  const es=ev.filter(e=>e.d===d),td=cy===Y&&cm===M&&d===D;
  h+=`<div class="d${td?' today':''}${pick===d?' pick':''}" data-d="${d}"><span class="num">${d}</span><div class="evs">${es.map(e=>`<div class="ev" style="--c:${e.c}" data-i="${e.ix}" tabindex="0" role="button" aria-haspopup="menu" title="${esc(e.t+e.x)}">${esc(e.t)}</div>`).join('')}</div></div>`}
 $('cgrid').innerHTML=h;
 const es=pick?ev.filter(e=>e.d===pick):[];
 $('cday').innerHTML=pick?(es.length?es.map(e=>`<div class="ev" style="--c:${e.c}" data-i="${e.ix}" tabindex="0" role="button" aria-haspopup="menu">Dia ${pick} · ${esc(e.t)}<span class="x">${esc(e.x)}</span></div>`).join(''):`<p class="mut sm">Nada no dia ${pick}.</p>`):'';
 fit();
};
const mudar=n=>{if(n===0){cy=Y;cm=M}else{const d=new Date(cy,cm+n,1);cy=d.getFullYear();cm=d.getMonth()}pick=null;cal()};
$('cprev').onclick=()=>mudar(-1);$('cnext').onclick=()=>mudar(1);$('choje').onclick=()=>mudar(0);
const mob=matchMedia('(max-width:600px)');
$('cgrid').addEventListener('click',e=>{if(!mob.matches)return;const c=e.target.closest('.d[data-d]');if(!c)return;pick=+c.dataset.d===pick?null:+c.dataset.d;cal()});

// ---------- cadastros ----------
const renderCad=()=>{
 // ativo = vinculado a um contrato ativo (automático)
 const IC={casa:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',doc:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',din:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',loja:'<path d="M3 9l1.5-5h15L21 9"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M5 13v8h14v-8"/>',tel:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>'};
 const ic=k=>`<svg class="ti" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
 const WA=WA_ICON;
 const wa=t=>{const d=so(t||'');return d.length>=10?'https://wa.me/'+(d.length<=11?'55'+d:d):''};
 const li=q=>{const i=imv.find(x=>x.q&&x.q.id===q.id),ult=contratosTodos.filter(x=>x.inquilino_id===q.id).sort((a,b)=>a.fim<b.fim?1:-1)[0];
  const ch=[];
  if(i){const loja=i.m.tipo==='loja',cod=i.n.replace(/^(apto|apartamento|loja)\s*/i,'');
   ch.push(`<span class="ch" title="${esc(i.n)}">${ic(loja?'loja':'casa')}${esc(cod)}</span>`);
   ch.push(`<span class="ch ${i.diasFim<0?'atr':i.diasFim<=35?'pend':''}" title="${i.diasFim<0?'Contrato vencido':'Fim do contrato'}">${ic('doc')}${fmtD(i.c.fim)}</span>`);
   ch.push(`<span class="ch ${i.st==='atr'?'atr':i.st==='pend'&&i.dv-D<=5?'pend':''}" title="${i.st==='atr'?'Aluguel em atraso':i.st==='pago'?'Aluguel do mês pago':'Aluguel a vencer'}">${ic('din')}dia ${i.dia}</span>`)}
  else if(ult)ch.push(`<span class="ch" title="Contrato encerrado">${ic('doc')}${fmtD(ult.fim)}</span>`);
  const w=wa(q.telefone);
  if(!ch.length)ch.push('<span class="ch" title="Sem contrato">Sem contrato</span>');
  if(w)ch.push(`<a class="ch wa" href="${w}" target="_blank" rel="noopener" title="WhatsApp" aria-label="Abrir WhatsApp de ${esc(q.nome)}">${WA}</a>`);
  return `<div class="it" data-q="${q.id}"><div><b>${esc(q.nome)}</b><div class="chs">${ch.join('')}</div></div>
  <div class="acts"><button type="button" data-ed="inq" data-id="${q.id}">Editar</button></div></div>`};
 const at=inquilinos.filter(q=>contratos.some(x=>x.inquilino_id===q.id)),de=inquilinos.filter(q=>!at.includes(q));
 $('nAt').textContent=at.length;$('nDe').textContent=de.length;
 $('lInq').innerHTML=at.length?at.map(li).join(''):'<p class="mut" style="padding:12px 0">Nenhum inquilino com contrato ativo.</p>';
 $('lInqD').innerHTML=de.length?de.map(li).join(''):'<p class="mut" style="padding:12px 0">Nenhum contrato encerrado.</p>';
};
$('inquilinos').addEventListener('click',e=>{const b=e.target.closest('button[data-ed]');if(!b)return;const id=b.dataset.id;
 ({imo:()=>formImovel(imoveis.find(x=>x.id===id)),inq:()=>formInquilino(inquilinos.find(x=>x.id===id)),novocon:()=>formContrato(null,{imovel_id:id})})[b.dataset.ed]()});
$('nCon2').onclick=()=>formContrato();
// ---------- ficha de cadastro (para enviar ao interessado) ----------
$('nFicha').onclick=()=>{const f=$('mform');
 f.innerHTML=`<h2>Ficha de cadastro</h2><p class="mut sm">Gera uma ficha em PDF com os documentos e informações que o interessado precisa enviar.</p><label><span>Para</span><select id="fx_tipo"><option value="PF">Pessoa física</option><option value="PJ">Pessoa jurídica</option></select></label><label><span>Imóvel (opcional)</span><select id="fx_imo"><option value="">Não informar</option>${imoveis.map(m=>`<option value="${esc(m.id)}">${esc(m.nome)}</option>`).join('')}</select></label><div class="ft"><button type="button" id="fcan">Cancelar</button><button type="submit" class="pri">Gerar ficha</button></div>`;
 f.className='larg';$('modal').hidden=false;seletorPessoa($('fx_tipo'),()=>{});f.querySelector('.seg button[aria-checked=true]').focus();const fecha=()=>{$('modal').hidden=true;f.onsubmit=null};$('fcan').onclick=fecha;
 f.onsubmit=e=>{e.preventDefault();const pj=$('fx_tipo').value==='PJ',m=imoveis.find(x=>x.id===$('fx_imo').value);fecha();docFicha(pj,m)}};
const docFicha=(pj,m)=>{
 const L=(r,w)=>`<div class="fl${w?' '+w:''}"><span>${r}</span><i></i></div>`;
 const docs=pj?['Contrato social e última alteração (ou certificado MEI)','Cartão CNPJ atualizado','RG e CPF (ou CNH) do sócio ou representante que vai assinar','Comprovante de endereço da empresa','Comprovante de faturamento (últimos 3 meses) ou declaração de Imposto de Renda']
  :['RG e CPF (ou CNH)','Comprovante de residência atual','Comprovante de renda (3 últimos contracheques, extrato ou declaração de Imposto de Renda)','Certidão de casamento ou de união estável, se houver'];
 const dados=pj?[L('Razão social','w2'),L('Nome fantasia'),L('CNPJ'),L('Ramo de atividade','w2'),L('Telefone / WhatsApp'),L('E-mail')]
  :[L('Nome completo','w2'),L('CPF'),L('RG / órgão emissor'),L('Data de nascimento'),L('Nacionalidade'),L('Estado civil'),L('Profissão'),L('Telefone / WhatsApp'),L('E-mail')];
 const end=[L('Logradouro (rua, avenida...)','w2'),L('Número'),L('Complemento'),L('Bairro'),L('Cidade / UF'),L('CEP')];
 abrirDoc(`<div class="fc" contenteditable="true">
 <h3>FICHA DE CADASTRO DE INQUILINO</h3><p class="sub">${pj?'Pessoa jurídica':'Pessoa física'}${m?' · Imóvel: '+esc(m.nome):''}</p>
 <h4>1. Documentos para enviar (cópia ou foto legível)</h4><ul class="ck">${docs.map(d=>`<li>${d}</li>`).join('')}</ul>
 <h4>2. ${pj?'Dados da empresa':'Dados pessoais'}</h4><div class="fg">${dados.join('')}</div>
 <h4>3. ${pj?'Endereço da empresa':'Endereço atual'}</h4><div class="fg">${end.join('')}</div>
 ${pj?`<h4>4. Representante que vai assinar o contrato</h4><div class="fg">${[L('Nome completo','w2'),L('CPF'),L('RG / órgão emissor'),L('Cargo'),L('Telefone / WhatsApp')].join('')}</div>`
  :`<h4>4. Contato de emergência</h4><div class="fg">${[L('Nome'),L('Parentesco / relação'),L('Telefone')].join('')}</div>`}
 <h4>5. Referências</h4><div class="fg">${[L('Nome'),L('Telefone'),L('Nome'),L('Telefone')].join('')}</div>
 <p class="dec">Declaro que as informações acima são verdadeiras e autorizo sua verificação para fins de análise cadastral da locação.</p>
 <div class="as"><div>Local e data</div><div>Assinatura</div></div></div>`);
 $('dinfo').textContent='Imprima ou salve em PDF para enviar ao interessado.'};$('nInq').onclick=()=>formInquilino();

// ---------- máscaras de digitação ----------
const CIDADES_PA=["Belém", "Ananindeua", "Santarém", "Parauapebas", "Marabá", "Castanhal", "Abaetetuba", "Cametá", "Barcarena", "Altamira", "Itaituba", "Bragança", "Marituba", "Breves", "Paragominas", "Tucuruí", "Redenção", "Moju", "Canaã dos Carajás", "Santa Izabel do Pará", "Tailândia", "Capanema", "Alenquer", "Oriximiná", "Tomé-Açu", "São Félix do Xingu", "Igarapé-Miri", "Benevides", "Portel", "Novo Repartimento", "Monte Alegre", "Acará", "Viseu", "Dom Eliseu", "Capitão Poço", "Rondon do Pará", "São Miguel do Guamá", "Xinguara", "Óbidos", "Baião", "Juruti", "Vigia", "Itupiranga", "Breu Branco", "Muaná", "Salinópolis", "Conceição do Araguaia", "Augusto Corrêa", "Uruará", "Curuçá", "Pacajá", "Porto de Moz", "Tucumã", "Ulianópolis", "Afuá", "Jacundá", "Igarapé-Açu", "Rurópolis", "Prainha", "Mãe do Rio", "Almeirim", "Curralinho", "Oeiras do Pará", "Novo Progresso", "Ourilândia do Norte", "Santana do Araguaia", "Bagre", "Anapu", "Gurupá", "Irituia", "São Domingos do Capim", "Ipixuna do Pará", "Limoeiro do Ajuru", "Tracuateua", "Eldorado do Carajás", "Anajás", "Melgaço", "Santo Antônio do Tauá", "Mocajuba", "Medicilândia", "Concórdia do Pará", "Marapanim", "Goianésia do Pará", "Maracanã", "São Sebastião da Boa Vista", "Ponta de Pedras", "Brasil Novo", "Garrafão do Norte", "Santa Maria do Pará", "Bujaru", "São Geraldo do Araguaia", "Soure", "Salvaterra", "Jacareacanga", "Cachoeira do Arari", "Aurora do Pará", "Mojuí dos Campos", "Senador José Porfírio", "São Domingos do Araguaia", "Santa Bárbara do Pará", "Chaves", "São João de Pirabas", "Nova Esperança do Piriá", "Santa Luzia do Pará", "Curionópolis", "Cachoeira do Piriá", "Terra Santa", "Placas", "Rio Maria", "Aveiro", "Belterra", "Água Azul do Norte", "Bom Jesus do Tocantins", "Floresta do Araguaia", "Ourém", "São Caetano de Odivelas", "Santa Maria das Barreiras", "Vitória do Xingu", "Trairão", "São Francisco do Pará", "Curuá", "Cumaru do Norte", "Nova Ipixuna", "São João do Araguaia", "Colares", "Piçarra", "Nova Timboteua", "Bonito", "Quatipuru", "Primavera", "Terra Alta", "Inhangapi", "Faro", "Peixe-Boi", "Magalhães Barata", "Santa Cruz do Arari", "Pau d'Arco", "Palestina do Pará", "Brejo Grande do Araguaia", "Abel Figueiredo", "Santarém Novo", "Sapucaia", "São João da Ponta", "Bannach"]; // por população (IBGE, Censo 2022)
const so=v=>v.replace(/\D/g,'');
const fmt=(v,m)=>{const d=so(v);let r='',i=0;for(const c of m){if(i>=d.length)break;if(c==='0')r+=d[i++];else r+=c}return r};
const MASK={cpf:v=>fmt(v,'000.000.000-00'),cnpj:v=>fmt(v,'00.000.000/0000-00'),cep:v=>fmt(v,'00000-000'),
 tel:v=>{const d=so(v).slice(0,11);return d.length>10?fmt(d,'(00) 00000-0000'):fmt(d,'(00) 0000-0000')}};
const LIM={cpf:14,cnpj:18,cep:9,tel:15};
const mascarar=(el,tipo)=>{if(!el)return;const ap=()=>{const t=typeof tipo==='function'?tipo():tipo;el.maxLength=LIM[t];el.inputMode='numeric';const v=MASK[t](el.value);if(v!==el.value)el.value=v};
 el.addEventListener('input',ap);ap();return ap};
const emailOk=v=>/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(v);
const validaCampos=()=>{for(const el of document.querySelectorAll('#mform input[type=email]'))if(el.value.trim()&&!emailOk(el.value.trim()))return 'E-mail inválido. Use o formato nome@exemplo.com.';
 for(const [k,n,txt] of [['cpf_cnpj',null,'CPF/CNPJ'],['cep',9,'CEP'],['telefone',null,'Telefone'],['representante_cpf',14,'CPF do representante'],['locador_cpf',14,'CPF do locador'],['locador_cep',9,'CEP do locador']]){
  const el=$('f_'+k);if(!el||!el.value)continue;const d=so(el.value).length;
  const ok=k==='cpf_cnpj'?(d===11||d===14):k==='telefone'?(d===10||d===11):el.value.length===n;if(!ok)return `${txt} incompleto.`}
 return ''};
const aplicaMascaras=()=>{['cep','locador_cep'].forEach(k=>mascarar($('f_'+k),'cep'));['representante_cpf','locador_cpf'].forEach(k=>mascarar($('f_'+k),'cpf'));mascarar($('f_telefone'),'tel');};

// formulário genérico em janela
const campo=(f,v)=>{const val=esc(v[f.k]??f.def??'');const req=f.req?' required':'';
 if(f.opts)return `<label><span>${f.l}</span><select id="f_${f.k}"${req}>${f.opts.map(([o,t])=>`<option value="${esc(o)}"${String(v[f.k]??f.def??'')===String(o)?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
 if(f.t==='area')return `<label>${f.l}<textarea id="f_${f.k}" rows="3">${val}</textarea></label>`;
 return `<label><span>${f.l}</span><input id="f_${f.k}" type="${f.t||'text'}" value="${val}"${req}${f.t==='number'?' step="0.01" min="0"':''}${f.attr||''}></label>`};
const janela=({titulo,campos,v={},tabela,id,depois,antes,fixo})=>{
 const f=$('mform');f.className='';
 f.innerHTML=`<h2>${esc(titulo)}</h2>${campos.map(g=>Array.isArray(g)?`<div class="row2">${g.map(x=>campo(x,v)).join('')}</div>`:campo(g,v)).join('')}
  <p class="err" id="ferr" role="alert"></p>
  <div class="ft">${id&&!fixo?'<button type="button" class="dng" id="fdel">Excluir</button>':''}<button type="button" id="fcan">Cancelar</button><button type="submit" class="pri" id="fok">Salvar</button></div>`;
 aplicaMascaras();$('modal').hidden=false;f.querySelector('input,select,textarea')?.focus();
 const fechaJ=()=>{$('modal').hidden=true;f.onsubmit=null};
 $('fcan').onclick=fechaJ;
 f.onsubmit=async e=>{e.preventDefault();
  const dados={};let falta=null;
  campos.flat().forEach(c=>{let x=$('f_'+c.k).value.trim();if(c.t==='number')x=x===''?null:Number(x.replace(',','.'));if(c.k==='ativo')x=x==='true';if(x==='')x=null;if(c.req&&x==null)falta=falta||c.l;dados[c.k]=x});
  if(falta){$('ferr').textContent=`Preencha: ${falta}.`;return}
  {const m=validaCampos();if(m){$('ferr').textContent=m;return}}
  if(antes){const m=antes(dados);if(m){$('ferr').textContent=m;return}}
  if(tabela==='contratos'&&dados.fim<dados.inicio){$('ferr').textContent='O fim do contrato precisa ser depois do início.';return}
  $('fok').disabled=true;
  const r=id?await sb.from(tabela).update(dados).eq('id',id).select().single():await sb.from(tabela).insert(dados).select().single();
  $('fok').disabled=false;
  if(r.error){$('ferr').textContent='Não foi possível salvar: '+r.error.message;return}
  fechaJ();toast('Salvo');registrar(descreve(tabela,r.data,!id));await carregar();depois&&depois(r.data)};
 if(id&&!fixo)$('fdel').onclick=async()=>{
  if(!await confirmar('Excluir este registro? Isso não pode ser desfeito.'))return;
  const r=await sb.from(tabela).delete().eq('id',id);
  if(r.error){$('ferr').textContent=/foreign key|violates/i.test(r.error.message)?'Não dá para excluir: há contratos ligados a este registro. Encerre ou exclua o contrato primeiro.':'Erro: '+r.error.message;return}
  fechaJ();toast('Excluído');registrar(descreve(tabela,v,false,true));carregar()};
};
$('modal').addEventListener('click',e=>{if(e.target.id==='modal')$('fcan').click()});

const formImovel=(m)=>janela({titulo:'Editar imóvel',fixo:true,tabela:'imoveis',id:m?.id,v:m||{},campos:[
 [{k:'nome',l:'Nome (ex.: Apto A, Loja 1)',req:1},{k:'tipo',l:'Tipo',opts:[['apartamento','Apartamento'],['loja','Loja']],def:'apartamento'}],
 {k:'endereco',l:'Endereço completo do imóvel',attr:' placeholder="Ex.: Tv. WE 87, Cj Cidade Nova VI, nº 1271, Loja B, Bairro Coqueiro"'},[{k:'cep',l:'CEP'},{k:'ordem',l:'Ordem no painel',t:'number',def:0}],
 [{k:'cidade',l:'Cidade',def:'Ananindeua'},{k:'uf',l:'UF',def:'PA'}],
 {k:'descricao',l:'Descrição para o contrato',attr:' placeholder="Ex.: um ponto comercial urbano com área de cerca de 60m², com banheiro"'},
 {k:'unidade_consumidora',l:'Unidade consumidora (energia)'}]});
// dados do locador (proprietário), um cadastro só para todos os contratos e recibos
const formLocador=()=>{janela({titulo:'Dados do locador',fixo:true,tabela:'locador',id:loc?1:undefined,v:loc||{nacionalidade:'brasileiro',curatela:'false',curador_nacionalidade:'brasileiro'},campos:[
 {k:'nome',l:'Proprietário (nome completo)',req:1},[{k:'nacionalidade',l:'Nacionalidade',def:'brasileiro'},{k:'estado_civil',l:'Estado civil'}],
 [{k:'rg',l:'RG'},{k:'cpf',l:'CPF',attr:' data-m="cpf"'}],{k:'endereco',l:'Endereço (com cidade e UF)'},
 {k:'curatela',l:'O proprietário é representado por curador?',opts:[['false','Não'],['true','Sim, por curador legal']]},
 {k:'curador_nome',l:'Curador (nome completo)'},[{k:'curador_nacionalidade',l:'Nacionalidade do curador',def:'brasileiro'},{k:'curador_estado_civil',l:'Estado civil do curador'}],
 [{k:'curador_rg',l:'RG do curador'},{k:'curador_cpf',l:'CPF do curador',attr:' data-m="cpf"'}],
 {k:'curatela_termo',l:'Documento da curatela',def:'Termo de Curatela Provisória'},[{k:'curatela_vara',l:'Vara que expediu'},{k:'curatela_processo',l:'Nº do processo'}],
 {k:'pix',l:'Conta para pagamento (opcional, aparece no contrato)'}],
 antes:d=>{d.id=1;d.curatela=d.curatela==='true'}});
 const cur=$('f_curatela'),ks=['curador_nome','curador_nacionalidade','curador_estado_civil','curador_rg','curador_cpf','curatela_termo','curatela_vara','curatela_processo'];
 cur.value=String(!!(loc&&loc.curatela));
 const aj=()=>ks.forEach(k=>{const l=$('f_'+k).closest('label');l.hidden=cur.value!=='true';const r=l.parentElement;if(r.classList.contains('row2'))r.hidden=[...r.children].every(x=>x.hidden)});cur.onchange=aj;aj()};
$('uloc').onclick=()=>{umAbre(false);formLocador()};
// botão alternável PF/PJ (substitui o select, que continua guardando o valor)
const seletorPessoa=(sel,ao)=>{const s=document.createElement('div');s.className='seg';s.setAttribute('role','radiogroup');s.setAttribute('aria-label','Tipo de pessoa');
 s.innerHTML='<span class="sk" aria-hidden="true"></span><button type="button" role="radio" data-v="PF">Pessoa física<small>CPF</small></button><button type="button" role="radio" data-v="PJ">Pessoa jurídica<small>CNPJ</small></button>';
 const lab=sel.closest('label');lab.hidden=true;lab.after(s);
 const marca=()=>{s.dataset.v=sel.value;s.querySelectorAll('button').forEach(b=>{const on=b.dataset.v===sel.value;b.setAttribute('aria-checked',on);b.tabIndex=on?0:-1})};
 s.onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.v===sel.value)return;sel.value=b.dataset.v;marca();ao()};
 s.onkeydown=e=>{if(!/Arrow/.test(e.key))return;e.preventDefault();sel.value=sel.value==='PF'?'PJ':'PF';marca();ao();s.querySelector(`[data-v="${sel.value}"]`).focus()};
 marca();return s};
// envolve um bloco para abrir e fechar com animação
const dobra=el=>{const w=document.createElement('div'),i=document.createElement('div');w.className='cl';i.className='in';el.replaceWith(w);w.append(i);i.append(el);return w};
const OBR={comum:['nome','cpf_cnpj','telefone','logradouro','numero','bairro','cidade','uf','cep'],PF:['rg','nacionalidade'],PJ:['representante_nome','representante_cpf']};
const formInquilino=(q,depois)=>{janela({titulo:q?'Editar inquilino':'Novo inquilino',tabela:'inquilinos',id:q?.id,v:q||{},depois,
 antes:d=>{const f=[...OBR.comum,...OBR[d.tipo_pessoa==='PJ'?'PJ':'PF']].filter(k=>d[k]==null);
  document.querySelectorAll('#mform label.erro').forEach(l=>l.classList.remove('erro'));f.forEach(k=>$('f_'+k).closest('label').classList.add('erro'));
  if(f.length){$('f_'+f[0]).focus();return `Preencha os campos obrigatórios (${f.length} em vermelho).`}
  if(d.tipo_pessoa==='PJ'){d.rg=null;d.nacionalidade=null}else{d.representante_nome=null;d.representante_cpf=null}},campos:[
 {k:'tipo_pessoa',l:'Tipo',opts:[['PF','Pessoa física'],['PJ','Pessoa jurídica']],def:'PF'},
 {k:'nome',l:'Nome completo',req:1},{k:'cpf_cnpj',l:'CPF'},[{k:'rg',l:'RG'},{k:'nacionalidade',l:'Nacionalidade',def:'brasileiro'}],
 [{k:'representante_nome',l:'Representante legal (quem assina)'},{k:'representante_cpf',l:'CPF do representante'}],
 [{k:'telefone',l:'Telefone / WhatsApp',t:'tel'},{k:'email',l:'E-mail',t:'email'}],
 [{k:'logradouro',l:'Logradouro (rua, avenida...)'},{k:'numero',l:'Número'}],[{k:'bairro',l:'Bairro'},{k:'cidade',l:'Cidade',def:'Ananindeua',opts:[...(q?.cidade&&!CIDADES_PA.includes(q.cidade)?[q.cidade]:[]),...CIDADES_PA].map(n=>[n,n])}],[{k:'uf',l:'UF',def:'PA'},{k:'cep',l:'CEP'}],
 {k:'observacoes',l:'Observações',t:'area'}]});
 const f=$('mform');f.classList.add('larg');const tp=$('f_tipo_pessoa'),lb=k=>$('f_'+k).closest('label');
 [...OBR.comum,...OBR.PF,...OBR.PJ].forEach(k=>lb(k).classList.add('ob'));f.addEventListener('input',e=>e.target.closest('label')?.classList.remove('erro'));
 $('f_email').closest('label').firstChild.textContent='E-mail (opcional)';$('f_observacoes').closest('label').firstChild.textContent='Observações (opcional)';
 const doc=mascarar($('f_cpf_cnpj'),()=>tp.value==='PJ'?'cnpj':'cpf');$('f_telefone').placeholder='(91) 90000-0000';$('f_cep').placeholder='00000-000';$('f_email').placeholder='nome@exemplo.com';$('f_representante_cpf').placeholder='000.000.000-00';
 const pf=dobra($('f_rg').closest('.row2')),pj=dobra($('f_representante_nome').closest('.row2'));
 const troca=(k,txt)=>{const s=lb(k).firstChild;if(s.textContent===txt)return;s.textContent=txt;s.classList.remove('fx');void s.offsetWidth;s.classList.add('fx')};
 const aj=()=>{const j=tp.value==='PJ';troca('nome',j?'Razão social':'Nome completo');troca('cpf_cnpj',j?'CNPJ':'CPF');
  $('f_cpf_cnpj').placeholder=j?'00.000.000/0000-00':'000.000.000-00';doc();
  pf.classList.toggle('off',j);pf.inert=j;pj.classList.toggle('off',!j);pj.inert=!j};
 seletorPessoa(tp,aj);aj();f.querySelector('.seg button[aria-checked=true]').focus()};
// endereço do inquilino montado das partes (ou o antigo, em uma linha)
const endInq=q=>q.logradouro?[[q.logradouro,q.numero].filter(Boolean).join(', '),q.bairro,[q.cidade,q.uf].filter(Boolean).join('/')].filter(Boolean).join(', '):q.endereco;
const formContrato=(c,pre={},aoSalvar)=>{
 if(!c&&!inquilinos.length){toast('Cadastre o inquilino primeiro');return formInquilino(null,q=>formContrato(null,{...pre,inquilino_id:q.id}))}
 const ini=pre.inicio?pd(pre.inicio):new Date(Y,M,D),pz=pre.prazo||'12';
 janela({titulo:c?'Contrato':'Novo contrato',tabela:'contratos',id:c?.id,v:c||{ativo:'true',...pre,inicio:iso(ini),prazo:pz,dia_vencimento:ini.getDate()},campos:[
  [{k:'imovel_id',l:'Imóvel',req:1,opts:imoveis.map(m=>[m.id,m.nome])},{k:'inquilino_id',l:'Inquilino',req:1,opts:inquilinos.map(q=>[q.id,q.nome])}],
  [{k:'prazo',l:'Prazo',opts:[['6','6 meses'],['12','12 meses']]},{k:'inicio',l:'Início (1º pagamento na assinatura)',t:'date',req:1}],
  [{k:'fim',l:'Fim (automático)',t:'date',req:1,attr:' readonly tabindex="-1"'},{k:'dia_vencimento',l:'Dia do vencimento',t:'number',req:1,attr:' max="31" step="1"'}],
  {k:'valor',l:'Aluguel (R$)',t:'number',req:1}],
  antes:d=>{delete d.prazo;if(!c){d.assinatura_pendente=true;d.ativo=true}},depois:async x=>{if(!c){if(aoSalvar)await aoSalvar(x);ir('contratos');toast('Contrato criado. Aguardando assinaturas.')}}});
 // fim = início + prazo (mesmo dia); dia do vencimento acompanha o dia do início
 const calc=()=>{const v=$('f_inicio').value;if(!v)return;const a=pd(v),n=+$('f_prazo').value;$('f_fim').value=iso(new Date(a.getFullYear(),a.getMonth()+n,diaNoMes(a.getDate(),a.getFullYear(),a.getMonth()+n)));$('f_dia_vencimento').value=a.getDate()};
 $('f_prazo').onchange=calc;$('f_inicio').addEventListener('change',calc);$('f_inicio').addEventListener('input',calc);calc();
};

// ---------- locador ----------
const LOC=m=>loc&&loc.nome?loc:{nome:m?.locador_nome,cpf:m?.locador_cpf,nacionalidade:m?.locador_nacionalidade,endereco:[m?.locador_endereco,m?.locador_cep&&'CEP '+m.locador_cep].filter(Boolean).join(', ')};
const locQualif=L=>{const up=v=>v&&v.toUpperCase();
 let t=`<b>${F(up(L.nome),'nome do locador')}</b>, ${esc(L.nacionalidade||'brasileiro')}${L.estado_civil?', '+esc(L.estado_civil):''}, portador da Cédula de Identidade RG nº <b>${F(L.rg,'RG do locador')}</b>, inscrito no CPF sob o nº <b>${F(L.cpf,'CPF do locador')}</b>, residente e domiciliado na <b>${F(L.endereco,'endereço do locador')}</b>`;
 if(L.curatela)t+=`, neste ato representado por seu curador legal, <b>${F(up(L.curador_nome),'nome do curador')}</b>, ${esc(L.curador_nacionalidade||'brasileiro')}${L.curador_estado_civil?', '+esc(L.curador_estado_civil):''}, portador da Cédula de Identidade RG nº <b>${F(L.curador_rg,'RG do curador')}</b>, inscrito no CPF sob o nº <b>${F(L.curador_cpf,'CPF do curador')}</b>, conforme ${esc(L.curatela_termo||'Termo de Curatela')} expedido pelo <b>${F(L.curatela_vara,'vara')}</b>, nos autos do processo nº <b>${F(L.curatela_processo,'nº do processo')}</b>`;
 return t};
const locAss=L=>L.curatela?`<b>${F(L.curador_nome,'curador')}</b><br><span style="font-weight:400">na qualidade de curador de <b>${esc(L.nome||'')}</b></span>`:`<b>${F(L.nome,'locador')}</b>`;
// ---------- valores por extenso ----------
const U=['','um','dois','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze','treze','quatorze','quinze','dezesseis','dezessete','dezoito','dezenove'];
const DZ=['','','vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'];
const CT=['','cento','duzentos','trezentos','quatrocentos','quinhentos','seiscentos','setecentos','oitocentos','novecentos'];
const ate999=n=>{if(n===100)return'cem';const c=Math.floor(n/100),r=n%100,p=[];if(c)p.push(CT[c]);if(r){if(r<20)p.push(U[r]);else{const d=Math.floor(r/10),u=r%10;p.push(DZ[d]+(u?' e '+U[u]:''))}}return p.join(' e ')};
const inteiro=n=>{if(n===0)return'zero';const mi=Math.floor(n/1e6),mil=Math.floor(n%1e6/1000),r=n%1000,p=[];
 if(mi)p.push(mi===1?'um milhão':ate999(mi)+' milhões');if(mil)p.push(mil===1?'mil':ate999(mil)+' mil');if(r)p.push(ate999(r));
 if(p.length>1&&r&&(r<100||r%100===0))return p.slice(0,-1).join(' ')+' e '+p[p.length-1];return p.join(' ')};
const extensoReais=v=>{v=Math.round((+v||0)*100);const r=Math.floor(v/100),c=v%100;const p=[];
 if(r)p.push(inteiro(r)+(r%1e6===0&&r>=1e6?' de reais':r===1?' real':' reais'));if(c)p.push(inteiro(c)+(c===1?' centavo':' centavos'));return p.join(' e ')||'zero reais'};
const WA_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>';
// multa e juros de mora para a mensagem de cobrança (multa conforme o contrato; juros 1% ao mês, pro rata die)
const MULTA=0.10,JUROS_MES=0.01;
// valor do aluguel em um mês, considerando aditivos (novo valor a partir de uma data)
const valorMes=(c,y=Y,m=M)=>{let v=+c.valor;const ref=iso(new Date(y,m,1));for(const a of (c.aditivos||[]))if(a.valor&&a.desde&&a.desde.slice(0,7)<=ref.slice(0,7))v=+a.valor;return v};
const brl=v=>(+v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const dataExt=d=>`${d.getDate()} de ${mesesL[d.getMonth()]} de ${d.getFullYear()}`;
const F=(v,rot)=>v?esc(v):`<span class="falta">[${esc(rot)}]</span>`;

// ---------- documento (recibo/contrato) ----------
const abrirDoc=html=>{$('dpage').innerHTML=html;$('doc').hidden=false;$('doc').scrollTop=0};
let docDepois=null;
$('dclose').onclick=()=>{$('doc').hidden=true;$('dpage').innerHTML='';const f=docDepois;docDepois=null;f&&f()};
$('dprint').onclick=async()=>{const f=document.querySelectorAll('#dpage .falta').length;if(f&&!await confirmar(`Há ${f} campo(s) em amarelo sem preencher. Imprimir mesmo assim?`,{ok:'Imprimir',titulo:'Campos sem preencher',perigo:false}))return;window.print()};

// ---------- recebimentos ----------
let ry=Y,rm=M,pagsMes=[],pagsTodos=[],pagTodos=false;
const refDe=(y,m)=>iso(new Date(y,m,1));
const INICIO_COBRANCA='2027-01-01';
// Recebimentos em três grupos: atrasados, a pagar e pagos (mês atual)
const carregarRec=async()=>{
 const r=await sb.from('pagamentos').select('*');
 if(r.error){$('lRecA').innerHTML=`<p class="err">${esc(r.error.message)}</p>`;return}
 pagsTodos=r.data;pagsMes=pagsTodos.filter(p=>p.referencia===refDe(Y,M));renderRec();carregarFin();
};
// botão de WhatsApp com mensagem pronta: lembrete de vencimento (a pagar) ou cobrança com multa e juros (atrasado)
const cobranca=(c,q,im,y,m,venc)=>{const w=waLink(q?.telefone);if(!w)return'';
 const nome=(q?.tipo_pessoa==='PJ'?q?.representante_nome||q?.nome:q?.nome||'').split(' ')[0],ref=`${mesesL[m]}/${y}`,imv=(im?.tipo==='loja'?'da ':'do ')+(im?.nome||'imóvel');
 const atras=venc<hoje,dias=Math.floor((hoje-venc)/864e5),v=valorMes(c,y,m);let t;
 if(!atras)t=`Olá, ${nome}! Passando para lembrar que o aluguel ${imv} referente a ${ref}, no valor de ${brl(v)}, vence em ${fmtD(iso(venc))}. Obrigado!`;
 else{const mu=Math.round(v*MULTA*100)/100,ju=Math.round(v*JUROS_MES/30*dias*100)/100;
  t=`Olá, ${nome}. O aluguel ${imv} referente a ${ref}, no valor de ${brl(v)}, venceu em ${fmtD(iso(venc))} e está em atraso há ${dias} dia${dias>1?'s':''}. Conforme o contrato, há multa de ${Math.round(MULTA*100)}% (${brl(mu)}) e juros de mora de ${Math.round(JUROS_MES*100)}% ao mês (${brl(ju)} até hoje), totalizando ${brl(v+mu+ju)}. Por favor, regularize o pagamento assim que possível. Obrigado.`}
 return `<a class="bwa" href="${w}?text=${encodeURIComponent(t)}" target="_blank" rel="noopener" title="${atras?'Enviar cobrança pelo WhatsApp':'Enviar lembrete de vencimento pelo WhatsApp'}" aria-label="Cobrar pelo WhatsApp">${WA_ICON}</a>`};
// Parcelas: a 1ª no mês do início (paga na assinatura) e uma por mês; a última vence ~30 dias antes do fim.
const difMeses=(a,b)=>(b.getFullYear()-a.getFullYear())*12+b.getMonth()-a.getMonth();
const parcelas=c=>Math.max(1,Math.round((pd(c.fim)-pd(c.inicio))/864e5/30.44));
const parcelaDe=(c,y,m)=>difMeses(pd(c.inicio),new Date(y,m,1))+1;
const pagDoMes=(cid,ref)=>pagsTodos.find(x=>x.contrato_id===cid&&x.referencia===ref&&!x.avulso);
const renderRec=()=>{
 // cobranças contam a partir de novembro/2026 (dados lançados desde então) (meses anteriores não entram)
 const base=pd(INICIO_COBRANCA);
 const atr=[],pend=[];let pag=[];
 // ativos + encerrados que já chegaram ao fim (mensalidades em aberto continuam cobradas)
 const encF=contratosTodos.filter(c=>!c.ativo&&!c.assinatura_pendente&&pd(c.fim)<hoje&&c.fim>=INICIO_COBRANCA);
 for(const c of [...contratos,...encF]){
  const ini=pd(c.inicio),fimC=pd(c.fim);
  let d=new Date(Math.max(new Date(ini.getFullYear(),ini.getMonth(),1),new Date(base.getFullYear(),base.getMonth(),1)));
  for(;d<=new Date(Y,M,1);d=new Date(d.getFullYear(),d.getMonth()+1,1)){
   const y=d.getFullYear(),m=d.getMonth();if(new Date(y,m,1)>fimC||parcelaDe(c,y,m)>parcelas(c))break;
   const p=pagDoMes(c.id,refDe(y,m));
   const venc=new Date(y,m,diaNoMes(c.dia_vencimento,y,m));
   const e={c,y,m,p,venc};
   if(!p){if(venc<hoje)atr.push(e);else pend.push(e)}}}
 // pagos: todos os registrados; só os dos últimos 30 dias ficam à mostra
 for(const p of pagsTodos){const c=contratosTodos.find(x=>x.id===p.contrato_id);if(!c)continue;const r=pd(p.referencia),y=r.getFullYear(),m=r.getMonth();
  pag.push({c,y,m,p,venc:new Date(y,m,diaNoMes(c.dia_vencimento,y,m))})}
 {const gs={};pag=pag.filter(e=>{const g=e.p.grupo;if(!g)return true;if(gs[g]){gs[g].ult.push(e);return false}gs[g]=e;e.ult=[];return true});
  for(const e of pag)if(e.ult&&e.ult.length){const t=[e,...e.ult].sort((a,b)=>a.p.referencia<b.p.referencia?-1:1);Object.assign(e,{y:t[0].y,m:t[0].m,p:{...t[0].p,valor:t.reduce((a,x)=>a+ +x.p.valor,0)},venc:t[0].venc,ate:t.at(-1),soma:t.reduce((a,x)=>a+valorMes(x.c,x.y,x.m),0)})}}
 const emp=pag.filter(e=>!e.p.recibo_assinado);pag=pag.filter(e=>e.p.recibo_assinado);emp.sort((a,b)=>a.p.pago_em<b.p.pago_em?1:-1);
 atr.sort((a,b)=>a.venc-b.venc);pend.sort((a,b)=>a.venc-b.venc);pag.sort((a,b)=>a.p.pago_em<b.p.pago_em?1:-1);
 const IG={casa:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',loja:'<path d="M3 9l1.5-5h15L21 9"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M5 13v8h14v-8"/>',
  din:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',cal:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',ok:'<path d="M20 6 9 17l-5-5"/>',up:'<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 20h16"/>',doc:'<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/><path d="m9 14 2 2 4-4"/>',pes:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a8 8 0 0 1 16 0v1"/>',mais:'<path d="M12 5v14M5 12h14"/>',lixo:'<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 11v6M14 11v6"/>'};
 const ig=k=>`<svg class="ti" viewBox="0 0 24 24" aria-hidden="true">${IG[k]}</svg>`;
 const li=({c,y,m,p,venc,ate:fimG,soma})=>{const im=imoveis.find(x=>x.id===c.imovel_id),q=inquilinos.find(x=>x.id===c.inquilino_id);
  const loja=im?.tipo==='loja',cod=(im?.nome||'').replace(/^(apto|apartamento|loja)\s*/i,'');
  const dias=Math.round((hoje-venc)/864e5),ate=Math.round((venc-hoje)/864e5);
  const av=p?.avulso,vm=av?+p.valor:fimG?soma:valorMes(c,y,m),juros=p&&!av?Math.round((+p.valor-vm)*100)/100:0,k=parcelaDe(c,y,m),n=parcelas(c);
  const ch=[`<span class="ch" title="Inquilino">${ig('pes')}${esc(q?.nome)}</span><i class="br"></i>`,
   `<span class="ch" title="Valor do aluguel">${ig('din')}${brl(vm)}</span>`,
   ...(juros>0?[`<span class="ch jr" title="Juros/multa por atraso">${ig('mais')}<span class="lg">juros </span>${brl(juros)}</span>`]:[]),
   p?`<span class="ch ok" title="Data do pagamento">${ig('ok')}${fmtD(p.pago_em)}</span>`
    :`<span class="ch ${venc<hoje?'atr':ate<=5?'pend':''}" title="${venc<hoje?`Venceu há ${dias} dia${dias>1?'s':''}`:'Vencimento'}">${ig('cal')}${fmtD(iso(venc))}</span>`];
  if(av)ch.push(`<span class="ch rf" title="Pagamento avulso">${esc(p.descricao||'Avulso')}</span>`);
  else if(fimG){const k2=parcelaDe(c,fimG.y,fimG.m);ch.push(`<span class="ch rf" title="Mensalidades pagas juntas">${k} a ${k2} de ${n}</span>`,`<span class="ch rf" title="Meses de referência">${mesesL[m].slice(0,3)}/${String(y).slice(2)}–${mesesL[fimG.m].slice(0,3)}/${String(fimG.y).slice(2)}</span>`)}
  else{if(k>=1&&k<=n)ch.push(`<span class="ch rf" title="Parcela do contrato">${k} de ${n}</span>`);
   if(y!==Y||m!==M)ch.push(`<span class="ch rf" title="Mês de referência">${mesesL[m].slice(0,3)}/${String(y).slice(2)}</span>`)}
  return `<div class="it"><div><b>${esc(im?.nome)}</b><div class="chs">${ch.join('')}</div></div>
  <div class="acts" data-c="${c.id}" data-y="${y}" data-m="${m}"${p?` data-p="${p.id}"`:''}>${p?'':cobranca(c,q,im,y,m,venc)}${p?`<button type="button" data-del class="bdel" title="Remover recebimento" aria-label="Remover recebimento">${ig('lixo')}</button>`:''}${p?(p.recibo_assinado?`<button type="button" data-rc class="pri">Ver recibo</button>`:`<button type="button" data-rc title="Ver recibo"><span class="lg">Ver recibo</span><span class="mo">${ig('doc')}</span></button><button type="button" data-up class="pri" title="Enviar comprovante"><span class="lg">Enviar comprovante</span><span class="mo">${ig('up')}Enviar</span></button>`):`<button type="button" data-pg class="pri"><span class="lg">Registrar pagamento</span><span class="mo">Registrar</span></button>`}</div></div>`};
 const vazio=t=>`<p class="mut" style="padding:12px 0">${t}</p>`;
 $('nRA').textContent=atr.length;$('nRP').textContent=pend.length;const lim=new Date(hoje.getFullYear(),hoje.getMonth(),hoje.getDate()-30),rec=pag.filter(e=>pd(e.p.pago_em)>=lim),ant=pag.length-rec.length;
 $('nRG').textContent=rec.length;$('nRE').textContent=emp.length;
 $('lRecE').innerHTML=emp.length?emp.map(li).join(''):vazio('Nenhum pagamento aguardando comprovante.');
 $('lRecA').innerHTML=atr.length?atr.map(li).join(''):vazio('Nenhum aluguel atrasado.');
 $('lRecP').innerHTML=pend.length?pend.map(li).join(''):vazio('Nada a pagar por enquanto.');
 $('lRecG').innerHTML=((pagTodos?pag:rec).length?(pagTodos?pag:rec).map(li).join(''):vazio('Nenhum pagamento nos últimos 30 dias.'))
  +(ant?`<button type="button" class="vmais" id="vMais">${pagTodos?'Ver menos':`+ Ver mais (${ant})`}</button>`:'');
 if($('vMais'))$('vMais').onclick=()=>{pagTodos=!pagTodos;renderRec()};
 // seções vazias ficam ocultas
 {const sc=(id,n)=>{const l=$(id),h=l.previousElementSibling;l.hidden=!n;if(h)h.hidden=!n};sc('lRecA',atr.length);sc('lRecP',pend.length);sc('lRecE',emp.length);sc('lRecG',pag.length)}
 badge('recebimentos',atr.length+emp.length);
 // avisos de comprovante pendente (pagamento registrado sem o recibo assinado/comprovante)
 avisos=[...avisos.filter(a=>a.k!=='comp'),...emp.map(e=>{const im=imoveis.find(x=>x.id===e.c.imovel_id),q=inquilinos.find(x=>x.id===e.c.inquilino_id);
  return {k:'comp',id:'comp:'+e.p.id,con:e.c,p:e.p,c:'var(--warn)',t:`Comprovante pendente · ${im?.nome||''}`,d:`${q?.nome||''}, pago em ${fmtD(e.p.pago_em)}`}})];renderAvisos();
 fit();
};
$('recebimentos').addEventListener('click',e=>{const b=e.target.closest('.acts[data-c] button');if(!b)return;const a=b.parentElement,c=contratosTodos.find(x=>x.id===a.dataset.c),y=+a.dataset.y,m=+a.dataset.m;
 if(b.hasAttribute('data-pg'))return pagar(c,y,m);
 const p=pagsTodos.find(x=>x.id===a.dataset.p);if(!p)return;
 if(b.hasAttribute('data-up'))return enviarAssinado(p);
 if(b.hasAttribute('data-del'))return removerPag(c,p);
 p.recibo_assinado?verAssinado(p):recibo(c,p,+p.recibo_vias||2)});

// remove o recebimento (se foram várias mensalidades pagas juntas, remove o grupo todo)
const removerPag=async(c,p)=>{const g=p.grupo?pagsTodos.filter(x=>x.grupo===p.grupo):[p];
 const tot=g.reduce((t,x)=>t+(+x.valor||0),0),txt=g.length>1?`as ${g.length} mensalidades pagas juntas (${brl(tot)})`:`o recebimento de ${brl(tot)} pago em ${fmtD(p.pago_em)}`;
 if(!await confirmar(`Remover ${esc(txt)} de <b>${esc(rotuloCon(c))}</b>?<br>Isso não pode ser desfeito.`,{ok:'Remover',titulo:'Remover recebimento'}))return;
 const r=p.grupo?await sb.from('pagamentos').delete().eq('grupo',p.grupo):await sb.from('pagamentos').delete().eq('id',p.id);
 if(r.error){toast('Não foi possível remover: '+r.error.message);return}
 toast('Recebimento removido');registrar(`Removeu recebimento · ${rotuloCon(c)} · ${g.length>1?g.length+' mensalidades':p.avulso?(p.descricao||'avulso'):refCurta(p.referencia)} · ${brl(tot)}`);await carregar()};
const pagar=(c,y=Y,m=M)=>{
 const ref=refDe(y,m);
 const existente=pagDoMes(c.id,ref);
 const go=p=>janela({titulo:`Pagamento · ${mesesL[m]} de ${y}${parcelaDe(c,y,m)<=parcelas(c)?` · parcela ${parcelaDe(c,y,m)} de ${parcelas(c)}`:''}`,tabela:'pagamentos',id:p?.id,
  v:p||{pago_em:iso(hoje),valor_pix:valorMes(c,y,m),valor_dinheiro:0},
  campos:[{k:'pago_em',l:'Data do pagamento',t:'date',req:1},[{k:'valor_pix',l:'Valor em Pix (R$)',t:'number'},{k:'valor_dinheiro',l:'Valor em dinheiro (R$)',t:'number'}],{k:'observacao',l:'Observação',t:'area'},{k:'recibo_vias',l:'Recibo',opts:[['2','2 vias (para imprimir e assinar no papel)'],['1','1 via (para assinatura online)']],def:'2'}],
  antes:d=>{d.recibo_vias=+d.recibo_vias||2;d.valor_pix=d.valor_pix||0;d.valor_dinheiro=d.valor_dinheiro||0;d.valor=d.valor_pix+d.valor_dinheiro;if(!d.valor)return'Informe o valor recebido.';d.contrato_id=c.id;d.referencia=ref;d.forma=[d.valor_pix?'PIX':'',d.valor_dinheiro?'Espécie':''].filter(Boolean).join(' + ')},
  depois:async x=>{await carregarRec();recibo(c,x,+x.recibo_vias||2)}});
 if(existente)return go(existente);
 sb.from('pagamentos').select('*').eq('contrato_id',c.id).eq('referencia',ref).then(r=>go((r.data||[]).find(x=>!x.avulso)));
};
// + Pagamento: mensalidades (do mês ou adiantadas, uma ou várias) ou outro pagamento avulso (caução, acerto...)
const parcelasAbertas=c=>{const n=parcelas(c),ini=pd(c.inicio),r=[];
 for(let k=1;k<=n;k++){const d=new Date(ini.getFullYear(),ini.getMonth()+k-1,1),y=d.getFullYear(),m=d.getMonth();if((!c.ativo||refDe(y,m)>=INICIO_COBRANCA)&&!pagDoMes(c.id,refDe(y,m)))r.push({k,n,y,m,v:valorMes(c,y,m),venc:new Date(y,m,diaNoMes(c.dia_vencimento,y,m))})}return r};
const pagarAvulso=()=>{const cs=contratos,enc=contratosTodos.filter(c=>!c.ativo&&!c.assinatura_pendente).sort((a,b)=>a.fim<b.fim?1:-1);if(!cs.length&&!enc.length)return toast('Não há contratos.');
 const f=$('mform');f.className='';let tipo='mes',abertas=[];
 f.innerHTML=`<h2>Adicionar pagamento</h2>
  <div class="seg" role="radiogroup" aria-label="Tipo de pagamento" data-v="mes"><span class="sk" aria-hidden="true"></span><button type="button" role="radio" data-t="mes" aria-checked="true">Mensalidade<small>do mês ou adiantada</small></button><button type="button" role="radio" data-t="out" aria-checked="false">Outro<small>caução, acerto, conta...</small></button></div>
  <label><span>Contrato</span><select id="ap_c"><optgroup label="Ativos">${cs.map(c=>`<option value="${c.id}">${esc(rotuloCon(c))}</option>`).join('')}</optgroup>${enc.length?`<optgroup label="Encerrados">${enc.map(c=>`<option value="${c.id}">${esc(rotuloCon(c))} · até ${fmtD(c.fim)}</option>`).join('')}</optgroup>`:''}</select></label>
  <div id="ap_mes"><span class="lbl">Mensalidades pagas</span><div class="pcs" id="ap_lista"></div></div>
  <label id="ap_outw" hidden><span>Referente a</span><input id="ap_desc" placeholder="Ex.: caução, acerto de dias, conta de água"></label>
  <label><span>Data do pagamento</span><input id="ap_data" type="date" value="${iso(hoje)}" required></label>
  <div class="row2"><label><span>Valor em Pix (R$)</span><input id="ap_pix" type="number" step="0.01" min="0" value="0"></label><label><span>Valor em dinheiro (R$)</span><input id="ap_din" type="number" step="0.01" min="0" value="0"></label></div>
  <label>Observação<textarea id="ap_obs" rows="2"></textarea></label>
  <label><span>Recibo</span><select id="ap_vias"><option value="2">2 vias (para imprimir e assinar no papel)</option><option value="1">1 via (para assinatura online)</option></select></label>
  <p class="err" id="ferr" role="alert"></p>
  <div class="ft"><button type="button" id="fcan">Cancelar</button><button type="submit" class="pri" id="fok">Salvar</button></div>`;
 $('modal').hidden=false;const fecha=()=>{$('modal').hidden=true;f.onsubmit=null};$('fcan').onclick=fecha;
 const con=()=>[...cs,...enc].find(c=>c.id===$('ap_c').value);
 const marcadas=()=>[...f.querySelectorAll('#ap_lista input:checked')].map(i=>abertas[+i.value]);
 const soma=()=>{if(tipo!=='mes')return;const t=marcadas().reduce((a,x)=>a+x.v,0);$('ap_pix').value=Math.round(t*100)/100;$('ap_din').value=0};
 const lista=()=>{abertas=parcelasAbertas(con());const pre=con()?.ativo===false?abertas.length-1:0; // encerrado: marca a última em aberto
  $('ap_lista').innerHTML=abertas.length?abertas.map((x,i)=>`<label class="pc"><input type="checkbox" value="${i}"${i===pre?' checked':''}><span><span><b>${x.k} de ${x.n}</b> · ${mesesL[x.m]}/${x.y}</span><small class="mut">vence ${fmtD(iso(x.venc))}${x.venc>hoje?' · adiantada':''}</small></span><span>${brl(x.v)}</span></label>`).join('')
   :'<p class="mut sm">Todas as mensalidades deste contrato já foram pagas.</p>';
  f.querySelectorAll('#ap_lista input').forEach(i=>i.onchange=soma);soma()};
 const setTipo=t=>{tipo=t;const sg=f.querySelector('.seg');sg.dataset.v=t;sg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-checked',b.dataset.t===t));
  $('ap_mes').hidden=t!=='mes';$('ap_outw').hidden=t==='mes';if(t==='mes')soma();else $('ap_desc').focus()};
 f.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>setTipo(b.dataset.t));
 $('ap_c').onchange=lista;lista();
 f.onsubmit=async e=>{e.preventDefault();const c=con(),pix=+$('ap_pix').value||0,din=+$('ap_din').value||0,tot=Math.round((pix+din)*100)/100,data=$('ap_data').value,obs=$('ap_obs').value.trim()||null,vias=+$('ap_vias').value;
  const forma=[pix?'PIX':'',din?'Espécie':''].filter(Boolean).join(' + ');
  if(!data){$('ferr').textContent='Informe a data do pagamento.';return}
  if(!tot){$('ferr').textContent='Informe o valor recebido.';return}
  let linhas;
  if(tipo==='out'){const ds=$('ap_desc').value.trim();if(!ds){$('ferr').textContent='Diga a que se refere o pagamento.';return}
   linhas=[{contrato_id:c.id,avulso:true,descricao:ds,referencia:data.slice(0,8)+'01',pago_em:data,valor:tot,valor_pix:pix,valor_dinheiro:din,forma,observacao:obs,recibo_vias:vias}]}
  else{const ms=marcadas();if(!ms.length){$('ferr').textContent='Marque ao menos uma mensalidade.';return}
   // várias parcelas num pagamento só: divide o valor proporcionalmente e liga as linhas pelo mesmo grupo
   const base=ms.reduce((a,x)=>a+x.v,0),g=ms.length>1?crypto.randomUUID():null,fp=pix/tot;let resto=tot,restoPix=pix;
   linhas=ms.map((x,i)=>{const ult=i===ms.length-1,v=ult?Math.round(resto*100)/100:Math.round(x.v*tot/base*100)/100,vp=ult?Math.round(restoPix*100)/100:Math.round(v*fp*100)/100;resto-=v;restoPix-=vp;
    return {contrato_id:c.id,referencia:refDe(x.y,x.m),pago_em:data,valor:v,valor_pix:vp,valor_dinheiro:Math.round((v-vp)*100)/100,forma,observacao:obs,recibo_vias:vias,...(g?{grupo:g}:{})}})}
  $('fok').disabled=true;const r=await sb.from('pagamentos').insert(linhas).select();$('fok').disabled=false;
  if(r.error){$('ferr').textContent='Não foi possível salvar: '+r.error.message;return}
  fecha();toast('Pagamento registrado');
  registrar(tipo==='out'?descreve('pagamentos',r.data[0],true):`Registrou pagamento · ${rotuloCon(c)} · ${linhas.length>1?`${linhas.length} mensalidades (${refCurta(linhas[0].referencia)} a ${refCurta(linhas.at(-1).referencia)})`:refCurta(linhas[0].referencia)} · ${brl(tot)}`);
  await carregar();await carregarRec();const p0=[...r.data].sort((a,b)=>a.referencia<b.referencia?-1:1)[0];recibo(c,p0,vias)};
};
$('nPag').onclick=pagarAvulso;
const reciboDe=async(c,y=Y,m=M)=>{
 const r=await sb.from('pagamentos').select('*').eq('contrato_id',c.id).eq('referencia',refDe(y,m));const x=(r.data||[]).find(p=>!p.avulso);
 if(x)return x.recibo_assinado?verAssinado(x):recibo(c,x,+x.recibo_vias||2);
 toast(`Sem pagamento registrado em ${mesesL[m]}. Registre primeiro.`);pagar(c,y,m);
};
const recibo=(c,p,vias=2,apos)=>{
 if(p.grupo){const gs=pagsTodos.filter(x=>x.grupo===p.grupo).sort((a,b)=>a.referencia<b.referencia?-1:1);if(gs.length>1){const s2=k=>Math.round(gs.reduce((t,x)=>t+(+x[k]||0),0)*100)/100;
  const r1=pd(gs[0].referencia),r2=pd(gs.at(-1).referencia);p={...p,_ate:gs.at(-1).referencia,valor:s2('valor'),valor_pix:s2('valor_pix'),valor_dinheiro:s2('valor_dinheiro'),_meses:`${mesesL[r1.getMonth()]} de ${r1.getFullYear()} a ${mesesL[r2.getMonth()]} de ${r2.getFullYear()} (${gs.length} mensalidades)`}}}
 const m=imoveis.find(x=>x.id===c.imovel_id)||{},q=inquilinos.find(x=>x.id===c.inquilino_id)||{};
 const ref=pd(p.referencia),pago=pd(p.pago_em);
 const nP=parcelas(c),kP=parcelaDe(c,ref.getFullYear(),ref.getMonth()),kP2=p._ate?parcelaDe(c,pd(p._ate).getFullYear(),pd(p._ate).getMonth()):kP;
 const parc=!p.avulso&&kP>=1&&kP2<=nP?`<span class="parc">Mensalidade ${kP2>kP?`${kP} a ${kP2}`:kP} de ${nP}</span>`:'';
 const vD=(y,m)=>fmtD(iso(new Date(y,m,diaNoMes(c.dia_vencimento,y,m)))),r2=p._ate?pd(p._ate):ref;
 const venc=p.avulso?'':`<span class="lab">VENCIMENTO:</span> ${vD(ref.getFullYear(),ref.getMonth())}${p._ate?' a '+vD(r2.getFullYear(),r2.getMonth()):''}`;
 const mesRef=p.avulso?(p.descricao||'pagamento avulso'):p._meses||mesesL[ref.getMonth()]+' de '+ref.getFullYear();
 const end=[m.endereco,m.cidade&&m.uf?`${m.cidade}-${m.uf}`:m.cidade,m.cep].filter(Boolean).join(', ');
 const linhas=[[ 'Dinheiro',p.valor_dinheiro],['Pix',p.valor_pix]].filter(x=>+x[1]>0);
 const via=n=>`<div class="rc${vias===1?" un":""}" contenteditable="true">
  <div class="t"><h3>RECIBO DE ALUGUEL</h3><div class="tot">Total recebido<b>${brl(p.valor)}</b></div></div>
  <div class="g3"><div>${p.avulso?'REFERENTE A':'MÊS DE REFERÊNCIA'}:<br><b>${esc(mesRef[0].toUpperCase()+mesRef.slice(1))}</b>${venc?'<br>'+venc:''}${parc?'<br>'+parc:''}</div><div><span class="lab">LOCATÁRIO(A):</span><br>${F(q.nome&&q.nome.toUpperCase(),'nome do locatário')}</div><div><span class="lab">LOCADOR(A):</span><br>${F(LOC(m).nome&&LOC(m).nome.toUpperCase(),'nome do locador')}${LOC(m).curatela&&LOC(m).curador_nome?`<br><span class="sm">Rep. por seu curador ${esc(LOC(m).curador_nome.toUpperCase())}</span>`:''}</div></div>
  <div class="ln"><span class="lab">ENDEREÇO DO IMÓVEL LOCADO:</span><br>${F(end,'endereço do imóvel')}</div>
  <div class="ln">Recebi(emos) de <b>${F(q.nome&&q.nome.toUpperCase(),'locatário')}</b> a quantia de <b>${esc(extensoReais(p.valor))}</b> ${p.avulso?`referente a <b>${esc(mesRef)}</b>, relativo ao imóvel mencionado acima`:`como pagamento do aluguel do imóvel mencionado acima, referente ao mês de <b>${esc(mesRef)}</b>`}${p.observacao?'. '+esc(p.observacao):''}</div>
  <div class="small">PAGAMENTOS RECEBIDOS</div>
  ${linhas.map(([t,v])=>`<div class="pg2"><span>${t}</span><span>${brl(v)}</span></div>`).join('')}
  <div class="ass"><div>Pago por:</div><div>Recebido por:</div></div>
  <div class="rod"><span class="via">${vias===1?'Via única':`${n}ª via - ${n===1?'Locatário(a)':'Locador(a)'}`}</span><span>${esc(m.cidade||'')}${m.uf?'/'+esc(m.uf):''}, ${esc(dataExt(pago))}</span></div>
 </div>`;
 abrirDoc(vias===1?via(1):via(1)+via(2));docDepois=apos||null;
};
const escolheArquivo=(pasta,id,coluna,tabela,extra,ok)=>{const i=document.createElement('input');i.type='file';
 i.onchange=async()=>{const a=i.files[0];if(!a)return;if(a.size>10*1024*1024)return toast('Arquivo muito grande (máximo 10 MB).');
  const ext=(a.name.split('.').pop()||'pdf').toLowerCase().replace(/[^a-z0-9]/g,'')||'pdf',cam=`${pasta}/${id}/${Date.now()}.${ext}`;
  toast('Enviando arquivo...');
  const u=await sb.storage.from('documentos').upload(cam,a,{contentType:a.type||undefined});
  if(u.error)return toast('Não foi possível enviar: '+u.error.message);
  const r=await sb.from(tabela).update({[coluna]:cam,...extra}).eq('id',id);
  if(r.error)return toast('Arquivo enviado, mas não foi possível vincular: '+r.error.message);
  ok(cam)};
 i.click()};
const escolheArquivoSo=(pasta,id,ok)=>{const i=document.createElement('input');i.type='file';
 i.onchange=async()=>{const a=i.files[0];if(!a)return;if(a.size>10*1024*1024)return toast('Arquivo muito grande (máximo 10 MB).');
  const ext=(a.name.split('.').pop()||'pdf').toLowerCase().replace(/[^a-z0-9]/g,'')||'pdf',cam=`${pasta}/${id}/${Date.now()}.${ext}`;
  toast('Enviando arquivo...');const u=await sb.storage.from('documentos').upload(cam,a,{contentType:a.type||undefined});
  if(u.error)return toast('Não foi possível enviar: '+u.error.message);ok(cam)};
 i.click()};
const abreArquivo=async cam=>{const r=await sb.storage.from('documentos').createSignedUrl(cam,300);
 if(r.error||!r.data?.signedUrl)return toast('Não foi possível abrir o arquivo.');window.open(r.data.signedUrl,'_blank','noopener')};
const enviarContrato=c=>escolheArquivo('contratos',c.id,'contrato_assinado','contratos',c.assinatura_pendente?{assinatura_pendente:false,uc_pendente:true}:{assinatura_pendente:false},async()=>{registrar(`Enviou contrato assinado · ${rotuloCon(c)}`);toast(c.assinatura_pendente?'Contrato ativo. Registre a nova unidade consumidora (aviso ao lado).':'Contrato assinado salvo.');await carregar()});
// nova unidade consumidora (energia) quando entra inquilino novo
const formUC=i=>{const f=$('mform');f.className='';
 f.innerHTML=`<h2>Unidade consumidora · ${esc(i.n)}</h2><p class="mut sm">Novo inquilino: ${esc(i.inq||'')}. Informe o número da unidade consumidora de energia depois da troca de titularidade.</p>
  <label><span>Unidade consumidora</span><input id="uc_n" value="${esc(i.m.unidade_consumidora||'')}" inputmode="numeric" required></label>
  <p class="err" id="ferr" role="alert"></p><div class="ft"><button type="button" id="fcan">Cancelar</button><button type="submit" class="pri" id="fok">Salvar</button></div>`;
 $('modal').hidden=false;$('uc_n').focus();const fecha=()=>{$('modal').hidden=true;f.onsubmit=null};$('fcan').onclick=fecha;
 f.onsubmit=async e=>{e.preventDefault();const v=$('uc_n').value.trim();if(!v){$('ferr').textContent='Informe a unidade consumidora.';return}
  $('fok').disabled=true;const a=await sb.from('imoveis').update({unidade_consumidora:v}).eq('id',i.m.id);const b=a.error?a:await sb.from('contratos').update({uc_pendente:false}).eq('id',i.c.id);$('fok').disabled=false;
  if(b.error){$('ferr').textContent='Não foi possível salvar: '+b.error.message;return}
  fecha();toast('Unidade consumidora registrada');registrar(`Registrou unidade consumidora · ${i.n}`);await carregar()}};
const enviarAssinado=p=>{const i=document.createElement('input');i.type='file';
 i.onchange=async()=>{const a=i.files[0];if(!a)return;if(a.size>10*1024*1024)return toast('Arquivo muito grande (máximo 10 MB).');
  const ext=(a.name.split('.').pop()||'pdf').toLowerCase().replace(/[^a-z0-9]/g,'')||'pdf',cam=`${p.id}/${Date.now()}.${ext}`;
  toast('Enviando comprovante...');
  const u=await sb.storage.from('documentos').upload(cam,a,{contentType:a.type||undefined});
  if(u.error)return toast('Não foi possível enviar: '+u.error.message);
  const r=p.grupo?await sb.from('pagamentos').update({recibo_assinado:cam}).eq('grupo',p.grupo):await sb.from('pagamentos').update({recibo_assinado:cam}).eq('id',p.id);
  if(r.error)return toast('Arquivo enviado, mas não foi possível vincular: '+r.error.message);
  registrar(`Enviou comprovante · ${rotuloCon(contratosTodos.find(x=>x.id===p.contrato_id))} · ${refCurta(p.referencia)}`);p.recibo_assinado=cam;toast('Comprovante salvo. Pagamento concluído.');carregarRec()};
 i.click()};
const verAssinado=async p=>{const r=await sb.storage.from('documentos').createSignedUrl(p.recibo_assinado,300);
 if(r.error||!r.data?.signedUrl)return toast('Não foi possível abrir o comprovante.');window.open(r.data.signedUrl,'_blank','noopener')};

// ---------- contratos ----------
const renderContratos=()=>{
 const diasFim=c=>Math.round((pd(c.fim)-hoje)/864e5);
 const li=c=>{const m=imoveis.find(x=>x.id===c.imovel_id),q=inquilinos.find(x=>x.id===c.inquilino_id);
  const venc=c.ativo&&!c.assinatura_pendente&&diasFim(c)<=35,d=diasFim(c);
  const extra=venc?` · <b class="vtxt">${d<0?`venceu há ${-d} dia${-d>1?'s':''}`:d===0?'vence hoje':`vence em ${d} dia${d>1?'s':''}`}</b>`:'';
  const adit=(c.aditivos||[]).length?` · ${(c.aditivos||[]).length} aditivo${c.aditivos.length>1?'s':''}`:'';
  let acts;
  if(c.ativo&&c.assinatura_pendente)acts=`<button type="button" data-gc="${c.id}">Salvar / imprimir</button><button type="button" class="pri" data-uc="${c.id}">Enviar contrato assinado</button>`;
  else if(!c.contrato_assinado&&c.ativo)acts=`<button type="button" class="pri" data-uc="${c.id}">Enviar contrato assinado</button>`;
  else acts=`<button type="button"${venc?'':' class="pri"'} data-gc="${c.id}">Ver contrato</button>`;
  if(venc)acts+=`<button type="button" data-pr="${c.id}">Prorrogar</button><button type="button" data-rn="${c.id}">Renovar</button><button type="button" class="dng" data-en="${c.id}">Encerrar</button>`;
  return `<div class="it"><div><b>${esc(m?.nome)}</b> · ${esc(q?.nome)}<div class="mut sm">${fmtD(c.inicio)} a ${fmtD(c.fim)} · ${brl(valorMes(c))} · dia ${c.dia_vencimento}${adit}${extra}</div></div><div class="acts">${acts}</div></div>`};
 const at=contratosTodos.filter(c=>c.ativo&&!c.assinatura_pendente);
 const v=at.filter(c=>diasFim(c)<=35).sort((a,b)=>a.fim<b.fim?-1:1),w=contratosTodos.filter(c=>c.ativo&&c.assinatura_pendente),a=at.filter(c=>!v.includes(c)),e=contratosTodos.filter(c=>!c.ativo);
 badge('contratos',v.length+w.length);
 $('secV').hidden=!v.length;$('nConV').textContent=v.length;$('lConV').innerHTML=v.map(li).join('');
 const sec=(id,n)=>{const l=$(id),h=l.previousElementSibling;l.hidden=!n;if(h)h.hidden=!n};sec('lConW',w.length);sec('lConA',a.length);sec('lConE',e.length);
 $('nConW').textContent=w.length;$('lConW').innerHTML=w.length?w.map(li).join(''):'<p class="mut" style="padding:12px 0">Nenhum contrato aguardando assinaturas.</p>';
 $('lConA').innerHTML=a.length?a.map(li).join(''):'<p class="mut" style="padding:12px 0">Nenhum contrato ativo.</p>';
 $('lConE').innerHTML=e.length?e.map(li).join(''):'<p class="mut" style="padding:12px 0">Nenhum contrato encerrado.</p>';
};
$('contratos').addEventListener('click',e=>{const b=e.target.closest('button[data-gc],button[data-uc],button[data-pr],button[data-rn],button[data-en]');if(!b)return;const c=contratosTodos.find(x=>x.id===(b.dataset.gc||b.dataset.uc||b.dataset.pr||b.dataset.rn||b.dataset.en));
 if(b.dataset.uc)return enviarContrato(c);if(b.dataset.pr)return prorrogar(c);if(b.dataset.rn)return renovar(c);if(b.dataset.en)return encerrar(c);
 docContrato(c)});
// ---------- vencimento de contrato: prorrogar (aditivo), renovar, encerrar ----------
const somaMeses=(s,n)=>{const d=pd(s);return iso(new Date(d.getFullYear(),d.getMonth()+n,d.getDate()))};
const somaDias=(s,n)=>{const d=pd(s);return iso(new Date(d.getFullYear(),d.getMonth(),d.getDate()+n))};
const prorrogar=c=>{const f=$('mform');f.className='';
 const novoFim=somaMeses(c.fim,12),desde=somaDias(c.fim,1);
 f.innerHTML=`<h2>Prorrogar contrato</h2><p class="mut sm">${esc(rotuloCon(c))} · hoje vai até ${fmtD(c.fim)}. Gera um termo aditivo, que passa a fazer parte do contrato.</p>
  <div class="row2"><label><span>Novo fim</span><input id="pr_fim" type="date" value="${novoFim}" required></label>
  <label><span>Aluguel (R$)</span><input id="pr_valor" type="number" step="0.01" min="0" value="${valorMes(c)}" required></label></div>
  <label><span>Novo valor vale a partir de</span><input id="pr_desde" type="date" value="${desde}"></label>
  <p class="err" id="ferr" role="alert"></p>
  <div class="ft"><button type="button" id="fcan">Cancelar</button><button type="submit" class="pri" id="fok">Prorrogar e gerar aditivo</button></div>`;
 $('modal').hidden=false;$('pr_fim').focus();const fecha=()=>{$('modal').hidden=true;f.onsubmit=null};$('fcan').onclick=fecha;
 f.onsubmit=async e=>{e.preventDefault();const fim=$('pr_fim').value,valor=Number($('pr_valor').value),ds=$('pr_desde').value||desde;
  if(!fim||fim<=c.fim){$('ferr').textContent='O novo fim precisa ser depois de '+fmtD(c.fim)+'.';return}
  if(!(valor>0)){$('ferr').textContent='Informe o valor do aluguel.';return}
  const ad=[...(c.aditivos||[]),{n:(c.aditivos||[]).length+1,data:iso(hoje),fim_anterior:c.fim,fim,valor_anterior:valorMes(c),valor,desde:ds,assinado:null}];
  $('fok').disabled=true;const r=await sb.from('contratos').update({fim,aditivos:ad}).eq('id',c.id).select().single();$('fok').disabled=false;
  if(r.error){$('ferr').textContent='Não foi possível salvar: '+r.error.message;return}
  fecha();registrar(`Prorrogou contrato · ${rotuloCon(c)} · até ${fmtD(fim)}`);await carregar();
  const cn=contratosTodos.find(x=>x.id===c.id)||r.data;docAditivo(cn,cn.aditivos.length-1)}};
const docAditivo=(c,i)=>{const a=c.aditivos[i],m=imoveis.find(x=>x.id===c.imovel_id)||{},q=inquilinos.find(x=>x.id===c.inquilino_id)||{};
 const pj=q.tipo_pessoa==='PJ',mudou=+a.valor!==+a.valor_anterior;
 const ords=['PRIMEIRO','SEGUNDO','TERCEIRO','QUARTO','QUINTO','SEXTO','SÉTIMO','OITAVO','NONO','DÉCIMO'],nome=n=>ords[n-1]||(n+'ª');
 abrirDoc(`<div class="ct" contenteditable="true">
 <h3>${nome(a.n)} TERMO ADITIVO AO CONTRATO DE LOCAÇÃO</h3>
 <p>Pelo presente instrumento, as partes abaixo qualificadas resolvem aditar o contrato de locação do imóvel <b>${esc(m.nome||'')}</b>, situado à ${F([m.endereco,m.cidade&&m.uf?m.cidade+'-'+m.uf:m.cidade].filter(Boolean).join(', '),'endereço do imóvel')}, celebrado com início em ${fmtD(c.inicio)}, nos termos a seguir:</p>
 <h4>DAS PARTES</h4>
 <ol type="a"><li><b>LOCADOR:</b> ${locQualif(LOC(m))};</li>
 <li><b>LOCATÁRIO:</b> ${F(q.nome&&q.nome.toUpperCase(),'locatário')}, ${pj?'inscrita':'inscrito'} no ${pj?'CNPJ':'CPF'} sob o nº ${F(q.cpf_cnpj,pj?'CNPJ':'CPF')}${pj&&q.representante_nome?`, neste ato representada por ${esc(q.representante_nome.toUpperCase())}, CPF nº ${F(q.representante_cpf,'CPF do representante')}`:''}.</li></ol>
 <h4>CLÁUSULA PRIMEIRA - DO PRAZO</h4>
 <p>Fica prorrogado o prazo da locação, que terminaria em ${fmtD(a.fim_anterior)}, passando a vigorar até <b>${fmtD(a.fim)}</b>.</p>
 <h4>CLÁUSULA SEGUNDA - DO ALUGUEL</h4>
 <p>${mudou?`A partir de ${fmtD(a.desde)}, o aluguel mensal passa a ser de <b>${brl(a.valor)}</b> (${esc(extensoReais(a.valor))}), mantidos o dia de vencimento e a forma de pagamento.`:`O aluguel mensal permanece em <b>${brl(a.valor)}</b> (${esc(extensoReais(a.valor))}), mantidos o dia de vencimento e a forma de pagamento.`}</p>
 <h4>CLÁUSULA TERCEIRA - DAS DEMAIS CONDIÇÕES</h4>
 <p>Permanecem inalteradas e em pleno vigor todas as demais cláusulas e condições do contrato original, do qual este termo passa a fazer parte integrante.</p>
 <p style="margin-top:18px">Por estarem de acordo, as partes assinam o presente termo aditivo em 2 vias de igual teor.</p>
 <div class="assn"><p>${esc(m.cidade||'')}, ${esc(dataExt(pd(a.data)))}</p>
 <div>${locAss(LOC(m))}<br><span style="font-weight:400">LOCADOR</span></div>
 <div>${F(q.nome,'locatário')}<br><span style="font-weight:400">LOCATÁRIO</span></div></div>
 </div>`)};
const docsContrato=c=>{const f=$('mform');f.className='';f.onsubmit=e=>e.preventDefault();
 const ad=c.aditivos||[];
 f.innerHTML=`<h2>Documentos do contrato</h2><p class="mut sm">${esc(rotuloCon(c))} · ${fmtD(c.inicio)} a ${fmtD(c.fim)}</p>
  <div class="docs"><div class="dl"><div><b>Contrato</b><span>${c.contrato_assinado?'Assinado':'Sem arquivo assinado'}</span></div>${c.contrato_assinado?`<button type="button" class="pri" data-x="c">Ver</button>`:`<button type="button" class="pri" data-x="uc">Enviar assinado</button>`}</div>
  ${ad.map((a,i)=>`<div class="dl"><div><b>${a.n}º termo aditivo</b><span>Prorrogado até ${fmtD(a.fim)}${a.assinado?' · assinado':''}</span></div>${a.assinado?`<button type="button" class="pri" data-x="va${i}">Ver</button>`:`<button type="button" data-x="ga${i}">Salvar / imprimir</button><button type="button" class="pri" data-x="ua${i}">Enviar assinado</button>`}</div>`).join('')}</div>
  <div class="ft"><button type="button" id="fcan">Fechar</button></div>`;
 $('modal').hidden=false;const fecha=()=>{$('modal').hidden=true;f.onsubmit=null};$('fcan').onclick=fecha;
 f.querySelector('.docs').onclick=e=>{const b=e.target.closest('button[data-x]');if(!b)return;const x=b.dataset.x,i=+x.slice(2);fecha();
  if(x==='c')abreArquivo(c.contrato_assinado);else if(x==='uc')enviarContrato(c);
  else if(x.startsWith('va'))abreArquivo(ad[i].assinado);else if(x.startsWith('ga'))docAditivo(c,i);
  else if(x.startsWith('ua'))escolheArquivoSo('contratos',c.id,async cam=>{const n=ad.map((a,j)=>j===i?{...a,assinado:cam}:a);
   const r=await sb.from('contratos').update({aditivos:n}).eq('id',c.id);if(r.error)return toast('Arquivo enviado, mas não foi possível vincular: '+r.error.message);
   registrar(`Enviou aditivo assinado · ${rotuloCon(c)}`);toast('Aditivo assinado salvo.');await carregar()})}};
const renovar=c=>formContrato(null,{imovel_id:c.imovel_id,inquilino_id:c.inquilino_id,valor:valorMes(c),dia_vencimento:c.dia_vencimento,inicio:c.fim,prazo:String(parcelas(c)===6?6:12)},
 async()=>{await sb.from('contratos').update({ativo:false}).eq('id',c.id);registrar(`Renovou contrato · ${rotuloCon(c)} (o anterior foi encerrado)`);await carregar()});
const encerrar=async c=>{if(!await confirmar(`Encerrar o contrato de <b>${esc(rotuloCon(c))}</b>? Ele vai para Encerrados.`,{ok:'Encerrar',titulo:'Encerrar contrato'}))return;
 const r=await sb.from('contratos').update({ativo:false}).eq('id',c.id);if(r.error)return toast('Não foi possível encerrar: '+r.error.message);
 registrar(`Encerrou contrato · ${rotuloCon(c)}`);toast('Contrato encerrado.');await carregar()};
const docContrato=c=>{if(!c.assinatura_pendente){if((c.aditivos||[]).length)return docsContrato(c);if(c.contrato_assinado)return abreArquivo(c.contrato_assinado);ir('contratos');return toast('Este contrato ainda não tem o arquivo assinado. Envie em Contratos.')}
 const m=imoveis.find(x=>x.id===c.imovel_id)||{},q=inquilinos.find(x=>x.id===c.inquilino_id)||{};
 const com=m.tipo==='loja',fin=com?'comerciais':'residenciais',dest=com?'comercial':'residencial';
 const n=parcelas(c);
 const endI=[m.endereco,m.cep?'CEP '+m.cep:'',[m.cidade,m.uf].filter(Boolean).join(', ')].filter(Boolean).join(' - ');
 const nac=(v,d)=>esc(v||d),L=LOC(m),pj=q.tipo_pessoa==='PJ'||(!q.tipo_pessoa&&q.cpf_cnpj&&q.cpf_cnpj.replace(/\D/g,'').length>11);
 const imovelTxt=`<b>${F([m.endereco,[m.cidade,m.uf].filter(Boolean).join(', '),m.cep?'CEP '+m.cep:''].filter(Boolean).join(' - ').toUpperCase(),'endereço do imóvel')}</b>${m.descricao?', sendo '+esc(m.descricao):''}.${m.unidade_consumidora?` Cuja Unidade Consumidora é <b>${esc(m.unidade_consumidora)}</b>.`:''}`;
 abrirDoc(`<div class="ct" contenteditable="true">
 <h3>CONTRATO DE LOCAÇÃO DE IMÓVEL PARA FINS ${fin.toUpperCase()} POR PRAZO DETERMINADO</h3>
 <p>Pelo presente instrumento, as partes contratantes abaixo designadas, têm entre si justo e contratado:</p>
 <h4>CLÁUSULA I - DAS PARTES CONTRATANTES:</h4>
 <ol type="a"><li><b>LOCADOR:</b> ${locQualif(L)};</li>
 <li><b>LOCATÁRIO:</b> ${pj
  ?`<b>${F(q.nome&&q.nome.toUpperCase(),'razão social do locatário')}</b>, pessoa jurídica de direito privado, inscrita no CNPJ sob o nº <b>${F(q.cpf_cnpj,'CNPJ do locatário')}</b>, com sede na <b>${F(endInq(q)&&endInq(q).toUpperCase(),'endereço do locatário')}${q.cep?', CEP: '+esc(q.cep):''}</b>, neste ato representada por <b>${F(q.representante_nome&&q.representante_nome.toUpperCase(),'representante legal')}</b>, inscrito no CPF sob o nº <b>${F(q.representante_cpf,'CPF do representante')}</b>.`
  :`<b>${F(q.nome&&q.nome.toUpperCase(),'nome do locatário')}</b>, ${nac(q.nacionalidade,'brasileiro')}, inscrito sob o RG nº <b>${F(q.rg,'RG do locatário')}</b>, e inscrito sob o CPF nº <b>${F(q.cpf_cnpj,'CPF do locatário')}</b>, residente e domiciliado na <b>${F(endInq(q)&&endInq(q).toUpperCase(),'endereço do locatário')}${q.cep?', CEP: '+esc(q.cep):''}</b>.`}</li></ol>
 <h4>CLÁUSULA II - DO IMÓVEL:</h4>
 <ol type="a"><li>O imóvel objeto da presente locação situa-se na ${imovelTxt}</li></ol>
 <h4>CLÁUSULA III - DA DESTINAÇÃO DO IMÓVEL:</h4>
 <ol type="a"><li>O imóvel terá a <b>destinação ${dest}</b>, e deverá ser utilizado exclusivamente para esse fim.</li>
 ${L.curatela?`<li><b>O LOCADOR</b> declara que o imóvel objeto deste instrumento pertence a ${esc(L.nome||'')}, o qual se encontra sob curatela, sendo legalmente representado pelo Curador acima qualificado.</li>`:''}</ol>
 <h4>CLÁUSULA IV - DA PROIBIÇÃO À SUBLOCAÇÃO, À CESSÃO DE LOCAÇÃO E AO EMPRÉSTIMO DO IMÓVEL A TERCEIROS:</h4>
 <ol type="a"><li>Os direitos de uso regulados neste contrato deverão ser exercidos exclusivamente pelo locatário, sendo vedada a sua transferência para terceiros, seja através da cessão de locação, sublocação ou do empréstimo.</li></ol>
 <h4>CLÁUSULA V - DO PRAZO, PRORROGAÇÃO E RENOVAÇÃO DE CONTRATO:</h4>
 <ol type="a"><li>O presente contrato tem o prazo de ${n} (${esc(inteiro(n))}) meses, com início em ${fmtD(c.inicio)} e término em ${fmtD(c.fim)};</li>
 <li>Findo o presente contrato, o locatário se obriga a restituir o imóvel completamente desocupado, no estado em que o recebeu, independentemente de notificação ou interpelação judicial, ressalvada a hipótese de prorrogação da locação;</li>
 <li>Estabelecem as partes contratantes que, para reforma ou renovação deste contrato, as partes interessadas se notificarão mutuamente, com antecedência nunca inferior a trinta dias.</li></ol>
 <h4>CLÁUSULA VI - DO VALOR MENSAL E FORMA DE PAGAMENTO DA LOCAÇÃO:</h4>
 <ol type="a"><li>O aluguel é livremente ajustado entre as partes em <b>${brl(c.valor)}</b> (${esc(extensoReais(c.valor))}) mensais;</li>
 <li>O <b>LOCATÁRIO</b> pagará o aluguel mensal <b>antecipadamente</b>, devendo o pagamento ser realizado até o dia <b>${String(c.dia_vencimento).padStart(2,'0')}</b> (${esc(inteiro(c.dia_vencimento))}) do <b>mês vigente</b>.</li>
 <li>${L.curatela||com?`O valor mensal será quitado mediante depósito ou transferência bancária para a conta vinculada/exclusiva do proprietário${L.pix?', '+esc(L.pix):''}, a ser informada ao <b>LOCATÁRIO</b>.`:`O pagamento será realizado em espécie ou por meio de pagamento eletrônico (PIX), diretamente ao <b>LOCADOR</b> ou a terceiros devidamente autorizados por este;`}</li>
 <li>A falta de pagamento, nas épocas supra determinadas, dos aluguéis e encargos, por si só constituirá o <b>LOCATÁRIO</b> em mora, independente de qualquer notificação, interpelação ou aviso extrajudicial;</li>
 <li>Estando o <b>LOCATÁRIO</b> em situação de mora em relação ao aluguel mensal, recairá sobre o valor do aluguel a ser pago o acréscimo de multa de 10% do valor do aluguel mensal.</li></ol>
 <h4>CLÁUSULA VII - DAS DESPESAS E TRIBUTOS:</h4>
 <ol type="a"><li>Correm a cargo do <b>LOCATÁRIO</b> as despesas de energia elétrica referentes ao imóvel alugado.${com?' O <b>LOCATÁRIO</b> deve requisitar a troca de titularidade da energia elétrica do imóvel;':''}</li>
 <li>O <b>LOCATÁRIO</b> será responsável por quaisquer multas às quais tenha dado causa, por desobediência às normas de civilidade e vizinhança vigentes na comarca do imóvel.</li></ol>
 <h4>CLÁUSULA VIII - DOS DEVERES DO LOCADOR:</h4>
 <ol type="a"><li>Entregar ao <b>LOCATÁRIO</b> o imóvel alugado em estado de servir ao uso a que se destina;</li>
 <li>Manter, durante a locação, a forma e o destino do imóvel;</li>
 <li>Responder pelos vícios ou defeitos anteriores à locação;</li>
 <li>Fornecer ao <b>LOCATÁRIO</b> recibo discriminado das importâncias pagas.</li></ol>
 <h4>CLÁUSULA IX - DOS DEVERES DO LOCATÁRIO:</h4>
 <ol type="a"><li>Não modificar a forma interna ou externa do imóvel sem o consentimento prévio do <b>LOCADOR</b>;</li>
 <li>Levar imediatamente ao conhecimento do <b>LOCADOR</b> o surgimento de qualquer dano ou defeito cuja reparação a este incumba, bem como as eventuais turbações de terceiros;</li>
 <li>Permitir a vistoria do imóvel pelo <b>LOCADOR</b> ou por seu mandatário quando este entender conveniente, mediante combinação prévia de dia e hora;</li>
 <li>Realizar a imediata reparação dos danos verificados no imóvel, ou nas suas instalações, provocados por si, seus dependentes, familiares, visitantes ou prepostos;</li>
 <li>O <b>LOCATÁRIO</b>, salvo as obras que importem na segurança do imóvel, obriga-se por todas as outras, devendo trazer o imóvel locado em boas condições de higiene e limpeza, com os aparelhos sanitários e de iluminação, pinturas, torneiras, pias, banheiros, ralos e demais acessórios em perfeito estado de conservação e funcionamento, para assim restituí-los quando findo ou rescindido este contrato, sem direito a indenização por quaisquer benfeitorias, ainda que necessárias, as quais ficarão desde logo incorporadas ao imóvel.</li></ol>
 <h4>CLÁUSULA X - DISPOSIÇÕES GERAIS</h4>
 <ol type="a"><li>Para todas as questões resultantes deste contrato, será competente o foro da situação do imóvel, seja qual for o domicílio dos contratantes;</li>
 <li>Fica estipulado a multa equivalente a 1 (um) mês de aluguel mensal na qual incorrerá a parte que infringir qualquer cláusula deste contrato; com a faculdade, para a parte inocente, de poder considerar simultaneamente rescindida a locação, independentemente de qualquer formalidade;</li>
 ${com?`<li>Quaisquer estragos ocasionados ao imóvel e suas instalações, bem como despesas a que o proprietário for obrigado por eventuais modificações feitas no imóvel, pelo <b>LOCATÁRIO</b>, não ficam compreendidas na multa da cláusula anterior (X. b.), mas serão pagas à parte;</li>
 <li>Em caso de rescisão antecipada por iniciativa do <b>LOCATÁRIO</b>, este deverá pagar ao <b>LOCADOR</b> multa equivalente a <b>3 (três) meses</b> de aluguel mensal, a qual será reduzida proporcionalmente ao tempo do contrato já cumprido, nos termos do Artigo 4º da Lei nº 8.245/91.</li>`
  :`<li>Em caso de rescisão antecipada por parte do <b>LOCATÁRIO</b> este deverá pagar ao <b>LOCADOR</b> multa correspondente a 1 (um) mês de aluguel mensal;</li>`}
 <li>O <b>LOCADOR</b> apenas poderá denunciar o contrato nas hipóteses expressamente previstas em lei, sob pena de aplicação das penalidades contratuais e legais cabíveis.</li></ol>
 <p style="margin-top:18px">Por estarem de justo acordo, as partes assinam o presente contrato, em 2 vias de idêntico teor:</p>
 <div class="assn"><p>${esc(m.cidade||'')}, ${esc(dataExt(hoje))}.</p>
 <div>${locAss(L)}<br><span style="font-weight:400">LOCADOR</span></div>
 <div><b>${F(q.nome,'locatário')}</b><br><span style="font-weight:400">LOCATÁRIO</span></div></div>
 </div>`);
};

// ---------- menu de ações ----------
const menu=$('menu');let opener=null;
const ir=h=>{location.hash=h};
const verImovel=i=>{ir('painel');setTimeout(()=>{const u=$('u'+imv.indexOf(i));if(!u)return;u.scrollIntoView({block:'center',behavior:'smooth'});u.classList.add('flash');setTimeout(()=>u.classList.remove('flash'),1200)},320)};
const verCal=i=>{mudar(0);ir('painel');setTimeout(()=>{$('cal').scrollIntoView({block:'start',behavior:'smooth'});document.querySelectorAll('#cgrid .ev[data-i="'+imv.indexOf(i)+'"]').forEach(x=>{x.classList.add('sel');setTimeout(()=>x.classList.remove('sel'),1500)})},320)};
const acoesImovel=i=>i.c?[
 ['Ver inquilino',()=>formInquilino(i.q)],
 ['Registrar pagamento',()=>pagar(i.c)],
 ['Gerar recibo',()=>reciboDe(i.c)],
 null,
 ['Ver contrato',()=>docContrato(i.c)],
 ['Ver no calendário',()=>verCal(i)],
 ['Editar imóvel',()=>formImovel(i.m)]
]:[
 ['Alugar (novo contrato)',()=>formContrato(null,{imovel_id:i.m.id})],
 ['Editar imóvel',()=>formImovel(i.m)]
];
const acoesAviso=(a,li)=>a.k==='fixa'?[['Lançar saídas fixas',()=>{sy=a.ay;sm=a.am;renderSai();ir('financeiro');setTimeout(()=>$('fSAI').closest('.fbox').scrollIntoView({behavior:'smooth',block:'start'}),350)}]]:a.k==='uc'?[['Registrar unidade consumidora',()=>formUC(a.i)],['Ver imóvel',()=>verImovel(a.i)]]:a.k==='comp'?[['Enviar comprovante',()=>enviarAssinado(a.p)],['Ver recibo',()=>recibo(a.con,a.p,+a.p.recibo_vias||2)],['Ir para Recebimentos',()=>ir('recebimentos')]]:[
 ...(a.k==='fim'?[['Ver contrato',()=>docContrato(a.i.c)]]:[['Registrar pagamento',()=>pagar(a.i.c)]]),
 ['Ver imóvel',()=>verImovel(a.i)]
];
const tog=u=>{if(!mob.matches)return;const was=u.classList.contains('open');document.querySelectorAll('.unit.open').forEach(x=>{x.classList.remove('open');x.setAttribute('aria-expanded','false')});if(!was){u.classList.add('open');u.setAttribute('aria-expanded','true')}fit()};
const fechar=foco=>{if(menu.hidden)return;menu.hidden=true;opener&&opener.classList.remove('sel');foco&&opener&&opener.focus();opener=null};
const abrir=(el,items,x,y,titulo)=>{
 fechar();opener=el;el.classList.add('sel');
 menu.innerHTML=`<div class="mt">${esc(titulo)}</div>`+items.map((it,k)=>it?`<button type="button" role="menuitem" data-k="${k}">${esc(it[0])}</button>`:'<hr>').join('');
 menu.hidden=false;
 const r=menu.getBoundingClientRect();
 menu.style.left=Math.max(8,Math.min(x,innerWidth-r.width-8))+'px';menu.style.top=Math.max(8,(y+r.height>innerHeight-8?y-r.height:y))+'px';
 menu.onclick=e=>{const b=e.target.closest('button');if(!b)return;const f=items[b.dataset.k][1];fechar();f()};
 menu.querySelector('button').focus();
};
const alvo=e=>e.target.closest&&e.target.closest('#app .unit,#app .ev,#alerts li[data-a]');
const waLink=t=>{const d=(t||'').replace(/\D/g,'');return d.length>=10?'https://wa.me/'+(d.length<=11?'55'+d:d):''};
const abreLink=u=>{const l=document.createElement('a');l.href=u;l.target='_blank';l.rel='noopener';document.body.append(l);l.click();l.remove()};
const acoesInquilino=q=>{const i=imv.find(x=>x.q&&x.q.id===q.id),w=waLink(q.telefone);
 return [['Editar inquilino',()=>formInquilino(q)],...(w?[['Abrir WhatsApp',()=>abreLink(w)]]:[]),null,
  ...(i?[['Registrar pagamento',()=>pagar(i.c)],['Gerar recibo',()=>reciboDe(i.c)],null,['Ver contrato',()=>docContrato(i.c)],['Ver no calendário',()=>verCal(i)]]
   :[['Novo contrato para este inquilino',()=>formContrato(null,{inquilino_id:q.id})]])]};
// botão direito nos inquilinos
for(const ev of ['click','contextmenu'])document.addEventListener(ev,e=>{if(!menu.hidden&&menu.contains(e.target))return;const el=e.target.closest&&e.target.closest('#inquilinos .it[data-q]');if(!el||e.target.closest('a,button'))return;
 const q=inquilinos.find(x=>x.id===el.dataset.q);if(!q)return;e.preventDefault();e.stopPropagation();abrir(el,acoesInquilino(q),e.clientX,e.clientY,q.nome)},true);
const abrirPara=(el,x,y)=>{
 if(el.classList.contains('ev')){const i=imv[el.dataset.i];abrir(el,acoesImovel(i),x,y,el.title||el.textContent)}
 else if(el.classList.contains('unit')){const i=imv[el.dataset.i];if(!el.classList.contains('open'))tog(el);abrir(el,acoesImovel(i),x,y,i.n+(i.inq?' · '+i.inq:''))}
 else{const a=avisos[el.dataset.a];abrir(el,acoesAviso(a,el),x,y,a.t)}
};
document.addEventListener('click',e=>{if(menu.contains(e.target))return;const el=alvo(e);if(el){e.stopPropagation();abrirPara(el,e.clientX,e.clientY)}else fechar()});
document.addEventListener('contextmenu',e=>{const el=alvo(e);if(el){e.preventDefault();abrirPara(el,e.clientX,e.clientY)}});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(!$('modal').hidden)return $('fcan').click();if(!$('doc').hidden)return $('dclose').click();return fechar(true)}
 if(!menu.hidden&&/Arrow(Up|Down)/.test(e.key)){e.preventDefault();const bs=[...menu.querySelectorAll('button')];const k=bs.indexOf(document.activeElement);bs[(k+(e.key==='ArrowDown'?1:bs.length-1))%bs.length].focus();return}
 const el=alvo(e);if(el&&(e.key==='Enter'||e.key===' ')&&e.target===el){e.preventDefault();const r=el.getBoundingClientRect();abrirPara(el,r.left+16,r.top+40)}
});
addEventListener('scroll',()=>fechar(),{passive:true});addEventListener('resize',()=>fechar());

// ---------- financeiro: entradas e saídas ----------
// Entradas = pagamentos registrados (mensalidades e avulsos), pela data do pagamento, por imóvel.
// Saídas = tabela lancamentos (tipo 'saida'), pela data.
// categorias vêm da tabela categorias (passo10); sem ela, usa esta lista básica
let CATS=['Alimentação','Remédios','Transporte','Manutenção','Compras','Taxas','Outros'];
const corCat=c=>catCor[c]||fCor[(CATS.indexOf(c)+3)%fCor.length];
const catCor={'Alimentação':'#f59e0b','Remédios':'#ec4899','Transporte':'#0ea5e9','Manutenção':'#a855f7','Compras':'#6366f1','Taxas':'#64748b','Outros':'#94a3b8','Cartão':'#be185d','Energia':'#92400e'};
const fxCor=['#14b8a6','#84cc16','#06b6d4','#eab308','#8b5cf6'];
const nomeFx=id=>fixas.find(f=>f.id===id)?.nome||'Pessoa';
const catDe=l=>l.pessoa_id?nomeFx(l.pessoa_id):l.fixa_id?'Fixas':l.categoria&&l.categoria!=='Fixas'?l.categoria:'Outros';
// entradas = pagamentos registrados + entradas lançadas à mão/importadas (tabela lancamentos, tipo 'entrada', com imóvel)
let entMan=[],saldoIni=null; // saldoIni: saldo da conta no fim do dia 'data' (vem do banco, tabela saldo_inicial)
const E=()=>{const cIm=Object.fromEntries(contratosTodos.map(c=>[c.id,c.imovel_id]));
 return [...pagsTodos.map(p=>({data:p.pago_em,valor:+p.valor||0,imovel_id:cIm[p.contrato_id]})),...entMan.map(l=>({data:l.data,valor:+l.valor||0,imovel_id:l.imovel_id}))]};
let fy=Y,saidas=[],saidasMan=[],fixas=[],salMin=[],ry2=Y,rm2=M,sy=Y,sm=M,by=Y;
const fCor=['#6366f1','#0ea5e9','#14b8a6','#f59e0b','#a855f7','#84cc16','#64748b','#ec4899','#06b6d4','#eab308'];
const carregarFin=async()=>{
 const [r,f,m,ct,en,sI]=await Promise.all([sb.from('lancamentos').select('*').eq('tipo','saida'),sb.from('saidas_fixas').select('*').order('ordem').order('nome'),sb.from('salario_minimo').select('*').order('ano'),sb.from('categorias').select('*').order('ordem').order('nome'),sb.from('lancamentos').select('*').eq('tipo','entrada'),sb.from('saldo_inicial').select('*').order('data',{ascending:false}).limit(1)]);
 entMan=en.error?[]:en.data;saldoIni=sI.error||!sI.data?.length?null:{data:sI.data[0].data,valor:+sI.data[0].valor||0};
 if(!ct.error&&ct.data.length){CATS=ct.data.map(c=>c.nome).filter(c=>c!=='Fixas');ct.data.forEach(c=>{if(c.cor)catCor[c.nome]=c.cor})}
 saidasMan=r.error?[]:r.data;fixas=f.error?[]:f.data;salMin=m.error?[]:m.data;fixas.ok=!f.error;
 montarFixas();renderFin();avisoFixas()};
// aviso no painel: saídas fixas do mês ainda não lançadas (prazo: antes do dia 05)
const avisoFixas=()=>{const ay=M?Y:Y-1,am=M?M-1:11,fp=fixasPend(ay,am);avisos=avisos.filter(a=>a.k!=='fixa');
 if(fp.length)avisos.push({k:'fixa',ay,am,id:'fixa:'+ay+'-'+am,c:D<=5?'var(--warn)':'var(--red)',t:D<=5?`Lançar saídas fixas de ${mesesL[am]} até dia 05`:`Saídas fixas de ${mesesL[am]} atrasadas`,d:`${fp.length} a lançar: ${fp.map(p=>p.f.nome.split(' ')[0]).join(', ')}`});
 renderAvisos()};
// Saídas fixas: calculadas todo mês (do início da regra até o mês atual), não ficam gravadas como lançamento.
// base 'salario_minimo' = % do salário mínimo do ano; base 'entradas' = % do total de entradas do mês.
const smDe=ano=>{const x=salMin.filter(s=>s.ano<=ano).pop()||salMin[0];return x?+x.valor:0};
const regraTxt=f=>`${String(+f.percentual).replace('.',',')}% ${f.base==='salario_minimo'?'do salário mínimo':'das entradas do mês'}`;
const montarFixas=()=>{saidas=saidasMan};
// fixas ainda não lançadas de um mês já encerrado (lança-se de 01 a 05 do mês seguinte, com data dentro do mês de referência)
const fixasPend=(y,m)=>{if(y*12+m>=Y*12+M)return[];const k=`${y}-${String(m+1).padStart(2,'0')}`,ini=new Date(y,m,1),fimM=new Date(y,m+1,0);
 const ent=E().filter(p=>p.data.startsWith(k)).reduce((t,p)=>t+(+p.valor||0),0);
 return fixas.filter(f=>f.ativo!==false&&pd(f.inicio)<=fimM&&(!f.fim||pd(f.fim)>=ini)&&!saidasMan.some(l=>l.fixa_id===f.id&&l.data.startsWith(k)))
  .map(f=>{const base=f.base==='salario_minimo'?smDe(y):ent,regra=Math.round(base*(+f.percentual||0))/100;
   const desc=saidasMan.filter(l=>l.pessoa_id===f.id&&l.data.startsWith(k)).reduce((t,l)=>t+(+l.valor||0),0);
   return {f,regra,desc,valor:Math.max(0,Math.round((regra-desc)*100)/100),base}})};
const fNum=v=>Math.round(+v||0).toLocaleString('pt-BR');
const fDados=(fy)=>{
 const im=imoveis.map(m=>({m,v:Array(12).fill(0)})),porId=Object.fromEntries(im.map(x=>[x.m.id,x]));
 const cIm=Object.fromEntries(contratosTodos.map(c=>[c.id,c.imovel_id]));
 E().forEach(p=>{const d=pd(p.data);if(d.getFullYear()!==fy)return;const x=porId[p.imovel_id];if(x)x.v[d.getMonth()]+=+p.valor||0});
 const ent=Array(12).fill(0).map((_,i)=>im.reduce((s,x)=>s+x.v[i],0)),sai=Array(12).fill(0);
 saidas.forEach(l=>{const d=pd(l.data);if(d.getFullYear()===fy)sai[d.getMonth()]+=+l.valor||0});
 const ate=fy<Y?11:fy>Y?-1:M; // meses já passados (com ponto no gráfico)
 return {im,ent,sai,ate}};
const renderRes=()=>{
 const ms=(d)=>{const x=pd(d);return x.getFullYear()===ry2&&x.getMonth()===rm2};
 const pg=E().filter(p=>ms(p.data)),sd=saidas.filter(l=>ms(l.data));
 const e=pg.reduce((t,p)=>t+(+p.valor||0),0),s=sd.reduce((t,l)=>t+(+l.valor||0),0),b=e-s;
 const ini=[...E().map(p=>p.data),...saidas.map(l=>l.data),iso(hoje)].sort()[0],i0=pd(ini);
 $('rmes').textContent=`${mesesL[rm2]} ${ry2}`;
 $('rprev').disabled=ry2*12+rm2<=i0.getFullYear()*12+i0.getMonth();$('rnext').disabled=ry2*12+rm2>=Y*12+M;
 const n=(k,s,p)=>`${k} ${k===1?s:p}`;
 $('fres').innerHTML=`<button type="button" class="frc" data-ir="e" style="--c:var(--ok)" title="Ver detalhamento de entradas"><span>Entradas</span><b>${brl(e)}</b><small>${n(pg.length,'entrada','entradas')}</small></button>
 <button type="button" class="frc" data-ir="s" style="--c:var(--red)" title="Ver detalhamento de saídas"><span>Saídas</span><b>${brl(s)}</b><small>${n(sd.length,'lançamento','lançamentos')}</small></button>
 <button type="button" class="frc" data-ir="b" title="Ver saldo" style="--c:${b<0?'var(--red)':'var(--pri)'}"><span>Saldo</span><b class="${b<0?'neg':''}">${brl(b)}</b><small>entradas − saídas</small></button>`};
// gráfico de barras (entradas por imóvel) e linhas (entradas e saídas), na seção Saldo, pelo ano do Saldo
const renderBar=()=>{const fy=by;
 const {im,ent,sai,ate}=fDados(fy);
 $('fim').innerHTML=im.map((o,ix)=>`<span><i class="fdot" style="--ci:${fCor[ix%fCor.length]}"></i>${esc(o.m.nome)}</span>`).join('');
 const W=Math.max(280,$('fgr').clientWidth||600),H=W<500?220:260,pl=W<500?38:48,pr=8,pt=12,pb=26,cw=(W-pl-pr)/12;
 const top=Math.max(...ent,...sai,0);let st=[100,200,250,500,1000,2000,2500,5000,10000,20000,25000,50000].find(s=>top/s<=5)||100000;const ymax=Math.max(st,Math.ceil(top/st)*st);
 const y=v=>pt+(H-pt-pb)*(1-v/ymax),x=i=>pl+cw*i+cw/2,bw=Math.min(36,cw*.6);
 let g='';const ma=fy===Y?M:-1;
 if(ma>=0)g+=`<rect class="fma" x="${pl+cw*ma+1}" y="${pt-6}" width="${cw-2}" height="${H-pt-pb+30}" rx="6"/>`;
 for(let v=0;v<=ymax;v+=st)g+=`<line class="${v?'gl':'ax'}" x1="${pl}" x2="${W-pr}" y1="${y(v)}" y2="${y(v)}"/><text x="${pl-6}" y="${y(v)+4}" text-anchor="end">${v>=1000&&W<500?(v/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mil':fNum(v)}</text>`;
 meses.forEach((m,i)=>{g+=`<text x="${x(i)}" y="${H-8}" text-anchor="middle"${i===ma?' class="fmt"':''}>${m}</text>`;
  let acc=0;im.map((o,ix)=>[o,ix]).sort((p,q)=>q[0].v[i]-p[0].v[i]).forEach(([o,ix])=>{const v=o.v[i];if(!v)return; // maior embaixo
 g+=`<rect class="bs" style="--ci:${fCor[ix%fCor.length]}" x="${x(i)-bw/2}" y="${y(acc+v)}" width="${bw}" height="${y(acc)-y(acc+v)}"><title>${esc(o.m.nome)} · ${m}: ${brl(v)}</title></rect>`;acc+=v})});
 let i0=ent.findIndex((v,i)=>v||sai[i]);if(i0<0)i0=ate+1; // linhas começam no 1º mês com movimento
 const pts=a=>a.map((v,i)=>[x(i),y(v),v,i]).slice(i0,ate+1);
 const pe=pts(ent),ps=pts(sai),ln=(p,c)=>p.length>1?`<polyline class="${c}" points="${p.map(q=>q[0]+','+q[1]).join(' ')}"/>`:'';
 g+=ln(pe,'fle')+ln(ps,'fls');
 pe.forEach(([a,b,v,i])=>g+=`<circle class="pe" cx="${a}" cy="${b}" r="4.5"><title>Entradas · ${meses[i]}: ${brl(v)}</title></circle>`);
 ps.forEach(([a,b,v,i])=>g+=`<rect class="ps" x="${a-4}" y="${b-4}" width="8" height="8"><title>Saídas · ${meses[i]}: ${brl(v)}</title></rect>`);
 $('fgr').innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Gráfico de entradas e saídas por mês em ${fy}">${g}</svg>`;
};
const renderFin=()=>{
 if(!$('ftab'))return;
 renderRes();renderSai();renderSal();
 $('fano').textContent=fy;
 const anos=[...E().map(p=>+p.data.slice(0,4)),...saidas.map(l=>+l.data.slice(0,4)),Y];
 $('fprev').disabled=fy<=Math.min(...anos);$('fnext').disabled=fy>=Y;
 const {im,ent,ate}=fDados(fy);
 const ma=fy===Y?M:-1; // mês atual realçado
 // tabela: entradas por imóvel e mês
 const cel=(v,i)=>`<td${i===ma?' class="fma"':i>ate?' class="fu"':''}>${v?fNum(v):''}</td>`;
 let ant=null;
 const rows=im.map((o,ix)=>{const g1=ant&&ant!==o.m.tipo;ant=o.m.tipo;return `<tr${g1?' class="g1"':''}><th scope="row"><i class="fdot" style="--ci:${fCor[ix%fCor.length]}"></i>${esc(o.m.nome)}</th>${o.v.map(cel).join('')}</tr>`}).join('');
 $('ftab').innerHTML=`<table class="ft"><caption class="vh">Entradas por imóvel em ${fy}</caption><thead><tr><th scope="col">Imóvel</th>${meses.map((m,i)=>`<th scope="col"${i===ma?' class="fma" aria-current="date"':''}>${m}</th>`).join('')}</tr></thead><tbody>${rows}</tbody><tfoot><tr><th scope="row">Total</th>${ent.map(cel).join('')}</tr></tfoot></table>`;
 if(fy===Y)$('ftab').scrollLeft=$('ftab').scrollWidth;
};
document.querySelectorAll('.fre button').forEach(b=>b.onclick=()=>{$('fgr').dataset.r=b.dataset.r;document.querySelectorAll('.fre button').forEach(x=>x.setAttribute('aria-checked',x===b))});
$('rprev').onclick=()=>{if(--rm2<0){rm2=11;ry2--}renderRes()};$('rnext').onclick=()=>{if(++rm2>11){rm2=0;ry2++}renderRes()};
$('fres').addEventListener('click',e=>{const b=e.target.closest('[data-ir]');if(!b)return;
 if(b.dataset.ir==='e'){fy=ry2;renderFin();$('fEST').closest('.fbox').scrollIntoView({behavior:'smooth',block:'start'})}
 else if(b.dataset.ir==='b'){by=ry2;renderSal();$('fSAL').closest('.fbox').scrollIntoView({behavior:'smooth',block:'start'})}
 else{sy=ry2;sm=rm2;renderSai();$('fSAI').closest('.fbox').scrollIntoView({behavior:'smooth',block:'start'})}});
// detalhamento de saídas: lista do mês + pizza por descrição
const renderSai=()=>{
 const sd=saidas.filter(l=>{const d=pd(l.data);return d.getFullYear()===sy&&d.getMonth()===sm}).sort((a,b)=>a.data<b.data?1:a.data>b.data?-1:(a.criado_em<b.criado_em?1:-1));
 $('smes').textContent=`${mesesL[sm]} ${sy}`;
 const ini=[...saidas.map(l=>l.data),iso(hoje)].sort()[0],i0=pd(ini);
 $('sprev').disabled=sy*12+sm<=i0.getFullYear()*12+i0.getMonth();$('snext').disabled=sy*12+sm>=Y*12+M;
 const tot=sd.reduce((t,l)=>t+(+l.valor||0),0);
 const nm=id=>imoveis.find(m=>m.id===id)?.nome;
 $('slist').innerHTML=sd.length?sd.map((l,i)=>`<tr data-l="${l.id}" tabindex="0" title="Editar"><th scope="row"><span class="fn">${i+1}</span>${l.fixa_id?'<span class="fxt">Fixa</span>':''}${esc(l.descricao)}${l.imovel_id?`<small> · ${esc(nm(l.imovel_id)||'')}</small>`:''}</th><td class="fcat">${l.fixa_id?'':`<i class="fdot" style="--ci:${l.pessoa_id?fxCor[Math.max(0,fixas.findIndex(f=>f.id===l.pessoa_id))%fxCor.length]:corCat(catDe(l))}"></i>${catDe(l)}`}</td><td>${fmtD(l.data)}</td><td>${brl(l.valor)}</td></tr>`).join('')
  :`<tr><td colspan="4" class="fvz">Nenhuma saída em ${mesesL[sm]}.</td></tr>`;
 const fp=fixasPend(sy,sm);
 const fAtiv=fixas.filter(f=>f.ativo!==false&&pd(f.inicio)<=new Date(sy,sm+1,0)&&(!f.fim||pd(f.fim)>=new Date(sy,sm,1)));
 $('sfx').innerHTML=sy===Y&&sm===M&&fAtiv.length?`<p class="mut sm fxi">Saídas fixas de ${mesesL[sm]}: lançar de 01 a 05/${String((sm+1)%12+1).padStart(2,'0')}, com data dentro de ${mesesL[sm]}.</p>`:fp.length?`<h3 class="fsub">Fixas a lançar em ${mesesL[sm]}</h3>${fp.map(p=>`<div class="fxp"><span><b>${esc(p.f.nome)}</b><small>${regraTxt(p.f)} · ${brl(p.regra)}${p.desc?` − já lançado na categoria ${brl(p.desc)} = <b>${brl(p.valor)}</b>`:''}</small></span><button type="button" data-lf="${p.f.id}">Lançar</button></div>`).join('')}`:'';
 sAll=false;
 $('stot').innerHTML=sd.length?`<tr><th scope="row">Total</th><td></td><td></td><td>${brl(tot)}</td></tr>`:'';
 // pizza agrupada pela categoria; cada saída fixa é uma fatia separada
 const g={};sd.forEach(l=>{const pid=l.fixa_id||l.pessoa_id,fx=pid&&fixas.findIndex(f=>f.id===pid),kk=pid?'fx:'+pid:catDe(l);
  (g[kk]=g[kk]||{n:pid?(fixas[fx]?.nome||l.descricao||'').trim():kk,v:0,cor:pid?fxCor[(fx<0?0:fx)%fxCor.length]:corCat(kk)}).v+=+l.valor||0});
 const fat=Object.values(g).sort((a,b)=>b.v-a.v);
 // base = entradas do mês; a fatia "Restante" é o que sobra delas depois das saídas
 const ent=E().filter(p=>{const d=pd(p.data);return d.getFullYear()===sy&&d.getMonth()===sm}).reduce((t,p)=>t+(+p.valor||0),0);
 if(ent>tot)fat.push({n:'Restante das entradas',v:ent-tot,cor:'var(--ok)',r:1});
 const base=Math.max(ent,tot);
 if(!base){$('spie').innerHTML='';$('spie').hidden=true;limitaSai();return}
 $('spie').hidden=false;
 const R=80,C=90;let a0=-Math.PI/2,sv='';
 fat.forEach((f,i)=>{const fr=f.v/base,a1=a0+fr*2*Math.PI,cor=f.cor;f.p=fr;
  if(fr>=.9999)sv+=`<circle cx="${C}" cy="${C}" r="${R}" fill="${cor}"><title>${esc(f.n)}: ${brl(f.v)}</title></circle>`;
  else{const P=a=>`${(C+R*Math.cos(a)).toFixed(2)},${(C+R*Math.sin(a)).toFixed(2)}`;sv+=`<path d="M${C},${C} L${P(a0)} A${R},${R} 0 ${a1-a0>Math.PI?1:0} 1 ${P(a1)} Z" fill="${cor}"><title>${esc(f.n)}: ${brl(f.v)}</title></path>`}
  if(fr>=.07){const am=(a0+a1)/2,r2=fr>=.9999?0:R*.62;sv+=`<text x="${(C+r2*Math.cos(am)).toFixed(1)}" y="${(C+r2*Math.sin(am)+4).toFixed(1)}" text-anchor="middle">${Math.round(fr*100)}%</text>`}
  a0=a1});
 $('spie').innerHTML=`<svg viewBox="0 0 180 180" role="img" aria-label="Entradas de ${mesesL[sm]}: saídas por tipo e o restante">${sv}</svg><figcaption><p class="fpt">Entradas do mês: <b>${brl(ent)}</b></p><ul>${fat.map(f=>`<li${f.r?' class="fr"':''}><i class="fdot" style="--ci:${f.cor}"></i><span>${esc(f.n)}<small>${brl(f.v)}</small></span><b>${Math.round(f.p*100)}%</b></li>`).join('')}</ul>${tot>ent?`<p class="fpw">As saídas passaram as entradas em ${brl(tot-ent)}.</p>`:''}</figcaption>`;
 limitaSai();
};
// lista do tamanho do painel da pizza; o resto fica atrás do "Ver mais"
let sAll=false;
const limitaSai=()=>{const rows=[...$('slist').querySelectorAll('tr[data-l]')],b=$('smais');
 rows.forEach(r=>r.hidden=false);b.hidden=true;if(sAll||rows.length<4)return;
 const dois=getComputedStyle($('fsd')).gridTemplateColumns.split(' ').length>1&&!$('spie').hidden;
 const col=$('fsd').firstElementChild,alvo=dois?$('spie').offsetHeight:0;
 let n=rows.length;
 if(dois){b.hidden=false;while(n>3&&col.offsetHeight-$('sfx').offsetHeight>alvo){rows[--n].hidden=true}}
 else if(n>8){n=8;rows.slice(8).forEach(r=>r.hidden=true)}
 const esc_=rows.length-n;b.hidden=!esc_;b.textContent=`Ver mais (${esc_})`};
$('smais').onclick=()=>{sAll=true;limitaSai()};
new ResizeObserver(()=>{if(!$('app').hidden&&!sAll)limitaSai()}).observe($('fsd'));
// ---------- importar lançamentos (arquivo CSV escolhido no aparelho; nada fica no código) ----------
// colunas: data,tipo,descricao,valor,categoria,imovel,pessoa,fixa,obs  (tipo = entrada|saida; imovel/pessoa/fixa pelo nome)
const lerCSV=txt=>{const L=[];let row=[],c='',q=false;txt=txt.replace(/^\uFEFF/,'');
 for(let i=0;i<txt.length;i++){const ch=txt[i];
  if(q){if(ch==='"'){if(txt[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
  else if(ch==='"')q=true;else if(ch===','){row.push(c);c=''}else if(ch==='\n'){row.push(c);L.push(row);row=[];c=''}else if(ch!=='\r')c+=ch}
 if(c||row.length){row.push(c);L.push(row)}
 const hd=L.shift().map(x=>x.trim());return L.filter(r=>r.some(x=>x.trim())).map(r=>Object.fromEntries(hd.map((k,i)=>[k,(r[i]||'').trim()])))};
const fxPorNome=n=>{n=(n||'').toLowerCase().trim();return n?fixas.find(f=>f.nome.toLowerCase()===n)||fixas.find(f=>f.nome.toLowerCase().startsWith(n)):null};
$('nImp').onclick=()=>{const f=$('mform');f.className='larg';
 f.innerHTML=`<h2>Importar lançamentos</h2><p class="mut sm">Escolha o arquivo CSV. Antes de salvar você vê tudo, e o que já existe no sistema (mesmo tipo e valor, até 5 dias de diferença) vem desmarcado.</p>
 <label><span>Arquivo</span><input type="file" id="imp_f" accept=".csv,text/csv"></label><div id="imp_v"></div><p class="err" id="ferr" role="alert"></p>
 <div class="ft"><button type="button" id="fcan">Cancelar</button><button type="submit" class="pri" id="fok" disabled>Lançar</button></div>`;
 $('modal').hidden=false;const fecha=()=>{$('modal').hidden=true;f.onsubmit=null;f.className=''};$('fcan').onclick=fecha;let L=[];
 const cont=()=>{const n=f.querySelectorAll('#imp_v input:checked').length;$('fok').disabled=!n;$('fok').textContent=n?`Lançar ${n}`:'Lançar'};
 $('imp_f').onchange=async()=>{const fl=$('imp_f').files[0];if(!fl)return;$('ferr').textContent='';
  let rows;try{rows=lerCSV(await fl.text())}catch(e){$('ferr').textContent='Não consegui ler o arquivo.';return}
  const exS=saidasMan.map(l=>({d:pd(l.data),v:+l.valor})),exE=E().map(p=>({d:pd(p.data),v:p.valor,im:p.imovel_id}));
  L=rows.map(r=>{const tipo=r.tipo==='entrada'?'entrada':'saida',v=Math.round(parseFloat(String(r.valor).replace(',','.'))*100)/100,d=r.data;
   const nI=x=>(x||'').toLowerCase().replace(/apartamento|apto\.?/,'apto').replace(/\s+/g,' ').trim(),im=r.imovel?imoveis.find(m=>nI(m.nome)===nI(r.imovel)):null,fx=fxPorNome(r.fixa),ps=fxPorNome(r.pessoa);
   const cat=tipo==='entrada'||fx||ps?null:(CATS.includes(r.categoria)?r.categoria:'Outros');
   let erro='';if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!(v>0))erro='data ou valor inválido';else if(tipo==='entrada'&&!im)erro=`imóvel "${r.imovel}" não encontrado`;else if(r.fixa&&!fx)erro=`saída fixa "${r.fixa}" não encontrada`;else if(r.pessoa&&!ps)erro=`pessoa "${r.pessoa}" não encontrada`;
   const dd=d&&pd(d),perto=x=>Math.abs(x.d-dd)<=5*864e5&&Math.abs(x.v-v)<.005;
   const dup=!erro&&(tipo==='saida'?exS.some(perto):exE.some(x=>perto(x)||(x.im===im?.id&&x.v===v&&x.d.getMonth()===dd.getMonth()&&x.d.getFullYear()===dd.getFullYear())));
   const desc=(r.descricao||(fx?.nome)||'')+(r.obs?` (${r.obs})`:'');
   return {erro,dup,dado:{data:d,tipo,descricao:desc,valor:v,imovel_id:im?.id||null,categoria:fx?'Fixas':cat,fixa_id:fx?.id||null,pessoa_id:ps?.id||null},rot:tipo==='entrada'?im?.nome:fx?`Fixa · ${fx.nome}`:ps?ps.nome:cat}});
  const ok=L.filter(x=>!x.erro),nd=ok.filter(x=>x.dup).length,ne=L.length-ok.length;
  const tot=t=>brl(ok.filter(x=>!x.dup&&x.dado.tipo===t).reduce((a,x)=>a+x.dado.valor,0));
  $('imp_v').innerHTML=`<p class="sm"><b>${L.length}</b> linhas · entradas novas ${tot('entrada')} · saídas novas ${tot('saida')}${nd?` · <b>${nd}</b> já existem (desmarcadas)`:''}${ne?` · <span class="neg">${ne} com erro</span>`:''}</p>
  <label class="sm imp_all"><input type="checkbox" id="imp_all"> marcar/desmarcar todas</label>
  <div class="imp_t"><table><thead><tr><th></th><th scope="col">Data</th><th scope="col">Descrição</th><th scope="col">Categoria / imóvel</th><th scope="col">Valor</th></tr></thead><tbody>${L.map((x,i)=>`<tr class="${x.erro?'imp_e':x.dup?'imp_d':''}"><td><input type="checkbox" value="${i}"${x.erro?' disabled':x.dup?'':' checked'} aria-label="Importar linha ${i+1}"></td><td>${x.dado.data?fmtD(x.dado.data):'—'}</td><th scope="row">${esc(x.dado.descricao)}${x.erro?`<small> · ${esc(x.erro)}</small>`:x.dup?'<small> · já existe</small>':''}</th><td class="fcat">${esc(x.rot||'')}</td><td class="${x.dado.tipo==='entrada'?'pos':'neg'}">${x.dado.tipo==='entrada'?'+':'−'} ${brl(x.dado.valor)}</td></tr>`).join('')}</tbody></table></div>`;
  $('imp_all').onchange=e=>{f.querySelectorAll('#imp_v tbody input:not(:disabled)').forEach(c=>c.checked=e.target.checked);cont()};
  $('imp_v').onchange=e=>{if(e.target.id!=='imp_all')cont()};cont()};
 f.onsubmit=async e=>{e.preventDefault();const sel=[...f.querySelectorAll('#imp_v tbody input:checked')].map(c=>L[+c.value].dado);if(!sel.length)return;
  $('fok').disabled=true;$('fok').textContent='Lançando...';
  for(let i=0;i<sel.length;i+=100){const r=await sb.from('lancamentos').insert(sel.slice(i,i+100));if(r.error){$('ferr').textContent=`Parou depois de ${i} lançamentos: ${r.error.message}`;$('fok').disabled=false;await carregarFin();return}}
  const ne=sel.filter(x=>x.tipo==='entrada').length;
  registrar(`Importou ${sel.length} lançamentos (${ne} entradas, ${sel.length-ne} saídas) · ${fmtD(sel.map(x=>x.data).sort()[0])} a ${fmtD(sel.map(x=>x.data).sort().at(-1))}`);
  fecha();toast(`${sel.length} lançamentos importados`);await carregarFin()}};
const formSaida=(l,pre)=>{
 janela({titulo:l?'Editar saída':pre?'Lançar saída fixa':'Nova saída',tabela:'lancamentos',id:l?.id,v:l?{...l,categoria:l.pessoa_id?'p:'+l.pessoa_id:l.categoria}:{data:sy===Y&&sm===M?iso(hoje):iso(new Date(sy,sm+1,0)),...pre},
  antes:d=>{d.tipo='saida';if(pre?.fixa_id)d.fixa_id=pre.fixa_id;if(l?.fixa_id||pre?.fixa_id)d.categoria='Fixas';
   else if(fixas.ok){if(d.categoria?.startsWith('p:')){d.pessoa_id=d.categoria.slice(2);d.categoria=null}else d.pessoa_id=null}},
  campos:[{k:'descricao',l:'Descrição',req:1,attr:' list="dlsai" placeholder="Ex.: Conta de luz, IPTU, Pintura" autocomplete="off"'},
   ...((l?.fixa_id||pre?.fixa_id)?[]:[{k:'categoria',l:'Categoria',opts:[['','Escolha...'],...CATS.map(c=>[c,c]),...fixas.filter(f=>f.ativo!==false).map(f=>['p:'+f.id,`${f.nome} (desconta da fixa)`])],req:1}]),
   [{k:'data',l:'Data',t:'date',req:1},{k:'valor',l:'Valor (R$)',t:'number',req:1}],
   {k:'imovel_id',l:'Imóvel (opcional)',opts:[['','Geral (nenhum)'],...imoveis.map(m=>[m.id,m.nome])]}]});
 const dl=document.createElement('datalist');dl.id='dlsai';
 dl.innerHTML=[...new Set(saidasMan.map(x=>(x.descricao||'').trim()).filter(Boolean))].sort().map(x=>`<option value="${esc(x)}">`).join('');$('mform').append(dl)};
$('nSai').onclick=()=>formSaida();
const abreLinha=r=>{if(!r)return;const l=saidas.find(x=>x.id===r.dataset.l);if(l)formSaida(l)};
$('sfx').addEventListener('click',e=>{const b=e.target.closest('[data-lf]');if(!b)return;const p=fixasPend(sy,sm).find(x=>x.f.id===b.dataset.lf);if(p)formSaida(null,{descricao:p.f.nome,valor:p.valor,fixa_id:p.f.id,data:iso(new Date(sy,sm+1,0))})});
$('slist').addEventListener('click',e=>abreLinha(e.target.closest('tr[data-l]')));
$('slist').addEventListener('keydown',e=>{if(e.key==='Enter')abreLinha(e.target.closest('tr[data-l]'))});
// cadastro das saídas fixas e do salário mínimo
const formFixa=f=>janela({titulo:f?'Editar saída fixa':'Nova saída fixa',tabela:'saidas_fixas',id:f?.id,v:f||{base:'entradas',inicio:iso(new Date(Y,M,1))},
 antes:d=>{if(d.percentual!=null&&(d.percentual<=0||d.percentual>100))return'O percentual precisa ficar entre 0 e 100.';if(d.fim&&d.fim<d.inicio)return'O fim precisa ser depois do início.'},
 campos:[{k:'nome',l:'Para quem / descrição',req:1},
  [{k:'base',l:'Calculada sobre',opts:[['entradas','Total de entradas do mês'],['salario_minimo','Salário mínimo']]},{k:'percentual',l:'Percentual (%)',t:'number',req:1}],
  [{k:'inicio',l:'A partir de',t:'date',req:1},{k:'fim',l:'Até (opcional)',t:'date'}]]});
const formSM=s=>janela({titulo:s?`Salário mínimo de ${s.ano}`:'Salário mínimo de um ano',tabela:'salario_minimo',id:s?.id,v:s||{ano:Y+1},
 campos:[[{k:'ano',l:'Ano',t:'number',req:1},{k:'valor',l:'Valor (R$)',t:'number',req:1}]]});
$('nFix').onclick=()=>{const f=$('mform');f.className='';
 if(!fixas.ok){f.innerHTML=`<h2>Saídas fixas</h2><p class="err">As saídas fixas ainda não estão no banco. Rode o passo8.sql no SQL Editor do Supabase.</p><div class="ft"><button type="button" id="fcan">Fechar</button></div>`;$('modal').hidden=false;$('fcan').onclick=()=>$('modal').hidden=true;return}
 f.innerHTML=`<h2>Saídas fixas</h2><p class="mut sm">Entram sozinhas todo mês no detalhamento de saídas.</p>
 <div class="fxl">${fixas.map(x=>`<button type="button" data-fx="${x.id}"><b>${esc(x.nome)}</b><span>${regraTxt(x)}${x.fim?` · até ${fmtD(x.fim)}`:''}</span></button>`).join('')||'<p class="mut sm">Nenhuma ainda.</p>'}</div>
 <button type="button" id="fxNova">+ Nova saída fixa</button>
 <h3 class="fsub">Salário mínimo</h3><div class="fxl">${salMin.map(x=>`<button type="button" data-sm="${x.id}"><b>${x.ano}</b><span>${brl(x.valor)}</span></button>`).join('')}</div>
 <button type="button" id="smNovo">+ Ano</button>
 <div class="ft"><button type="button" id="fcan">Fechar</button></div>`;
 $('modal').hidden=false;$('fcan').onclick=()=>$('modal').hidden=true;
 f.onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.fx)formFixa(fixas.find(x=>x.id===b.dataset.fx));else if(b.dataset.sm)formSM(salMin.find(x=>x.id===b.dataset.sm));
  else if(b.id==='fxNova')formFixa();else if(b.id==='smNovo')formSM();else return;f.onclick=null}};
$('sprev').onclick=()=>{if(--sm<0){sm=11;sy--}renderSai()};$('snext').onclick=()=>{if(++sm>11){sm=0;sy++}renderSai()};
// saldo acumulado mês a mês (tudo que entrou menos tudo que saiu até o fim de cada mês)
const renderSal=()=>{
 $('bano').textContent=by;renderBar();
 const anos=[...E().map(p=>+p.data.slice(0,4)),...saidas.map(l=>+l.data.slice(0,4)),...(saldoIni?[+saldoIni.data.slice(0,4)]:[]),Y];
 $('bprev').disabled=by<=Math.min(...anos);$('bnext').disabled=by>=Y;
 const k=d=>{const x=pd(d);return x.getFullYear()*12+x.getMonth()};
 const mov=Array(12).fill(0);let ant=0;const S=saldoIni&&by>=+saldoIni.data.slice(0,4)?saldoIni:null,conta=d=>!S||d>S.data;
 if(S){const i=k(S.data)-by*12;if(i<0)ant+=S.valor;else if(i<12)mov[i]+=S.valor}
 E().forEach(p=>{if(!conta(p.data))return;const i=k(p.data)-by*12;if(i<0)ant+=+p.valor||0;else if(i<12)mov[i]+=+p.valor||0});
 saidas.forEach(l=>{if(!conta(l.data))return;const i=k(l.data)-by*12;if(i<0)ant-=+l.valor||0;else if(i<12)mov[i]-=+l.valor||0});
 const ate=by<Y?11:by>Y?-1:M;let acc=ant;const sal=mov.map(v=>acc+=v);
 const W=Math.max(280,$('bgr').clientWidth||600),H=W<500?200:240,pl=W<500?38:48,pr=8,pt=14,pb=26,cw=(W-pl-pr)/12;
 let i0=ant?0:S&&k(S.data)-by*12>=0&&k(S.data)-by*12<12?k(S.data)-by*12:mov.findIndex(v=>v);if(i0<0||i0>ate)i0=ate+1; // começa no 1º mês com movimento
 const vs=sal.slice(0,ate+1),vv=vs.slice(i0),lo=Math.min(0,...vv),hi=Math.max(0,...vv);
 let st=[100,200,250,500,1000,2000,2500,5000,10000,20000,25000,50000,100000,200000,250000,500000].find(s=>(hi-lo)/s<=5)||1e6;
 const y0=Math.floor(lo/st)*st,y1=Math.max(y0+st,Math.ceil(hi/st)*st);
 const y=v=>pt+(H-pt-pb)*(1-(v-y0)/(y1-y0)),x=i=>pl+cw*i+cw/2;
 const ma=by===Y?M:-1;let g='';
 if(ma>=0)g+=`<rect class="fma" x="${pl+cw*ma+1}" y="${pt-6}" width="${cw-2}" height="${H-pt-pb+30}" rx="6"/>`;
 for(let v=y0;v<=y1;v+=st)g+=`<line class="${v?'gl':'ax'}" x1="${pl}" x2="${W-pr}" y1="${y(v)}" y2="${y(v)}"/><text x="${pl-6}" y="${y(v)+4}" text-anchor="end">${Math.abs(v)>=1000&&W<500?(v/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mil':fNum(v)}</text>`;
 meses.forEach((m,i)=>g+=`<line class="tk" x1="${x(i)}" x2="${x(i)}" y1="${H-pb}" y2="${H-pb+4}"/><text x="${x(i)}" y="${H-8}" text-anchor="middle"${i===ma?' class="fmt"':''}>${m}</text>`);
 const P=vv.map((v,j)=>[x(i0+j),y(v)]);
 if(P.length){ // curva suave monotônica (não passa além dos pontos)
  const n=P.length,dx=cw,sl=[];for(let i=0;i<n-1;i++)sl.push((P[i+1][1]-P[i][1])/dx);
  const t=P.map((_,i)=>i===0?sl[0]||0:i===n-1?sl[n-2]:(sl[i-1]*sl[i]<=0?0:(sl[i-1]+sl[i])/2));
  for(let i=0;i<n-1;i++){if(!sl[i]){t[i]=t[i+1]=0;continue}const a1=t[i]/sl[i],b1=t[i+1]/sl[i],h=a1*a1+b1*b1;if(h>9){const k=3/Math.sqrt(h);t[i]=k*a1*sl[i];t[i+1]=k*b1*sl[i]}}
  let d=`M${P[0][0]},${P[0][1]}`;
  for(let i=0;i<n-1;i++)d+=` C${P[i][0]+dx/3},${P[i][1]+t[i]*dx/3} ${P[i+1][0]-dx/3},${P[i+1][1]-t[i+1]*dx/3} ${P[i+1][0]},${P[i+1][1]}`;
  const zb=y(Math.max(y0,Math.min(0,y1)));
  g+=`<path class="fsa" d="${d} L${P[P.length-1][0]},${zb} L${P[0][0]},${zb} Z"/><path class="fsln" d="${d}"/>`;
  P.forEach(([a,b],j)=>{const i=i0+j;g+=`<circle class="fsp${vs[i]<0?' neg':''}" cx="${a}" cy="${b}" r="4.5"><title>Saldo em ${meses[i]}: ${brl(vs[i])} (no mês: ${brl(mov[i])})</title></circle>`})}
 $('bgr').innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Saldo acumulado mês a mês em ${by}">${g}</svg>`;
 const sA=S&&+S.data.slice(0,4)===by;
 $('binf').innerHTML=ate<0?'':`Saldo acumulado: ${S?`saldo da conta em ${fmtD(S.data)} mais o que entrou e saiu depois`:'tudo que entrou menos tudo que saiu'}, até o fim de cada mês. ${sA?`Começou com ${brl(S.valor)}`:`${by} começou com ${brl(ant)}`}${ate>=0?` e está em <b>${brl(vs[ate])}</b>`:''}.`;
};
$('bprev').onclick=()=>{by--;renderSal()};$('bnext').onclick=()=>{by++;renderSal()};
new ResizeObserver(()=>{if(!$('app').hidden&&$('bgr').clientWidth)renderSal()}).observe($('bgr'));
$('fprev').onclick=()=>{fy--;renderFin()};$('fnext').onclick=()=>{fy++;renderFin()};
new ResizeObserver(()=>{if(!$('app').hidden&&$('fgr').clientWidth)renderBar()}).observe($('fgr'));

// ---------- abas ----------
const ids=['painel','recebimentos','contratos','inquilinos','financeiro'];
const ind=$('ind'),track=$('track');
const atual=()=>{const h=location.hash.slice(1);return ids.includes(h)?h:'painel'};
function fit(){if(track)track.style.height=$(atual()).offsetHeight+'px'}
const show=()=>{const cur=atual(),ix=ids.indexOf(cur);
 ids.forEach(k=>{const on=k===cur,v=$(k);v.inert=!on;v.setAttribute('aria-hidden',!on);const t=$('t-'+k);t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1});
 track.style.transform=`translateX(${-ix*100}%)`;fit();
 const t=$('t-'+cur);ind.style.width=t.offsetWidth+'px';ind.style.height=t.offsetHeight+'px';ind.style.transform=`translate(${t.offsetLeft}px,${t.offsetTop}px)`;
 t.scrollIntoView({block:'nearest',inline:'nearest'})};
addEventListener('hashchange',()=>{fechar();show();scrollTo({top:0})});
const ro=new ResizeObserver(()=>{if(!$('app').hidden)show()});ro.observe(document.querySelector('.tabs'));
// a altura da área acompanha o conteúdo da aba atual (dados chegam depois e mudam o tamanho)
const roV=new ResizeObserver(()=>{if(!$('app').hidden)fit()});ids.forEach(k=>roV.observe($(k)));
// o destaque da aba é remedido quando a fonte termina de carregar ou um rótulo muda de largura
document.querySelectorAll('.tabs a').forEach(a=>ro.observe(a));
document.fonts?.ready.then(()=>{if(!$('app').hidden)show()});
document.querySelector('.tabs').addEventListener('keydown',e=>{if(!/Arrow(Left|Right|Up|Down)/.test(e.key))return;e.preventDefault();const cur=ids.indexOf(atual());const n=ids[(cur+(/Right|Down/.test(e.key)?1:ids.length-1))%ids.length];location.hash=n;$('t-'+n).focus()});

// ---------- login ----------
let iniciado=false;
const entrar=async s=>{
 $('login').hidden=!!s;$('app').hidden=!s;
 if(!s){iniciado=false;return}
 usuario(s.user.email);pushIni();
 show();
 if(!iniciado){iniciado=true;await carregar();requestAnimationFrame(()=>requestAnimationFrame(()=>track.classList.add('anim')))}
};
$('flogin').onsubmit=async e=>{e.preventDefault();$('lerr').textContent='';$('lbtn').disabled=true;
 const {error}=await sb.auth.signInWithPassword({email:$('lemail').value.trim(),password:$('lsenha').value});
 $('lbtn').disabled=false;
 if(error)$('lerr').textContent=/invalid/i.test(error.message)?'E-mail ou senha incorretos.':'Não foi possível entrar: '+error.message;
};
// ---------- menu do usuário ----------
const um=$('umenu'),ub=$('ubtn');
const usuario=async email=>{eu.email=email;$('quem').textContent=email;$('unome').textContent=email.split('@')[0];$('uini').textContent=email.slice(0,1).toUpperCase();
 const r=await sb.from('usuarios_permitidos').select('nome').eq('email',email).maybeSingle();
 const n=r.data?.nome;if(n){eu.nome=n;$('unome').textContent=n;$('uini').textContent=n.trim().split(/\s+/).map(p=>p[0]).filter(Boolean).slice(0,2).join('').toUpperCase()}};
const umAbre=on=>{um.hidden=!on;ub.setAttribute('aria-expanded',on);if(on)um.querySelector('button').focus()};
ub.onclick=e=>{e.stopPropagation();umAbre(um.hidden)};
document.addEventListener('click',e=>{if(!um.hidden&&!e.target.closest('.um'))umAbre(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!um.hidden){umAbre(false);ub.focus()}});
$('sair').onclick=()=>{umAbre(false);sb.auth.signOut()};
const escuro=()=>{const r=document.documentElement.dataset,t=r.modo||r.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches};
// ---------- notificações ----------
// Com suporte a push (Android, computador, iPhone com o site na Tela de Início): o servidor envia todo dia às 8h,
// mesmo com o site fechado. Sem suporte: avisos só enquanto o site estiver aberto.
const temPush=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window&&location.protocol==='https:';
const b64u={de:s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');s+='='.repeat((4-s.length%4)%4);return Uint8Array.from(atob(s),c=>c.charCodeAt(0))},
 para:b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
let pushSub=null;
const swReg=()=>navigator.serviceWorker.register('sw.js');
const notifOk=()=>temPush()?!!pushSub&&Notification.permission==='granted':'Notification' in window&&Notification.permission==='granted'&&localStorage.getItem('notif')==='1';
const notifUI=()=>{const b=$('unotif');if(!b)return;if(!('Notification' in window)){b.hidden=true;return}$('unotift').textContent=notifOk()?'Desativar notificações':'Ativar notificações'};
const salvaSub=s=>{const j=s.toJSON();return sb.from('push_inscricoes').upsert({endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth},{onConflict:'endpoint'})};
const pushIni=async()=>{if(!temPush()||window.PREVIA)return;try{const r=await swReg();pushSub=await r.pushManager.getSubscription();if(pushSub)salvaSub(pushSub)}catch(e){}notifUI()};
// Chave pública de envio; se ainda não existe, este aparelho cria o par (a parte privada fica só no banco).
const chaveVapid=async()=>{const r=await sb.rpc('vapid_publica');if(r.error)throw r.error;if(r.data)return r.data;
 const k=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign']);const j=await crypto.subtle.exportKey('jwk',k.privateKey);
 const pub=b64u.para(new Uint8Array([4,...b64u.de(j.x),...b64u.de(j.y)]));
 const d=await sb.rpc('definir_vapid',{pub,priv:j.d});if(d.error)throw d.error;return d.data};
const notificar=()=>{if(temPush()||!notifOk())return;const k='notificados-'+iso(hoje);let ja=[];try{ja=JSON.parse(localStorage.getItem(k)||'[]')}catch(e){}
 for(const a of avisos){if(ja.includes(a.id)||(a.k==='fim'&&a.i.diasFim>35))continue;try{new Notification(a.t,{body:a.d,tag:a.id})}catch(e){}ja.push(a.id)}
 try{localStorage.setItem(k,JSON.stringify(ja))}catch(e){}};
$('unotif').onclick=async()=>{umAbre(false);
 if(window.PREVIA)return toast('Na prévia as notificações ficam desligadas. No site, este botão ativa os avisos diários às 8h.');
 if(!temPush()){
  if(/iPhone|iPad/.test(navigator.userAgent)&&!navigator.standalone)return toast('No iPhone: toque em Compartilhar › Adicionar à Tela de Início, abra por lá e ative.');
  if(notifOk()){localStorage.setItem('notif','0');notifUI();return toast('Notificações desativadas neste aparelho.')}
  const r=await Notification.requestPermission();if(r!=='granted'){notifUI();return toast('O navegador bloqueou as notificações. Libere nas configurações do site.')}
  localStorage.setItem('notif','1');notifUI();toast('Notificações ativadas (só com o site aberto neste aparelho).');return notificar()}
 try{
  if(notifOk()){const ep=pushSub.endpoint;await pushSub.unsubscribe();pushSub=null;await sb.from('push_inscricoes').delete().eq('endpoint',ep);notifUI();return toast('Notificações desativadas neste aparelho.')}
  const r=await Notification.requestPermission();if(r!=='granted'){notifUI();return toast('O navegador bloqueou as notificações. Libere nas configurações do site.')}
  const reg=await swReg();await navigator.serviceWorker.ready;const chave=await chaveVapid();
  pushSub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u.de(chave)});
  const s=await salvaSub(pushSub);if(s.error)throw s.error;
  notifUI();toast('Notificações ativadas. Você recebe os avisos todo dia às 8h, mesmo com o site fechado.')
 }catch(e){notifUI();toast('Não foi possível ativar: '+(e.message||e))}};
setInterval(()=>{if(!temPush()&&notifOk()&&!$('app').hidden)carregar()},30*60*1000);
notifUI();
const temaUI=()=>{const d=escuro();$('utemat').textContent=d?'Modo claro':'Modo escuro';
 $('utemai').setAttribute('d',d?'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z':'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z')};
$('utema').onclick=()=>{const n=escuro()?'light':'dark';document.documentElement.dataset.modo=n;try{localStorage.setItem('tema',n)}catch(e){}temaUI()};
// modo de visualização computador/celular (fica salvo neste aparelho)
const noQuadro=!window.PREVIA&&window.top!==window,celReal=screen.width<900;
const vendoCel=()=>noQuadro||(celReal&&localStorage.getItem('visu')!=='pc');
const ICO_PC='M3 4h18v12H3zM8 20h8M12 16v4',ICO_CEL='M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2';
const visuUI=()=>{const c=vendoCel();$('uvisut').textContent=c?'Ver como computador':'Ver como celular';$('uvisui').setAttribute('d',c?ICO_PC:ICO_CEL)};
$('uvisu').onclick=()=>{const c=vendoCel();if(window.PREVIA){toast(c?'No site, isto mostra o layout de computador neste celular.':'No site, isto abre o sistema numa moldura de celular.');return}
 try{if(c){if(noQuadro){localStorage.removeItem('visu');top.location.href='./'+location.hash}else{localStorage.setItem('visu','pc');location.reload()}}
  else{if(celReal){localStorage.removeItem('visu');location.reload()}else{localStorage.setItem('visu','cel');location.replace('celular.html'+location.hash)}}}catch(e){}};
visuUI();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',temaUI);new MutationObserver(temaUI).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-modo']});temaUI();
$('usenha').onclick=()=>{umAbre(false);const f=$('mform');
 f.innerHTML=`<h2>Trocar senha</h2><label>Nova senha<input id="s1" type="password" autocomplete="new-password" minlength="6" required></label><label>Repita a nova senha<input id="s2" type="password" autocomplete="new-password" required></label><p class="err" id="ferr" role="alert"></p><div class="ft"><button type="button" id="fcan">Cancelar</button><button type="submit" class="pri" id="fok">Salvar</button></div>`;
 $('modal').hidden=false;$('s1').focus();const fecha=()=>{$('modal').hidden=true;f.onsubmit=null};$('fcan').onclick=fecha;
 f.onsubmit=async e=>{e.preventDefault();const a=$('s1').value,b=$('s2').value;
  if(a.length<6){$('ferr').textContent='A senha precisa ter pelo menos 6 caracteres.';return}
  if(a!==b){$('ferr').textContent='As duas senhas não são iguais.';return}
  $('fok').disabled=true;const {error}=await sb.auth.updateUser({password:a});$('fok').disabled=false;
  if(error){$('ferr').textContent='Não foi possível trocar a senha: '+error.message;return}
  fecha();toast('Senha alterada')}};
sb.auth.onAuthStateChange((ev,s)=>{setTimeout(()=>entrar(s),0)});
}
