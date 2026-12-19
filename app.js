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
const toast=t=>{const e=$('toast');e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,2600)};

const cfg=window.CONFIG||{};
if(!cfg.supabaseUrl||!cfg.supabaseKey||!window.supabase){
 document.body.innerHTML='<p style="padding:24px;font-family:sans-serif">Configuração pendente: preencha config.js com a URL e a chave pública do Supabase.</p>';
 throw new Error('config');
}
const sb=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseKey);

// ---------- estado ----------
let imoveis=[],inquilinos=[],contratos=[],pagamentos=[],imv=[],avisos=[];
const rot={pago:'Pago',pend:'A vencer',atr:'Atrasado',vago:'Vago'};
const cor={pago:'var(--ok)',pend:'var(--warn)',atr:'var(--red)'};
const refMes=iso(new Date(Y,M,1));

const carregar=async()=>{
 const [a,b,c,d]=await Promise.all([
  sb.from('imoveis').select('*').order('tipo').order('ordem').order('nome'),
  sb.from('inquilinos').select('*').order('nome'),
  sb.from('contratos').select('*').eq('ativo',true),
  sb.from('pagamentos').select('contrato_id,referencia').eq('referencia',refMes)
 ]);
 const e=a.error||b.error||c.error||d.error;
 if(e){$('units').innerHTML=`<p class="err">Não foi possível carregar os dados: ${esc(e.message)}</p>`;fit();return}
 imoveis=a.data;inquilinos=b.data;contratos=c.data;pagamentos=d.data;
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
  o.st=pagamentos.some(p=>p.contrato_id===c.id)?'pago':(dv<D?'atr':'pend');
  o.dv=dv;o.diasFim=Math.round((o.fim-hoje)/864e5);
  return o});
 const ocup=imv.filter(i=>i.c);
 const vistos=lerVistos();
 avisos=[
  ...ocup.filter(i=>i.st==='atr').map(i=>({k:'atr',i,c:'var(--red)',t:`Aluguel atrasado · ${i.n}`,d:`${i.inq}, venceu dia ${i.dv}`})),
  ...ocup.filter(i=>i.st==='pend'&&i.dv-D<=5).map(i=>({k:'venc',i,c:'var(--warn)',t:i.dv===D?`Vence hoje · ${i.n}`:`Vence em ${i.dv-D} dias · ${i.n}`,d:`${i.inq}, dia ${i.dv}`})),
  ...ocup.filter(i=>i.diasFim<=90).map(i=>({k:'fim',i,c:'var(--blue)',t:i.diasFim<0?`Contrato vencido · ${i.n}`:`Contrato termina · ${i.n}`,d:`${i.inq}, em ${fmtD(i.c.fim)}`}))
 ].map(a=>({...a,id:a.k+':'+a.i.m.id})).filter(a=>!vistos.includes(a.id));
 renderPainel();renderAvisos();cal();renderCad();fit();
};

// "marcar como visto" vale só para hoje, neste aparelho
const VK='vistos-'+iso(hoje);
const lerVistos=()=>{try{return JSON.parse(localStorage.getItem(VK)||'[]')}catch(e){return[]}};
const marcarVisto=id=>{try{const v=lerVistos();v.push(id);localStorage.setItem(VK,JSON.stringify(v))}catch(e){}};

