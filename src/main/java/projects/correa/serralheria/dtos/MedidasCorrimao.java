package projects.correa.serralheria.dtos;

import java.math.BigDecimal;

public record MedidasCorrimao(
		BigDecimal baseCm,
		BigDecimal desnivelCm,
		BigDecimal prolongamentoInicialCm,
		BigDecimal prolongamentoFinalCm,
		Configuracao configuracao) {

	public MedidasCorrimao(BigDecimal baseCm, BigDecimal desnivelCm,
			BigDecimal prolongamentoInicialCm, BigDecimal prolongamentoFinalCm) {
		this(baseCm, desnivelCm, prolongamentoInicialCm, prolongamentoFinalCm, null);
	}

	public record Configuracao(String tipo, BigDecimal alturaPeCm, BigDecimal diametroMm,
			BigDecimal paredeMm, BigDecimal quantidadePes, BigDecimal degraus,
			String referenciaAngular, BigDecimal anguloGraus) {}
}
