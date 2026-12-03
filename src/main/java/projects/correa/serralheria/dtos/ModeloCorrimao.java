package projects.correa.serralheria.dtos;

import java.util.List;

public record ModeloCorrimao(
		List<Ponto> piso, List<Ponto> eixo, List<Pe> pes,
		double alturaPeCm, double comprimentoPeCm, double diametroMm, double paredeMm,
		double anguloCorrimaoChao, double anguloPeChao, double anguloPeCorrimao) {

	public record Ponto(double x, double y) {}
	public record Pe(Ponto base, Ponto topo) {}
}
