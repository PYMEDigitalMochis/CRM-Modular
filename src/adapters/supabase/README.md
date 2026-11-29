# Auth Supabase v0.2

La composición crea un cliente Supabase con la configuración pública validada. El adaptador transmite los eventos de Auth, incluida la sesión inicial persistida, a la aplicación mediante `AuthPort`. `VITE_ALLOWED_USER_ID` controla el acceso visual y la autorización de datos se aplica en Supabase mediante RLS y `crm_private.usuario_autorizado`.

La compilación admite únicamente una clave `sb_publishable_…`. Configura las tres variables Vite en Workers Builds y consulta [el estado y las pruebas](../../../docs/estado.md).
