// Entry point exclusivo de la demostracion en Docker. El servidor local original no se modifica.
require('./demo-status').comprobarDestino();
const { crearApp } = require('./app');
const { crearPool } = require('./database');
const { crearRepositorio } = require('./auth-repository');
const { crearInventarioRepositorio } = require('./inventory-repository');
const { crearPedidosRepositorio } = require('./order-repository');
const { crearVentasRepositorio } = require('./sales-repository');
const { crearFinanzasRepositorio } = require('./finance-repository');
const { crearReportesRepositorio } = require('./report-repository');

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT invalido.');
const origin = process.env.APP_ORIGIN;
if (origin !== 'http://127.0.0.1:3000' || process.env.NODE_ENV !== 'development'
    || process.env.ALLOW_DEV_SUPERUSER === 'true') {
  throw new Error('Esta distribucion solo admite demostracion local sin Superusuario.');
}
const pool = crearPool();
const app = crearApp({
  repository: crearRepositorio(pool),
  inventoryRepository: crearInventarioRepositorio(pool),
  orderRepository: crearPedidosRepositorio(pool),
  salesRepository: crearVentasRepositorio(pool),
  financeRepository: crearFinanzasRepositorio(pool),
  reportRepository: crearReportesRepositorio(pool),
  production: false, origin, allowSuperuser: false
});
const server = app.listen(port, '0.0.0.0', () => console.log('Micro Carmita demo escuchando en el contenedor.'));
server.on('error', error => { console.error(error.message); process.exitCode = 1; pool.end(); });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => pool.end()));
