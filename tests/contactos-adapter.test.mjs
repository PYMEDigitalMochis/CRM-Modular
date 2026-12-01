import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { createContactosRepository } from '../src/adapters/supabase/contactos.ts';
import { validarContacto } from '../src/modules/contactos/contract.ts';

const input = { nombre: ' Ana ', empresa: ' ', telefono: null, correo: null, origen: 'referido', estado: 'nuevo', notas: ' nota ' };
const id = 'e5308da1-4478-48f5-9a00-f90201896640';
const row = { ...validarContacto(input), id, actualizado_en: '2026-12-01T00:00:00Z' };

function repository(respond) {
  const client = createClient('https://crm.example.test', 'sb_publishable_synthetic', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: respond },
  });
  return createContactosRepository(client);
}

test('valida el nombre y opciones, normaliza opcionales y descarta campos ajenos', () => {
  assert.deepEqual(validarContacto({ ...input, propietario_id: id }), {
    ...input, nombre: 'Ana', empresa: null, notas: 'nota',
  });
  for (const nombre of ['  ', 'x'.repeat(201)]) assert.throws(() => validarContacto({ ...input, nombre }), /nombre/);
  assert.throws(() => validarContacto({ ...input, estado: 'otro' }), /estado/);
});

test('lista activos paginados con orden estable aun con un tope del servidor inferior a 100', async () => {
  let calls = 0;
  const repo = repository(async url => {
    const params = new URL(url).searchParams;
    assert.equal(params.get('eliminado_en'), 'is.null');
    assert.equal(params.get('order'), 'id.asc');
    assert.equal(params.get('offset'), String(calls));
    return Response.json([{ ...row, id: String(++calls) }], { headers: { 'Content-Range': '0-0/2' } });
  });
  assert.deepEqual((await repo.list()).map(contact => contact.id), ['1', '2']);
  assert.equal(calls, 2);
});

test('crea y actualiza con confirmación, sin enviar metadatos protegidos', async () => {
  const methods = [];
  const repo = repository(async (url, request) => {
    methods.push(request.method);
    const body = JSON.parse(request.body);
    assert.equal(body.nombre, 'Ana');
    for (const key of ['propietario_id', 'creado_en', 'eliminado_en']) assert.ok(!(key in body));
    if (request.method === 'PATCH') {
      assert.ok(!('id' in body));
      const params = new URL(url).searchParams;
      assert.equal(params.get('id'), 'eq.' + id);
      assert.equal(params.get('actualizado_en'), 'eq.' + row.actualizado_en);
      assert.equal(params.get('estado'), 'eq.' + row.estado);
      assert.ok(Number.isFinite(Date.parse(body.actualizado_en)));
    } else {
      assert.equal(body.id, id);
      assert.ok(!('actualizado_en' in body));
    }
    return Response.json(row);
  });
  assert.deepEqual(await repo.create({ ...input, id: 'id-ajeno' }, undefined, id), row);
  assert.deepEqual(await repo.update(row, input), row);
  assert.deepEqual(methods, ['POST', 'PATCH']);
});

test('una edición obsoleta rechazada por el servidor no se confirma', async () => {
  const repo = repository(async (_url, request) => {
    assert.equal(request.method, 'PATCH');
    return Response.json(
      { code: 'PGRST116', message: 'La fila ya cambió o no existe' },
      { status: 406 },
    );
  });
  await assert.rejects(repo.update(row, input), {
    message: 'No se pudo actualizar el contacto.',
  });
});

test('la capa de datos sanitiza fallos de red y escrituras rechazadas', async () => {
  await assert.rejects(repository(async () => { throw new Error('detalle privado'); }).list(), {
    message: 'No se pudieron cargar los contactos.',
  });
  const denied = repository(async () => Response.json({ message: 'detalle privado' }, { status: 403 }));
  await assert.rejects(denied.create(input), { message: 'No se pudo crear el contacto.' });
  await assert.rejects(denied.update(row, input), { message: 'No se pudo actualizar el contacto.' });
});

