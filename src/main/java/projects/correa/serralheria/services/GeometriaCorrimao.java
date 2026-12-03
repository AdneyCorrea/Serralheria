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
		int primeiro = patamarInicial ? -1 : 0;
		int ultimo = patamarFinal ? degraus : degraus - 1;
		double inicio = medidas.prolongamentoInicialCm().doubleValue();
		double fim = medidas.prolongamentoFinalCm().doubleValue();
		if (escada && quantidade > ultimo - primeiro + 1) {
			throw invalida("quantidadePes", "Há mais pés que pisos e patamares selecionados.");
		}
		if (patamarInicial && inicio == 0) {
			throw invalida("prolongamentoInicialCm", "Informe um prolongamento inicial para apoiar o pé no patamar.");
		}
		if (patamarFinal && fim == 0) {
			throw invalida("prolongamentoFinalCm", "Informe um prolongamento final para apoiar o pé no patamar.");
		}

		double alturaEixo = escada ? altura - desnivel / (2 * degraus) : altura;
		if ((patamarInicial || patamarFinal) && alturaEixo <= 0) {
			throw invalida("alturaPeCm", "A altura deve ser maior que meio espelho para apoiar o pé no patamar.");
		}

		double inclinacao = Math.toDegrees(Math.atan2(desnivel, base));
		var pes = new ArrayList<Pe>();
		for (int i = 0; i < quantidade; i++) {
			double fracao = (i + 0.5) / quantidade;
			var origem = new Ponto(fracao * base, fracao * desnivel);
			double topo = origem.y() + altura;
			if (escada) {
				int degrau = quantidade == 1 ? primeiro
						: primeiro + (int) Math.round((double) i * (ultimo - primeiro) / (quantidade - 1));
				if (degrau == -1) {
					origem = new Ponto(-inicio / 2, 0);
					topo = alturaEixo;
				} else if (degrau == degraus) {
					origem = new Ponto(base + fim / 2, desnivel);
					topo = desnivel + alturaEixo;
				} else {
					origem = new Ponto(base * (degrau + 0.5) / degraus, desnivel * degrau / degraus);
					topo = origem.y() + altura;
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
