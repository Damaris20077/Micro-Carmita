// No carga .env: solamente admite la conexion aislada configurada por Compose.
const { crearPool } = require('./database');
const versiones = ['001_auth', '002_catalogo_inventario', '003_pedidos_recepciones', '004_ventas_cobros', '005_finanzas'];
function comprobarDestino(env = process.env) {
  if (env.DB_NAME !== 'micro_carmita_demo' || env.DB_HOST !== 'db' || env.DB_USER !== 'micro_app'
      || env.ALLOW_DEV_SUPERUSER !== 'false') throw new Error('Configuracion de demostracion aislada requerida.');
}
async function comprobarEsquema(pool) {
  const [filas] = await pool.query('SELECT version FROM schema_migrations ORDER BY version');
  const [[tablas]] = await pool.query("SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type='BASE TABLE'");
  if (JSON.stringify(filas.map(f => f.version)) !== JSON.stringify(versiones) || Number(tablas.n) !== 22) {
    throw new Error('Instalacion incompleta: se requieren 22 tablas y las cinco migraciones. Conserve el volumen y revise los registros de db.');
  }
}
async function run() {
  comprobarDestino();
  const pool = crearPool();
  try {
    await comprobarEsquema(pool);
    if (process.argv.includes('--health')) {
      const respuesta = await fetch('http://127.0.0.1:3000/api/health', { signal: AbortSignal.timeout(4000) });
      if (!respuesta.ok || (await respuesta.json()).status !== 'ok') throw new Error('API no disponible.');
    } else {
      const [[row]] = await pool.query('SELECT COUNT(*) AS total FROM usuarios');
      console.log(Number(row.total) === 0 ? 'SIN_USUARIOS' : 'CON_USUARIOS');
    }
  } finally { await pool.end(); }
}
if (require.main === module) run().catch(err => {
  console.error('Error al revisar la instalacion:', err.code || err.message); process.exitCode = 1;
});
module.exports = { comprobarDestino, comprobarEsquema };
