const campo = (id, nome, unidade, inteiro = false) => ({ id, nome, unidade, inteiro });
const base = campo('baseCm', 'Base horizontal por lance', 'cm');
const desnivel = campo('desnivelCm', 'Desnível por pavimento', 'cm');
const pisoDegrau = campo('pisoDegrauCm', 'Piso do degrau', 'cm');
const alturaDegrau = campo('alturaDegrauCm', 'Altura de referência do degrau', 'cm');
const prolongamentos = [campo('prolongamentoInicialCm', 'Prolongamento inicial', 'cm'),
  campo('prolongamentoFinalCm', 'Prolongamento final', 'cm')];
const apoios = [campo('alturaPeCm', 'Altura vertical do pé', 'cm'),
  campo('quantidadePes', 'Quantidade de pés por lance', 'un.', true),
  campo('diametroMm', 'Espessura do corrimão', 'mm')];

export { base, desnivel, prolongamentos, pisoDegrau, alturaDegrau, apoios };
