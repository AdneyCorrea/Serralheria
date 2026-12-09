const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
export const fmt = valor => numero.format(valor);

export function navegarPerfil(svg, informarZoom) {
  const painel = svg.parentElement;
  const rotulos = [...svg.querySelectorAll('text')].map(el => ({
    el, original: el.getAttribute('transform') || '', x: Number(el.getAttribute('x')), y: Number(el.getAttribute('y'))
  }));
  const dedos = new Map();
  const eventos = new AbortController();
  const opcoes = { signal: eventos.signal };
  let zoom = 1;

  function posicionarRotulos() {
    svg.querySelectorAll('.guia-rotulo').forEach(el => el.remove());
    const ocupados = [];
    // As peças crescem mais que o texto, abrindo espaço entre cotas vizinhas.
    const fator = 1 / Math.sqrt(zoom);
    for (const {el, original, x, y} of rotulos) {
      const base = original + ' translate(' + x + ' ' + y + ') scale(' + fator + ') translate(' + -x + ' ' + -y + ')';
      el.setAttribute('transform', base);
      if (el.classList.contains('angular')) {
        const caixa = el.getBBox();
        const colide = () => {
          const r = el.getBoundingClientRect();
          return ocupados.some(b => r.left < b.right+2 && r.right > b.left-2 &&
            r.top < b.bottom+2 && r.bottom > b.top-2);
        };
        for (let passo = 1; passo <= 8 && colide(); passo++) {
          const dy = (passo % 2 ? 1 : -1) * Math.ceil(passo/2) * (caixa.height*fator+3);
          if (y+dy < 20 || y+dy > 375) continue;
          el.setAttribute('transform', 'translate(0 ' + dy + ') ' + base);
          if (!colide()) {
            const guia = document.createElementNS(svg.namespaceURI, 'line');
            for (const [attr,val] of Object.entries({ x1:x, y1:y, x2:x, y2:y+dy, class:'guia-rotulo projecao' }))
              guia.setAttribute(attr,val);
            svg.insertBefore(guia,el);
            break;
          }
        }
      }
      ocupados.push(el.getBoundingClientRect());
    }
  }

  function ampliar(fator, origem, destino = origem) {
    const anterior = svg.getBoundingClientRect();
    const quadro = painel.getBoundingClientRect();
    origem ??= { x: quadro.left + painel.clientWidth/2, y: quadro.top + painel.clientHeight/2 };
    destino ??= origem;
    const u = (origem.x-anterior.left)/anterior.width, v = (origem.y-anterior.top)/anterior.height;
    zoom = Math.min(6, Math.max(1, zoom*fator));
    svg.style.width = (zoom*100) + '%';
    const atual = svg.getBoundingClientRect();
    painel.scrollLeft += atual.left + u*atual.width - destino.x;
    painel.scrollTop += atual.top + v*atual.height - destino.y;
    painel.classList.toggle('ampliada', zoom > 1);
    posicionarRotulos();
    informarZoom(zoom);
  }
  painel.addEventListener('wheel', e => {
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? painel.clientHeight : 1);
    ampliar(Math.exp(-delta*.002), {x:e.clientX, y:e.clientY});
  }, { ...opcoes, passive:false });
  painel.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    painel.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, {x:e.clientX, y:e.clientY});
  }, opcoes);
  function pinca() {
    const [a,b] = dedos.values();
    return { x:(a.x+b.x)/2, y:(a.y+b.y)/2, distancia:Math.hypot(a.x-b.x,a.y-b.y) };
  }
  painel.addEventListener('pointermove', e => {
    const inicio = dedos.get(e.pointerId);
    if (!inicio) return;
    const antes = dedos.size === 2 ? pinca() : null;
    dedos.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if (antes && antes.distancia > 0) {
      const depois = pinca();
      ampliar(depois.distancia/antes.distancia, antes, depois);
    } else {
      painel.scrollLeft += inicio.x-e.clientX;
      painel.scrollTop += inicio.y-e.clientY;
    }
  }, opcoes);
  painel.addEventListener('lostpointercapture', e => dedos.delete(e.pointerId), opcoes);
  function ajustar() { ampliar(1/zoom); painel.scrollTo(0,0); }
  ajustar();
  return { ampliar, ajustar, fechar() { eventos.abort(); } };
}

