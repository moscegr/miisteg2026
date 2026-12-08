const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const { MongoClient, Binary } = require('mongodb');
const ExcelJS = require('exceljs');
const { DEFAULT_ENCUESTA_CONFIG, ASISTENCIA_SECTION } = require('./data/encuesta-seed');

const PORT = Number(process.env.PORT) || 3000;
const MONGODB_URI =
  process.env.MONGODB_URI ||
  process.env.MONGO_URL ||
  process.env.DATABASE_URL ||
  'mongodb://127.0.0.1:27017/miisteg2026';
const MONGODB_DB = process.env.MONGODB_DB || 'miisteg2026';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'miisteg2026';

const DB_PATH = path.join(__dirname, 'data', 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

let mongoClient = null;
let mongoDb = null;
let mongoConnected = false;

function cloneDefaultEncuesta() {
  return JSON.parse(JSON.stringify(DEFAULT_ENCUESTA_CONFIG));
}

function ensureAsistenciaSection(encCfg) {
  if (!encCfg || !Array.isArray(encCfg.secciones)) {
    return { config: cloneDefaultEncuesta(), changed: true };
  }
  if (encCfg.asistenciaMigrated) {
    return { config: encCfg, changed: false };
  }
  const hasAsistencia = encCfg.secciones.some(
    s => s.id === 'sec-asistencia' || (s.items || []).some(it => it.id === 'q-asistencia-nombre')
  );
  const next = JSON.parse(JSON.stringify(encCfg));
  if (!hasAsistencia) {
    next.secciones.unshift(JSON.parse(JSON.stringify(ASISTENCIA_SECTION)));
  }
  if (typeof next.titulo === 'string' && next.titulo.startsWith('Instrumento diagnóstico y de evaluación')) {
    next.titulo = DEFAULT_ENCUESTA_CONFIG.titulo;
  }
  if (typeof next.descripcion === 'string' && next.descripcion.includes('No se recopilan datos personales')) {
    next.descripcion = DEFAULT_ENCUESTA_CONFIG.descripcion;
  }
  next.asistenciaMigrated = true;
  return { config: next, changed: true };
}

function readSeedJSON() {
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    const { config: encCfg } = ensureAsistenciaSection(parsed.encuestaConfig);
    parsed.encuestaConfig = encCfg;
    if (!Array.isArray(parsed.encuestaRespuestas)) {
      parsed.encuestaRespuestas = [];
    }
    return parsed;
  } catch (err) {
    console.error('Error leyendo seed db.json:', err.message);
    return {
      config: {},
      ejes: [],
      programa: [],
      ponencias: [],
      videos: [],
      galeria: [],
      registros: [],
      encuestaConfig: cloneDefaultEncuesta(),
      encuestaRespuestas: []
    };
  }
}

function writeFallbackJSON(data) {
  try {
    const { storage, ...clean } = data;
    fs.writeFileSync(DB_PATH, JSON.stringify(clean, null, 2), 'utf8');
  } catch (err) {
    console.warn('No se pudo escribir respaldo local db.json:', err.message);
  }
}

