# Validación de la distribución V2

Fecha de la entrega: **2 de diciembre de 2026**, America/Guayaquil.

## Alcance y ramas

Se creó `desarrollo-jose-V2` desde `desarrollo-jose`, cuyo commit base sigue siendo `635dfbacab391b06e5adb19e89ad41ebad71e31a`. Se conservaron y auditaron los archivos del kit V2 que ya estaban presentes sin seguimiento. No se modificaron `main`, `desarrollo-jose`, la base MySQL de Windows, `.env`, las credenciales de R2 ni las tareas programadas. Los ensayos utilizaron exclusivamente proyectos y volúmenes Docker nuevos.

## Archivos de esta entrega

Nuevos para Git:

- `.gitattributes`, `.dockerignore`, `Dockerfile`, `compose.yaml`.
- `INICIAR-MICRO-CARMITA.cmd`, `DETENER-MICRO-CARMITA.cmd`.
- `README-V2-DEMO.md` y este informe.
- `backend/server-docker.js`, `backend/demo-status.js`, `backend/demo-bootstrap.js`, `backend/demo-seed.js`.
- `scripts/iniciar-demo.ps1`, `scripts/docker/006-permisos.sql`, `scripts/docker/007-listo.sh`.
- `scripts/verificar-demo.cjs`, `scripts/verificar-primer-inicio.ps1`.

Modificados:

- `.gitignore`: exclusión adicional de claves privadas y directorios sensibles.
- `README.md`: enlace a la distribución V2, conservando la documentación técnica.
- `backend/sales.test.cjs`: dos escenarios HTTP usan lotes sin caducidad para evitar depender del reloj real; las pruebas específicas de caducidad mantienen sus fechas controladas.

No se cambiaron dependencias, lockfile, migraciones, servicios funcionales ni el servidor de desarrollo original.

## Datos ficticios

La carga inicial crea 3 proveedores, 5 clientes sin documentos ni teléfonos, 12 productos Demo, 12 lotes, 16 movimientos de inventario, 2 ventas, 1 abono y 1 pedido pendiente con dos líneas. Hay stock bajo y caducidad próxima calculada desde la fecha de Ecuador de la primera carga.

La venta de contado suma $6; la venta fiada suma $12, abonado $5, saldo $7. La caja suma $11. Ventas, asignaciones a lotes, abonos, auditoría y claves de operaciones se generan con los servicios existentes dentro de la transacción general de la carga.

## Pruebas realizadas

| Verificación | Resultado |
| --- | --- |
| `npm test` | **675 aprobadas, 0 fallidas**. |
| Sintaxis JavaScript y PowerShell | Correcta. Se ejecutó el asistente con Windows PowerShell (`powershell.exe`). |
| `docker compose ... config --quiet` | Correcta, sin imprimir configuración privada. |
| Construcción Node.js | Correcta con imagen oficial Node 22 y `npm ci --omit=dev`; instalación de dependencias informó 0 vulnerabilidades. |
| MySQL nuevo aislado | Correcto con imagen oficial `mysql:8.0` (8.0.46 en el ensayo). |
| Esquema | 22 tablas y las cinco versiones exactas 001–005. |
| Administrador | Creado por bootstrap original; segundo aprovisionamiento rechazado sin reemplazar la cuenta. |
| Primer inicio Windows | Generación automática de claves MySQL, entrada simulada mediante SecureString, carga inicial y login real con nombre y contraseña acentuados. |
| API | `/api/health`, login correcto, rechazo de clave incorrecta y sesión autenticada contra MySQL. |
| Catálogo e inventario | Conteos iniciales exactos; movimientos equivalentes al stock restante de lotes. |
| Fiado y caja | Total, abonos, saldo y caja coinciden con los importes anteriores. |
| Pedidos y alertas | Pedido pendiente consultable; alertas de stock bajo y caducidad presentes. |
| Reportes | Respuesta correcta de los siete tipos y generación de PDF de ventas. |
| Persistencia | `down` sin `-v`, nuevo `up`, nueva carga y login: datos conservados. |
| Idempotencia | Se agregó un cliente y se renombró un producto; la carga repetida conservó esos cambios sin duplicar datos. Dos ejecuciones del asistente de inicio también conservaron los conteos. |
| ZIP | Construcción e integración desde una carpeta extraída con espacios, sin `.git` ni `node_modules`. |
| Permisos | Cuenta de aplicación independiente de root, sin DDL ni administración; roles y versiones sin permisos de escritura. |
| Loopback | Inspección de Docker confirma exclusivamente `127.0.0.1:3000`; MySQL no publica puerto al host. |
| Puerto ocupado | Rechazo antes de generar configuración o crear otro volumen; ningún proceso terminado. |
| Archivo privado perdido | Con volumen existente, el inicio rechaza regenerar claves. |
| Inicialización parcial | Un ensayo fallido quedó no saludable y no inició la aplicación; su volumen se conservó. |
| Secretos | Archivos privados ignorados; comparación local de valores privados contra candidatos de publicación sin imprimirlos. |

