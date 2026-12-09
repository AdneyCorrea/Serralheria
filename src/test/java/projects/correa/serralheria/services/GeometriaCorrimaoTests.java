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

	private MedidasCorrimao medidas(String tipo, String pes, String diametro) {
		var c = new Configuracao(tipo, new BigDecimal("60"), new BigDecimal(diametro),
				new BigDecimal(pes), new BigDecimal("5"));
		return new MedidasCorrimao(new BigDecimal("200"), new BigDecimal("100"),
				new BigDecimal("30"), new BigDecimal("35"), c);
	}

	@Test
	void apoiaOsPesNoCentroDosPatamaresSelecionados() {
		var original = medidas("Escada", "3", "40");
		var c = original.configuracao();
		var medidas = new MedidasCorrimao(original.baseCm(), original.desnivelCm(),
				original.prolongamentoInicialCm(), original.prolongamentoFinalCm(),
				new Configuracao(c.tipo(), c.alturaPeCm(), c.diametroMm(), c.quantidadePes(), c.degraus(), true, true));
		var modelo = GeometriaCorrimao.construir(medidas);
		assertThat(modelo.pes().getFirst().base().x()).isEqualTo(-15);
		assertThat(modelo.pes().getLast().base().x()).isEqualTo(217.5);
		assertThat(modelo.pes().get(1).base().x()).isEqualTo(101.25);
		assertThat(modelo.pes().getFirst().topo().y()).isEqualTo(modelo.eixo().getFirst().y());
		assertThat(modelo.pes().getLast().topo().y()).isEqualTo(modelo.eixo().getLast().y());
	}

	@Test
	void apoiaPrimeiroPeNaBaseSemProlongamento() {
		var original = medidas("Escada", "3", "40");
		var c = original.configuracao();
		var medidas = new MedidasCorrimao(original.baseCm(), original.desnivelCm(),
				BigDecimal.ZERO, original.prolongamentoFinalCm(),
				new Configuracao(c.tipo(), c.alturaPeCm(), c.diametroMm(), c.quantidadePes(), c.degraus(), true, false));
		var primeiro = GeometriaCorrimao.construir(medidas).pes().getFirst();
		assertThat(primeiro.base().x()).isZero();
		assertThat(primeiro.base().y()).isZero();
	}

	@Test
	void centralizaPesNosPisosDosDegrausEMantemPesVerticais() {
		var m = GeometriaCorrimao.construir(medidas("Escada", "3", "40"));
		assertThat(m.pes()).hasSize(3);
		assertThat(m.pes().get(1).base().x()).isEqualTo(100);
		assertThat(m.comprimentoPeCm()).isEqualTo(60);
		for (var pe : m.pes()) {
			assertThat(pe.base().x() % 40).isEqualTo(20);
			assertThat(pe.base().y()).isEqualTo(Math.floor(pe.base().x() / 40) * 20);
			assertThat(pe.topo().y()).isEqualTo(m.eixo().get(1).y() + pe.topo().x() / 2);
			assertThat(pe.topo().x() - pe.base().x()).isZero();
			assertThat(pe.topo().y() - pe.base().y()).isEqualTo(60);
		}
	}

	@Test
	void calculaAnguloEntrePeVerticalECorrimao() {
		var m = GeometriaCorrimao.construir(medidas("Rampa", "1", "38.1"));
		assertThat(m.diametroMm()).isEqualTo(38.1);
		assertThat(m.anguloPeCorrimao()).isCloseTo(63.434949, within(.000001));
		assertThat(m.pes()).hasSize(1);
		assertThat(m.pes().getFirst().base().x()).isEqualTo(100);
		assertThat(m.anguloPeChao()).isEqualTo(90);
		assertThat(m.pes().getFirst().topo().x()).isEqualTo(100);
		assertThat(m.piso()).hasSize(2);
	}

	@Test
	void rejeitaGeometriaIncompativel() {
		for (var medidas : new MedidasCorrimao[] {
				medidas("Rampa", "3", "0"),
				medidas("Escada", "6", "40"),
				medidas("Rampa", "2.5", "40") }) {
			assertThatThrownBy(() -> GeometriaCorrimao.construir(medidas))
					.isInstanceOf(MedidaInvalidaException.class);
		}
	}
}