// ---------- painel ----------
const card=(i,ix)=>{
 const a=`class="unit" data-i="${ix}" id="u${ix}" tabindex="0" role="button" aria-haspopup="menu" aria-expanded="false"`;
 if(!i.c)return `<article ${a}><div class="h"><span class="n">${esc(i.n)}</span><span class="tag vago">Vago</span></div><div class="det"><div class="mut sm">Sem inquilino</div></div></article>`;
 return `<article ${a}>
 <div class="h"><span class="n">${esc(i.n)}</span><span class="tag ${i.st}">${rot[i.st]}</span></div>
 <div class="det"><div>${esc(i.inq)}</div>
 <div class="mut sm">Vence todo dia ${i.dia}</div>
 <div class="sm ${i.diasFim<=90?'c':'mut'}">Contrato até ${meses[i.fim.getMonth()]}/${String(i.fim.getFullYear()).slice(2)}</div></div>
</article>`};
const renderPainel=()=>{
 if(!imv.length){$('units').innerHTML='<p class="empty">Nenhum imóvel cadastrado ainda.<br>Vá em Inquilinos e clique em "+ Imóvel".</p>';return}
 $('units').innerHTML=[['Apartamentos','apartamento'],['Lojas','loja']].map(([t,tp])=>{
  const h=imv.map((i,ix)=>i.m.tipo===tp?card(i,ix):'').join('');
  return h?`<h2 class="gt">${t}</h2><div class="units">${h}</div>`:''}).join('');
};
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
 $('lImo').innerHTML=imv.length?imv.map((i,ix)=>`<div class="it"><div><b>${esc(i.n)}</b> <span class="mut sm">· ${i.m.tipo==='loja'?'Loja':'Apartamento'}</span><div class="mut sm">${i.c?`${esc(i.inq)} · ${fmtD(i.c.inicio)} a ${fmtD(i.c.fim)} · vence dia ${i.dia}`:'Vago'}</div></div>
  <div class="acts">${i.c?`<button type="button" data-ed="con" data-id="${i.c.id}">Contrato</button>`:`<button type="button" data-ed="novocon" data-id="${i.m.id}">Alugar</button>`}<button type="button" data-ed="imo" data-id="${i.m.id}">Editar</button></div></div>`).join(''):'<p class="mut" style="padding:12px 0">Nenhum imóvel.</p>';
 $('lInq').innerHTML=inquilinos.length?inquilinos.map(q=>{const c=contratos.find(x=>x.inquilino_id===q.id);const m=c&&imoveis.find(x=>x.id===c.imovel_id);
  return `<div class="it"><div><b>${esc(q.nome)}</b><div class="mut sm">${[m?m.nome:'Sem contrato ativo',q.telefone].filter(Boolean).map(esc).join(' · ')}</div></div><div class="acts"><button type="button" data-ed="inq" data-id="${q.id}">Editar</button></div></div>`}).join(''):'<p class="mut" style="padding:12px 0">Nenhum inquilino.</p>';
};
$('inquilinos').addEventListener('click',e=>{const b=e.target.closest('button[data-ed]');if(!b)return;const id=b.dataset.id;
 ({imo:()=>formImovel(imoveis.find(x=>x.id===id)),inq:()=>formInquilino(inquilinos.find(x=>x.id===id)),con:()=>formContrato(contratos.find(x=>x.id===id)),novocon:()=>formContrato(null,{imovel_id:id})})[b.dataset.ed]()});
$('nImo').onclick=()=>formImovel();$('nInq').onclick=()=>formInquilino();$('nCon').onclick=()=>formContrato();

