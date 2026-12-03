const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
export const fmt = valor => numero.format(valor);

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
  if (indicePe !== null) {
    const pe = pes[indicePe];
    const anterior = pes[indicePe - 1];
    if (anterior) horizontal(anterior.base.x, pe.base.x, pe.base.y, 374,
      'Vão ' + fmt(pe.base.x - anterior.base.x));
    vertical(pe.base.x, pe.base.y, pe.topo.y, 62, 'Altura ' + fmt(modelo.alturaPeCm));
    const cx = x(pe.base.x), cy = y(pe.base.y);
    const a = modelo.anguloPeChao * Math.PI / 180, r = 26;
    linha(cx, cy, cx + 41, cy, 'cota');
    elemento('path', { d: 'M ' + (cx+r) + ' ' + cy + ' A ' + r + ' ' + r + ' 0 0 0 ' +
      (cx+r*Math.cos(a)) + ' ' + (cy-r*Math.sin(a)), fill: 'none', class: 'cota' });
    texto(cx + 50, cy - 8, fmt(modelo.anguloPeChao) + '°');
    texto((cx + x(pe.topo.x))/2 - 10, (cy + y(pe.topo.y))/2,
      fmt(modelo.comprimentoPeCm) + ' cm', modelo.anguloPeChao > 90 ? 180-modelo.anguloPeChao : -modelo.anguloPeChao);
    return;
  }
  horizontal(0, fim.x, 0, 378, 'Base ' + fmt(fim.x));
  vertical(fim.x, 0, fim.y, 662, 'Desnível ' + fmt(fim.y));
  const pe = pes[0];
  vertical(pe.base.x, pe.base.y, pe.topo.y, 62, 'Altura ' + fmt(modelo.alturaPeCm));
  horizontal(eixo[0].x, eixo[1].x, eixo[0].y, y(eixo[0].y) - 26, fmt(eixo[1].x - eixo[0].x));
  horizontal(eixo[2].x, eixo[3].x, eixo[2].y, y(eixo[2].y) - 26, fmt(eixo[3].x - eixo[2].x));
  texto((x(eixo[1].x) + x(eixo[2].x)) / 2, (y(eixo[1].y) + y(eixo[2].y)) / 2 - 10,
    fmt(hipotenusa) + ' cm', -modelo.anguloCorrimaoChao);
}
