import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateIdentity } from '../src/core/auth/policy.ts';
import { readAuthConfig } from '../src/adapters/supabase/config.ts';
const id = 'd2f53a2a-9429-45b6-8325-f6f608f225ee';
const publicEnv = {
  VITE_SUPABASE_URL: 'https://crm.example.test',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic',
  VITE_ALLOWED_USER_ID: id,
};
test('sin sesión devuelve signed-out', () => assert.equal(evaluateIdentity(null, id).kind, 'signed-out'));
test('solo el UUID permitido obtiene acceso a la UI', () => {
  assert.equal(evaluateIdentity({ id, email: null }, id).kind, 'signed-in');
  assert.equal(evaluateIdentity({ id: '7ee9ba12-cac7-4386-8a0e-dc033f255be4', email: null }, id).kind, 'denied');
});
test('configuración de identificador inválida rechaza toda sesión', () => {
  assert.equal(evaluateIdentity({ id, email: null }, '').kind, 'denied');
  assert.equal(evaluateIdentity({ id, email: null }, 'not-a-uuid').kind, 'denied');
});

test('la configuración incompleta enumera las variables pendientes', () => {
  const result = readAuthConfig({ VITE_SUPABASE_URL: 'https://crm.example.test' });
  assert.equal(result.config, null);
  assert.deepEqual(result.missing, ['VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_ALLOWED_USER_ID']);
  assert.deepEqual(result.invalid, []);
});

test('solo admite claves publishable y omite sus valores en el diagnóstico', () => {
  for (const key of ['sb_secret_synthetic', 'legacy.jwt.synthetic']) {
    const result = readAuthConfig({ ...publicEnv, VITE_SUPABASE_PUBLISHABLE_KEY: key });
    assert.equal(result.config, null);
    assert.deepEqual(result.invalid, ['VITE_SUPABASE_PUBLISHABLE_KEY']);
    assert.equal(JSON.stringify(result).includes(key), false);
  }
});

test('normaliza el UUID de configuración para compararlo con la sesión', () => {
  const { config } = readAuthConfig({ ...publicEnv, VITE_ALLOWED_USER_ID: ` ${id.toUpperCase()} ` });
  assert.equal(config.allowedId, id);
  assert.equal(evaluateIdentity({ id, email: null }, config.allowedId).kind, 'signed-in');
});
