package com.serralheirodesk.service;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

import com.serralheirodesk.dto.MedidasCorrimao;
import com.serralheirodesk.service.MedidaInvalidaException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CorrimaoServiceTests {

	private final CorrimaoService service = new CorrimaoService();

	@Test
	void somaOsProlongamentosHorizontaisDepoisDeCalcularAHipotenusa() {
		var resultado = service.calcular(new MedidasCorrimao(
				new BigDecimal("300"), new BigDecimal("400"), new BigDecimal("30"), new BigDecimal("45")));
		assertThat(resultado.hipotenusaCm()).isEqualByComparingTo("500");
		assertThat(resultado.comprimentoPorCorrimaoCm()).isEqualByComparingTo("575");
		assertThat(resultado.observacoes()).isEmpty();
	}

	@Test
	void aceitaMedidasDecimaisEIdentificaAExtremidadeAbaixoDaReferencia() {
		var resultado = service.calcular(new MedidasCorrimao(
				new BigDecimal("10.10"), new BigDecimal("10.10"), BigDecimal.ZERO, new BigDecimal("30")));
		assertThat(resultado.hipotenusaCm()).isEqualByComparingTo("14.28");
		assertThat(resultado.comprimentoPorCorrimaoCm()).isEqualByComparingTo("44.28");
		assertThat(resultado.observacoes()).singleElement().asString().contains("inicial");
	}

	@Test
	void rejeitaLanceSemBase() {
		var medidas = new MedidasCorrimao(BigDecimal.ZERO, BigDecimal.ONE, BigDecimal.ZERO, BigDecimal.ZERO);
		assertThatThrownBy(() -> service.calcular(medidas)).isInstanceOf(MedidaInvalidaException.class);
	}

	@Test
	void ligaTresPavimentosContandoCadaPatamarUmaVez() {
		var config = new MedidasCorrimao.Configuracao("Rampa", BigDecimal.valueOf(90),
				BigDecimal.valueOf(40), BigDecimal.valueOf(3), null);
		var resultado = service.calcular(new MedidasCorrimao(BigDecimal.valueOf(300), BigDecimal.valueOf(400),
				BigDecimal.valueOf(30), BigDecimal.valueOf(45), config, 3, BigDecimal.valueOf(120)));
		assertThat(resultado.comprimentoPorCorrimaoCm()).isEqualByComparingTo("1815");
		var modelo = resultado.modelo();
		assertThat(modelo.pes()).hasSize(9);
		assertThat(modelo.piso().getLast().y()).isEqualTo(1200);
		double percurso = 0;
		for (int i = 1; i < modelo.eixo().size(); i++) {
			var a = modelo.eixo().get(i - 1);
			var b = modelo.eixo().get(i);
			percurso += Math.hypot(b.x() - a.x(), b.y() - a.y());
		}
		assertThat(percurso).isEqualTo(1815);
	}
}
