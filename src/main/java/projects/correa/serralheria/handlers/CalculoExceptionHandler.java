package projects.correa.serralheria.handlers;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import projects.correa.serralheria.exceptions.MedidaInvalidaException;

@RestControllerAdvice
public class CalculoExceptionHandler {

	@ExceptionHandler(MedidaInvalidaException.class)
	public ProblemDetail tratarMedida(MedidaInvalidaException erro) {
		ProblemDetail resposta = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, erro.getMessage());
		resposta.setTitle("Medida inválida");
		resposta.setProperty("campo", erro.getCampo());
		return resposta;
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	public ProblemDetail tratarLeitura() {
		return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
				"Envie as quatro medidas como números em um objeto JSON.");
	}
}
