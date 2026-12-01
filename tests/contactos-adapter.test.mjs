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
    assert.equal(params.get('order'), 'actualizado_en.desc,id.asc');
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
    for (const key of ['id', 'propietario_id', 'creado_en', 'eliminado_en']) assert.ok(!(key in body));
    if (request.method === 'PATCH') {
      const params = new URL(url).searchParams;
      assert.equal(params.get('id'), 'eq.' + id);
      assert.equal(params.get('actualizado_en'), 'eq.' + row.actualizado_en);
      assert.equal(params.get('estado'), 'eq.' + row.estado);
      assert.ok(Number.isFinite(Date.parse(body.actualizado_en)));
    } else assert.ok(!('actualizado_en' in body));
    return Response.json(row);
  });
  assert.deepEqual(await repo.create({ ...input, id }), row);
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