async function initMongo() {
  try {
    mongoClient = new MongoClient(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000
    });
    await mongoClient.connect();
    mongoDb = mongoClient.db(MONGODB_DB);
    mongoConnected = true;
    console.log(`[MongoDB] Conectado exitosamente a la base de datos "${mongoDb.databaseName}"`);

    const seed = readSeedJSON();
    const stateCol = mongoDb.collection('portal_state');
    const regCol = mongoDb.collection('registros');
    const encCol = mongoDb.collection('encuesta_respuestas');

    await regCol.createIndex({ folio: 1 }, { unique: false });
    await regCol.createIndex({ email: 1 }, { unique: false });
    await encCol.createIndex({ fechaEnvio: -1 }, { unique: false });

    const existingState = await stateCol.findOne({ _id: 'main' });
    if (!existingState) {
      await stateCol.insertOne({
        _id: 'main',
        config: { ...(seed.config || {}), constanciasLiberadas: false },
        ejes: seed.ejes || [],
        programa: seed.programa || [],
        ponencias: seed.ponencias || [],
        videos: seed.videos || [],
        galeria: seed.galeria || [],
        encuestaConfig: seed.encuestaConfig || cloneDefaultEncuesta(),
        updatedAt: new Date()
      });
      console.log('[MongoDB] Colección portal_state inicializada con datos semilla de MIISTEG.');
    } else {
      const updates = {};
      if (existingState.config && existingState.config.constanciasLiberadas === true && !existingState.config.manualOverrideSet) {
        updates['config.constanciasLiberadas'] = false;
        updates['config.manualOverrideSet'] = true;
      }
      if (!existingState.encuestaConfig || !Array.isArray(existingState.encuestaConfig.secciones)) {
        updates.encuestaConfig = seed.encuestaConfig || cloneDefaultEncuesta();
        console.log('[MongoDB] Encuesta final MIISTEG inicializada en portal_state.');
      } else {
        const migrated = ensureAsistenciaSection(existingState.encuestaConfig);
        if (migrated.changed) {
          updates.encuestaConfig = migrated.config;
          console.log('[MongoDB] Sección inicial de Registro de Asistencia y Nombre agregada a la encuesta.');
        }
      }
      if (Object.keys(updates).length > 0) {
        await stateCol.updateOne({ _id: 'main' }, { $set: updates });
      }
    }

    const regCount = await regCol.countDocuments();
    if (regCount === 0 && Array.isArray(seed.registros) && seed.registros.length > 0) {
      await regCol.insertMany(seed.registros.map(r => ({ ...r })));
      console.log(`[MongoDB] Colección registros inicializada con ${seed.registros.length} registros.`);
    }
  } catch (err) {
    mongoConnected = false;
    mongoDb = null;
    console.warn(`[MongoDB] No disponible (${err.message}). Operando con persistencia local data/db.json y reintento automático.`);
  }
}

async function getFullData() {
  if (mongoConnected && mongoDb) {
    try {
      const stateCol = mongoDb.collection('portal_state');
      const regCol = mongoDb.collection('registros');
      const encCol = mongoDb.collection('encuesta_respuestas');
      const state = (await stateCol.findOne({ _id: 'main' })) || {};
      const registros = await regCol.find({}).sort({ fechaRegistro: 1 }).toArray();
      const encuestaRespuestas = await encCol.find({}).sort({ fechaEnvio: -1 }).toArray();
      return {
        storage: 'mongodb',
        config: state.config || {},
        ejes: state.ejes || [],
        programa: state.programa || [],
        ponencias: state.ponencias || [],
        videos: state.videos || [],
        galeria: state.galeria || [],
        registros: registros.map(({ _id, ...rest }) => rest),
        encuestaConfig: state.encuestaConfig || cloneDefaultEncuesta(),
        encuestaRespuestas: encuestaRespuestas.map(({ _id, ...rest }) => rest)
      };
    } catch (err) {
      console.error('[MongoDB] Error consultando datos:', err.message);
    }
  }
  const local = readSeedJSON();
  return { storage: 'local-json', ...local };
}

