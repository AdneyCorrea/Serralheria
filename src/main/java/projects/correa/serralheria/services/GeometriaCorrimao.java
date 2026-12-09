package projects.correa.serralheria.services;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import projects.correa.serralheria.dtos.MedidasCorrimao;
import projects.correa.serralheria.dtos.ModeloCorrimao;
import projects.correa.serralheria.dtos.ModeloCorrimao.Pe;
import projects.correa.serralheria.dtos.ModeloCorrimao.Ponto;
import projects.correa.serralheria.exceptions.MedidaInvalidaException;

final class GeometriaCorrimao {

	private GeometriaCorrimao() {}

	static ModeloCorrimao construir(MedidasCorrimao medidas) {
		var c = medidas.configuracao();
		boolean escada = "Escada".equals(c.tipo());
		if (!escada && !"Rampa".equals(c.tipo())) {
			throw invalida("tipo", "Selecione escada ou rampa.");
		}
		double base = medidas.baseCm().doubleValue();
		double desnivel = medidas.desnivelCm().doubleValue();
		double altura = positivo("alturaPeCm", c.alturaPeCm());
		double diametro = positivo("diametroMm", c.diametroMm());
		int degraus = escada ? inteiro("degraus", c.degraus(), 200) : 0;
		int quantidade = inteiro("quantidadePes", c.quantidadePes(), 200);
		boolean patamarInicial = escada && c.primeiroNoPatamar();
		boolean patamarFinal = escada && quantidade > 1 && c.ultimoNoPatamar();
		int apoiosDisponiveis = degraus + (patamarInicial ? 1 : 0) + (patamarFinal ? 1 : 0);
		double inicio = medidas.prolongamentoInicialCm().doubleValue();
		double fim = medidas.prolongamentoFinalCm().doubleValue();
		if (escada && quantidade > apoiosDisponiveis) {
			throw invalida("quantidadePes", "Há mais pés que pisos e patamares selecionados.");
		}
		if (patamarFinal && fim == 0) {
			throw invalida("prolongamentoFinalCm", "Informe um prolongamento final para apoiar o pé no patamar.");
		}

		double alturaEixo = escada ? altura - desnivel / (2 * degraus) : altura;
		if ((patamarInicial || patamarFinal) && alturaEixo <= 0) {
			throw invalida("alturaPeCm", "A altura deve ser maior que meio espelho para apoiar o pé no patamar.");
		}

		double inclinacao = Math.toDegrees(Math.atan2(desnivel, base));
		double meioPiso = escada ? base / (2 * degraus) : 0;
		double primeiroX = patamarInicial ? 0 - inicio / 2 : meioPiso;
		double ultimoX = patamarFinal ? base + fim / 2 : base - meioPiso;
		var pes = new ArrayList<Pe>();
		for (int i = 0; i < quantidade; i++) {
			double fracao = (i + 0.5) / quantidade;
			var origem = new Ponto(fracao * base, fracao * desnivel);
			double topo = origem.y() + altura;
			if (escada) {
				double proporcao = quantidade == 1 ? 0 : (double) i / (quantidade - 1);
				double x = i == quantidade - 1 && quantidade > 1
						? ultimoX : primeiroX + (ultimoX - primeiroX) * proporcao;
				double posicaoNoLance = Math.max(0, Math.min(1, x / base));
				double piso = Math.floor(posicaoNoLance * degraus) * desnivel / degraus;
				origem = new Ponto(x, piso);
				topo = alturaEixo + posicaoNoLance * desnivel;
				if (topo <= piso) {
					throw invalida("alturaPeCm", "Aumente a altura para que todos os pés alcancem o corrimão acima do piso.");
				}
			}
			pes.add(new Pe(origem, new Ponto(origem.x(), topo)));
		}
		var eixo = List.of(new Ponto(-inicio, alturaEixo), new Ponto(0, alturaEixo),
				new Ponto(base, desnivel + alturaEixo),
				new Ponto(base + fim, desnivel + alturaEixo));
		var piso = new ArrayList<Ponto>();
		piso.add(new Ponto(0, 0));
		for (int i = 1; i <= degraus; i++) {
			double x = base * i / degraus;
			piso.add(new Ponto(x, desnivel * (i - 1) / degraus));
			piso.add(new Ponto(x, desnivel * i / degraus));
		}
		if (!escada) {
			piso.add(new Ponto(base, desnivel));
		}
		return new ModeloCorrimao(piso, eixo, pes, altura, altura,
				diametro, inclinacao, 90, 90 - inclinacao);
	}

	private static double positivo(String campo, BigDecimal valor) {
		if (valor == null || valor.signum() <= 0 || valor.scale() > 2
				|| (long) valor.precision() - valor.scale() > 6) {
			throw invalida(campo, "Informe um número positivo com até seis dígitos inteiros e duas casas decimais.");
		}
		return valor.doubleValue();
	}

	private static int inteiro(String campo, BigDecimal valor, int maximo) {
		if (valor == null || valor.compareTo(BigDecimal.ONE) < 0
				|| valor.compareTo(BigDecimal.valueOf(maximo)) > 0 || valor.stripTrailingZeros().scale() > 0) {
			throw invalida(campo, "Informe um número inteiro entre 1 e " + maximo + ".");
		}
		return valor.intValueExact();
	}

	private static MedidaInvalidaException invalida(String campo, String mensagem) {
		return new MedidaInvalidaException(campo, mensagem);
	}
}
