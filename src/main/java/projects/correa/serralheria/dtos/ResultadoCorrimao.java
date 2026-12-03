package projects.correa.serralheria.dtos;

import java.math.BigDecimal;
import java.util.List;

public record ResultadoCorrimao(
		BigDecimal hipotenusaCm, BigDecimal comprimentoPorCorrimaoCm,
		List<String> observacoes, ModeloCorrimao modelo) {
}