// Todas as cotas usam as mesmas coordenadas (cm) que a vista 3D.
export function desenharPerfil(svg, modelo, hipotenusa) {
  svg.replaceChildren();
  const { piso, eixo, pes } = modelo;
  const fim = piso.at(-1);
  const pontos = [...piso, ...eixo];
  const raio = modelo.diametroMm / 20;
  const xs = pontos.map(p => p.x), ys = pontos.map(p => p.y);
  const xmin = Math.min(...xs) - raio, xmax = Math.max(...xs) + raio;
  const ymin = Math.min(...ys) - raio, ymax = Math.max(...ys) + raio;
  const s = Math.min(510 / (xmax - xmin), 260 / (ymax - ymin));
  const x = n => 95 + (510 - (xmax - xmin) * s) / 2 + (n - xmin) * s;
  const y = n => 345 - (n - ymin) * s;
  function elemento(tag, atributos, conteudo) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(atributos)) el.setAttribute(k, v);
    if (conteudo) el.textContent = conteudo;
    svg.appendChild(el);
    return el;
  }
  function linha(x1, y1, x2, y2, classe) {
    return elemento('line', { x1, y1, x2, y2, class: classe });
  }
  function texto(tx, ty, valor, angulo = 0) {
    elemento('text', { x: tx, y: ty, transform: 'rotate(' + angulo + ' ' + tx + ' ' + ty + ')' }, valor);
  }
  function horizontal(a, b, altura, cota, nome) {
    if (a === b) return;
    for (const v of [a, b]) {
      linha(x(v), y(altura), x(v), cota, 'projecao');
      linha(x(v) - 3, cota + 4, x(v) + 3, cota - 4, 'cota');
    }
    linha(x(a), cota, x(b), cota, 'cota');
    texto((x(a) + x(b)) / 2, cota - 7, nome);
  }
  function vertical(abscissa, a, b, cx, nome) {
    for (const v of [a, b]) {
      linha(x(abscissa), y(v), cx, y(v), 'projecao');
      linha(cx - 4, y(v) + 3, cx + 4, y(v) - 3, 'cota');
    }
    linha(cx, y(a), cx, y(b), 'cota');
    texto(cx - 7, (y(a) + y(b)) / 2, nome, -90);
  }
  function perfil(lista, classe, espessura) {
    elemento('polyline', { points: lista.map(p => x(p.x) + ',' + y(p.y)).join(' '),
      class: classe, 'stroke-width': espessura });
  }
  perfil([{x:eixo[0].x,y:0}, ...piso, {x:eixo.at(-1).x,y:fim.y}], 'piso', 2);
  const tubo = Math.max(1, 2 * raio * s);
  pes.forEach(pe => perfil([pe.base, pe.topo], 'pe', tubo));
  perfil(eixo, 'tubo', tubo);
  function marcarAngulo(ponto, inicio, final, nome, classe) {
    const cx = x(ponto.x), cy = y(ponto.y), rad = Math.PI / 180;
    const px = (a,r) => cx + r * Math.cos(a * rad);
    const py = (a,r) => cy - r * Math.sin(a * rad);
    for (const a of [inicio, final]) linha(cx, cy, px(a,42), py(a,42), 'projecao');
    const r = 27, meio = (inicio + final) / 2;
    const arco = 'M ' + px(inicio,r) + ' ' + py(inicio,r) + ' A 27 27 0 0 0 ' + px(final,r) + ' ' + py(final,r);
    elemento('path', {d: arco + ' L ' + cx + ' ' + cy + ' Z', class: classe, fill: 'currentColor', opacity: '.18'});
    elemento('path', {d: arco, class: 'angular ' + classe});
    const rotuloX = Math.max(64, Math.min(636, px(meio,60)));
    const rotuloY = Math.max(22, Math.min(375, py(meio,44)));
    const rotulo = elemento('text', { x: rotuloX, y: rotuloY, class: 'angular ' + classe }, fmt(final-inicio) + '°');
    const descricao = document.createElementNS(svg.namespaceURI, 'tspan');
    descricao.setAttribute('x', rotuloX);
    descricao.setAttribute('dy', '15');
    descricao.setAttribute('class', 'nome-angular');
    descricao.textContent = nome;
    rotulo.append(descricao);
  }
  const apoio = pes[Math.floor(pes.length / 2)];
  const inclinados = eixo.slice(1).map((b,i) => [eixo[i], b]).filter(([a,b]) => b.y > a.y);
  const inclinacao = modelo.anguloCorrimaoChao;
  const t = apoio.base.x <= fim.x / 2 ? .8 : .15;
  const pontoLance = { x: eixo[1].x + (eixo[2].x-eixo[1].x)*t, y: eixo[1].y + (eixo[2].y-eixo[1].y)*t };
  function desenharAngulos() {
    const anguloLocal = inclinados.some(([a,b]) => apoio.base.x >= a.x && apoio.base.x <= b.x) ? inclinacao : 0;
    marcarAngulo(apoio.topo, anguloLocal + 180, modelo.anguloPeChao + 180, 'Descida', 'junta');
    marcarAngulo(apoio.topo, modelo.anguloPeChao + 180, anguloLocal + 360, 'Subida', 'junta');
    marcarAngulo(apoio.base, 0, modelo.anguloPeChao, 'Pé × horizontal', 'apoio');
    marcarAngulo(pontoLance, 0, inclinacao, 'Inclinação', 'lance');
  }
  for (let i = 1; i < pes.length; i++) {
    const anterior = pes[i - 1].base, atual = pes[i].base;
    horizontal(anterior.x, atual.x, atual.y, 357, fmt(atual.x - anterior.x));
  }
  horizontal(0, fim.x, 0, 378, 'Base ' + fmt(fim.x));
  vertical(fim.x, 0, fim.y, 662, 'Desnível ' + fmt(fim.y));
  const pe = pes[0];
  vertical(pe.base.x, pe.base.y, pe.topo.y, 62, 'Altura do pé ' + fmt(pe.topo.y - pe.base.y));
  horizontal(eixo[0].x, eixo[1].x, eixo[0].y, y(eixo[0].y) - 26, 'Inicial ' + fmt(eixo[1].x - eixo[0].x) + ' cm');
  const final = eixo.at(-1), inicioFinal = eixo.at(-2);
  horizontal(inicioFinal.x, final.x, final.y, y(final.y) - 26, 'Final ' + fmt(final.x - inicioFinal.x) + ' cm');
  for (let i = 1; i < inclinados.length; i++) {
    const a = inclinados[i-1][1], b = inclinados[i][0];
    horizontal(a.x, b.x, a.y, y(a.y)-18, 'Patamar ' + fmt(b.x-a.x));
  }
  texto((x(eixo[1].x) + x(eixo[2].x)) / 2, (y(eixo[1].y) + y(eixo[2].y)) / 2 - 10,
    fmt(hipotenusa) + ' cm', -modelo.anguloCorrimaoChao);
  desenharAngulos();
}

