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
export function desenharPerfil(svg, modelo, hipotenusa, indicePe) {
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
  perfil(piso, 'piso', 2);
  const tubo = Math.max(1, 2 * raio * s);
  pes.forEach((pe, i) => perfil([pe.base, pe.topo], i === indicePe ? 'pe selecionado' : 'pe', tubo));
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
  const apoio = pes[indicePe ?? Math.floor(pes.length / 2)];
  const inclinacao = modelo.anguloCorrimaoChao;
  const t = apoio.base.x <= fim.x / 2 ? .8 : .15;
  const pontoLance = { x: eixo[1].x + fim.x*t, y: eixo[1].y + fim.y*t };
  function desenharAngulos() {
    marcarAngulo(apoio.topo, inclinacao + 180, modelo.anguloPeChao + 180, 'Descida', 'junta');
    marcarAngulo(apoio.topo, modelo.anguloPeChao + 180, inclinacao + 360, 'Subida', 'junta');
    marcarAngulo(apoio.base, 0, modelo.anguloPeChao, 'Pé × horizontal', 'apoio');
    marcarAngulo(pontoLance, 0, inclinacao, 'Inclinação', 'lance');
  }
  if (indicePe !== null) {
    const pe = pes[indicePe];
    const anterior = pes[indicePe - 1];
    if (anterior) horizontal(anterior.base.x, pe.base.x, pe.base.y, 374,
      'Vão ' + fmt(pe.base.x - anterior.base.x));
    vertical(pe.base.x, pe.base.y, pe.topo.y, 62, 'Altura ' + fmt(modelo.alturaPeCm));
    const cx = x(pe.base.x), cy = y(pe.base.y);
    texto((cx + x(pe.topo.x))/2 - 10, (cy + y(pe.topo.y))/2,
      fmt(modelo.comprimentoPeCm) + ' cm', modelo.anguloPeChao > 90 ? 180-modelo.anguloPeChao : -modelo.anguloPeChao);
    desenharAngulos();
    return;
  }
  horizontal(0, fim.x, 0, 378, 'Base ' + fmt(fim.x));
  vertical(fim.x, 0, fim.y, 662, 'Desnível ' + fmt(fim.y));
  const pe = pes[0];
  vertical(pe.base.x, pe.base.y, pe.topo.y, 62, 'Altura ' + fmt(modelo.alturaPeCm));
  horizontal(eixo[0].x, eixo[1].x, eixo[0].y, y(eixo[0].y) - 26, 'Inicial ' + fmt(eixo[1].x - eixo[0].x) + ' cm');
  horizontal(eixo[2].x, eixo[3].x, eixo[2].y, y(eixo[2].y) - 26, 'Final ' + fmt(eixo[3].x - eixo[2].x) + ' cm');
  texto((x(eixo[1].x) + x(eixo[2].x)) / 2, (y(eixo[1].y) + y(eixo[2].y)) / 2 - 10,
    fmt(hipotenusa) + ' cm', -modelo.anguloCorrimaoChao);
  desenharAngulos();
}
