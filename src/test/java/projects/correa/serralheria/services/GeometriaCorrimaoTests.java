package projects.correa.serralheria.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import projects.correa.serralheria.dtos.MedidasCorrimao;
import projects.correa.serralheria.dtos.MedidasCorrimao.Configuracao;
import projects.correa.serralheria.exceptions.MedidaInvalidaException;

class GeometriaCorrimaoTests {

	private MedidasCorrimao medidas(String tipo, String referencia, String angulo, String pes, String diametro) {
		var c = new Configuracao(tipo, new BigDecimal("60"), new BigDecimal(diametro),
				new BigDecimal(pes), new BigDecimal("5"), referencia, new BigDecimal(angulo));
		return new MedidasCorrimao(new BigDecimal("200"), new BigDecimal("100"),
				new BigDecimal("30"), new BigDecimal("35"), c);
	}

	@Test
	void distribuiPesNasQuinasEInclinaTodosPeloMesmoAngulo() {
		var m = GeometriaCorrimao.construir(medidas("Escada", "horizontal", "60", "3", "40"));
		assertThat(m.pes()).hasSize(3);
		assertThat(m.pes().get(1).base().x()).isEqualTo(120);
		assertThat(m.comprimentoPeCm()).isCloseTo(60 / Math.sin(Math.PI/3), within(1e-9));
		for (var pe : m.pes()) {
			assertThat(m.piso()).contains(pe.base());
			assertThat(pe.topo().x() - pe.base().x()).isCloseTo(60 / Math.sqrt(3), within(1e-9));
			assertThat(pe.topo().y() - pe.base().y()).isEqualTo(60);
		}
		assertThat(m.eixo().get(1)).isEqualTo(m.pes().getFirst().topo());
		assertThat(m.eixo().get(2)).isEqualTo(m.pes().getLast().topo());
	}

	@Test
	void calculaAnguloComOChaoAPartirDoCorrimao() {
		var m = GeometriaCorrimao.construir(medidas("Rampa", "corrimao", "80", "1", "38.1"));
		assertThat(m.diametroMm()).isEqualTo(38.1);
		assertThat(m.anguloPeCorrimao()).isCloseTo(80, within(1e-9));
		assertThat(m.pes()).hasSize(1);
		assertThat(m.pes().getFirst().base().x()).isEqualTo(100);
		assertThat(m.anguloPeChao()).isCloseTo(106.565051, within(.000001));
		assertThat(m.pes().getFirst().topo().x()).isLessThan(100);
		assertThat(m.piso()).hasSize(2);
	}

	@Test
	void rejeitaGeometriaIncompativel() {
		for (var medidas : new MedidasCorrimao[] {
				medidas("Rampa", "horizontal", "20", "3", "40"),
				medidas("Escada", "corrimao", "170", "3", "40"),
				medidas("Rampa", "horizontal", "90", "3", "0"),
				medidas("Escada", "horizontal", "90", "7", "40"),
				medidas("Rampa", "horizontal", "90", "2.5", "40") }) {
			assertThatThrownBy(() -> GeometriaCorrimao.construir(medidas))
					.isInstanceOf(MedidaInvalidaException.class);
		}
	}
}