// formulário genérico em janela
const campo=(f,v)=>{const val=esc(v[f.k]??f.def??'');const req=f.req?' required':'';
 if(f.opts)return `<label>${f.l}<select id="f_${f.k}"${req}>${f.opts.map(([o,t])=>`<option value="${esc(o)}"${String(v[f.k]??f.def??'')===String(o)?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
 if(f.t==='area')return `<label>${f.l}<textarea id="f_${f.k}" rows="3">${val}</textarea></label>`;
 return `<label>${f.l}<input id="f_${f.k}" type="${f.t||'text'}" value="${val}"${req}${f.t==='number'?' step="0.01" min="0"':''}${f.attr||''}></label>`};
const janela=({titulo,campos,v={},tabela,id,depois})=>{
 const f=$('mform');
 f.innerHTML=`<h2>${esc(titulo)}</h2>${campos.map(g=>Array.isArray(g)?`<div class="row2">${g.map(x=>campo(x,v)).join('')}</div>`:campo(g,v)).join('')}
  <p class="err" id="ferr" role="alert"></p>
  <div class="ft">${id?'<button type="button" class="dng" id="fdel">Excluir</button>':''}<button type="button" id="fcan">Cancelar</button><button type="submit" class="pri" id="fok">Salvar</button></div>`;
 $('modal').hidden=false;f.querySelector('input,select,textarea')?.focus();
 const fechaJ=()=>{$('modal').hidden=true;f.onsubmit=null};
 $('fcan').onclick=fechaJ;
 f.onsubmit=async e=>{e.preventDefault();
  const dados={};let falta=null;
  campos.flat().forEach(c=>{let x=$('f_'+c.k).value.trim();if(c.t==='number')x=x===''?null:Number(x.replace(',','.'));if(c.k==='ativo')x=x==='true';if(x==='')x=null;if(c.req&&x==null)falta=falta||c.l;dados[c.k]=x});
  if(falta){$('ferr').textContent=`Preencha: ${falta}.`;return}
  if(tabela==='contratos'&&dados.fim<dados.inicio){$('ferr').textContent='O fim do contrato precisa ser depois do início.';return}
  $('fok').disabled=true;
  const r=id?await sb.from(tabela).update(dados).eq('id',id).select().single():await sb.from(tabela).insert(dados).select().single();
  $('fok').disabled=false;
  if(r.error){$('ferr').textContent='Não foi possível salvar: '+r.error.message;return}
  fechaJ();toast('Salvo');await carregar();depois&&depois(r.data)};
 if(id)$('fdel').onclick=async()=>{
  if(!confirm('Excluir este registro? Isso não pode ser desfeito.'))return;
  const r=await sb.from(tabela).delete().eq('id',id);
  if(r.error){$('ferr').textContent=/foreign key|violates/i.test(r.error.message)?'Não dá para excluir: há contratos ligados a este registro. Encerre ou exclua o contrato primeiro.':'Erro: '+r.error.message;return}
  fechaJ();toast('Excluído');carregar()};
};
$('modal').addEventListener('click',e=>{if(e.target.id==='modal')$('fcan').click()});

const formImovel=(m)=>janela({titulo:m?'Editar imóvel':'Novo imóvel',tabela:'imoveis',id:m?.id,v:m||{},campos:[
 [{k:'nome',l:'Nome (ex.: Apto A, Loja 1)',req:1},{k:'tipo',l:'Tipo',opts:[['apartamento','Apartamento'],['loja','Loja']],def:'apartamento'}],
 {k:'endereco',l:'Endereço'},[{k:'cep',l:'CEP'},{k:'ordem',l:'Ordem no painel',t:'number',def:0}]]});
const formInquilino=(q,depois)=>janela({titulo:q?'Editar inquilino':'Novo inquilino',tabela:'inquilinos',id:q?.id,v:q||{},depois,campos:[
 {k:'nome',l:'Nome completo ou razão social',req:1},[{k:'cpf_cnpj',l:'CPF ou CNPJ'},{k:'telefone',l:'Telefone / WhatsApp',t:'tel'}],
 {k:'email',l:'E-mail',t:'email'},{k:'endereco',l:'Endereço do inquilino'},{k:'observacoes',l:'Observações',t:'area'}]});
const formContrato=(c,pre={})=>{
 if(!c&&!inquilinos.length){toast('Cadastre o inquilino primeiro');return formInquilino(null,q=>formContrato(null,{...pre,inquilino_id:q.id}))}
 const ini=new Date(Y,M,D),fim=new Date(Y+1,M,D-1);
 janela({titulo:c?'Contrato':'Novo contrato',tabela:'contratos',id:c?.id,v:c||{inicio:iso(ini),fim:iso(fim),ativo:'true',...pre},campos:[
  [{k:'imovel_id',l:'Imóvel',req:1,opts:imoveis.map(m=>[m.id,m.nome])},{k:'inquilino_id',l:'Inquilino',req:1,opts:inquilinos.map(q=>[q.id,q.nome])}],
  [{k:'inicio',l:'Início',t:'date',req:1},{k:'fim',l:'Fim',t:'date',req:1}],
  [{k:'valor',l:'Aluguel (R$)',t:'number',req:1},{k:'dia_vencimento',l:'Dia do vencimento',t:'number',req:1,attr:' max="31" step="1"'}],
  {k:'ativo',l:'Situação',opts:[['true','Ativo'],['false','Encerrado']]}]});
};

// ---------- menu de ações ----------
const menu=$('menu');let opener=null;
const ir=h=>{location.hash=h};
const verImovel=i=>{ir('painel');setTimeout(()=>{const u=$('u'+imv.indexOf(i));if(!u)return;u.scrollIntoView({block:'center',behavior:'smooth'});u.classList.add('flash');setTimeout(()=>u.classList.remove('flash'),1200)},320)};
const verCal=i=>{mudar(0);ir('painel');setTimeout(()=>{$('cal').scrollIntoView({block:'start',behavior:'smooth'});document.querySelectorAll('#cgrid .ev[data-i="'+imv.indexOf(i)+'"]').forEach(x=>{x.classList.add('sel');setTimeout(()=>x.classList.remove('sel'),1500)})},320)};
const acoesImovel=i=>i.c?[
 ['Ver inquilino',()=>formInquilino(i.q)],
 ['Registrar pagamento',()=>ir('recebimentos')],
 ['Gerar recibo',()=>ir('recebimentos')],
 null,
 ['Ver contrato',()=>formContrato(i.c)],
 ['Ver no calendário',()=>verCal(i)],
 ['Editar imóvel',()=>formImovel(i.m)]
]:[
 ['Alugar (novo contrato)',()=>formContrato(null,{imovel_id:i.m.id})],
 ['Editar imóvel',()=>formImovel(i.m)]
];
const acoesAviso=(a,li)=>[
 ...(a.k==='fim'?[['Ver contrato',()=>formContrato(a.i.c)]]:[['Registrar pagamento',()=>ir('recebimentos')]]),
 ['Ver imóvel',()=>verImovel(a.i)],
 null,
 ['Marcar como visto',()=>{marcarVisto(a.id);li.remove();if(!$('alerts').children.length)$('alerts').innerHTML='<li style="--c:var(--ok)">Nenhum aviso pendente.</li>'}]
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
const abrirPara=(el,x,y)=>{
 if(el.classList.contains('ev')){const i=imv[el.dataset.i];abrir(el,acoesImovel(i),x,y,el.title||el.textContent)}
 else if(el.classList.contains('unit')){const i=imv[el.dataset.i];if(!el.classList.contains('open'))tog(el);abrir(el,acoesImovel(i),x,y,i.n+(i.inq?' · '+i.inq:''))}
 else{const a=avisos[el.dataset.a];abrir(el,acoesAviso(a,el),x,y,a.t)}
};
document.addEventListener('click',e=>{if(menu.contains(e.target))return;const el=alvo(e);if(el){e.stopPropagation();abrirPara(el,e.clientX,e.clientY)}else fechar()});
document.addEventListener('contextmenu',e=>{const el=alvo(e);if(el){e.preventDefault();abrirPara(el,e.clientX,e.clientY)}});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(!$('modal').hidden)return $('fcan').click();return fechar(true)}
 if(!menu.hidden&&/Arrow(Up|Down)/.test(e.key)){e.preventDefault();const bs=[...menu.querySelectorAll('button')];const k=bs.indexOf(document.activeElement);bs[(k+(e.key==='ArrowDown'?1:bs.length-1))%bs.length].focus();return}
 const el=alvo(e);if(el&&(e.key==='Enter'||e.key===' ')&&e.target===el){e.preventDefault();const r=el.getBoundingClientRect();abrirPara(el,r.left+16,r.top+40)}
});
addEventListener('scroll',()=>fechar(),{passive:true});addEventListener('resize',()=>fechar());

