package projects.correa.serralheria.exceptions;

public class MedidaInvalidaException extends RuntimeException {

	private final String campo;

	public MedidaInvalidaException(String campo, String mensagem) {
		super(mensagem);
		this.campo = campo;
	}

	public String getCampo() {
		return campo;
	}
}
