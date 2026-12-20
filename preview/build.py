# Gera preview/previa.html: o app inteiro em um arquivo, com banco falso (dados de exemplo).
import pathlib,re
r=pathlib.Path(__file__).resolve().parent.parent
h=(r/'index.html').read_text()
h=h.replace('<link rel="stylesheet" href="style.css?v=4j">','<style>\n'+(r/'style.css').read_text()+'\n</style>')
patch="window.PREVIA=1;window.confirm=()=>true;window.print=()=>{const t=document.getElementById('toast');t.textContent='Na prévia a impressão fica desativada. No site, este botão abre a impressão/PDF.';t.hidden=false;setTimeout(()=>t.hidden=true,3500)};"
h=h.replace('<script src="config.js?v=4j"></script>','<script>\n'+(r/'preview/mock.js').read_text()+'\n'+patch+'\n</script>')
h=re.sub(r'<script src="https://cdn.jsdelivr.net/npm/@supabase[^"]*"></script>\n','',h)
h=h.replace('<script src="app.js?v=4j"></script>','<script>\n'+(r/'app.js').read_text()+'\n</script>')
h=re.sub(r'<link rel="(manifest|apple-touch-icon)"[^>]*>\n','',h)
h=h.replace('<title>Aluguéis</title>','<title>Prévia da plataforma</title>\n<meta name="claude:search" content="Prévia da plataforma de gestão de aluguéis com dados de exemplo: painel de apartamentos e lojas, calendário de vencimentos, avisos, cadastros de inquilinos e contratos, registro de recebimentos, recibos, montador de contratos e financeiro com entradas, saídas e saldos por mês e por imóvel.">')
(r/'preview/previa.html').write_text(h)
print(len(h))
