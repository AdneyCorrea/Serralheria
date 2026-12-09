package com.serralheirodesk.service;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;

import com.serralheirodesk.dto.MedidasCorrimao;
import com.serralheirodesk.dto.ResultadoCorrimao;
import com.serralheirodesk.service.MedidaInvalidaException;

@Service
public class CorrimaoService {

	// ABNT NBR 9050:2020, versão corrigida 2021, item 6.9.3.2.
	private static final BigDecimal PROLONGAMENTO_MINIMO_CM = BigDecimal.valueOf(30);

	public ResultadoCorrimao calcular(MedidasCorrimao medidas) {
		validarMedida("baseCm", medidas.baseCm(), false);
		validarMedida("desnivelCm", medidas.desnivelCm(), false);
		validarMedida("prolongamentoInicialCm", medidas.prolongamentoInicialCm(), true);
		validarMedida("prolongamentoFinalCm", medidas.prolongamentoFinalCm(), true);

		BigDecimal hipotenusa = medidas.baseCm().pow(2)
				.add(medidas.desnivelCm().pow(2)).sqrt(MathContext.DECIMAL128);
		int pavimentos = medidas.pavimentos() == null ? 1 : medidas.pavimentos();
		if (pavimentos < 1 || pavimentos > 12) {
			throw new MedidaInvalidaException("pavimentos", "Informe de 1 a 12 pavimentos acima da base.");
		}
		BigDecimal patamares = BigDecimal.ZERO;
		if (pavimentos > 1) {
			validarMedida("patamarCm", medidas.patamarCm(), false);
			patamares = medidas.patamarCm().multiply(BigDecimal.valueOf(pavimentos - 1));
		}
		BigDecimal comprimento = hipotenusa.multiply(BigDecimal.valueOf(pavimentos)).add(patamares).add(medidas.prolongamentoInicialCm())
				.add(medidas.prolongamentoFinalCm());

		List<String> observacoes = new ArrayList<>();
		conferirProlongamento(medidas.prolongamentoInicialCm(), "inicial", observacoes);
		conferirProlongamento(medidas.prolongamentoFinalCm(), "final", observacoes);
		return new ResultadoCorrimao(hipotenusa.setScale(2, RoundingMode.HALF_UP),
				comprimento.setScale(2, RoundingMode.HALF_UP), List.copyOf(observacoes),
				medidas.configuracao() == null ? null : GeometriaCorrimao.construirPavimentos(medidas, pavimentos));
	}

	private void validarMedida(String campo, BigDecimal valor, boolean aceitaZero) {
		if (valor == null) {
			throw new MedidaInvalidaException(campo, "Informe a medida em centímetros.");
		}
		if (valor.signum() < 0 || (!aceitaZero && valor.signum() == 0)) {
			throw new MedidaInvalidaException(campo, aceitaZero
					? "Informe zero ou uma medida positiva." : "Informe uma medida maior que zero.");
		}
		if (valor.scale() > 2 || (long) valor.precision() - valor.scale() > 6) {
			throw new MedidaInvalidaException(campo, "Use até seis dígitos inteiros e duas casas decimais.");
		}
	}

	private void conferirProlongamento(BigDecimal valor, String extremidade, List<String> observacoes) {
		if (valor.compareTo(PROLONGAMENTO_MINIMO_CM) < 0) {
			observacoes.add("O prolongamento " + extremidade + " está abaixo dos 30 cm de referência.");
		}
	}
}