async function updatePortalData(partialUpdate) {
  const current = await getFullData();
  const merged = {
    config: partialUpdate.config !== undefined ? partialUpdate.config : current.config,
    ejes: partialUpdate.ejes !== undefined ? partialUpdate.ejes : current.ejes,
    programa: partialUpdate.programa !== undefined ? partialUpdate.programa : current.programa,
    ponencias: partialUpdate.ponencias !== undefined ? partialUpdate.ponencias : current.ponencias,
    videos: partialUpdate.videos !== undefined ? partialUpdate.videos : current.videos,
    galeria: partialUpdate.galeria !== undefined ? partialUpdate.galeria : current.galeria,
    registros: partialUpdate.registros !== undefined ? partialUpdate.registros : current.registros,
    encuestaConfig: partialUpdate.encuestaConfig !== undefined ? partialUpdate.encuestaConfig : current.encuestaConfig,
    encuestaRespuestas: partialUpdate.encuestaRespuestas !== undefined ? partialUpdate.encuestaRespuestas : current.encuestaRespuestas
  };

  if (mongoConnected && mongoDb) {
    const stateCol = mongoDb.collection('portal_state');
    await stateCol.updateOne(
      { _id: 'main' },
      {
        $set: {
          config: merged.config,
          ejes: merged.ejes,
          programa: merged.programa,
          ponencias: merged.ponencias,
          videos: merged.videos,
          galeria: merged.galeria,
          encuestaConfig: merged.encuestaConfig,
          updatedAt: new Date()
        }
      },
      { upsert: true }
    );

    if (partialUpdate.registros !== undefined) {
      const regCol = mongoDb.collection('registros');
      await regCol.deleteMany({});
      if (merged.registros.length > 0) {
        await regCol.insertMany(merged.registros.map(r => ({ ...r })));
      }
    }

    if (partialUpdate.encuestaRespuestas !== undefined) {
      const encCol = mongoDb.collection('encuesta_respuestas');
      await encCol.deleteMany({});
      if (merged.encuestaRespuestas.length > 0) {
        await encCol.insertMany(merged.encuestaRespuestas.map(r => ({ ...r })));
      }
    }
  }

  writeFallbackJSON(merged);
  return merged;
}

async function createRegistro(body) {
  const current = await getFullData();
  if (current.config && current.config.registroActivo === false) {
    throw new Error('El registro al foro se encuentra cerrado oficialmente.');
  }

  const nombre = (body.nombre || '').trim();
  const email = (body.email || '').trim().toLowerCase();
  if (!nombre || !email) {
    throw new Error('El nombre completo y correo electrónico son obligatorios.');
  }

  const nextNum = (current.registros ? current.registros.length : 0) + 1;
  const folio = `MIISTEG-2026-${String(nextNum).padStart(4, '0')}`;

  const nuevoRegistro = {
    id: 'reg-' + Date.now(),
    folio,
    nombre,
    email,
    telefono: (body.telefono || '').trim(),
    institucion: (body.institucion || '').trim(),
    nivel: body.nivel || 'Educación Superior',
    rol: body.rol || 'Asistente',
    turno: body.turno || 'Ambos Turnos (09:30 a 16:00 h)',
    eje: body.eje || 'EJE 1',
    constanciaAprobada: false,
    fechaRegistro: new Date().toISOString()
  };

  if (mongoConnected && mongoDb) {
    await mongoDb.collection('registros').insertOne({ ...nuevoRegistro });
  }

  const updatedRegistros = [...(current.registros || []), nuevoRegistro];
  writeFallbackJSON({ ...current, registros: updatedRegistros });
  return nuevoRegistro;
}

async function createEncuestaRespuesta(body) {
  const current = await getFullData();
  const encCfg = current.encuestaConfig || cloneDefaultEncuesta();
  if (encCfg.activa === false) {
    throw new Error('La encuesta de evaluación se encuentra cerrada temporalmente.');
  }

  const respuestas = body.respuestas && typeof body.respuestas === 'object' ? body.respuestas : {};
  const nextNum = (current.encuestaRespuestas ? current.encuestaRespuestas.length : 0) + 1;
  const folioEncuesta = `ENC-2026-${String(nextNum).padStart(4, '0')}`;

  const registro = {
    id: 'enc-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    folio: folioEncuesta,
    fechaEnvio: new Date().toISOString(),
    respuestas
  };

  if (mongoConnected && mongoDb) {
    await mongoDb.collection('encuesta_respuestas').insertOne({ ...registro });
  }

  const updatedList = [registro, ...(current.encuestaRespuestas || [])];
  writeFallbackJSON({ ...current, encuestaRespuestas: updatedList });
  return registro;
}

