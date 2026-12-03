import * as THREE from 'three';
import { OrbitControls } from '../webjars/three/0.181.1/examples/jsm/controls/OrbitControls.js';

// Anéis externos e internos, com interseção em meia-esquadria nas mudanças de direção.
function tubo(trajeto, raio, parede) {
  const pontos = trajeto.filter((p, i) => !i || p.x !== trajeto[i - 1].x || p.y !== trajeto[i - 1].y);
  const vertices = [], indices = [], lados = 32;
  const normais = pontos.slice(1).map((p, i) => new THREE.Vector2(
    pontos[i].y - p.y, p.x - pontos[i].x).normalize());
  for (let i = 0; i < pontos.length; i++) {
    const entrada = normais[Math.max(0, i - 1)], saida = normais[Math.min(i, normais.length - 1)];
    const normal = entrada.clone().add(saida).normalize();
    normal.divideScalar(normal.dot(saida));
    for (const r of [raio, raio - parede]) {
      for (let k = 0; k < lados; k++) {
        const a = k * Math.PI * 2 / lados, n = r * Math.cos(a);
        vertices.push(pontos[i].x + normal.x * n, pontos[i].y + normal.y * n, r * Math.sin(a));
      }
    }
  }
  const face = (a,b,c,d) => indices.push(a,b,c, a,c,d);
  for (let i = 0; i < pontos.length; i++) {
    const inicio = i * 2 * lados;
    for (let k = 0; k < lados; k++) {
      const a = inicio + k, b = inicio + (k + 1) % lados;
      if (i + 1 < pontos.length) {
        face(a,b,b+2*lados,a+2*lados);
        face(a+lados,a+3*lados,b+3*lados,b+lados);
      }
      if (i === 0) face(a,a+lados,b+lados,b);
      if (i === pontos.length - 1) face(a,b,b+lados,a+lados);
    }
  }
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometria.setIndex(indices);
  geometria.computeVertexNormals();
  return geometria;
}

export function montarVista3d(container, m) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.domElement.setAttribute('aria-label', 'Modelo tridimensional do lance com ' + m.pes.length + ' pés');
  container.replaceChildren(renderer.domElement);
  const cena = new THREE.Scene(), grupo = new THREE.Group();
  cena.add(grupo);
  function malha(geometria, cor) {
    const material = new THREE.MeshStandardMaterial({ color: cor, side: THREE.DoubleSide, roughness: 0.58 });
    const mesh = new THREE.Mesh(geometria, material);
    grupo.add(mesh);
    return mesh;
  }
  const raio = m.diametroMm / 20, parede = m.paredeMm / 10;
  malha(tubo(m.eixo, raio, parede), 0xffad71);
  for (const pe of m.pes) malha(tubo([pe.base, pe.topo], raio, parede), 0xb3cfc1);
  // A largura dá contexto à vista espacial. Não entra nas medidas do corrimão.
  const fim = m.piso.at(-1), largura = Math.min(fim.x * 0.45, 100);
  const patamar = Math.max(largura * .25, raio * 2);
  const perfil = new THREE.Shape();
  perfil.moveTo(-patamar, 0);
  for (const p of m.piso) perfil.lineTo(p.x, p.y);
  perfil.lineTo(fim.x + patamar, fim.y);
  perfil.lineTo(fim.x + patamar, -patamar / 2);
  perfil.lineTo(-patamar, -patamar / 2);
  perfil.closePath();
  const piso = malha(new THREE.ExtrudeGeometry(perfil, { depth: largura, bevelEnabled: false }), 0x647d72);
  piso.position.z = -largura * .88;
  const bordas = new THREE.LineSegments(new THREE.EdgesGeometry(piso.geometry),
    new THREE.LineBasicMaterial({ color: 0xabc6b8 }));
  piso.add(bordas);
  cena.add(new THREE.HemisphereLight(0xfff8e9, 0x849b93, 2.25));
  const luz = new THREE.DirectionalLight(0xffffff, 2.4);
  luz.position.set(-3, 6, 4);
  cena.add(luz);

  const limites = new THREE.Box3().setFromObject(grupo);
  const esfera = limites.getBoundingSphere(new THREE.Sphere());
  const raioCena = esfera.radius;
  const camera = new THREE.OrthographicCamera(-1,1,1,-1, raioCena * .001, raioCena * 15);
  const controle = new OrbitControls(camera, renderer.domElement);
  controle.minZoom = .25;
  controle.maxZoom = 25;
  controle.target.copy(esfera.center);
  camera.position.copy(esfera.center).add(new THREE.Vector3(1, .65, 2.5).normalize().multiplyScalar(raioCena * 4));
  controle.update();
  controle.saveState();
  function renderizar() { renderer.render(cena, camera); }
  function ajustar() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    const aspecto = w / h, altura = raioCena * 1.08 / Math.min(1, aspecto);
    Object.assign(camera, { left: -altura * aspecto, right: altura * aspecto, top: altura, bottom: -altura });
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
    renderizar();
  }
  controle.addEventListener('change', renderizar);
  const tamanho = new ResizeObserver(ajustar);
  tamanho.observe(container);
  ajustar();
  return {
    centralizar() { controle.reset(); renderizar(); },
    fechar() {
      tamanho.disconnect();
      controle.dispose();
      grupo.traverse(obj => { obj.geometry?.dispose(); obj.material?.dispose(); });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    }
  };
}
