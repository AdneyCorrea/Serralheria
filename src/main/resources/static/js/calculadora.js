import { desenharPerfil, fmt, navegarPerfil } from './vista2d.js?v=patamares';

const campo = (id, nome, unidade, inteiro = false) => ({ id, nome, unidade, inteiro });
const base = campo('baseCm', 'Base horizontal', 'cm');
const desnivel = campo('desnivelCm', 'Altura total (desnível)', 'cm');
const pisoDegrau = campo('pisoDegrauCm', 'Piso do degrau', 'cm');
const alturaDegrau = campo('alturaDegrauCm', 'Altura de referência do degrau', 'cm');
const prolongamentos = [campo('prolongamentoInicialCm', 'Prolongamento inicial', 'cm'),
  campo('prolongamentoFinalCm', 'Prolongamento final', 'cm')];
const apoios = [campo('alturaPeCm', 'Altura vertical do pé', 'cm'),
  campo('quantidadePes', 'Quantidade de pés', 'un.', true),
  campo('diametroMm', 'Espessura do corrimão', 'mm')];

Vue.createApp({
  data() {
    return {
      tipo: 'Escada', primeiroNoPatamar: false, ultimoNoPatamar: false, vista: '2D',
      medidas: { baseCm: '240', desnivelCm: '120', pisoDegrauCm: '30', alturaDegrauCm: '15',
        prolongamentoInicialCm: '30', prolongamentoFinalCm: '30', alturaPeCm: '90',
        diametroMm: '40', quantidadePes: '3' },
      resultado: null, erro: '', campoErro: '', erro3d: '', carregando: false,
      revisao: 0, timer: null, cena: null, geracaoVista: 0, zoomPerfil: 1
    };
  },
  computed: {
    camposLance() { return [base, desnivel, ...prolongamentos]; },
    camposDegrau() { return this.tipo === 'Escada' ? [pisoDegrau, alturaDegrau] : []; },
    camposTubo() { return apoios; },
    modelo() { return this.resultado?.modelo; }
  },
  watch: {
    vista() { this.atualizarVista(); }
  },
  mounted() {
    window.addEventListener('hashchange', this.navegar);
    this.navegar();
    this.calcular();
  },
  beforeUnmount() { window.removeEventListener("hashchange", this.navegar); clearTimeout(this.timer); this.cena?.fechar(); },
  methods: {
    fmt,
    navegar() {
      const rota = location.hash.slice(1);
      const inicio = !['escada','rampa','calculadora','referencias'].includes(rota);
      document.body.dataset.tela = inicio ? 'inicio' : 'projeto';
      const tipo = { escada:'Escada', rampa:'Rampa' }[rota];
      if (tipo && this.tipo !== tipo) { this.tipo = tipo; this.editar(); }
      else if (!inicio && this.modelo) this.atualizarVista();
      if (rota === 'referencias') document.getElementById(rota).scrollIntoView();
      else window.scrollTo(0,0);
    },
    editar() {
      clearTimeout(this.timer);
      this.revisao++;
      this.resultado = null;
      this.erro = ''; this.campoErro = ''; this.erro3d = '';
      this.carregando = true;
      this.atualizarVista();
      this.timer = setTimeout(() => this.calcular(), 280);
    },
    usarBaseDosDegraus() {
      try {
        const dados = this.preparar();
        const baseSugerida = dados.dados.configuracao.degraus * Math.round(dados.pisoDegrauCm * 100) / 100;
        if (baseSugerida >= 1000000) throw new Error('A base calculada deve ter até seis dígitos inteiros.');
        this.medidas.baseCm = String(baseSugerida).replace('.', ',');
        this.editar();
      } catch (erro) {
        this.erro = erro.message;
      }
    },
    preparar() {
      const valores = {};
      for (const c of [...this.camposLance, ...this.camposDegrau, ...this.camposTubo]) {
        const regra = c.inteiro ? /^\d{1,6}$/ : /^\d{1,6}([,.]\d{1,2})?$/;
        if (!regra.test(this.medidas[c.id])) {
          this.campoErro = c.id;
          throw new Error(c.inteiro ? 'Informe uma quantidade inteira.' : 'Informe a medida com até duas casas decimais.');
        }
        valores[c.id] = Number(this.medidas[c.id].replace(',', '.'));
      }
      const { baseCm, prolongamentoInicialCm, prolongamentoFinalCm, desnivelCm, pisoDegrauCm, alturaDegrauCm, ...configuracao } = valores;
      if (this.tipo === 'Escada') {
        for (const id of ['desnivelCm', 'pisoDegrauCm', 'alturaDegrauCm']) {
          if (valores[id] > 0) continue;
          this.campoErro = id;
          throw new Error('Informe uma medida maior que zero.');
        }
        const total = Math.round(desnivelCm * 100);
        const espelho = Math.round(alturaDegrauCm * 100);
        configuracao.degraus = Math.ceil(total / espelho);
        if (configuracao.degraus > 200) {
          this.campoErro = 'alturaDegrauCm';
          throw new Error('O lance pode ter até 200 espelhos. Confira o desnível e a altura de referência.');
        }
      }
      return { pisoDegrauCm, dados: { baseCm, desnivelCm, prolongamentoInicialCm, prolongamentoFinalCm,
        // Compatibilidade com instancias que ainda exigem o angulo do pe.
        configuracao: { tipo: this.tipo, referenciaAngular: 'horizontal', anguloGraus: 90, primeiroNoPatamar: this.primeiroNoPatamar,
          ultimoNoPatamar: this.ultimoNoPatamar, ...configuracao } } };
    },
    async calcular() {
      clearTimeout(this.timer);
      const rev = ++this.revisao;
      this.erro = ''; this.campoErro = '';
      this.carregando = true;
      try {
        const body = JSON.stringify(this.preparar().dados);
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
        desenharPerfil(this.$refs.perfil, this.modelo, this.resultado.hipotenusaCm);
        this.cena = Vue.markRaw(navegarPerfil(this.$refs.perfil, zoom => { this.zoomPerfil = zoom; }));
        return;
      }
      try {
        const { montarVista3d } = await import('./vista3d.js?v=patamares');
        if (geracao === this.geracaoVista) this.cena = Vue.markRaw(montarVista3d(this.$refs.espaco, this.modelo));
      } catch {
        if (geracao === this.geracaoVista) this.erro3d = 'Falha ao carregar o desenho 3D. Atualize a página para recarregar os arquivos da aplicação.';
      }
    }
  }
}).mount('#app');
