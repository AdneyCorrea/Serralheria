package com.serralheirodesk.controller;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.serralheirodesk.dto.MedidasCorrimao;
import com.serralheirodesk.dto.ResultadoCorrimao;
import com.serralheirodesk.service.CorrimaoService;

@RestController
@RequestMapping("/api/corrimaos")
public class CorrimaoController {

	private final CorrimaoService service;

	public CorrimaoController(CorrimaoService service) {
		this.service = service;
	}

	@PostMapping("/calcular")
	public ResultadoCorrimao calcular(@RequestBody MedidasCorrimao medidas) {
		return service.calcular(medidas);
	}
}
