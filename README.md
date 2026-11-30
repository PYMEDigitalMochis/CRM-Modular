# CRM-Modular

Núcleo modular v0.2.0 para un único usuario. React, Vite y TypeScript compilan el núcleo y los módulos en una sola aplicación. Supabase Auth gestiona la sesión y Cloudflare Workers Static Assets sirve la aplicación.

El acceso usa correo y contraseña. Supabase aplica RLS a `contacto` e `interaccion` mediante una lista privada de cuentas autorizadas. El UUID del frontend controla qué pantalla se muestra. Contactos sigue siendo provisional y todavía carece de formularios y persistencia en la aplicación.

[Aplicación](https://crm-modular-pyme.pymedigital.workers.dev) · [Estado y evidencias](docs/estado.md) · [Decisiones D-001 a D-010](docs/05_registro_decisiones.md) · [Instrucciones para Codex](AGENTS.md)

## Desarrollo y pruebas

Usa Node.js 22.23.5, la versión fijada en CI y Workers Builds.

```sh
npm ci
npm test
npm run check:boundaries
npm run build
```

Una instalación local puede arrancar sin configuración de Auth y mostrará la pantalla de configuración pendiente. Para usar un proyecto autorizado, copia `.env.example` a `.env.local` e indica la URL, la clave **publishable** y el UUID de la cuenta autorizada. Todo valor `VITE_*` usado por la aplicación es visible en el navegador. Mantén las claves administrativas, las contraseñas y los datos de clientes fuera del entorno público y del repositorio.

## Despliegue

Workers Builds utiliza el Worker `crm-modular-pyme` y la rama `main`. Configura como variables **de compilación** `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` y `VITE_ALLOWED_USER_ID`. El modo `cloudflare` de Vite exige las tres antes de generar archivos. GitHub Actions usa valores sintéticos para verificar ese mismo modo.

Autoriza la cuenta inicial desde Supabase y conserva deshabilitado el registro público. La aceptación de la sesión real desde Android y la entrada en servicio de Contactos se registran por separado en [docs/estado.md](docs/estado.md).
