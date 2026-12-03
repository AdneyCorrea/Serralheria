package projects.correa.serralheria.services;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

import projects.correa.serralheria.dtos.MedidasCorrimao;
import projects.correa.serralheria.exceptions.MedidaInvalidaException;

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
}
