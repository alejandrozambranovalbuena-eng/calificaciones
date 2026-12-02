/* ═══════════════════════════════════════════════════════════════════════════
   paquete_matricula.js · v1.3.0 · I.E.T. Liceo Moderno Suesca
   Paquete de matrícula para imprimir en coordinación (una familia = 3 hojas carta, a color):
     1) Ficha de matrícula (libro institucional)
     2) Acta de compromiso y aceptación de condiciones
     3) Pagaré en blanco + carta de instrucciones (FORMATO ESTÁNDAR: sin año, sin fecha, sin N° de matrícula;
        se firma una vez y sirve para las renovaciones siguientes mientras los deudores sean los mismos)
   v1.1.0: diseño más claro (recuadros de ayuda, secciones numeradas, Sí/No visibles) y pagaré estándar.
   v1.2.0: el acta imprime los textos que ESA familia aceptó (m.textosAceptados, matricula.html v2.5.0+),
           con «Lo más importante» en viñetas y la versión de los textos en el pie. Sin textosAceptados: igual que antes.
   v1.3.0: BILINGÜISMO. Etiquetas en español con su traducción al inglés al lado (más pequeña, gris), títulos de las
           hojas en los dos idiomas y el grado en inglés («SEXTO · Sixth Grade»). Los textos legales (acta, pagaré,
           carta de instrucciones) siguen en español: es el idioma oficial de los documentos. Las fechas siguen
           día/mes/año. inst.bilingue === false → como antes, solo español.
   Quienes contratan y firman (en físico) son LOS PADRES (o el representante legal con custodia),
   nunca un "acudiente". El estudiante firma solo el acta.
   Uso (index.html):
     <script src="paquete_matricula.js?v=1.3.0"></script>
     PaqueteMatricula.imprimir([matricula1, ...], inst, { alTerminar: () => {...} });
   Lee los registros de la colección `matriculas` tal como los guarda matricula.html (v2.1.0 y v2.2.0+).
   Sin dependencias. No escribe nada en Firebase.
═══════════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';
  var VERSION = '1.3.0';
  var BIL = true;   // bilingüismo: se pone por cada documento (inst.bilingue !== false)

  // ─── Textos de lo que acepta la familia (fuente única del acta impresa) ───
  var DOCS = [
    { key: 'manual', titulo: 'Manual de Convivencia', ref: '', color: '#1a237e',
      resumen: 'Cumplir las normas de convivencia de la institución: asistencia puntual, porte correcto del uniforme, respeto a compañeros, docentes y personal, y cuidado de las instalaciones. Aceptar las medidas formativas que el Manual establece ante su incumplimiento.' },
    { key: 'datos', titulo: 'Tratamiento de Datos Personales', ref: 'Ley 1581 de 2012', color: '#16a34a',
      resumen: 'Autorizar a la institución a usar los datos del estudiante y su familia para fines académicos, administrativos, de comunicación y de atención de emergencias. Pueden consultarlos, corregirlos o revocar la autorización.' },
    { key: 'pei', titulo: 'Proyecto Educativo Institucional (PEI)', ref: '', color: '#9333ea',
      resumen: 'Conocer y aceptar la misión, la visión, el modelo pedagógico por competencias y el perfil de estudiante de la institución técnica.' },
    { key: 'pagare', titulo: 'Compromiso Económico y Pagaré', ref: 'Art. 622 Código de Comercio', color: '#c0392b',
      resumen: 'Pagar oportunamente matrícula, pensiones y costos autorizados. En caso de incumplimiento, autorizar a la institución a diligenciar el pagaré en blanco que se firma con esta acta, según su carta de instrucciones.' },
    { key: 'corresp', titulo: 'Corresponsabilidad Familiar', ref: 'Ley 1098 de 2006', color: '#ff5a00',
      resumen: 'Acompañar el proceso educativo: asistir a reuniones y citaciones, garantizar la asistencia diaria y puntual, revisar tareas, justificar inasistencias y mantener actualizados los datos de contacto.' }
  ];
  var IMAGEN = { key: 'imagen', titulo: 'Uso de imagen del estudiante', ref: 'Ley 1581 de 2012 · Ley 1098 de 2006', color: '#0369a1',
    si: 'AUTORIZAN que la institución tome y publique fotografías y videos del estudiante en actividades institucionales, en sus medios oficiales (página web, redes sociales, publicaciones impresas), sin fines comerciales. Pueden revocarlo por escrito en cualquier momento.',
    no: 'NO AUTORIZAN la publicación de fotografías ni videos del estudiante en medios de la institución. La institución tomará las medidas para no publicar su imagen.' };
  var EXTRAS = [
    { key: 'estudiante', titulo: 'Compromiso del Estudiante', ref: '', color: '#0e7490',
      resumen: 'El estudiante conoce el Manual de Convivencia, lo revisó junto con sus padres y se compromete a cumplirlo durante todo el año lectivo.' },
    { key: 'veracidad', titulo: 'Veracidad de la información', ref: '', color: '#475569',
      resumen: 'Toda la información suministrada en la prematrícula y en la matrícula es verídica. Cualquier cambio será informado oportunamente a la institución.' }
  ];

  // ─── Utilidades ───
  // ─── Bilingüismo ───
  // Nombre del grado en inglés (bilingüismo). Solo para MOSTRAR: por dentro el grado sigue en español.
  // Acepta «SEXTO», «Sexto», «SEXTO 601», «601», «6°», «PRE-JARDÍN», «TRANSICIÓN 001»…
  function gradoIngles(n) {
    var k = String(n == null ? '' : n).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/GRADO/g, ' ').replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!k) return '';
    var w = k.replace(/\s+/g, '');
    var T = [[/^(PREJARDIN|PREKINDER|PREKINDER)/, 'Pre-Kinder'], [/^(JARDIN|KINDER)/, 'Kinder'], [/^TRANSICION/, 'Transition'],
      [/^PRIMERO/, 'First Grade'], [/^SEGUNDO/, 'Second Grade'], [/^TERCERO/, 'Third Grade'], [/^CUARTO/, 'Fourth Grade'], [/^QUINTO/, 'Fifth Grade'],
      [/^SEXTO/, 'Sixth Grade'], [/^SEPTIMO/, 'Seventh Grade'], [/^OCTAVO/, 'Eighth Grade'], [/^NOVENO/, 'Ninth Grade'],
      [/^DECIMO/, 'Tenth Grade'], [/^(ONCE|UNDECIMO)/, 'Eleventh Grade']];
    for (var i = 0; i < T.length; i++) if (T[i][0].test(w)) return T[i][1];
    var d = k.match(/^(\d+)/);
    if (d) {
      var s = d[1], g = s.length === 3 ? parseInt(s[0], 10) : (s.length === 4 ? parseInt(s.slice(0, 2), 10) : parseInt(s, 10));
      var O = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh'];
      if (g >= 1 && g <= 11) return O[g] + ' Grade';
    }
    return '';
  }

  // «Apellidos» + « · Last names» (pequeño y gris). Solo si el bilingüismo está activo.
  function en(t) { return BIL && t ? ' <span class="en">' + esc(t) + '</span>' : ''; }
  function gradoHtml(g) { var e = BIL ? gradoIngles(g) : ''; return '<span class="grado">' + esc(g || '') + '</span>' + (e ? ' <span class="grado-en">' + esc(e) + '</span>' : ''); }
  function gradoTxt(g) { var e = BIL ? gradoIngles(g) : ''; return (g || '') + (e && g ? ' · ' + e : ''); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function limpiar(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function parseFecha(s) {
    if (!s) return null; s = String(s).trim();
    var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12);
    m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/); if (m) return new Date(+m[3], +m[2] - 1, +m[1], 12);
    return null;
  }
  function fCorta(s) { var d = parseFecha(s); return d ? pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear() : (s || ''); }
  function fLarga(d) { return d ? d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; }
  function fHora(ms) {
    var d = new Date(Number(ms)); if (!ms || isNaN(d)) return ['', ''];
    return [pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear(), d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true })];
  }
  function edad(fn) {
    var d = parseFecha(fn); if (!d) return ''; var h = new Date(); var e = h.getFullYear() - d.getFullYear();
    if (h.getMonth() < d.getMonth() || (h.getMonth() === d.getMonth() && h.getDate() < d.getDate())) e--;
    return (e >= 0 && e < 100) ? e + ' años' : '';
  }
  function nombreEst(m) { return limpiar(m.studentName || [m.firstName, m.secondName, m.firstLastName, m.secondLastName].filter(Boolean).join(' ')).toUpperCase(); }
  function docEst(m) { return String(m.doc || m.documento || '').trim(); }
  function anio(m) { return String(m.anioLectivo || m.year || ''); }
  function corta(v, max) { v = limpiar(v); return v.length > max ? v.slice(0, max - 1) + '…' : v; }

  // Textos que ESA familia aceptó en el portal (matricula.html v2.5.0+ guarda m.textosAceptados).
  // Mismos límites que el editor de index; si una parte no cumple, se usa el texto propio del paquete para esa parte.
  function textosDe(m) {
    var T = (m && m.textosAceptados && typeof m.textosAceptados === 'object') ? m.textosAceptados : null;
    var docs = DOCS.map(function (d) {
      var t = T && T[d.key];
      var pts = (t && Array.isArray(t.puntos)) ? t.puntos.map(function (p) { return corta(p, 200); }).filter(function (p) { return p.length >= 3; }).slice(0, 5) : [];
      if (!t || !pts.length || limpiar(t.titulo).length < 3) return { key: d.key, titulo: d.titulo, ref: d.ref, color: d.color, resumen: d.resumen, puntos: null };
      return { key: d.key, titulo: corta(t.titulo, 90), ref: corta(t.ley, 120), color: d.color, resumen: '', puntos: pts };
    });
    var ti = T && T.imagen;
    var imagen = (ti && limpiar(ti.texto).length >= 10) ? { texto: corta(ti.texto, 400), si: corta(ti.si, 120), no: corta(ti.no, 120) } : null;
    var extras = EXTRAS.map(function (d) {
      var t = T && T[d.key], x = (t && limpiar(t.texto).length >= 10) ? corta(t.texto, 250) : '';
      return { key: d.key, titulo: d.titulo, ref: d.ref, color: d.color, resumen: x || d.resumen };
    });
    var v = m && m.documentosVersion, vtxt = '';
    if (v === 'base') vtxt = 'versión original';
    else if (v && !isNaN(Number(v))) { var fh = fHora(Number(v)); vtxt = 'versión del ' + fh[0] + ' ' + fh[1]; }
    return { docs: docs, imagen: imagen, extras: extras, version: vtxt };
  }

  // Contratantes (los que firman el contrato): v2.2.0 trae `contratantes`; v2.1.0 trae signedBy/signed2By
  function contratantes(m) {
    if (Array.isArray(m.contratantes) && m.contratantes.length) return m.contratantes.map(function (c) { return { rol: c.rol || '', nombre: limpiar(c.nombre).toUpperCase(), doc: c.doc || '', celular: c.celular || '', parentesco: c.parentesco || '' }; });
    var c = [];
    if (m.signedBy) c.push({ rol: m.signedRelation || '', nombre: limpiar(m.signedBy).toUpperCase(), doc: m.signedDoc || '', celular: m.signedPhone || '' });
    if (m.signed2By) c.push({ rol: m.signed2Relation || '', nombre: limpiar(m.signed2By).toUpperCase(), doc: m.signed2Doc || '', celular: m.signed2Phone || '' });
    return c;
  }
  function rolTxt(c) { return c.rol === 'Representante legal' ? 'Representante legal' + (c.parentesco ? ' (' + c.parentesco.toLowerCase() + ')' : '') : (c.rol || 'Padre/Madre'); }
  function tipoTxt(m) { var ant = !!m.isReturning || m.tipoTramite === 'renovacion'; return (m.tipoTramite === 'renovacion' || (!m.tipoTramite && ant)) ? 'Antiguo (renovación)' : 'Nuevo'; }

  function instDe(inst) {
    inst = inst || {};
    return {
      nombre: inst.nombre || 'INSTITUCIÓN EDUCATIVA TÉCNICA LICEO MODERNO SUESCA',
      corto: inst.corto || 'LICEO MODERNO SUESCA',
      ciudad: inst.ciudad || 'Suesca, Cundinamarca',
      nit: inst.nit || '', dane: inst.dane || '',
      rector: inst.rector || '', cargoRector: inst.cargoRector || 'RECTOR(A)',
      logo: inst.logo || ''
    };
  }

  // ─── Piezas comunes ───
  function iniciales(I) { return (I.corto || 'LM').split(/\s+/).filter(function (w) { return w.length > 2; }).slice(0, 3).map(function (w) { return w[0]; }).join(''); }
  function encabezado(I, titulo, sub, derecha, tituloEn) {
    var dcha;
    if (derecha === 'foto') dcha = '<div class="lm-foto"><div class="ico">👤</div>FOTO<br>3 × 4 cm</div>';
    else dcha = '<div class="lm-numbox"><div class="l">' + esc(derecha.l) + (BIL && derecha.e ? '<br><span class="en">' + esc(derecha.e) + '</span>' : '') + '</div>' + (derecha.v ? '<div class="v">' + esc(derecha.v) + '</div>' : '<div class="v vacio"></div>') + '</div>';
    return '<div class="lm-head' + (derecha === 'foto' ? '' : ' sin-foto') + '">' +
      '<div class="lm-logo">' + (I.logo ? '<img src="' + esc(I.logo) + '" alt="Logo">' : '<span class="mono">' + esc(iniciales(I)) + '</span>') + '</div>' +
      '<div class="lm-centro"><div class="lm-inst">INSTITUCIÓN EDUCATIVA TÉCNICA</div><div class="lm-nombre">' + esc(I.corto) + '</div>' +
      '<div class="lm-sub">' + esc(I.ciudad) + ' · Colombia' + (I.nit ? ' · NIT ' + esc(I.nit) : '') + (I.dane ? ' · DANE ' + esc(I.dane) : '') + '</div>' +
      '<div class="lm-titulo">' + esc(titulo) + '</div>' + (BIL && tituloEn ? '<div class="lm-titulo-en">' + esc(tituloEn) + '</div>' : '') + (sub ? '<div class="lm-anio">' + esc(sub) + '</div>' : '') + '</div>' +
      dcha + '</div><div class="lm-franja"><span></span><span></span><span></span></div>';
  }
  // Recuadro de ayuda en lenguaje sencillo (no hace parte del texto legal)
  function guia(icono, html) { return '<div class="lm-guia"><span class="ico">' + icono + '</span><div>' + html + '</div></div>'; }
  // Título de sección con número y una ayuda corta a la derecha
  function sec(n, titulo, ayuda, e) {
    return '<div class="lm-sec"><span class="n">' + n + '</span><span class="t">' + esc(titulo) + en(e) + '</span>' + (ayuda ? '<span class="a">' + esc(ayuda) + '</span>' : '') + '</div>';
  }
  function firma(nombre, doc, rol, huella) {
    return '<div class="lm-firma"><div class="lm-firma-zona"><div class="lm-firma-linea"></div>' + (huella ? '<div class="lm-huella">HUELLA<br><small>índice der.</small></div>' : '') + '</div>' +
      '<div class="n">' + esc(nombre || '') + '</div><div class="d">' + esc(doc || '') + '</div><div class="r">' + esc(rol) + '</div></div>';
  }
  function celda(cls, l, v, e) { return '<div class="lm-c ' + cls + '"><div class="l">' + esc(l) + en(e) + '</div><div class="v">' + esc(v || '') + '</div></div>'; }
  function espacio(cls) { return '<span class="lm-blank ' + (cls || '') + '"></span>'; }
  function rector(I) { return I.rector ? I.rector.toUpperCase() : I.cargoRector; }

  // ─── HOJA 1: FICHA DE MATRÍCULA ───
  function ficha(m, inst) {
    var I = instDe(inst), A = anio(m), num = m.matriculaNumber || '—', C = contratantes(m);
    var ant = !!m.isReturning || m.tipoTramite === 'renovacion';
    var periodo = m.periodoMatricula === 'extraordinaria' ? 'Extraordinaria' : (m.periodoMatricula === 'ordinaria' ? 'Ordinaria' : '');
    var apellidos = limpiar((m.firstLastName || '') + ' ' + (m.secondLastName || '')).toUpperCase();
    var nombres = limpiar((m.firstName || '') + ' ' + (m.secondName || '')).toUpperCase();
    var firmaPara = function (rol) { return C.some(function (c) { return c.rol === rol; }) ? '<span class="pill si">✓ Sí</span>' : '<span class="pill gris">No</span>'; };
    var rep = C.filter(function (c) { return c.rol === 'Representante legal'; })[0];
    var docPadre = m.fatherDoc || (C.filter(function (c) { return c.rol === 'Padre'; })[0] || {}).doc || '';
    var docMadre = m.motherDoc || (C.filter(function (c) { return c.rol === 'Madre'; })[0] || {}).doc || '';
    var tel = (C[0] && C[0].celular) || m.motherPhone || m.fatherPhone || '';

    var firmas = C.map(function (c) { return firma(c.nombre, c.doc ? 'C.C. ' + c.doc : '', rolTxt(c) + ' · Contratante', false); });
    if (firmas.length < 2) firmas.push(firma('SECRETARÍA ACADÉMICA', ' ', 'Registro en libro', false));
    firmas.push(firma(rector(I), ' ', I.cargoRector + ' · Firma y sello', false));

    var TX = textosDe(m);
    var docs = TX.docs.concat(TX.extras).map(function (d) { return '<div><span class="lm-ok">✓</span><span>' + esc(d.titulo) + (d.ref ? ' <small>' + esc(d.ref) + '</small>' : '') + '</span></div>'; });
    docs.push('<div>' + (m.autorizaImagen === false ? '<span class="lm-ok no">✕</span><span>Uso de imagen: <b class="rojo">NO autoriza</b></span>'
      : (m.autorizaImagen === true ? '<span class="lm-ok">✓</span><span>Uso de imagen: <b>Sí autoriza</b></span>'
      : '<span class="lm-ok gris">?</span><span>Uso de imagen: ☐ Sí autoriza &nbsp; ☐ No autoriza</span>')) + '</div>');

    return '<div class="pm-hoja">' +
      encabezado(I, 'FICHA DE MATRÍCULA', 'AÑO LECTIVO ' + A + (BIL ? ' · SCHOOL YEAR ' + A : ''), 'foto', 'Enrollment Form') +
      '<div class="lm-barra">' +
        '<div><span class="l">N° de matrícula' + en('Enrollment No.') + '</span><span class="v num">' + esc(num) + '</span></div>' +
        '<div><span class="l">Grado' + en('Grade') + '</span><span class="v">' + gradoHtml(m.grade) + '</span></div>' +
        '<div><span class="l">Tipo de estudiante' + en('Student type') + '</span><span class="v">' + esc(tipoTxt(m)) + '</span></div>' +
        '<div><span class="l">Fecha de matrícula' + en('Enrollment date') + '</span><span class="v num">' + esc(fCorta(m.signedDate || '')) + '</span></div>' +
        '<div><span class="l">Año lectivo' + en('School year') + '</span><span class="v num">' + esc(A) + '</span></div>' +
        '<div><span class="l">Periodo de matrícula' + en('Period') + '</span><span class="v">' + esc(periodo) + '</span></div>' +
        '<div><span class="l">Jornada' + en('Shift') + '</span><span class="v">' + esc(m.shift || '') + '</span></div>' +
        '<div><span class="l">Folio <i>(lo llena la secretaría)</i></span><span class="v"></span></div>' +
      '</div>' +
      guia('👀', '<b>Antes de firmar, revisen los datos.</b> Si algo está mal o falta, escríbanlo en <b>Observaciones</b> (sección 4) y la secretaría lo corrige.') +
      sec(1, 'Datos del estudiante', 'Como aparecen en el documento de identidad', 'Student information') + '<div class="lm-grid">' +
        celda('s3', 'Apellidos', apellidos || nombreEst(m), 'Last names') + celda('s3 fin', 'Nombres', nombres, 'First names') +
        celda('s2', 'Tipo de documento', m.docType, 'ID type') + celda('s2', 'Número de documento', docEst(m), 'ID number') + celda('s2 fin', 'Lugar de expedición', m.docExpedition, 'Place of issue') +
        celda('s2', 'Fecha de nacimiento', fCorta(m.birthDate || ''), 'Date of birth') + celda('s1', 'Edad', edad(m.birthDate), 'Age') + celda('s1', 'Género', m.gender, 'Gender') + celda('s2 fin', 'Lugar de nacimiento', m.birthPlace, 'Place of birth') +
        celda('s1', 'RH', m.bloodType, 'Blood type') + celda('s2', 'EPS / Seguro', m.insurance, 'Health insurance') + celda('s1', 'Estrato', m.stratum, 'Stratum') + celda('s2 fin', 'SISBÉN', m.sisben) +
        celda('s4', 'Dirección · Barrio / Vereda', [m.address, m.neighborhood].filter(Boolean).join(' · '), 'Address') + celda('s2 fin', 'Teléfono de contacto', tel, 'Contact phone') +
        celda('s2', 'Grado anterior', gradoTxt(m.previousGrade), 'Previous grade') + celda('s4 fin', 'Institución de procedencia', m.previousSchool || (ant ? 'I.E.T. Liceo Moderno Suesca' : ''), 'Previous school') +
      '</div>' +
      sec(2, 'Datos de los padres', 'Quienes firman el contrato de matrícula', "Parents' information") +
      '<table class="lm-tabla"><thead><tr><th style="width:22mm">Parentesco' + en('Relationship') + '</th><th>Nombre completo' + en('Full name') + '</th><th style="width:24mm">Cédula' + en('ID No.') + '</th><th style="width:23mm">Celular' + en('Mobile') + '</th><th style="width:42mm">Correo electrónico' + en('Email') + '</th><th style="width:19mm;text-align:center">¿Firma el contrato?' + en('Signs?') + '</th></tr></thead><tbody>' +
        '<tr><td class="rol">Padre' + en('Father') + '</td><td class="nom">' + esc(limpiar(m.fatherName).toUpperCase()) + '</td><td class="mono">' + esc(docPadre) + '</td><td class="mono">' + esc(m.fatherPhone || '') + '</td><td class="mail">' + esc(m.fatherEmail || '') + '</td><td class="c">' + firmaPara('Padre') + '</td></tr>' +
        '<tr><td class="rol">Madre' + en('Mother') + '</td><td class="nom">' + esc(limpiar(m.motherName).toUpperCase()) + '</td><td class="mono">' + esc(docMadre) + '</td><td class="mono">' + esc(m.motherPhone || '') + '</td><td class="mail">' + esc(m.motherEmail || '') + '</td><td class="c">' + firmaPara('Madre') + '</td></tr>' +
        (rep ? '<tr><td class="rol">Repr. legal' + en('Legal rep.') + '</td><td class="nom">' + esc(rep.nombre) + (rep.parentesco ? ' <small>(' + esc(rep.parentesco) + ')</small>' : '') + '</td><td class="mono">' + esc(rep.doc) + '</td><td class="mono">' + esc(rep.celular) + '</td><td class="mail"><i>Tiene la custodia</i></td><td class="c"><span class="pill si">✓ Sí</span></td></tr>' : '') +
      '</tbody></table>' +
      sec(3, 'Documentos aceptados', 'Aceptados en el portal y en el acta de compromiso', 'Accepted documents') + '<div class="lm-docs">' + docs.join('') + '</div>' +
      sec(4, 'Observaciones', 'Correcciones o datos que faltan', 'Notes') + '<div class="lm-obs"><div class="linea"></div><div class="linea"></div><div class="linea"></div></div>' +
      sec(5, 'Firmas', '', 'Signatures') + '<div class="lm-firmas" style="grid-template-columns:repeat(' + firmas.length + ',1fr)">' + firmas.join('') + '</div>' +
      '<div class="lm-pie">' + esc(I.corto) + ' · Libro de Matrícula · Año Lectivo ' + esc(A) + ' · N° <b>' + esc(num) + '</b></div>' +
    '</div>';
  }

  // ─── HOJA 2: ACTA DE COMPROMISO ───
  function acta(m, inst) {
    var I = instDe(inst), A = anio(m), num = m.matriculaNumber || '—', C = contratantes(m), dos = C.length > 1;
    var nombre = nombreEst(m), acept = m.aceptaciones || {};
    var f = parseFecha(m.signedDate || '') || new Date(Number(m.createdAt) || Date.now());
    var ciudad = esc(I.ciudad);
    var quien = C.map(function (c) { return '<b>' + esc(c.nombre) + '</b> (' + esc(rolTxt(c).toLowerCase()) + ', C.C. ' + esc(c.doc) + ')'; }).join(' y ');
    var intro = 'En ' + ciudad + ', el ' + esc(fLarga(f)) + ', ' + (dos ? 'nosotros, ' : 'yo, ') + quien + ', ' +
      (dos ? 'como contratantes' : 'como contratante') + ' del servicio educativo del (de la) estudiante <b>' + esc(nombre) + '</b>, ' +
      (dos ? 'declaramos que leímos, entendimos y aceptamos' : 'declaro que leí, entendí y acepté') +
      ' los siguientes compromisos para el año lectivo <b>' + esc(A) + '</b>, que también ' + (dos ? 'aceptamos' : 'acepté') + ' en el portal de matrícula de la institución:';

    var imgOk = m.autorizaImagen;
    var TX = textosDe(m);
    // Si la familia aceptó textos largos, el acta se compacta para seguir cabiendo en una hoja carta
    var peso = TX.docs.reduce(function (a, d) { return a + (d.puntos ? d.puntos.join(' ').length + 40 * d.puntos.length : d.resumen.length) + d.titulo.length * 3; }, 0) +
      (TX.imagen ? TX.imagen.texto.length : 0) + TX.extras.reduce(function (a, d) { return a + d.resumen.length; }, 0);
    var compacta = peso > 3600;
    var cuerpoDoc = function (d) { return d.puntos ? '<ul class="pts">' + d.puntos.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : esc(d.resumen); };
    var filas = TX.docs.map(function (d) { return [d, cuerpoDoc(d), '<span class="pill si">✓ Acepta</span>']; });
    var imgTxt;
    if (TX.imagen) imgTxt = esc(TX.imagen.texto) + '<div class="dec">' + (imgOk === false ? '<b class="rojo">NO AUTORIZAN:</b> ' + esc(TX.imagen.no) : (imgOk === true ? '<b>SÍ AUTORIZAN:</b> ' + esc(TX.imagen.si) : 'Decisión no registrada en el portal. Marcar en la oficina antes de firmar.')) + '</div>';
    else imgTxt = esc(imgOk === false ? IMAGEN.no : (imgOk === true ? IMAGEN.si : 'Decisión no registrada en el portal. Marcar en la oficina antes de firmar.'));
    filas.push([IMAGEN, imgTxt,
      imgOk === false ? '<span class="pill no">✕ No autoriza</span>' : (imgOk === true ? '<span class="pill si">✓ Autoriza</span>' : '<span class="pill gris">☐ Sí&nbsp; ☐ No</span>')]);
    TX.extras.forEach(function (d) { filas.push([d, esc(d.resumen), '<span class="pill si">✓ Acepta</span>']); });
    var tabla = filas.map(function (r, i) {
      var d = r[0];
      return '<tr><td class="num"><span style="background:' + d.color + '">' + (i + 1) + '</span></td><td class="doc">' + esc(d.titulo) + (d.ref ? '<small>' + esc(d.ref) + '</small>' : '') + '</td><td class="txt">' + r[1] + '</td><td class="ok">' + r[2] + '</td></tr>';
    }).join('');

    var nota = '';
    if (C.length === 1 && C[0].rol !== 'Representante legal') nota = ' Firma únicamente ' + (C[0].rol === 'Madre' ? 'la madre' : 'el padre') + (m.motivoUnFirmante ? ' (motivo declarado: ' + esc(m.motivoUnFirmante.toLowerCase()) + ')' : '') + '.';
    if (C.some(function (c) { return c.rol === 'Representante legal'; })) nota = ' Firma el representante legal, quien presenta el documento que le otorga la custodia: ' + espacio('w45') + ' N° ' + espacio('w25') + '.';

    var fh = fHora(m.signedAt || m.createdAt);
    var bl1 = C.map(function (c) { return firma(c.nombre, c.doc ? 'C.C. ' + c.doc : '', rolTxt(c) + ' · Contratante', true); });
    var bl2 = [firma(nombre, (m.docType || 'Doc.') + ' ' + docEst(m), 'Estudiante', false), firma(rector(I), ' ', I.cargoRector + ' · Firma y sello', false)];

    return '<div class="pm-hoja' + (compacta ? ' acta-compacta' : '') + '">' +
      encabezado(I, 'ACTA DE COMPROMISO', 'MATRÍCULA · AÑO LECTIVO ' + A, { l: 'N° MATRÍCULA', e: 'Enrollment No.', v: num }, 'Commitment Agreement') +
      '<div class="ac-datos">' +
        '<div class="g2"><span class="l">Estudiante' + en('Student') + '</span><span class="v">' + esc(nombre) + '</span></div>' +
        '<div><span class="l">Documento' + en('ID') + '</span><span class="v num">' + esc((m.docType || '') + ' ' + docEst(m)) + '</span></div>' +
        '<div><span class="l">Grado' + en('Grade') + '</span><span class="v">' + gradoHtml(m.grade) + '</span></div>' +
        '<div><span class="l">Año lectivo' + en('School year') + '</span><span class="v num">' + esc(A) + '</span></div>' +
      '</div>' +
      guia('📝', '<b>¿Qué es esta hoja?</b> Es el resumen de lo que ' + (dos ? 'ustedes aceptaron' : 'usted aceptó') + ' en el portal de matrícula. Léanla con calma; si están de acuerdo, firman al final: ' + (dos ? 'los padres' : 'el contratante') + ' con huella, el (la) estudiante y la rectoría.') +
      '<div class="acta-cuerpo">' + intro + '</div>' +
      '<table class="acta-tabla"><thead><tr><th style="width:8mm"></th><th style="width:38mm">Compromiso' + en('Commitment') + '</th><th>Lo que se acepta y se compromete a cumplir</th><th style="width:24mm;text-align:center">Decisión' + en('Decision') + '</th></tr></thead><tbody>' + tabla + '</tbody></table>' +
      '<div class="acta-declara"><b>Declaración:</b> con la firma de esta acta, ' + (dos ? 'los padres' : 'el (la) contratante') + ' y el (la) estudiante confirman en físico lo aceptado en el portal y se comprometen a cumplir el Manual de Convivencia, el PEI y los compromisos académicos, económicos y de corresponsabilidad aquí descritos durante el año lectivo ' + esc(A) + '. La matrícula queda en firme con la firma de la rectoría.' + nota + '</div>' +
      '<div class="lm-firmas' + (bl1.length === 1 ? ' uno' : '') + '" style="grid-template-columns:repeat(' + bl1.length + ',1fr)">' + bl1.join('') + '</div>' +
      '<div class="lm-firmas fila2" style="grid-template-columns:1fr 1fr">' + bl2.join('') + '</div>' +
      '<div class="lm-pie">Aceptación digital en el portal: ' + esc(fh[0] ? fh.join(' · ') : 'sin registro') + (TX.version ? ' · Textos: ' + esc(TX.version) : '') + ' · Matrícula N° <b>' + esc(num) + '</b></div>' +
    '</div>';
  }

  // ─── HOJA 3: PAGARÉ + CARTA DE INSTRUCCIONES ───
  // Formato ESTÁNDAR: no lleva año, ni fecha, ni número de matrícula. Se firma una vez y sirve para
  // las renovaciones siguientes mientras el estudiante siga vinculado y los deudores sean los mismos.
  function pagare(m, inst) {
    var I = instDe(inst), C = contratantes(m), dos = C.length > 1;
    var deudores = C.map(function (c) { return '<b>' + esc(c.nombre) + '</b>, mayor de edad, identificado(a) con cédula de ciudadanía N° <b>' + esc(c.doc) + '</b>'; }).join(' y ');
    var nosotros = dos ? 'Nosotros, ' : 'Yo, ';
    var obl = dos ? 'nos obligamos a pagar solidaria e incondicionalmente' : 'me obligo a pagar incondicionalmente';
    var bloque = function (rolTitulo) {
      return '<div class="lm-firmas pg-firmas' + (C.length === 1 ? ' uno' : '') + '" style="grid-template-columns:repeat(' + Math.max(C.length, 1) + ',1fr)">' +
        C.map(function (c) { return firma(c.nombre, c.doc ? 'C.C. ' + c.doc : '', rolTitulo + ' · ' + rolTxt(c), true); }).join('') + '</div>';
    };
    var fechaBlanco = 'el día ' + espacio('w8') + ' del mes de ' + espacio('w25') + ' del año ' + espacio('w12');
    return '<div class="pm-hoja">' +
      encabezado(I, 'PAGARÉ EN BLANCO Y CARTA DE INSTRUCCIONES', 'GARANTÍA DE PAGO · FORMATO ESTÁNDAR', { l: 'PAGARÉ N°', e: 'Note No.', v: '' }, 'Promissory Note and Letter of Instructions') +
      guia('💡', '<b>Nota para la familia</b> <i>(no hace parte del pagaré)</i>: esta hoja es una <b>garantía de pago</b>. Se firma en blanco y <b>solo se llena si quedan valores sin pagar</b> de matrícula o pensiones, siguiendo las reglas de la carta de instrucciones de abajo. ' +
        '<b>Se firma una sola vez:</b> sirve para los años siguientes mientras el (la) estudiante siga en la institución y los firmantes sean los mismos.') +
      '<div class="pg-cuerpo">' +
        '<div class="pg-titulo"><span class="t">PAGARÉ</span><span class="valor">Valor: $ ' + espacio('w40') + '</span></div>' +
        '<p>' + nosotros + deudores + ', ' + obl + ' a la orden de la <b>' + esc(I.nombre) + '</b>' + (I.nit ? ', NIT ' + esc(I.nit) : '') + ', o de quien represente sus derechos, en ' + esc(I.ciudad) +
        ', la suma de ' + espacio('w90') + ' pesos m/cte. <span style="white-space:nowrap">($ ' + espacio('w30') + ')</span>, ' + fechaBlanco + '.</p>' +
        '<p>En caso de mora ' + (dos ? 'pagaremos' : 'pagaré') + ' intereses moratorios a la tasa máxima legal permitida, certificada por la Superintendencia Financiera de Colombia, sobre el saldo insoluto. Los gastos de cobranza judicial y extrajudicial serán de ' + (dos ? 'nuestro' : 'mi') + ' cargo. ' + (dos ? 'Renunciamos' : 'Renuncio') + ' a la presentación para el pago, al aviso de rechazo y al protesto.</p>' +
        '<p>Para constancia se firma en ' + esc(I.ciudad.split(',')[0]) + ', ' + fechaBlanco + '.</p>' +
      '</div>' +
      bloque('Deudor(a)') +
      '<div class="pg-corte"><span>✂</span></div>' +
      '<div class="pg-cuerpo">' +
        '<div class="pg-titulo"><span class="t">CARTA DE INSTRUCCIONES</span><span class="ref">Artículo 622 del Código de Comercio</span></div>' +
        '<p>' + nosotros + deudores + ', ' + (dos ? 'autorizamos' : 'autorizo') + ' expresa e irrevocablemente a la <b>' + esc(I.nombre) + '</b>, o a quien represente sus derechos, para llenar los espacios en blanco del pagaré que ' + (dos ? 'firmamos' : 'firmo') + ' junto con esta carta, sin necesidad de aviso previo, de acuerdo con las siguientes instrucciones:</p>' +
        '<ol>' +
          '<li><b>Valor:</b> el total de las sumas que se adeuden por matrícula, pensiones y demás costos educativos autorizados del (de la) estudiante <b>' + esc(nombreEst(m)) + '</b>, ' + esc(m.docType || 'Doc.') + ' <b>' + esc(docEst(m)) + '</b>, del año lectivo en curso y de sus renovaciones de matrícula en años sucesivos, mientras permanezca vinculado(a) a la institución, causadas y no pagadas a la fecha en que se llene el pagaré.</li>' +
          '<li><b>Fechas:</b> la fecha de suscripción será la del día en que se llene el pagaré, y la de vencimiento, treinta (30) días calendario después.</li>' +
          '<li><b>Intereses moratorios:</b> a la tasa máxima legal permitida, desde la fecha de vencimiento.</li>' +
          '<li><b>Lugar de pago:</b> ' + esc(I.ciudad) + '.</li>' +
          '<li><b>Cuándo puede llenarse:</b> cuando exista incumplimiento en el pago de cualquiera de las obligaciones económicas descritas.</li>' +
          '<li><b>Número:</b> la institución podrá asignarle al pagaré un número de control al momento de llenarlo.</li>' +
          '<li>' + (dos ? 'Declaramos que recibimos' : 'Declaro que recibí') + ' copia de esta carta de instrucciones.</li>' +
        '</ol>' +
      '</div>' +
      bloque('Otorgante') +
      '<div class="lm-pie">Formato estándar sin año · Se firma con tinta y huella del índice derecho · No lo firma el estudiante</div>' +
    '</div>';
  }

  var CSS = [
    /* Hoja */
    '.pm-hoja { width: 196mm; background: #fff; color: #1e293b; font-family: "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif; font-size: 9pt; line-height: 1.35; box-shadow: 0 4px 24px rgba(15,23,42,0.18); -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
    '.pm-hoja * { -webkit-print-color-adjust: exact; print-color-adjust: exact; box-sizing: border-box; }',
    '.pm-hoja b { font-weight: 700; }',
    /* Encabezado */
    '.lm-head { display: grid; grid-template-columns: 25mm 1fr 32mm; align-items: center; gap: 4mm; background: linear-gradient(135deg, #1a237e 0%, #283593 60%, #1a237e 100%); color: #fff; padding: 3mm 5mm; }',
    '.lm-head.sin-foto { grid-template-columns: 25mm 1fr 25mm; }',
    '.lm-logo { display: flex; align-items: center; justify-content: center; background: #fff; border-radius: 50%; width: 23mm; height: 23mm; padding: 1.5mm; overflow: hidden; }',
    '.lm-logo img { width: 100%; height: 100%; object-fit: contain; }',
    '.lm-logo .mono { font-size: 15pt; font-weight: 800; color: #1a237e; letter-spacing: 0.04em; }',
    '.lm-centro { text-align: center; }',
    '.lm-inst { font-size: 6.5pt; font-weight: 700; letter-spacing: 0.2em; opacity: 0.8; }',
    '.lm-nombre { font-size: 16pt; font-weight: 800; letter-spacing: 0.02em; line-height: 1.1; margin-top: 0.8mm; }',
    '.lm-sub { font-size: 6.6pt; opacity: 0.75; margin-top: 0.8mm; }',
    '.lm-titulo { display: inline-block; margin-top: 2.2mm; background: #ff5a00; color: #fff; font-size: 8.6pt; font-weight: 800; letter-spacing: 0.12em; padding: 1.2mm 5mm; border-radius: 10mm; }',
    '.lm-anio { font-size: 7pt; margin-top: 1.3mm; font-weight: 600; opacity: 0.9; letter-spacing: 0.1em; }',
    '.lm-foto { justify-self: end; width: 30mm; height: 40mm; background: #fff; border: 0.5mm dashed #94a3b8; border-radius: 1.5mm; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #94a3b8; font-size: 6.5pt; font-weight: 700; text-align: center; letter-spacing: 0.06em; }',
    '.lm-foto .ico { font-size: 16pt; margin-bottom: 1mm; filter: grayscale(1); opacity: 0.6; }',
    '.lm-numbox { justify-self: end; text-align: center; background: rgba(255,255,255,0.12); border: 0.3mm solid rgba(255,255,255,0.4); border-radius: 2mm; padding: 2mm 1.5mm; width: 25mm; }',
    '.lm-numbox .l { font-size: 5.8pt; letter-spacing: 0.1em; opacity: 0.8; font-weight: 700; }',
    '.lm-numbox .v { font-family: "JetBrains Mono", monospace; font-size: 7.4pt; font-weight: 700; color: #ffb38a; margin-top: 1mm; word-break: break-all; }',
    '.lm-numbox .v.vacio { height: 6mm; background: #fff; border-radius: 1mm; margin-top: 1.2mm; }',
    '.lm-franja { display: grid; grid-template-columns: 2fr 1fr 1fr; height: 1.6mm; }',
    '.lm-franja span:nth-child(1) { background: #1a237e; } .lm-franja span:nth-child(2) { background: #c0392b; } .lm-franja span:nth-child(3) { background: #ff5a00; }',
    /* Ayuda en lenguaje sencillo */
    '.lm-guia { display: flex; gap: 2.5mm; align-items: flex-start; margin: 2.5mm 5mm; padding: 2mm 3.5mm; background: #f0f7ff; border: 0.3mm solid #bfdbfe; border-left: 1.4mm solid #2563eb; border-radius: 1.5mm; font-size: 8.2pt; line-height: 1.45; color: #1e3a8a; }',
    '.lm-guia .ico { font-size: 11pt; line-height: 1.1; }',
    /* Barra de datos de matrícula */
    '.lm-barra { display: grid; grid-template-columns: 1.15fr 1fr 1.1fr 1fr; background: #eef2ff; border-bottom: 0.3mm solid #c7d2fe; }',
    '.lm-barra > div { padding: 1.4mm 3mm; border-right: 0.25mm solid #c7d2fe; }',
    '.lm-barra > div:nth-child(4n) { border-right: none; }',
    '.lm-barra > div:nth-child(n+5) { border-top: 0.25mm solid #c7d2fe; }',
    '.lm-barra .l, .ac-datos .l { display: block; font-size: 6.2pt; font-weight: 700; color: #64748b; letter-spacing: 0.06em; text-transform: uppercase; }',
    '.lm-barra .l i { text-transform: none; font-weight: 500; letter-spacing: 0; }',
    '.lm-barra .v, .ac-datos .v { display: block; font-size: 9pt; font-weight: 700; color: #1a237e; margin-top: 0.5mm; min-height: 4mm; }',
    '.v.num { font-family: "JetBrains Mono", monospace; }',
    '.grado { display: inline-block; background: #1a237e; color: #fff; padding: 0.3mm 3.5mm; border-radius: 5mm; font-size: 8.4pt; letter-spacing: 0.04em; }',
    /* Bilingüismo: la traducción va al lado, pequeña y gris; el español manda */
    '.pm-hoja .en { font-weight: 500; font-style: italic; color: #94a3b8; text-transform: none; letter-spacing: 0; font-size: 0.92em; }',
    '.lm-sec .t .en { color: #6b7cc4; font-size: 0.8em; margin-left: 1mm; }',
    '.acta-tabla th .en, .lm-head .en { color: rgba(255,255,255,.75); }',
    '.grado-en { font-size: 7.4pt; font-style: italic; color: #475569; font-weight: 600; white-space: nowrap; }',
    '.lm-titulo-en { font-size: 7pt; font-style: italic; margin-top: 1mm; opacity: 0.9; letter-spacing: 0.04em; }',
    /* Secciones */
    '.lm-sec { display: flex; align-items: center; gap: 2.5mm; background: #eef2ff; color: #1a237e; padding: 1.3mm 4mm; border-top: 0.3mm solid #c7d2fe; border-bottom: 0.4mm solid #1a237e; }',
    '.lm-sec .n { display: inline-flex; width: 5mm; height: 5mm; border-radius: 50%; background: #ff5a00; color: #fff; font-size: 7.5pt; font-weight: 800; align-items: center; justify-content: center; flex-shrink: 0; }',
    '.lm-sec .t { font-size: 8.4pt; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }',
    '.lm-sec .a { margin-left: auto; font-size: 7pt; color: #64748b; font-style: italic; }',
    '.lm-grid { display: grid; grid-template-columns: repeat(6, 1fr); }',
    '.lm-c { padding: 1.2mm 3mm 1.2mm; border-right: 0.25mm solid #e2e8f0; border-bottom: 0.25mm solid #e2e8f0; }',
    '.lm-c.s1 { grid-column: span 1; } .lm-c.s2 { grid-column: span 2; } .lm-c.s3 { grid-column: span 3; } .lm-c.s4 { grid-column: span 4; } .lm-c.s6 { grid-column: span 6; }',
    '.lm-c.fin { border-right: none; }',
    '.lm-c .l { font-size: 6.2pt; font-weight: 700; color: #64748b; letter-spacing: 0.05em; text-transform: uppercase; }',
    '.lm-c .v { font-size: 9pt; font-weight: 600; color: #0f172a; min-height: 4.2mm; border-bottom: 0.2mm dotted #94a3b8; padding-bottom: 0.3mm; margin-top: 0.4mm; word-break: break-word; }',
    /* Tabla de padres */
    '.lm-tabla { width: 100%; border-collapse: collapse; font-size: 8.2pt; }',
    '.lm-tabla th { background: #f8fafc; color: #475569; font-size: 6.2pt; letter-spacing: 0.05em; text-transform: uppercase; font-weight: 800; padding: 1.2mm 2mm; text-align: left; border-bottom: 0.3mm solid #cbd5e1; border-right: 0.25mm solid #e2e8f0; line-height: 1.2; }',
    '.lm-tabla td { padding: 1.3mm 2mm; border-bottom: 0.25mm solid #e2e8f0; border-right: 0.25mm solid #e2e8f0; height: 7mm; vertical-align: middle; word-break: break-word; }',
    '.lm-tabla th:last-child, .lm-tabla td:last-child { border-right: none; }',
    '.lm-tabla td.rol { font-weight: 800; color: #1a237e; font-size: 7.6pt; white-space: nowrap; }',
    '.lm-tabla td.nom { font-weight: 600; } .lm-tabla td.nom small { color: #64748b; font-weight: 500; }',
    '.lm-tabla td.mono { font-family: "JetBrains Mono", monospace; font-size: 7.8pt; }',
    '.lm-tabla td.mail { font-size: 7.4pt; color: #334155; } .lm-tabla td.c { text-align: center; }',
    /* Etiquetas Sí / No */
    '.pill { display: inline-block; padding: 0.5mm 2.4mm; border-radius: 5mm; font-size: 7pt; font-weight: 800; white-space: nowrap; }',
    '.pill.si { background: #dcfce7; color: #166534; border: 0.25mm solid #86efac; }',
    '.pill.no { background: #fee2e2; color: #991b1b; border: 0.25mm solid #fca5a5; }',
    '.pill.gris { background: #f1f5f9; color: #64748b; border: 0.25mm solid #cbd5e1; }',
    /* Documentos aceptados (ficha) */
    '.lm-docs { display: grid; grid-template-columns: 1fr 1fr; }',
    '.lm-docs div { padding: 1.2mm 3mm; font-size: 8pt; font-weight: 600; border-bottom: 0.25mm solid #e2e8f0; border-right: 0.25mm solid #e2e8f0; display: flex; gap: 2mm; align-items: center; }',
    '.lm-docs div:nth-child(even) { border-right: none; }',
    '.lm-docs small { color: #64748b; font-weight: 500; font-size: 6.8pt; }',
    '.lm-ok { display: inline-flex; width: 4mm; height: 4mm; border-radius: 1mm; background: #16a34a; color: #fff; font-size: 7pt; font-weight: 900; align-items: center; justify-content: center; flex-shrink: 0; }',
    '.lm-ok.no { background: #b91c1c; } .lm-ok.gris { background: #94a3b8; }',
    '.rojo { color: #b91c1c; }',
    '.lm-obs { padding: 0.5mm 5mm 1.5mm; }',
    '.lm-obs .linea { border-bottom: 0.25mm solid #cbd5e1; height: 6mm; }',
    /* Firmas */
    '.lm-firmas { display: grid; gap: 6mm; padding: 3mm 6mm 3mm; }',
    '.lm-firmas.fila2 { padding-top: 0; }',
    '.lm-firmas.uno { grid-template-columns: 100mm !important; justify-content: center; }',
    '.lm-firma { text-align: center; }',
    '.lm-firma-zona { display: flex; align-items: flex-end; gap: 2mm; }',
    '.lm-firma-linea { flex: 1; border-bottom: 0.35mm solid #1a237e; height: 14mm; }',
    '.lm-huella { width: 14mm; height: 17mm; border: 0.3mm dashed #94a3b8; border-radius: 2mm; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; font-size: 5.2pt; color: #94a3b8; padding-bottom: 0.8mm; font-weight: 700; letter-spacing: 0.04em; line-height: 1.1; }',
    '.lm-huella small { font-size: 4.6pt; font-weight: 600; letter-spacing: 0; }',
    '.lm-firma .n { font-size: 7.8pt; font-weight: 800; color: #1a237e; margin-top: 1.2mm; line-height: 1.15; min-height: 3mm; }',
    '.lm-firma .d { font-family: "JetBrains Mono", monospace; font-size: 7pt; color: #475569; margin-top: 0.4mm; min-height: 2.8mm; }',
    '.lm-firma .r { font-size: 6.6pt; color: #64748b; font-style: italic; margin-top: 0.4mm; }',
    '.lm-pie { background: #1a237e; color: rgba(255,255,255,0.85); font-size: 6.6pt; text-align: center; padding: 1.8mm 4mm; letter-spacing: 0.03em; }',
    '.lm-pie b { color: #ffb38a; font-family: "JetBrains Mono", monospace; }',
    /* Acta */
    '.ac-datos { display: grid; grid-template-columns: 2fr 1.1fr 0.9fr 0.7fr; background: #eef2ff; border-bottom: 0.3mm solid #c7d2fe; }',
    '.ac-datos > div { padding: 1.5mm 3mm; border-right: 0.25mm solid #c7d2fe; } .ac-datos > div:last-child { border-right: none; }',
    '.acta-cuerpo { padding: 0 6mm 2.5mm; font-size: 8.8pt; line-height: 1.5; }',
    '.acta-cuerpo b { color: #1a237e; }',
    '.acta-tabla { width: 100%; border-collapse: collapse; font-size: 8.3pt; }',
    '.acta-tabla th { background: #1a237e; color: #fff; font-size: 6.6pt; letter-spacing: 0.08em; text-transform: uppercase; padding: 1.5mm 2mm; text-align: left; font-weight: 800; }',
    '.acta-tabla td { padding: 1.7mm 2mm; border-bottom: 0.25mm solid #e2e8f0; vertical-align: middle; line-height: 1.38; }',
    '.acta-tabla tr:nth-child(even) td { background: #f8faff; }',
    '.acta-tabla td.num { text-align: center; } .acta-tabla td.num span { display: inline-flex; width: 5.5mm; height: 5.5mm; border-radius: 50%; color: #fff; font-weight: 800; font-size: 8pt; align-items: center; justify-content: center; }',
    '.acta-tabla td.doc { font-weight: 800; color: #1a237e; line-height: 1.25; }',
    '.acta-tabla td.doc small { display: block; font-weight: 600; color: #64748b; font-size: 6.4pt; margin-top: 0.5mm; }',
    '.acta-tabla td.txt { color: #334155; }',
    '.acta-tabla ul.pts { margin: 0; padding-left: 4mm; } .acta-tabla ul.pts li { margin: 0 0 0.4mm; }',
    '.acta-tabla .dec { margin-top: 0.8mm; }',
    '.acta-compacta .lm-guia { display: none; } .acta-compacta .acta-tabla { font-size: 7.8pt; } .acta-compacta .acta-tabla td { padding: 1mm 1.6mm; line-height: 1.28; }',
    '.acta-compacta .acta-cuerpo { font-size: 8.3pt; line-height: 1.4; padding-top: 2mm; } .acta-compacta .acta-declara { font-size: 7.8pt; line-height: 1.4; } .acta-compacta .lm-firma-linea { height: 11mm; } .acta-compacta .lm-huella { height: 14mm; }',
    '.acta-tabla td.ok { text-align: center; }',
    '.acta-declara { margin: 2.5mm 6mm 0; padding: 2mm 3.5mm; background: #fff7ed; border: 0.3mm solid #fdba74; border-radius: 1.5mm; font-size: 8.2pt; line-height: 1.5; color: #7c2d12; }',
    /* Pagaré */
    '.pg-cuerpo { padding: 1mm 7mm 0; font-size: 8.9pt; line-height: 1.65; }',
    '.pg-cuerpo p { margin: 0 0 1.8mm; }',
    '.pg-cuerpo ol { margin: 0 0 1mm 5mm; padding: 0; line-height: 1.5; }',
    '.pg-cuerpo li { margin-bottom: 0.9mm; padding-left: 0.8mm; }',
    '.pg-cuerpo b { color: #1a237e; }',
    '.pg-titulo { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 0.4mm solid #c0392b; padding-bottom: 1mm; margin-bottom: 2.2mm; }',
    '.pg-titulo .t { font-size: 11pt; font-weight: 800; color: #c0392b; letter-spacing: 0.06em; }',
    '.pg-titulo .valor { font-size: 9pt; font-weight: 800; color: #1e293b; }',
    '.pg-titulo .ref { font-size: 7.6pt; color: #475569; font-weight: 700; }',
    '.lm-blank { display: inline-block; border-bottom: 0.3mm solid #334155; height: 3.6mm; vertical-align: baseline; }',
    '.lm-blank.w8 { width: 9mm; } .lm-blank.w12 { width: 13mm; } .lm-blank.w25 { width: 25mm; } .lm-blank.w30 { width: 30mm; } .lm-blank.w40 { width: 38mm; } .lm-blank.w45 { width: 45mm; } .lm-blank.w90 { width: 88mm; }',
    '.pg-firmas { padding: 2mm 10mm 2mm; gap: 10mm; }',
    '.pg-corte { position: relative; height: 4mm; margin: 0.5mm 0 1.5mm; border-top: 0.35mm dashed #94a3b8; top: 2mm; }',
    '.pg-corte span { position: absolute; left: 4mm; top: -2.6mm; background: #fff; color: #94a3b8; font-size: 9pt; padding: 0 1mm; }',
    /* Documento de impresión */
    '.pm-hoja { margin: 0 auto 10mm; }',
    'body.pm-doc { margin: 0; padding: 8mm 0; background: #e8e8ec; }',
    '@page { size: letter; margin: 10mm; }',
    '@media print { body.pm-doc { background: #fff; padding: 0; } .pm-hoja { box-shadow: none !important; margin: 0 !important; zoom: var(--pz, 1); break-after: page; page-break-after: always; break-inside: avoid; } .pm-hoja:last-child { break-after: auto; page-break-after: auto; } .pm-sin-imprimir { display: none !important; } }'
  ].join('\n');

  var GEN = { ficha: ficha, acta: acta, pagare: pagare };
  function hojas(m, inst, cuales) {
    cuales = cuales || ['ficha', 'acta', 'pagare'];
    BIL = !(inst && inst.bilingue === false);
    return cuales.map(function (k) { return GEN[k](m, inst); }).join('');
  }

  // Ajusta cada hoja a UNA carta (si los datos son muy largos reduce la escala de impresión lo justo)
  var SCRIPT_ENCAJAR = 'function pmEncajar(){var L=968;document.querySelectorAll(".pm-hoja").forEach(function(el){el.style.width="196mm";el.style.removeProperty("--pz");var z=1;for(var i=0;i<4;i++){var h=el.offsetHeight;if(!h||h*z<=L)break;z=Math.max(0.75,L/h*z*0.995);el.style.width=(196/z).toFixed(2)+"mm";}if(z<1)el.style.setProperty("--pz",z.toFixed(4));});}';

  function documento(lista, inst, opts) {
    opts = opts || {};
    var cuerpo = (lista || []).map(function (m) { return hojas(m, inst, opts.hojas); }).join('');
    var titulo = opts.titulo || ('Paquete de matrícula (' + (lista || []).length + ')');
    return '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>' + esc(titulo) + '</title>' +
      '<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet">' +
      '<style>' + CSS + '</style></head><body class="pm-doc">' + cuerpo +
      '<script>' + SCRIPT_ENCAJAR + 'window.addEventListener("beforeprint",pmEncajar);' +
      (opts.autoImprimir === false ? 'pmEncajar();' : '(document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(function(){setTimeout(function(){pmEncajar();window.print();},400);});') +
      '<\/script></body></html>';
  }

  // Abre una ventana con el paquete y la imprime. opts.alTerminar se llama al cerrar el diálogo de impresión.
  function imprimir(lista, inst, opts) {
    opts = opts || {};
    var w = global.open('', '_blank');
    if (!w) { global.alert('El navegador bloqueó la ventana de impresión. Permita ventanas emergentes para este sitio.'); return null; }
    w.document.open(); w.document.write(documento(lista, inst, opts)); w.document.close();
    if (typeof opts.alTerminar === 'function') {
      var hecho = false;
      var fin = function () { if (hecho) return; hecho = true; try { opts.alTerminar(); } catch (e) { console.error(e); } };
      w.addEventListener('afterprint', function () { setTimeout(fin, 300); });
      var t = setInterval(function () { if (w.closed) { clearInterval(t); fin(); } }, 700);
    }
    return w;
  }

  global.PaqueteMatricula = { version: VERSION, gradoIngles: gradoIngles, css: CSS, ficha: ficha, acta: acta, pagare: pagare, hojas: hojas, documento: documento, imprimir: imprimir, contratantes: contratantes, DOCS: DOCS, IMAGEN: IMAGEN, EXTRAS: EXTRAS };
})(typeof window !== 'undefined' ? window : this);