La prueba de integración principal se ejecutó en `micro-carmita-v2-test-zip`, desde `output/prueba ZIP V2/paquete-v2-fuente`. El mantenimiento reproducible del primer inicio usa proyectos nuevos `micro-carmita-v2-test-inicio-*`. Los ensayos previos `micro-carmita-v2-validation`, `micro-carmita-v2-test-2`, `micro-carmita-v2-test-first` y `micro-carmita-v2-test-unicode` permanecen como volúmenes de prueba; sus contenedores se detuvieron sin borrar datos. Los archivos privados y resultados locales están en `output/`, excluido de Git.

## Errores encontrados y correcciones

1. Dos pruebas HTTP tenían lotes con caducidad fija el 1 de diciembre de 2026. Se corrigieron solo sus datos de prueba; no se alteró la regla de caducidad.
2. La revocación de privilegios iniciales debía considerar el escape del nombre de base utilizado por la imagen MySQL. Se revocan los privilegios de la cuenta exclusiva del contenedor antes de otorgar los necesarios.
3. El aprovisionamiento usa `SELECT ... FOR UPDATE` sobre roles. Se añadió `LOCK TABLES` para esta base sin conceder escritura de roles. Véase [el requisito de MySQL para lecturas con bloqueo](https://dev.mysql.com/doc/refman/8.0/en/innodb-locking-reads.html).
4. Los argumentos de Compose en PowerShell requerían pasar el arreglo explícitamente mediante `-Arguments`; se corrigió y se probaron arranques repetidos.
5. Windows PowerShell podía sustituir caracteres Unicode de stdin por `?`. El JSON del Administrador ahora escapa esos caracteres antes de enviarlos; se comprobó con login real y contraseña acentuada.
6. Tras recrear contenedores, la prueba HTTP podía reutilizar una conexión cerrada. La prueba cierra conexiones y espera disponibilidad HTTP tras reiniciar.
7. La carga anterior detectaba ejecución previa por el nombre de un producto. Se sustituyó por una marca transaccional persistente y un bloqueo, comprobando expresamente que renombrar productos no provoca duplicación.
8. Se añadieron controles de esquema, finalización de inicialización, puerto ocupado, archivo privado perdido, salida de error y publicación exclusiva en loopback. La imagen incluye explícitamente los recursos necesarios y ejecuta Node sin root.

## Verificaciones manuales pendientes

La instalación nueva se comprobó en este equipo con Docker Desktop. Queda la aceptación visual en la computadora concreta del profesor: doble clic, escritura física de la contraseña oculta, apertura automática de su navegador y recorrido de pantallas. La entrada de primera instalación se automatizó para probar SecureString y Unicode; no sustituye esa aceptación visual. Tampoco se simularon todos los fallos de Internet, disco, WSL o hardware de otras computadoras.

La entrega usa HTTP de demostración local. No configura un servicio público en Internet ni copias R2.

## Git y publicación

La entrega se prepara y confirma exclusivamente en `desarrollo-jose-V2`. El hash del commit y el resultado del push se informan al entregar; este documento forma parte de ese commit. No se realiza ningún merge. El comando de publicación es:

```powershell
git push -u origin desarrollo-jose-V2
```

## Procedimiento del profesor

1. Instalar y abrir Docker Desktop con contenedores Linux.
2. Descargar el ZIP de `desarrollo-jose-V2` desde GitHub y extraerlo.
3. Ejecutar `INICIAR-MICRO-CARMITA.cmd`.
4. Crear su Administrador en el primer inicio.
5. Usar `http://127.0.0.1:3000` con esa cuenta.
6. Cerrar con `DETENER-MICRO-CARMITA.cmd`; conservar `.env.demo` y el volumen Docker.

Las instrucciones completas y la solución de errores están en [README-V2-DEMO.md](../README-V2-DEMO.md).