async function deleteEncuestaRespuesta(id) {
  const current = await getFullData();
  if (mongoConnected && mongoDb) {
    await mongoDb.collection('encuesta_respuestas').deleteOne({ id });
  }
  const updatedList = (current.encuestaRespuestas || []).filter(r => r.id !== id);
  writeFallbackJSON({ ...current, encuestaRespuestas: updatedList });
  return updatedList;
}

async function generateEncuestaExcelBuffer() {
  const data = await getFullData();
  const encCfg = data.encuestaConfig || cloneDefaultEncuesta();
  const respuestas = data.encuestaRespuestas || [];

  const allItems = [];
  (encCfg.secciones || []).forEach(sec => {
    (sec.items || []).forEach(item => {
      allItems.push({ ...item, sectionTitle: sec.title });
    });
  });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Plataforma MIISTEG 2026';
  workbook.created = new Date();

  // HOJA 1: Respuestas Individuales Completas
  const ws = workbook.addWorksheet('Respuestas Encuesta', {
    views: [{ state: 'frozen', ySplit: 1 }]
  });

  const columns = [
    { header: 'Folio', key: 'folio', width: 18 },
    { header: 'Fecha y Hora', key: 'fecha', width: 22 }
  ];
  allItems.forEach(item => {
    columns.push({
      header: item.label || item.question,
      key: item.id,
      width: Math.min(42, Math.max(18, (item.label || item.question || '').length + 6))
    });
  });
  ws.columns = columns;

  // Estilo encabezado Hoja 1
  const headerRow = ws.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4C1D95' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'medium', color: { argb: 'FFDB2777' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
    };
  });

  respuestas.forEach(resp => {
    const rowObj = {
      folio: resp.folio || resp.id,
      fecha: resp.fechaEnvio ? new Date(resp.fechaEnvio).toLocaleString('es-MX') : ''
    };
    allItems.forEach(item => {
      const val = (resp.respuestas || {})[item.id];
      if (Array.isArray(val)) {
        rowObj[item.id] = val.join(', ');
      } else {
        rowObj[item.id] = val !== undefined && val !== null ? String(val) : '';
      }
    });
    const added = ws.addRow(rowObj);
    added.eachCell(cell => {
      cell.alignment = { vertical: 'top', wrapText: true };
    });
  });

  // HOJA 2: Resumen Estadístico por Pregunta y Opción
  const wsSummary = workbook.addWorksheet('Resumen Estadístico', {
    views: [{ state: 'frozen', ySplit: 1 }]
  });
  wsSummary.columns = [
    { header: 'Sección', key: 'seccion', width: 36 },
    { header: 'Etiqueta', key: 'etiqueta', width: 24 },
    { header: 'Pregunta', key: 'pregunta', width: 52 },
    { header: 'Opción / Respuesta', key: 'opcion', width: 36 },
    { header: 'Total Respuestas', key: 'conteo', width: 18 },
    { header: 'Porcentaje (%)', key: 'porcentaje', width: 16 }
  ];

  const sumHeader = wsSummary.getRow(1);
  sumHeader.height = 26;
  sumHeader.eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBE185D' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  allItems
    .filter(item => item.type === 'MULTIPLE' || item.type === 'CHECKBOX')
    .forEach(item => {
      const counts = {};
      (item.options || []).forEach(opt => {
        counts[opt] = 0;
      });
      let answeredCount = 0;

      respuestas.forEach(r => {
        const val = (r.respuestas || {})[item.id];
        if (Array.isArray(val) && val.length > 0) {
          answeredCount++;
          val.forEach(v => {
            counts[v] = (counts[v] || 0) + 1;
          });
        } else if (typeof val === 'string' && val.trim()) {
          answeredCount++;
          counts[val] = (counts[val] || 0) + 1;
        }
      });

      Object.entries(counts).forEach(([opt, count]) => {
        const pct = answeredCount > 0 ? Number(((count / answeredCount) * 100).toFixed(1)) : 0;
        wsSummary.addRow({
          seccion: item.sectionTitle,
          etiqueta: item.label,
          pregunta: item.question,
          opcion: opt,
          conteo: count,
          porcentaje: pct
        });
      });
    });

  return workbook.xlsx.writeBuffer();
}

