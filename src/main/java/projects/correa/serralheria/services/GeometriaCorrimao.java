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
		double parede = positivo("paredeMm", c.paredeMm());
		if (2 * parede >= diametro) {
			throw invalida("paredeMm", "A parede deve medir menos da metade do diâmetro externo.");
		}
		int degraus = escada ? inteiro("degraus", c.degraus(), 200) : 0;
		int quantidade = inteiro("quantidadePes", c.quantidadePes(), 200);
		if (escada && quantidade > degraus + 1) {
			throw invalida("quantidadePes", "Há mais pés que quinas disponíveis, incluindo o patamar superior.");
		}

		double inclinacao = Math.toDegrees(Math.atan2(desnivel, base));
		double informado = positivo("anguloGraus", c.anguloGraus());
		double anguloPe = switch (c.referenciaAngular() == null ? "" : c.referenciaAngular()) {
			case "horizontal" -> informado;
			case "corrimao" -> inclinacao + informado;
			default -> throw invalida("referenciaAngular", "Escolha a referência do ângulo do pé.");
		};
		if (anguloPe <= inclinacao || anguloPe >= 180) {
			throw invalida("anguloGraus", "O pé deve sair acima da linha do lance e formar menos de 180° com o chão horizontal.");
		}
		double deslocamento = anguloPe == 90 ? 0 : altura / Math.tan(Math.toRadians(anguloPe));
		var pes = new ArrayList<Pe>();
		for (int i = 0; i < quantidade; i++) {
			double t = quantidade == 1 ? 0.5 : (double) i / (quantidade - 1);
			if (escada) {
				t = (double) Math.round(t * degraus) / degraus;
			}
			var origem = new Ponto(t * base, t * desnivel);
			pes.add(new Pe(origem, new Ponto(origem.x() + deslocamento, origem.y() + altura)));
		}
		double inicio = medidas.prolongamentoInicialCm().doubleValue();
		double fim = medidas.prolongamentoFinalCm().doubleValue();
		var eixo = List.of(new Ponto(deslocamento - inicio, altura), new Ponto(deslocamento, altura),
				new Ponto(base + deslocamento, desnivel + altura),
				new Ponto(base + deslocamento + fim, desnivel + altura));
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
		return new ModeloCorrimao(piso, eixo, pes, altura, Math.hypot(altura, deslocamento),
				diametro, parede, inclinacao, anguloPe, anguloPe - inclinacao);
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
