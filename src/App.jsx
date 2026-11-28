function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var exportedAt = payload.exportedAt || new Date().toLocaleString('pt-BR');

    // 1. ABA ALUNOS
    var stSheet = getOrCreateSheet(ss, 'Alunos');
    stSheet.clear();
    var stHeaders = [
      'Código', 'Nome', 'Categoria', 'Idade', 'Nascimento', 'Faixa', 'Graus',
      'Aulas no Grau', 'Mensalidade (R$)', 'Venc. Dia', 'Status Pagamento',
      'Último Método', 'Plano Familiar', 'Status Conta', 'WhatsApp', 'E-mail',
      'Responsável', 'Endereço', 'Termo Aceito', 'Data Termo', 'Atualizado Em'
    ];
    stSheet.appendRow(stHeaders);
    (payload.students || []).forEach(function(s) {
      stSheet.appendRow([
        s.code || '', s.name || '', s.category || '', s.age || '', s.birthDate || '',
        s.beltId || '', s.degrees || 0, s.classesInCurrentDegree || 0,
        s.fee || 0, s.dueDay || '', s.paymentStatus || '', s.lastPaymentMethod || '',
        s.familyRole || 'individual', s.status || 'Ativo', s.phone || '', s.email || '',
        s.guardianName || '', s.address || '', s.termsAccepted ? 'Sim' : 'Não',
        s.termsAcceptedAt || '', exportedAt
      ]);
    });

    // 2. ABA EQUIPE (PROFESSORES E ADMINS)
    var prSheet = getOrCreateSheet(ss, 'Equipe');
    prSheet.clear();
    prSheet.appendRow(['Nome', 'Cargo', 'Login', 'Faixa', 'Graus', 'Turmas/Setor', 'Atualizado Em']);
    (payload.professors || []).forEach(function(p) {
      prSheet.appendRow([
        p.name || '', p.role === 'admin' ? 'Administrador' : 'Professor',
        p.login || '', p.beltId || '', p.degrees || 0, p.classes || '', exportedAt
      ]);
    });

    // 3. ABA HORÁRIOS
    var scSheet = getOrCreateSheet(ss, 'Horarios');
    scSheet.clear();
    scSheet.appendRow(['Horário', 'Turma', 'Tatame', 'Dias', 'Atualizado Em']);
    (payload.schedules || []).forEach(function(sc) {
      scSheet.appendRow([
        sc.time || '', sc.title || '', sc.tatame || '', sc.days || '', exportedAt
      ]);
    });

    // 4. ABA PRÉ-CADASTROS
    var preSheet = getOrCreateSheet(ss, 'PreCadastros');
    preSheet.clear();
    preSheet.appendRow(['Token', 'Nome', 'WhatsApp', 'E-mail', 'Concluído', 'Atualizado Em']);
    (payload.preRegs || []).forEach(function(pr) {
      preSheet.appendRow([
        pr.token || '', pr.name || '', pr.phone || '', pr.email || '',
        pr.used ? 'Sim' : 'Não', exportedAt
      ]);
    });

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', exportedAt: exportedAt }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function getOrCreateSheet(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  return sheet;
}
