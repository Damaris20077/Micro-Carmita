# Micro Carmita V2: demostración en Windows

Esta edición usa datos ficticios en una base Docker separada llamada `micro_carmita_demo`. La instalación habitual del desarrollador, MySQL de Windows y Cloudflare R2 no intervienen.

## Preparar el equipo una sola vez

1. Instale [Docker Desktop para Windows](https://docs.docker.com/desktop/setup/install/windows-install/). Siga su asistente, incluidos los pasos de WSL 2 o reinicio que solicite. Use contenedores Linux.
2. Abra Docker Desktop y espere a que indique que el motor está funcionando. Docker Desktop es el único programa adicional necesario; no necesita Node.js, MySQL, Git ni VS Code.
3. Descargue [el ZIP de desarrollo-jose-V2](https://github.com/Damaris20077/Micro-Carmita/archive/refs/heads/desarrollo-jose-V2.zip), o abra [la rama V2 en GitHub](https://github.com/Damaris20077/Micro-Carmita/tree/desarrollo-jose-V2) y seleccione **Code → Download ZIP**.
4. Haga clic derecho en el ZIP y elija **Extraer todo**. Entre en la carpeta extraída. No ejecute los archivos dentro del ZIP.

Necesita Internet durante la primera descarga de imágenes y dependencias, espacio disponible para Docker y el puerto 3000 libre. Las siguientes ejecuciones conservan las imágenes y la base local.

## Abrir Micro Carmita

1. Con Docker Desktop abierto, haga doble clic en **INICIAR-MICRO-CARMITA.cmd**.
2. Espere mientras se prepara el sistema. No cierre la ventana durante la instalación. La primera vez puede tardar varios minutos.
3. Cuando lo solicite, escriba su nombre visible, un usuario de 3 a 30 caracteres y una contraseña de 8 a 128 caracteres que no sea común ni predecible. Mientras escribe la contraseña no se muestran sus caracteres. Pulse Enter para confirmar cada campo.
4. El navegador abre **http://127.0.0.1:3000**. Inicie sesión con la cuenta que acaba de elegir. Si el navegador no se abre, escriba esa dirección manualmente.

La cuenta Administrador se crea una sola vez mediante el aprovisionamiento original y scrypt. No hay usuario ni contraseña pública predeterminada. Si una entrada se rechaza, lea el mensaje y vuelva a ejecutar el inicio. No se cargan los datos ficticios antes de crear el Administrador.

## Qué encontrará para la presentación

- 3 proveedores ficticios y 5 clientes inventados, sin cédulas ni teléfonos reales.
- 12 productos identificados con «Demo»: arroz, azúcar, aceite, leche, atún, fideos, galletas, harina, jabón, café, sal y yogur.
- 12 lotes con existencias diferentes; sal y yogur tienen stock bajo. El yogur vence cuatro días después de la primera carga y la leche treinta días después.
- Una venta de contado por **$6,00** y una venta fiada por **$12,00** al cliente Carlos Ejemplo, con un abono de **$5,00** y saldo pendiente de **$7,00**. Los movimientos de caja suman **$11,00**.
- Un pedido pendiente a Distribuidora Ejemplo Norte, con arroz y azúcar.
- Información en inventario, alertas, ventas, fiados, abonos, pedidos, finanzas y reportes; también puede descargar reportes PDF. Si usa filtros por fecha, incluya el día de la primera carga.

Puede registrar nuevas operaciones y editar estos ejemplos. Volver a iniciar no duplica la carga ni reemplaza sus cambios. Las fechas de caducidad se fijan en la primera carga: con el paso de los días los lotes pueden pasar a caducados, como corresponde al sistema.

## Cerrar y volver a abrir

Cerrar el navegador conserva los datos y deja el servidor funcionando. Para detener los servicios, haga doble clic en **DETENER-MICRO-CARMITA.cmd** antes de cerrar Docker Desktop. Para volver a abrirlos, abra Docker Desktop y ejecute otra vez **INICIAR-MICRO-CARMITA.cmd**.

Los datos se guardan en el volumen `micro-carmita-v2-demo_mysql_demo_data`. Las claves MySQL se generan aleatoriamente y se guardan en el archivo privado `.env.demo` de esta carpeta. Conserve ambos: no borre `.env.demo`, no elimine el volumen desde Docker Desktop y no use **Reset / Clean / Purge data**. El script de cierre conserva los volúmenes; nunca ejecuta `down -v`.

Descargar otro ZIP o copiar la carpeta a otra computadora no traslada la base Docker. Para conservar el trabajo en esta computadora, mantenga su instalación y su `.env.demo`. No publique ni comparta ese archivo. Si pierde la contraseña de Administrador, el inicio no la restablece ni sustituye cuentas existentes.

## Si aparece un error

| Mensaje o síntoma | Qué hacer |
| --- | --- |
| Falta Docker o Docker Compose | Instale o actualice Docker Desktop desde el enlace anterior. |
| El motor no está disponible | Abra Docker Desktop, espere y confirme que usa contenedores Linux. |
| Puerto 3000 ocupado | Cierre manualmente la otra aplicación que usa ese puerto y vuelva a iniciar. El asistente no termina procesos ajenos. |
| Falla la descarga o construcción | Revise Internet y el espacio de Docker. Lea el error y vuelva a iniciar cuando se resuelva. |
| Cuenta rechazada | Respete el formato de usuario y elija una contraseña menos común. Vuelva a iniciar; no se crea una cuenta incompleta. |
| Existe volumen pero falta .env.demo | Restaure el archivo privado original. Generar otras claves no recupera el acceso a la base existente. |
| MySQL no está saludable o instalación incompleta | Conserve el volumen y los archivos. Solicite revisión de los registros; no elimine tablas ni intente repetir migraciones manualmente. |
| Navegador cerrado o no abierto | Abra http://127.0.0.1:3000. Si no responde, ejecute otra vez el inicio y lea sus mensajes. |

Para compartir un diagnóstico con el responsable técnico, abra PowerShell en esta carpeta y ejecute:

```powershell
docker compose --project-name micro-carmita-v2-demo --env-file .env.demo -f compose.yaml ps
docker compose --project-name micro-carmita-v2-demo --env-file .env.demo -f compose.yaml logs --tail 80 app
docker compose --project-name micro-carmita-v2-demo --env-file .env.demo -f compose.yaml logs --tail 80 db
```

No comparta `.env.demo` ni la salida completa de `docker inspect` o `docker compose config`, porque pueden contener credenciales.

## Notas para mantenimiento

El Dockerfile usa Node.js 22 oficial, `npm ci --omit=dev` y un usuario sin privilegios root. Compose utiliza MySQL 8.0 oficial, sin publicar su puerto, y publica la aplicación exclusivamente en `127.0.0.1:3000`. El punto de entrada Docker escucha en `0.0.0.0` dentro del contenedor; `backend/server.js` conserva su configuración original. Superusuario permanece deshabilitado. HTTP y `NODE_ENV=development` son exclusivamente para esta demostración local; esta configuración no se ofrece para acceso público en Internet.

Los SQL originales 001–005 se montan individualmente en `/docker-entrypoint-initdb.d`; el SQL de desarrollo no se monta. La imagen MySQL ejecuta esos archivos solo al inicializar un directorio de datos vacío. Después, `006-permisos.sql` limita `micro_app` a lectura y las escrituras necesarias sobre tablas operativas, sin permisos DDL, administración ni escritura en roles o versiones. Incluye `LOCK TABLES` sobre esta base para los `SELECT ... FOR UPDATE` del aprovisionamiento original; [MySQL exige ese permiso o privilegios de escritura para esos bloqueos](https://dev.mysql.com/doc/refman/8.0/en/innodb-locking-reads.html). `007-listo.sh` deja una marca de inicialización terminada en el volumen. Una inicialización interrumpida no se repara borrando datos ni se marca automáticamente como válida. Véase [el comportamiento de inicialización de la imagen oficial](https://hub.docker.com/_/mysql).

Compose espera al MySQL saludable; el control de salud de la aplicación comprueba la conexión real, las 22 tablas, las cinco versiones exactas y `/api/health`. Esta combinación evita confundir una respuesta HTTP con una base preparada. Véase [el orden de inicio de Compose](https://docs.docker.com/compose/how-tos/startup-order/).

El adaptador `demo-bootstrap.js` recibe los datos por entrada estándar y llama a `bootstrap.js`: no incluye la contraseña en argumentos ni variables de configuración de los contenedores. La carga inicial completa usa una transacción y un bloqueo MySQL. Las ventas y el abono reutilizan los servicios existentes dentro de esa transacción. La marca `micro_carmita_demo_seed_v1` queda en `venta_operaciones`, conservando las 22 tablas y las cinco versiones. Renombrar productos no invalida la marca. Si se encuentran productos Demo anteriores sin marca, la carga se detiene para revisión, sin reemplazarlos.

Para validar Compose sin imprimir secretos:

```powershell
docker compose --env-file .env.demo -f compose.yaml config --quiet
```

`scripts/verificar-demo.cjs` es una prueba de mantenimiento para una base NUEVA de un proyecto separado `micro-carmita-v2-validation` o `micro-carmita-v2-test-*`; requiere Node.js solo en el equipo del desarrollador. No debe ejecutarse sobre la instalación del profesor. Prueba aprovisionamiento, login, restricciones, catálogo, saldos, reportes, PDF, publicación loopback, reinicio y carga repetida. Conserva sus volúmenes de prueba. Los resultados concretos de esta entrega se documentan en [VALIDACION-V2-DEMO.md](docs/VALIDACION-V2-DEMO.md).

Para comprobar de forma reproducible el primer inicio en un proyecto Docker nuevo (requiere puerto 3000 libre):

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/verificar-primer-inicio.ps1
```

Esta prueba genera una contraseña aleatoria con un carácter acentuado, simula la entrada protegida, comprueba el login y los 12 productos, y detiene sus contenedores sin borrar el volumen. No es un paso que deba ejecutar el profesor.
