// Banco falso em memória, só para a prévia (dados de exemplo, nada é salvo de verdade).
window.CONFIG={supabaseUrl:'prévia',supabaseKey:'prévia'};
(()=>{
 const h=new Date(),Y=h.getFullYear(),M=h.getMonth();
 const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const dm=(a,m,d)=>iso(new Date(Y+a,M+m,d));
 let n=100;const id=()=>'x'+(n++);
 const L={locador_nome:'Locador Exemplo da Silva',locador_cpf:'000.000.000-00',locador_nacionalidade:'brasileiro',locador_endereco:'Rua dos Exemplos, 10, Centro, Ananindeua-PA',locador_cep:'00000-000',cidade:'Ananindeua',uf:'PA'};
 const db={
  imoveis:[['a','Apto A','apartamento',1],['b','Apto B','apartamento',2],['c','Apto C','apartamento',3],['l1','Loja 1','loja',1],['l2','Loja 2','loja',2],['l3','Loja 3','loja',3],['l4','Loja 4','loja',4]]
   .map(([i,nome,tipo,ordem])=>({id:i,nome,tipo,ordem,endereco:`Travessa Exemplo, 100, ${nome}`,cep:'00000-000',...L,...(tipo==='loja'?{descricao:'um ponto comercial urbano com área de cerca de 60m², com banheiro',unidade_consumidora:'000000000000'}:{})})),
  inquilinos:['Mariana Souza','Carlos Mendes','Juliana Lima','Padaria Bom Grão','Ótica Visão','Farmácia Central','Pedro Antigo']
   .map((nome,i)=>({id:'q'+i,nome,tipo_pessoa:i<3?'PF':'PJ',cpf_cnpj:i<3?'000.000.000-0'+i:'00.000.000/0001-0'+i,rg:i<3?'000000'+i:null,representante_nome:i<3?null:'Representante Exemplo',representante_cpf:i<3?null:'000.000.000-1'+i,telefone:'(91) 90000-000'+i,email:'contato'+i+'@exemplo.com',nacionalidade:'brasileiro',logradouro:'Rua Exemplo',numero:String(i+1),bairro:'Centro',cidade:'Ananindeua',uf:'PA',cep:'00000-000'})),
  contratos:[['a',0,5,9,1400],['b',1,10,2,1350],['c',2,28,14,1500],['l1',3,15,20,2800],['l2',4,5,1,2200],['l3',5,22,30,3100]]
   .map(([im,q,dia,fim,valor],i)=>({id:'c'+i,imovel_id:im,inquilino_id:'q'+q,inicio:dm(0,Math.min(fim-12,-2),1),fim:dm(0,fim,0),valor,dia_vencimento:dia,ativo:true,contrato_assinado:'exemplo.pdf',aditivos:[]})),
  locador:[{id:1,nome:'Proprietário Exemplo Júnior',nacionalidade:'brasileiro',estado_civil:'divorciado',rg:'0000000',cpf:'000.000.000-00',endereco:'Tv. Exemplo, 100 - Cidade Nova, Ananindeua, PA',curatela:true,curador_nome:'Curador Exemplo Neto',curador_nacionalidade:'brasileiro',curador_estado_civil:'solteiro',curador_rg:'0000000',curador_cpf:'000.000.000-01',curatela_termo:'Termo de Curatela Provisória',curatela_vara:'3ª Vara Cível e Empresarial de Ananindeua',curatela_processo:'0000000-00.0000.0.00.0000'}],
  pagamentos:[],lancamentos:[],saldo_inicial:[{id:1,data:iso(new Date(Y,0,2)),valor:1500}],categorias:['Alimentação','Remédios','Transporte','Manutenção','Compras','Cartão','Energia','Taxas','Outros','Fixas'].map((nome,ordem)=>({nome,ordem})),saidas_fixas:[{id:'fx1',nome:'Pessoa Exemplo 1',base:'salario_minimo',percentual:80,inicio:'2025-01-01',ordem:1},{id:'fx2',nome:'Pessoa Exemplo 2',base:'entradas',percentual:10,inicio:'2025-01-01',ordem:2},{id:'fx3',nome:'Pessoa Exemplo 3',base:'entradas',percentual:10,inicio:'2025-01-01',ordem:3}],salario_minimo:[{id:'sm25',ano:2025,valor:1518},{id:'sm26',ano:2026,valor:1621}],historico:[],usuarios_permitidos:[{email:'voce@exemplo.com',nome:'Usuário Exemplo'}]
 };
 for(const k of [-2,-1])db.contratos.forEach(c=>db.pagamentos.push({id:id(),contrato_id:c.id,referencia:dm(0,k,1),pago_em:dm(0,k,Math.max(1,c.dia_vencimento-1)),valor:c.valor,valor_pix:c.valor,valor_dinheiro:0,forma:'PIX',recibo_vias:2,recibo_assinado:'exemplo.pdf'}));
 db.inquilinos.push({id:'q7',nome:'Inquilino Antigo',tipo_pessoa:'PF',telefone:'(91) 90000-0009'});db.contratos.push({id:'c7',imovel_id:'l4',inquilino_id:'q7',inicio:dm(-1,0,1),fim:dm(0,0,0),valor:1800,dia_vencimento:10,ativo:false,contrato_assinado:'exemplo.pdf',aditivos:[]});
 db.contratos.push({id:'c6',imovel_id:'l4',inquilino_id:'q6',inicio:dm(0,1,1),fim:dm(1,1,0),valor:1900,dia_vencimento:10,ativo:true,assinatura_pendente:true});
 [['c0',4],['c1',10],['c4',6]].forEach(([c,d])=>{const v=db.contratos.find(x=>x.id===c).valor+(c==='c1'?45:0);db.pagamentos.push({id:id(),contrato_id:c,referencia:dm(0,0,1),pago_em:dm(0,0,d),valor:v,valor_pix:v,valor_dinheiro:0,forma:'PIX',recibo_vias:2,recibo_assinado:c==='c0'?'exemplo.pdf':null})});
 {const hh=(dia,h,m)=>new Date(Y,M,h0.getDate()-dia,h,m).toISOString(),h0=new Date();
  [[0,9,12,'Registrou pagamento · Apto B · Carlos Mendes · '+['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][M]+'/'+String(Y).slice(2)+' · R$ 1.395,00','Usuário Exemplo'],
   [1,16,40,'Enviou comprovante · Apto A · Mariana Souza','Outro Usuário'],[2,10,5,'Criou contrato · Loja 4 · Pedro Antigo','Usuário Exemplo'],
   [3,14,22,'Editou inquilino · Farmácia Central','Outro Usuário'],[5,11,0,'Cadastrou inquilino · Pedro Antigo','Usuário Exemplo'],
   [6,8,30,'Registrou pagamento · Loja 2 · Ótica Visão','Outro Usuário'],[8,17,15,'Enviou contrato assinado · Loja 3 · Farmácia Central','Usuário Exemplo']]
  .forEach(([d,h,mi,acao,usuario])=>db.historico.push({id:id(),quando:hh(d,h,mi),acao,usuario}))}
 const q=t=>{const f=[];let op='select',payload=null,one=null,ord=[],lim=0;
  const o={select(){return o},order(k,a){ord.push([k,a?.ascending!==false]);return o},eq(k,v){f.push(r=>String(r[k])===String(v));return o},
   single(){one='one';return o},limit(n){lim=n;return o},maybeSingle(){one='maybe';return o},
   insert(d){op='insert';payload=d;return o},update(d){op='update';payload=d;return o},delete(){op='delete';return o},
   then(res,rej){try{const T=db[t];let out;
    if(op==='insert'){out=(Array.isArray(payload)?payload:[payload]).map(x=>({id:id(),...(t==='historico'?{quando:new Date().toISOString()}:{}),...x}));T.push(...out)}
    else if(op==='update'){out=T.filter(r=>f.every(g=>g(r)));out.forEach(r=>Object.assign(r,payload))}
    else if(op==='delete'){const del=T.filter(r=>f.every(g=>g(r)));if(t==='imoveis'||t==='inquilinos'){const k=t==='imoveis'?'imovel_id':'inquilino_id';if(del.some(r=>db.contratos.some(c=>c[k]===r.id)))return res({data:null,error:{message:'violates foreign key constraint'}})}
     db[t]=T.filter(r=>!del.includes(r));out=del}
    else{out=T.filter(r=>f.every(g=>g(r)));ord.slice().reverse().forEach(([k,a])=>out.sort((x,y)=>(x[k]>y[k]?1:x[k]<y[k]?-1:0)*(a?1:-1)));if(lim)out=out.slice(0,lim)}
    out=JSON.parse(JSON.stringify(out));
    res({data:one?(out[0]||null):out,error:null})}catch(e){rej?rej(e):res({data:null,error:{message:String(e)}})}}};return o};
 // saídas de exemplo (só na prévia)
 [[-2,5,'Conta de água',320,'Taxas'],[-2,18,'Manutenção',850,'Manutenção'],[-1,8,'IPTU',1200,'Taxas'],[-1,20,'Conta de luz',410,'Taxas'],[-1,12,'Supermercado',640,'Alimentação'],[-1,15,'Farmácia',180,'Remédios'],[-1,22,'Uber',95,'Transporte'],[0,6,'Pintura',950,'Manutenção'],[0,10,'Mercado',420,'Alimentação'],[0,1,'Mercado',80,'Alimentação'],[0,3,'Uber',12,'Transporte'],[0,4,'Uber',9,'Transporte'],[0,5,'Farmácia',56,'Remédios'],[0,8,'Cartão - Assinatura',40,'Cartão'],[0,8,'Energia - Prédio',47,'Energia'],[0,9,'Uber',7,'Transporte'],[0,11,'Mercado',300,'Alimentação'],[0,12,'Cartão - Loja',120,'Cartão'],[0,14,'Uber',11,'Transporte'],[0,15,'Padaria',25,'Alimentação'],[0,16,'Uber',8,'Transporte'],[0,18,'Mercado',190,'Alimentação']].forEach(([k,d,descricao,valor,categoria])=>db.lancamentos.push({id:id(),tipo:'saida',data:dm(0,k,d),descricao,valor,categoria}));
 [[-1,7,'Academia',199.9],[-1,19,'Curso',150],[0,10,'Academia',199.9]].forEach(([k,d,descricao,valor])=>db.lancamentos.push({id:id(),tipo:'saida',data:dm(0,k,d),descricao,valor,categoria:null,pessoa_id:'fx3'}));
 [].forEach(([k,d,descricao,valor,categoria])=>db.lancamentos.push({id:id(),tipo:'saida',data:dm(0,k,d),descricao,valor,categoria}));
 // histórico de exemplo: pagamentos e saídas desde jan/2025 até 3 meses atrás (só na prévia)
 {let s=7;const r=()=>(s=(s*9301+49297)%233280)/233280;
  for(let k=-(M+12);k<=-3;k++){
   db.contratos.slice(0,6).forEach(c=>{if(r()<.12)return;const d=new Date(Y,M+k,Math.max(1,c.dia_vencimento-1)),v=c.valor-(k<-M?100:0);db.pagamentos.push({id:id(),contrato_id:c.id,referencia:dm(0,k,1),pago_em:iso(d),valor:v,valor_pix:v,valor_dinheiro:0,forma:'PIX',recibo_vias:2,recibo_assinado:'exemplo.pdf'})});
   [['Conta de luz',300,250],['Conta de água',150,120],['Manutenção',0,2500]].forEach(([descricao,b,var_])=>{const v=Math.round(b+r()*var_);if(v>50)db.lancamentos.push({id:id(),tipo:'saida',data:dm(0,k,1+Math.floor(r()*27)),descricao,valor:v,categoria:descricao==='Manutenção'?'Manutenção':'Taxas'})});
   if((M+k)%12===1)db.lancamentos.push({id:id(),tipo:'saida',data:dm(0,k,15),descricao:'IPTU',valor:3200,categoria:'Taxas'})}}
 // lançamentos das fixas nos meses passados (exemplo)
 for(let k=-(M+12);k<=-2;k++){const ref=dm(0,k,1).slice(0,7),y=new Date(Y,M+k,1).getFullYear(),ent=db.pagamentos.filter(p=>p.pago_em.startsWith(ref)).reduce((t,p)=>t+p.valor,0);
  db.saidas_fixas.forEach(f=>{const v=Math.round((f.base==='salario_minimo'?(y<2026?1518:1621):ent)*f.percentual)/100;db.lancamentos.push({id:id(),tipo:'saida',data:dm(0,k+1,0),descricao:f.nome,valor:v,fixa_id:f.id,categoria:'Fixas'})})}
 let cb;
 window.supabase={createClient:()=>({from:q,auth:{
  onAuthStateChange(f){cb=f;setTimeout(()=>f('INITIAL_SESSION',{user:{email:'voce@exemplo.com'}}),0)},
  signInWithPassword:async()=>{cb('SIGNED_IN',{user:{email:'voce@exemplo.com'}});return{}},
  signOut:async()=>cb('SIGNED_OUT',null),updateUser:async()=>({data:{},error:null})},
  storage:{from:()=>({upload:async(path,file)=>{arq[path]=URL.createObjectURL(file);return{data:{path},error:null}},createSignedUrl:async path=>arq[path]?{data:{signedUrl:arq[path]},error:null}:{data:null,error:{message:'não encontrado'}}})}})};
 const arq={'exemplo.pdf':'data:text/plain;charset=utf-8,'+encodeURIComponent('Comprovante de exemplo da prévia.')};
})();
