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
      a.x === b.x ? '#566f65' : '#93aa9f');
    if (a.x === b.x) continue;
    for (const z of [frente, fundo]) {
      face([[a.x,a.y,z],[b.x,b.y,z],[b.x,-patamar/2,z],[a.x,-patamar/2,z]], '#617b70');
    }
  }
  for (const p of [piso[0],piso.at(-1)]) {
    face([[p.x,p.y,frente],[p.x,p.y,fundo],[p.x,-patamar/2,fundo],[p.x,-patamar/2,frente]], '#546e61');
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
  tubo(modelo.eixo, 29, 90);
  for (const pe of modelo.pes) tubo([pe.base,pe.topo], 152, 20);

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
