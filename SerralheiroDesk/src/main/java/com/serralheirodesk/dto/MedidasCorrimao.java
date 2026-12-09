package com.serralheirodesk.dto;

import java.math.BigDecimal;

public record MedidasCorrimao(
		BigDecimal baseCm,
		BigDecimal desnivelCm,
		BigDecimal prolongamentoInicialCm,
		BigDecimal prolongamentoFinalCm,
		Configuracao configuracao, Integer pavimentos, BigDecimal patamarCm) {

	public MedidasCorrimao(BigDecimal baseCm, BigDecimal desnivelCm, BigDecimal prolongamentoInicialCm,
			BigDecimal prolongamentoFinalCm, Configuracao configuracao) {
		this(baseCm, desnivelCm, prolongamentoInicialCm, prolongamentoFinalCm, configuracao, null, null);
	}

	public MedidasCorrimao(BigDecimal baseCm, BigDecimal desnivelCm,
			BigDecimal prolongamentoInicialCm, BigDecimal prolongamentoFinalCm) {
		this(baseCm, desnivelCm, prolongamentoInicialCm, prolongamentoFinalCm, null);
	}

	public record Configuracao(String tipo, BigDecimal alturaPeCm, BigDecimal diametroMm,
			BigDecimal quantidadePes, BigDecimal degraus, boolean primeiroNoPatamar, boolean ultimoNoPatamar) {

		public Configuracao(String tipo, BigDecimal alturaPeCm, BigDecimal diametroMm,
				BigDecimal quantidadePes, BigDecimal degraus) {
			this(tipo, alturaPeCm, diametroMm, quantidadePes, degraus, false, false);
		}
	}
}
