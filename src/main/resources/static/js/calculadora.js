import { desenharPerfil, fmt, navegarPerfil } from './vista2d.js?v=zoom-1';

const campo = (id, nome, unidade, inteiro = false) => ({ id, nome, unidade, inteiro });
const base = campo('baseCm', 'Base horizontal', 'cm');
const desnivel = campo('desnivelCm', 'Desnível vertical', 'cm');
const inclinacao = campo('inclinacao', 'Corrimão × horizontal', '°');
const degraus = campo('degraus', 'Número de espelhos', 'un.', true);
const prolongamentos = [campo('prolongamentoInicialCm', 'Prolongamento inicial', 'cm'),
  campo('prolongamentoFinalCm', 'Prolongamento final', 'cm')];
const apoios = [campo('alturaPeCm', 'Altura vertical do pé', 'cm'),
  campo('quantidadePes', 'Quantidade de pés', 'un.', true),
  campo('diametroMm', 'Espessura do corrimão', 'mm')];

Vue.createApp({
  data() {
    return {
      tipo: 'Escada', referenciaAngular: 'horizontal', modoLance: 'desnivel', vista: '2D',
      medidas: { baseCm: '240', desnivelCm: '120', inclinacao: '26,57', degraus: '8',
        prolongamentoInicialCm: '30', prolongamentoFinalCm: '30', alturaPeCm: '90',
        diametroMm: '40', quantidadePes: '3', anguloGraus: '90' },
      resultado: null, erro: '', campoErro: '', erro3d: '', carregando: false,
      revisao: 0, timer: null, cena: null, geracaoVista: 0, indicePe: null, zoomPerfil: 1
    };
  },
  computed: {
    camposLance() {
      return [base, this.modoLance === 'desnivel' ? desnivel : inclinacao, ...prolongamentos,
        ...(this.tipo === 'Escada' ? [degraus] : [])];
    },
    camposTubo() {
      return [...apoios, campo('anguloGraus', this.referenciaAngular === 'horizontal'
        ? 'Pé × horizontal' : 'Pé × corrimão', '°')];
    },
    modelo() { return this.resultado?.modelo; }
  },
  watch: {
    vista() { this.atualizarVista(); },
    indicePe() { this.atualizarVista(); }
  },
  mounted() { this.calcular(); },
  beforeUnmount() { clearTimeout(this.timer); this.cena?.fechar(); },
  methods: {
    fmt,
    editar() {
      clearTimeout(this.timer);
      this.revisao++;
      this.resultado = null;
      this.erro = ''; this.campoErro = ''; this.erro3d = '';
      this.carregando = true;
      this.atualizarVista();
      this.timer = setTimeout(() => this.calcular(), 280);
    },
    trocarReferencia(nova) {
      if (this.modelo) this.medidas.anguloGraus = fmt(nova === 'horizontal'
        ? this.modelo.anguloPeChao : this.modelo.anguloPeCorrimao);
      this.referenciaAngular = nova;
      this.editar();
    },
    trocarLance(novo) {
      if (this.modelo) {
        const valor = novo === 'desnivel' ? this.modelo.piso.at(-1).y : this.modelo.anguloCorrimaoChao;
        this.medidas[novo === 'desnivel' ? 'desnivelCm' : 'inclinacao'] = valor.toFixed(2).replace('.', ',');
      }
      this.modoLance = novo;
      this.editar();
    },
    preparar() {
      const valores = {};
      for (const c of [...this.camposLance, ...this.camposTubo]) {
        const regra = c.inteiro ? /^\d{1,6}$/ : /^\d{1,6}([,.]\d{1,2})?$/;
        if (!regra.test(this.medidas[c.id])) {
          this.campoErro = c.id;
          throw new Error(c.inteiro ? 'Informe uma quantidade inteira.' : 'Informe a medida com até duas casas decimais.');
        }
        valores[c.id] = Number(this.medidas[c.id].replace(',', '.'));
      }
      const { baseCm, prolongamentoInicialCm, prolongamentoFinalCm, inclinacao, desnivelCm, ...configuracao } = valores;
      let altura = desnivelCm;
      if (this.modoLance === 'inclinacao') {
        if (inclinacao <= 0 || inclinacao >= 90) {
          this.campoErro = 'inclinacao';
          throw new Error('A inclinação do lance deve estar entre 0° e 90°, excluindo os extremos.');
        }
        altura = Number((baseCm * Math.tan(inclinacao * Math.PI / 180)).toFixed(2));
        if (altura < .01 || altura > 999999.99) {
          this.campoErro = 'inclinacao';
          throw new Error('Essa inclinação gera um desnível fora do intervalo de 0,01 a 999.999,99 cm.');
        }
      }
      return { baseCm, desnivelCm: altura, prolongamentoInicialCm, prolongamentoFinalCm,
        configuracao: { tipo: this.tipo, referenciaAngular: this.referenciaAngular, ...configuracao } };
    },
    async calcular() {
      clearTimeout(this.timer);
      const rev = ++this.revisao;
      this.erro = ''; this.campoErro = '';
      this.carregando = true;
      try {
        const body = JSON.stringify(this.preparar());
        const resposta = await fetch('api/corrimaos/calcular', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body
        });
        if (!resposta.ok && !resposta.headers.get('content-type')?.includes('json')) {
          throw new Error('A API não respondeu. Abra a aplicação iniciada pelo Spring Boot.');
        }
        const dados = await resposta.json();
        if (rev !== this.revisao) return;
        if (!resposta.ok) {
          this.campoErro = dados.campo || '';
          throw new Error(dados.detail || 'Confira as medidas do projeto.');
        }
        if (this.indicePe !== null && this.indicePe >= dados.modelo.pes.length) this.indicePe = null;
        this.resultado = dados;
      } catch (erro) {
        if (rev !== this.revisao) return;
        this.resultado = null;
        this.erro = erro instanceof TypeError ? 'Falha de conexão. Confira se o Spring Boot está em execução.' : erro.message;
      } finally {
        if (rev === this.revisao) {
          this.carregando = false;
          this.atualizarVista();
        }
      }
    },
    async atualizarVista() {
      const geracao = ++this.geracaoVista;
      this.cena?.fechar();
      this.cena = null;
      this.erro3d = '';
      await this.$nextTick();
      if (geracao !== this.geracaoVista || !this.modelo) return;
      if (this.vista === '2D') {
        desenharPerfil(this.$refs.perfil, this.modelo, this.resultado.hipotenusaCm, this.indicePe);
        this.cena = Vue.markRaw(navegarPerfil(this.$refs.perfil, zoom => { this.zoomPerfil = zoom; }));
        return;
      }
      try {
        const { montarVista3d } = await import('./vista3d.js?v=perfil-2');
        if (geracao === this.geracaoVista) this.cena = Vue.markRaw(montarVista3d(this.$refs.espaco, this.modelo));
      } catch {
        if (geracao === this.geracaoVista) this.erro3d = 'Falha ao carregar o desenho 3D. Atualize a página para recarregar os arquivos da aplicação.';
      }
    }
  }
}).mount('#app');
