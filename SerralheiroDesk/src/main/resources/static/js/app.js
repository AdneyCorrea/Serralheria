import { desenharPerfil, fmt, navegarPerfil, montarVista3d } from './drawing.js';
import { base, desnivel, prolongamentos, pisoDegrau, alturaDegrau, apoios } from './calculator.js';
import { calcularCorrimao } from './api.js';

Vue.createApp({
  data() {
    return {
      fase: 'etapas', sentidoEtapa: '16px', etapa: 0, tipo: 'Escada', primeiroNoPatamar: false, ultimoNoPatamar: false, vista: '2D',
      medidas: { pavimentos: '1', patamarCm: '120', baseCm: '240', desnivelCm: '120', pisoDegrauCm: '30', alturaDegrauCm: '15',
        prolongamentoInicialCm: '30', prolongamentoFinalCm: '30', alturaPeCm: '90',
        diametroMm: '40', quantidadePes: '3' },
      resultado: null, erro: '', campoErro: '', erro3d: '', carregando: false,
      revisao: 0, timer: null, cena: null, geracaoVista: 0, zoomPerfil: 1
    };
  },
  computed: {
    camposLance() { const campos = [{id:'pavimentos', nome:'Pavimentos acima da base (um lance reto igual por pavimento)', unidade:'un.', inteiro:true, max:12}, base, desnivel];
      if (Number(this.medidas.pavimentos) > 1) campos.push({id:'patamarCm', nome:'Comprimento de cada patamar entre lances', unidade:'cm'});
      return [...campos, ...prolongamentos]; },
    camposDegrau() { return this.tipo === 'Escada' ? [pisoDegrau, alturaDegrau] : []; },
    camposTubo() { return apoios; },
    perguntas() {
      const itens = [...this.camposLance, ...this.camposDegrau, ...apoios];
      if (this.tipo === 'Escada') {
        itens.push({id:'primeiroNoPatamar', nome:'Onde começa o primeiro pé?', opcoes:['1º degrau','Base (chão)']});
        if (Number(this.medidas.quantidadePes) > 1) itens.push({id:'ultimoNoPatamar', nome:'Onde termina o último pé?', opcoes:['Último degrau','Patamar']});
      }
      return itens;
    },
    pergunta() { return this.perguntas[this.etapa]; },
    modelo() { return this.resultado?.modelo; }
  },
  watch: {
    vista() { this.atualizarVista(); }
  },
  mounted() {
    window.addEventListener('hashchange', this.navegar);
    this.navegar();
  },
  beforeUnmount() { window.removeEventListener("hashchange", this.navegar); clearTimeout(this.timer); this.cena?.fechar(); },
  methods: {
    fmt,
    navegar() {
      const rota = location.hash.slice(1);
      const inicio = !['escada','rampa','calculadora','referencias'].includes(rota);
      document.body.dataset.tela = inicio ? 'inicio' : 'projeto';
      const tipo = { escada:'Escada', rampa:'Rampa' }[rota];
      if (tipo) {
        this.tipo = tipo;
        this.etapa = 0;
        this.fase = 'etapas';
        this.editar();
      } else if (!inicio && this.modelo && this.fase === 'projeto') this.atualizarVista();
      if (rota === 'referencias') document.getElementById(rota).scrollIntoView();
      else window.scrollTo(0,0);
    },
    editar() {
      clearTimeout(this.timer);
      this.revisao++;
      this.resultado = null;
      this.erro = ''; this.campoErro = ''; this.erro3d = '';
      this.carregando = false;
      this.cena?.fechar();
      this.cena = null;
    },
    voltarEtapa() { this.sentidoEtapa = '-16px'; this.etapa--; this.erro = ''; },
    abrirEdicao() { this.fase = 'edicao'; this.editar(); window.scrollTo(0,0); },
    avancar() {
      this.erro = '';
      if (!this.pergunta.opcoes) {
        try { this.lerCampo(this.pergunta); }
        catch (erro) { this.erro = erro.message; return; }
      }
      if (this.etapa === this.perguntas.length - 1) this.calcular();
      else { this.sentidoEtapa = '16px'; this.etapa++; this.$nextTick(() => this.$refs.resposta?.focus()); }
    },
    lerCampo(c) {
      const texto = this.medidas[c.id].trim();
      const regra = c.inteiro ? /^\d{1,6}$/ : /^\d{1,6}([,.]\d{1,2})?$/;
      const valor = Number(texto.replace(',', '.'));
      if (!regra.test(texto) || (valor === 0 && !prolongamentos.some(p => p.id === c.id)) || (c.inteiro && valor > (c.max ?? 200))) {
        this.campoErro = c.id;
        throw new Error(c.nome + ' — ' + (c.inteiro ? 'informe um inteiro entre 1 e ' + (c.max ?? 200) + '.' : 'confira o valor em ' + c.unidade + ' e use até duas casas decimais.'));
      }
      return valor;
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
        valores[c.id] = this.lerCampo(c);
      }
      const { pavimentos, patamarCm, baseCm, prolongamentoInicialCm, prolongamentoFinalCm, desnivelCm, pisoDegrauCm, alturaDegrauCm, ...configuracao } = valores;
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
      return { pisoDegrauCm, dados: { pavimentos, patamarCm, baseCm, desnivelCm, prolongamentoInicialCm, prolongamentoFinalCm,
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
        const { resposta, dados } = await calcularCorrimao(body);
        if (rev !== this.revisao) return;
        if (!resposta.ok) {
          this.campoErro = dados.campo || '';
          throw new Error(dados.detail || 'Confira as medidas do projeto.');
        }
        this.resultado = dados;
        this.fase = 'projeto';
        window.scrollTo(0,0);
      } catch (erro) {
        if (rev !== this.revisao) return;
        this.resultado = null;
        const indice = this.perguntas.findIndex(p => p.id === this.campoErro);
        if (this.fase === 'etapas' && indice >= 0) this.etapa = indice;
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
      if (geracao !== this.geracaoVista || !this.modelo || this.fase !== 'projeto') return;
      if (this.vista === '2D') {
        desenharPerfil(this.$refs.perfil, this.modelo, this.resultado.hipotenusaCm);
        this.cena = Vue.markRaw(navegarPerfil(this.$refs.perfil, zoom => { this.zoomPerfil = zoom; }));
        return;
      }
      try {
        if (geracao === this.geracaoVista) this.cena = Vue.markRaw(montarVista3d(this.$refs.espaco, this.modelo));
      } catch {
        if (geracao === this.geracaoVista) this.erro3d = 'Falha ao carregar o desenho 3D. Atualize a página para recarregar os arquivos da aplicação.';
      }
    }
  }
}).mount('#app');
