import assert from 'node:assert/strict';
import test from 'node:test';
import { EventBus } from '../src/core/events/bus.ts';
import { createContactSave, filtrarContactos } from '../src/modules/contactos/workflow.ts';

const ana = {
  id: '1', nombre: 'Ana', empresa: 'Estudio', telefono: '555-1234', correo: 'ana@example.test',
  origen: 'referido', estado: 'nuevo', notas: null, actualizado_en: '2026-12-01T00:00:00Z',
};
const bruno = { ...ana, id: '2', nombre: 'Bruno', estado: 'cerrado' };

test('busca por los cuatro campos y combina búsqueda y estado', () => {
  for (const term of [' ANA ', 'estudio', '1234', 'EXAMPLE.TEST']) {
    assert.deepEqual(filtrarContactos([ana, bruno], term, 'nuevo'), [ana]);
  }
  assert.deepEqual(filtrarContactos([ana, bruno], 'bruno', 'nuevo'), []);
  assert.deepEqual(filtrarContactos([ana, bruno], '', ''), [ana, bruno]);
});

test('evita el doble envío y espera confirmación antes de emitir contacto.creado', async () => {
  const bus = new EventBus();
  const events = [];
  bus.subscribe('contacto.creado', event => events.push(event));
  const response = Promise.withResolvers();
  let calls = 0;
  const save = createContactSave({ create: () => { calls++; return response.promise; } }, event => bus.publish(event));
  const { signal } = new AbortController();
  const first = save(ana, null, signal);
  assert.equal(await save(ana, null, signal), undefined);
  assert.equal(calls, 1);
  assert.deepEqual(events, []);
  response.resolve(ana);
  assert.equal(await first, ana);
  assert.equal(events[0].id_entidad, ana.id);
  assert.equal(events[0].version, 1);
  assert.equal(events.length, 1);
});

test('emite cambio de estado solo cuando la respuesta confirma un estado diferente', async () => {
  const events = [];
  const save = createContactSave({
    update: async ({ id }, input) => ({ ...input, id }),
  }, event => events.push(event));
  const { signal } = new AbortController();
  await save({ ...ana, nombre: 'Ana actualizada' }, ana, signal);
  assert.deepEqual(events, []);
  await save({ ...ana, estado: 'contactado' }, ana, signal);
  assert.deepEqual(events.map(event => [event.tipo, event.id_entidad]), [['contacto.estado_cambiado', ana.id]]);
});

test('un fallo permite reintentar y no genera eventos', async () => {
  const events = [];
  let calls = 0;
  const save = createContactSave({
    create: async () => {
      if (++calls === 1) throw new Error('red');
      return ana;
    },
  }, event => events.push(event));
  const { signal } = new AbortController();
  await assert.rejects(save(ana, null, signal), /red/);
  assert.deepEqual(events, []);
  assert.equal(await save(ana, null, signal), ana);
  assert.equal(events.length, 1);
});

test('descarta la respuesta tardía y los eventos cuando termina la sesión', async () => {
  const controller = new AbortController();
  const response = Promise.withResolvers();
  let calls = 0;
  const save = createContactSave({
    create: (_input, signal) => {
      assert.equal(signal, controller.signal);
      calls++;
      return response.promise;
    },
  }, () => assert.fail('evento de una sesión terminada'));
  const writing = save(ana, null, controller.signal);
  controller.abort();
  response.resolve(ana);
  assert.equal(await writing, undefined);
  assert.equal(await save(ana, null, controller.signal), undefined);
  assert.equal(calls, 1);
});

test('el flujo conserva el identificador de una misma creación entre reintentos', async () => {
  const ids = [];
  const events = [];
  const operationId = 'e5308da1-4478-48f5-9a00-f90201896640';
  const save = createContactSave({
    create: async (_input, _signal, id) => {
      ids.push(id);
      if (ids.length === 1) throw new Error('red');
      return ana;
    },
  }, event => events.push(event));
  const { signal } = new AbortController();
  await assert.rejects(save(ana, null, signal, operationId), /red/);
  assert.deepEqual(events, []);
  await save(ana, null, signal, operationId);
  assert.deepEqual(ids, [operationId, operationId]);
  assert.equal(events.length, 1);
});
