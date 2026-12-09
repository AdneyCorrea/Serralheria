export async function calcularCorrimao(body) {
  const resposta = await fetch('api/corrimaos/calcular', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body
  });
  if (!resposta.ok && !resposta.headers.get('content-type')?.includes('json')) {
    throw new Error('A API não respondeu. Abra a aplicação iniciada pelo Spring Boot.');
  }
  const dados = await resposta.json();
  return { resposta, dados };
}