// ---------- abas ----------
const ids=['painel','inquilinos','recebimentos','contratos','financeiro'];
const ind=$('ind'),track=$('track');
const atual=()=>{const h=location.hash.slice(1);return ids.includes(h)?h:'painel'};
function fit(){if(track)track.style.height=$(atual()).offsetHeight+'px'}
const show=()=>{const cur=atual(),ix=ids.indexOf(cur);
 ids.forEach(k=>{const on=k===cur,v=$(k);v.inert=!on;v.setAttribute('aria-hidden',!on);const t=$('t-'+k);t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1});
 track.style.transform=`translateX(${-ix*100}%)`;fit();
 const t=$('t-'+cur);ind.style.width=t.offsetWidth+'px';ind.style.transform=`translateX(${t.offsetLeft}px)`;
 t.scrollIntoView({block:'nearest',inline:'nearest'})};
addEventListener('hashchange',()=>{fechar();show();scrollTo({top:0})});
const ro=new ResizeObserver(()=>{if(!$('app').hidden)show()});ro.observe(document.querySelector('.tabs'));
document.querySelector('.tabs').addEventListener('keydown',e=>{if(!/Arrow(Left|Right)/.test(e.key))return;const cur=ids.indexOf(atual());const n=ids[(cur+(e.key==='ArrowRight'?1:ids.length-1))%ids.length];location.hash=n;$('t-'+n).focus()});

// ---------- login ----------
let iniciado=false;
const entrar=async s=>{
 $('login').hidden=!!s;$('app').hidden=!s;
 if(!s){iniciado=false;return}
 $('quem').textContent=s.user.email;
 show();
 if(!iniciado){iniciado=true;await carregar();requestAnimationFrame(()=>requestAnimationFrame(()=>track.classList.add('anim')))}
};
$('flogin').onsubmit=async e=>{e.preventDefault();$('lerr').textContent='';$('lbtn').disabled=true;
 const {error}=await sb.auth.signInWithPassword({email:$('lemail').value.trim(),password:$('lsenha').value});
 $('lbtn').disabled=false;
 if(error)$('lerr').textContent=/invalid/i.test(error.message)?'E-mail ou senha incorretos.':'Não foi possível entrar: '+error.message;
};
$('sair').onclick=()=>sb.auth.signOut();
sb.auth.onAuthStateChange((ev,s)=>{setTimeout(()=>entrar(s),0)});
}