// A projeção ortográfica usa as coordenadas do projeto em cm; Z é a largura do lance.
export function montarVista3d(container, modelo) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 640 400');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Modelo 3D do corrimão com ' + modelo.pes.length + ' pés');
  svg.style.touchAction = 'none';
  container.replaceChildren(svg);

  const faces = [];
  function face(vertices, cor) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('fill', cor);
    path.setAttribute('stroke', cor);
    path.setAttribute('stroke-width', '.55');
    path.setAttribute('stroke-linejoin', 'round');
    faces.push({ vertices, path, profundidade: 0 });
  }

  const ultimo = modelo.piso.at(-1);
  const largura = Math.min(ultimo.x * .45, 100);
  const patamar = largura / 4;
  const frente = largura * .12, fundo = frente - largura;
  const piso = [{ x: Math.min(-patamar, modelo.eixo[0].x), y: 0 }, ...modelo.piso, { x: Math.max(ultimo.x + patamar, modelo.eixo.at(-1).x), y: ultimo.y }];
  for (let i = 1; i < piso.length; i++) {
    const a = piso[i-1], b = piso[i];
    face([[a.x,a.y,frente],[b.x,b.y,frente],[b.x,b.y,fundo],[a.x,a.y,fundo]],
      a.x === b.x ? '#475569' : '#94a3b8');
    if (a.x === b.x) continue;
    for (const z of [frente, fundo]) {
      face([[a.x,a.y,z],[b.x,b.y,z],[b.x,-patamar/2,z],[a.x,-patamar/2,z]], '#64748b');
    }
  }
  for (const p of [piso[0],piso.at(-1)]) {
    face([[p.x,p.y,frente],[p.x,p.y,fundo],[p.x,-patamar/2,fundo],[p.x,-patamar/2,frente]], '#475569');
  }

  const raio = modelo.diametroMm / 20;
  function tubo(trajeto, matiz, saturacao) {
    const pontos = trajeto.filter((p,i) => !i || p.x !== trajeto[i-1].x || p.y !== trajeto[i-1].y);
    const normais = pontos.slice(1).map((p,i) => {
      const dx = p.x-pontos[i].x, dy = p.y-pontos[i].y, comprimento = Math.hypot(dx,dy);
      return [-dy/comprimento, dx/comprimento];
    });
    const lados = 16;
    const aneis = pontos.map((p,i) => {
      const a = normais[Math.max(0,i-1)], b = normais[Math.min(i,normais.length-1)];
      const divisor = 1 + a[0]*b[0] + a[1]*b[1];
      return Array.from({length:lados}, (_,k) => {
        const ang = 2*Math.PI*k/lados, desloc = raio*Math.cos(ang)/divisor;
        return [p.x+(a[0]+b[0])*desloc, p.y+(a[1]+b[1])*desloc, raio*Math.sin(ang)];
      });
    });
    for (let i = 1; i < aneis.length; i++) {
      for (let k = 0; k < lados; k++) {
        const j = (k+1)%lados, luz = 55 + 17*Math.cos(2*Math.PI*(k+.5)/lados-.6);
        face([aneis[i-1][k],aneis[i-1][j],aneis[i][j],aneis[i][k]], 'hsl('+matiz+' '+saturacao+'% '+luz+'%)');
      }
    }
    for (const anel of [aneis[0],aneis.at(-1)]) face(anel,'hsl('+matiz+' '+saturacao+'% 55%)');
  }
  tubo(modelo.eixo, 218, 84);
  for (const pe of modelo.pes) tubo([pe.base,pe.topo], 215, 18);

  const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity];
  for (const {vertices} of faces) for (const p of vertices) {
    for (let i=0; i<3; i++) { min[i]=Math.min(min[i],p[i]); max[i]=Math.max(max[i],p[i]); }
  }
  const centro = min.map((n,i)=>(n+max[i])/2);
  let giro, elevacao, zoom, quadro = 0;
  function renderizar() {
    quadro = 0;
    const cg=Math.cos(giro), sg=Math.sin(giro), ce=Math.cos(elevacao), se=Math.sin(elevacao);
    const caixa = [Infinity,Infinity,-Infinity,-Infinity];
    for (const f of faces) {
      let soma=0;
      f.tela = f.vertices.map(([x,y,z]) => {
        x-=centro[0]; y-=centro[1]; z-=centro[2];
        const lateral=x*cg-z*sg, dist=x*sg+z*cg, vertical=dist*se-y*ce;
        soma+=dist*ce+y*se;
        caixa[0]=Math.min(caixa[0],lateral); caixa[2]=Math.max(caixa[2],lateral);
        caixa[1]=Math.min(caixa[1],vertical); caixa[3]=Math.max(caixa[3],vertical);
        return [lateral,vertical];
      });
      f.profundidade=soma/f.vertices.length;
    }
    const escala=zoom*Math.min(568/(caixa[2]-caixa[0]),332/(caixa[3]-caixa[1]));
    const ox=320-escala*(caixa[0]+caixa[2])/2, oy=200-escala*(caixa[1]+caixa[3])/2;
    const fragmento=document.createDocumentFragment();
    for (const f of faces.sort((a,b)=>a.profundidade-b.profundidade)) {
      const linha=f.tela.map(([x,y])=>(ox+x*escala).toFixed(2)+','+(oy+y*escala).toFixed(2)).join(' ');
      f.path.setAttribute('d','M'+linha+'Z');
      fragmento.append(f.path);
    }
    svg.append(fragmento);
  }
  function atualizar() { if (!quadro) quadro=requestAnimationFrame(renderizar); }
  function centralizar() { giro=.43; elevacao=.37; zoom=1; atualizar(); }
  function ampliar(fator) { zoom=Math.max(.35,Math.min(8,zoom*fator)); atualizar(); }
  const dedos = new Map();
  const distancia = () => { const [a,b]=dedos.values(); return Math.hypot(a.x-b.x,a.y-b.y); };
  svg.onpointerdown = e => {
    svg.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId,{x:e.clientX,y:e.clientY});
  };
  svg.onpointermove = e => {
    const anterior=dedos.get(e.pointerId);
    if (!anterior) return;
    const antes=dedos.size===2 ? distancia() : 0;
    dedos.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (dedos.size===2 && antes>0) ampliar(distancia()/antes);
    else {
      giro+=(e.clientX-anterior.x)*.009;
      elevacao=Math.max(.04,Math.min(1.45,elevacao+(e.clientY-anterior.y)*.008));
      atualizar();
    }
  };
  svg.onlostpointercapture = e => dedos.delete(e.pointerId);
  svg.onwheel = e => { e.preventDefault(); ampliar(Math.exp(-e.deltaY*.0015)); };
  centralizar();
  return { centralizar, fechar() { cancelAnimationFrame(quadro); svg.remove(); } };
}