test('una respuesta perdida y una reconciliación fallida no duplican la creación al reintentar', async () => {
  const rows = new Map();
  let writes = 0;
  let reads = 0;
  const repo = repository(async (url, request) => {
    if (request.method === 'POST') {
      writes++;
      const body = JSON.parse(request.body);
      assert.equal(body.id, id);
      rows.set(body.id, { ...body, actualizado_en: row.actualizado_en });
      return Response.json({ message: 'respuesta perdida' }, { status: 500 });
    }
    assert.equal(new URL(url).searchParams.get('id'), 'eq.' + id);
    if (++reads === 1) return Response.json({ message: 'lectura fallida' }, { status: 403 });
    return Response.json([...rows.values()]);
  });
  await assert.rejects(repo.create(input, undefined, id), /No se pudo crear/);
  assert.deepEqual(await repo.create(input, undefined, id), row);
  assert.equal(writes, 1);
  assert.equal(rows.size, 1);
});

test('un reintento sin fila confirmada reutiliza el UUID y no sobrescribe otra fila', async () => {
  let writes = 0;
  const repo = repository(async (_url, request) => {
    if (request.method === 'GET') return Response.json([]);
    assert.equal(JSON.parse(request.body).id, id);
    if (++writes === 1) return Response.json({ message: 'no confirmado' }, { status: 500 });
    return Response.json(row);
  });
  await assert.rejects(repo.create(input, undefined, id), /No se pudo crear/);
  assert.deepEqual(await repo.create(input, undefined, id), row);
  assert.equal(writes, 2);
});

test('una fila recuperada con contenido diferente no se confirma ni se sobrescribe', async () => {
  let writes = 0;
  const repo = repository(async (_url, request) => {
    if (request.method === 'POST') {
      writes++;
      return Response.json({ message: 'duplicado' }, { status: 409 });
    }
    return Response.json([{ ...row, nombre: 'Otro' }]);
  });
  await assert.rejects(repo.create(input, undefined, id), /No se pudo crear/);
  await assert.rejects(repo.create(input, undefined, id), /No se pudo crear/);
  assert.equal(writes, 1);
});

test('reordenar por fecha no altera la paginación por ID y la salida conserva el orden de actividad', async () => {
  const repo = repository(async url => {
    const params = new URL(url).searchParams;
    assert.equal(params.get('order'), 'id.asc');
    const first = params.get('offset') === '0';
    return Response.json([{ ...row, id: first ? '1' : '2', actualizado_en: first ? '2026-12-01T00:00:00Z' : '2026-12-02T00:00:00Z' }],
      { headers: { 'Content-Range': first ? '0-0/2' : '1-1/2' } });
  });
  assert.deepEqual((await repo.list()).map(x => x.id), ['2', '1']);
});

test('una página duplicada obliga a reiniciar y no se devuelve una lista parcial', async () => {
  let calls = 0;
  const repo = repository(async url => {
    const offset = new URL(url).searchParams.get('offset');
    calls++;
    const rowId = calls <= 2 || offset === '0' ? '1' : '2';
    return Response.json([{ ...row, id: rowId }], { headers: { 'Content-Range': offset + '-' + offset + '/2' } });
  });
  assert.deepEqual((await repo.list()).map(x => x.id), ['1', '2']);
  assert.equal(calls, 4);
});

test('cambio de cuenta y rango inválido reiterados terminan en error explícito', async () => {
  let calls = 0;
  const repo = repository(async () => {
    calls++;
    if (calls === 1 || calls === 3) return Response.json([row], { headers: { 'Content-Range': '0-0/2' } });
    if (calls === 2) return Response.json([row], { headers: { 'Content-Range': '1-1/3' } });
    return Response.json({ message: 'rango inválido' }, { status: 416 });
  });
  await assert.rejects(repo.list(), /listado cambió/);
  assert.equal(calls, 4);
});