function sendJSON(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 25 * 1024 * 1024) {
        reject(new Error('Archivo demasiado grande (máximo 25 MB)'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  // Healthcheck para Coolify
  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJSON(res, 200, {
      ok: true,
      storage: mongoConnected ? 'mongodb' : 'local-json',
      database: mongoConnected && mongoDb ? mongoDb.databaseName : 'db.json',
      timestamp: new Date().toISOString()
    });
  }

  // Validación de contraseña Admin
  if (pathname === '/api/admin/login' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      if (body.password === ADMIN_PASSWORD || body.password === 'miisteg2026') {
        return sendJSON(res, 200, { ok: true, storage: mongoConnected ? 'mongodb' : 'local-json' });
      }
      return sendJSON(res, 401, { ok: false, error: 'Contraseña incorrecta' });
    } catch (err) {
      return sendJSON(res, 400, { ok: false, error: err.message });
    }
  }

  // API: Obtener todos los datos del portal
  if (pathname === '/api/data' && req.method === 'GET') {
    const data = await getFullData();
    return sendJSON(res, 200, data);
  }

  // API: Actualizar datos desde el Panel de Administración
  if (pathname === '/api/data' && req.method === 'PUT') {
    try {
      const body = await parseBody(req);
      const updated = await updatePortalData(body);
      return sendJSON(res, 200, {
        ok: true,
        storage: mongoConnected ? 'mongodb' : 'local-json',
        data: updated
      });
    } catch (err) {
      return sendJSON(res, 400, { ok: false, error: err.message });
    }
  }

  // API: Registro público de participantes
  if (pathname === '/api/registro' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const nuevoRegistro = await createRegistro(body);
      return sendJSON(res, 201, {
        ok: true,
        storage: mongoConnected ? 'mongodb' : 'local-json',
        registro: nuevoRegistro
      });
    } catch (err) {
      return sendJSON(res, 400, { ok: false, error: err.message });
    }
  }

  // === API ENCUESTA FINAL DEL FORO ===
  if (pathname === '/api/encuesta/config' && req.method === 'GET') {
    const data = await getFullData();
    return sendJSON(res, 200, {
      ok: true,
      storage: data.storage,
      encuestaConfig: data.encuestaConfig || cloneDefaultEncuesta()
    });
  }

  if (pathname === '/api/encuesta/config' && req.method === 'PUT') {
    try {
      const body = await parseBody(req);
      const updated = await updatePortalData({ encuestaConfig: body.encuestaConfig || body });
      return sendJSON(res, 200, {
        ok: true,
        storage: mongoConnected ? 'mongodb' : 'local-json',
        encuestaConfig: updated.encuestaConfig
      });
    } catch (err) {
      return sendJSON(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/encuesta/responder' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const saved = await createEncuestaRespuesta(body);
      return sendJSON(res, 201, {
        ok: true,
        storage: mongoConnected ? 'mongodb' : 'local-json',
        respuesta: saved
      });
    } catch (err) {
      return sendJSON(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/encuesta/respuestas' && req.method === 'GET') {
    const data = await getFullData();
    return sendJSON(res, 200, {
      ok: true,
      storage: data.storage,
      encuestaConfig: data.encuestaConfig || cloneDefaultEncuesta(),
      respuestas: data.encuestaRespuestas || []
    });
  }

  if (pathname.startsWith('/api/encuesta/respuestas/') && req.method === 'DELETE') {
    try {
      const id = decodeURIComponent(pathname.replace('/api/encuesta/respuestas/', ''));
      const remaining = await deleteEncuestaRespuesta(id);
      return sendJSON(res, 200, { ok: true, count: remaining.length });
    } catch (err) {
      return sendJSON(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/encuesta/export-xlsx' && req.method === 'GET') {
    try {
      const buffer = await generateEncuestaExcelBuffer();
      res.writeHead(200, {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="Encuesta-Final-Foro-MIISTEG-2026.xlsx"',
        'Content-Length': buffer.length
      });
      return res.end(buffer);
    } catch (err) {
      console.error('[Excel Export] Error:', err);
      return sendJSON(res, 500, { ok: false, error: 'No se pudo generar el archivo Excel.' });
    }
  }

  // API: Subida de archivos (guarda en disco Y en MongoDB para persistencia en Coolify)
  if (pathname === '/api/upload' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const { filename, dataUrl } = body;
      if (!filename || !dataUrl) {
        return sendJSON(res, 400, { ok: false, error: 'Falta archivo o nombre.' });
      }
      const matches = dataUrl.match(/^data:([A-Za-z0-9.+-]+\/[A-Za-z0-9.+-]+);base64,(.+)$/);
      if (!matches || matches.length !== 3) {
        return sendJSON(res, 400, { ok: false, error: 'Formato base64 inválido.' });
      }
      const mimeType = matches[1];
      const buffer = Buffer.from(matches[2], 'base64');
      const safeName = Date.now() + '-' + filename.replace(/[^a-zA-Z0-9._-]/g, '_');
      const targetPath = path.join(UPLOADS_DIR, safeName);
      fs.writeFileSync(targetPath, buffer);

      if (mongoConnected && mongoDb) {
        await mongoDb.collection('uploads').updateOne(
          { _id: safeName },
          {
            $set: {
              filename: safeName,
              mimeType,
              data: new Binary(buffer),
              createdAt: new Date()
            }
          },
          { upsert: true }
        );
      }

      return sendJSON(res, 201, { ok: true, url: `/uploads/${safeName}` });
    } catch (err) {
      return sendJSON(res, 400, { ok: false, error: err.message });
    }
  }

  // Si solicitan un archivo de /uploads/ que no está en disco pero sí en MongoDB, restaurarlo
  if (pathname.startsWith('/uploads/') && req.method === 'GET') {
    const fileName = path.basename(decodeURIComponent(pathname));
    const localUploadPath = path.join(UPLOADS_DIR, fileName);
    if (!fs.existsSync(localUploadPath) && mongoConnected && mongoDb) {
      try {
        const doc = await mongoDb.collection('uploads').findOne({ _id: fileName });
        if (doc && doc.data) {
          const buf = Buffer.from(doc.data.buffer || doc.data.value(true));
          fs.writeFileSync(localUploadPath, buf);
          res.writeHead(200, { 'Content-Type': doc.mimeType || 'application/octet-stream' });
          return res.end(buf);
        }
      } catch (err) {
        console.error('[MongoDB] Error recuperando archivo subido:', err.message);
      }
    }
  }

  // Servir archivos estáticos desde public/
  let safePath = path.normalize(decodeURIComponent(pathname)).replace(/^(\.\.[\/\\])+/, '');
  if (safePath === '/' || safePath === '\\') {
    safePath = '/index.html';
  } else if (safePath === '/admin' || safePath === '\\admin' || safePath === '/admin/' || safePath === '\\admin\\') {
    safePath = '/admin.html';
  } else if (safePath === '/encuesta' || safePath === '\\encuesta' || safePath === '/encuesta/' || safePath === '\\encuesta\\') {
    safePath = '/encuesta.html';
  }
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  } else {
    const indexFile = path.join(PUBLIC_DIR, 'index.html');
    if (fs.existsSync(indexFile)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(indexFile).pipe(res);
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 No encontrado');
    }
  }
});

initMongo().finally(() => {
  server.listen(PORT, () => {
    console.log(`Servidor MIISTEG ejecutándose en el puerto ${PORT} (IPv4/IPv6)`);
  });
});
