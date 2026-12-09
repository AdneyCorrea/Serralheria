package com.serralheirodesk.dto;

import java.math.BigDecimal;
import java.util.List;
import com.serralheirodesk.model.ModeloCorrimao;

public record ResultadoCorrimao(
		BigDecimal hipotenusaCm, BigDecimal comprimentoPorCorrimaoCm,
		List<String> observacoes, ModeloCorrimao modelo) {
}
