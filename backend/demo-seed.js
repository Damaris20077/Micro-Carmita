// Solo para la base aislada micro_carmita_demo. Datos 100 % ficticios.
const { crearPool } = require('./database');
const { comprobarDestino, comprobarEsquema } = require('./demo-status');
const { createHash } = require('node:crypto');
const marca = 'micro_carmita_demo_seed_v1';

const proveedores = [
  ['Distribuidora Ejemplo Norte', null],
  ['Alimentos de Prueba Sierra', null],
  ['Mayorista Demo Central', null]
];
const clientes = ['Ana Prueba', 'Carlos Ejemplo', 'Lucía Demostración', 'Pedro Ficticio', 'María Simulada'];
const productos = [
  ['Arroz Demo 1 kg','Granos',1.10,1.50,0,40,null],
  ['Azúcar Demo 1 kg','Granos',1.00,1.40,0,35,null],
  ['Aceite Demo 1 L','Aceites',2.90,4.00,1,24,null],
  ['Leche Demo 1 L','Lácteos',1.10,1.50,1,25,30],
  ['Atún Demo 170 g','Conservas',1.45,2.00,2,22,null],
  ['Fideos Demo 400 g','Pastas',0.65,1.00,2,34,null],
  ['Galletas Demo 6 unidades','Golosinas',0.75,1.25,2,18,120],
  ['Harina Demo 1 kg','Granos',0.80,1.20,0,16,null],
  ['Jabón Demo 200 g','Limpieza',0.90,1.30,2,15,null],
  ['Café Demo 100 g','Bebidas',2.30,3.50,1,10,null],
  ['Sal Demo 1 kg','Granos',0.40,0.70,0,2,null],
  ['Yogur Demo 200 ml','Lácteos',0.60,0.95,1,2,4]
];

async function run() {
  comprobarDestino();
  const pool = crearPool();
  let conn;
  try {
    conn = await pool.getConnection();
    await comprobarEsquema(conn);
    const [[lock]] = await conn.query("SELECT GET_LOCK('micro_carmita_demo_seed',30) AS adquirido");
    if (Number(lock.adquirido) !== 1) throw new Error('Otra carga de demostracion esta en curso.');
    await conn.beginTransaction();
    const [[cuenta]] = await conn.query("SELECT id FROM usuarios WHERE rol='administrador' AND activo=1 ORDER BY id LIMIT 1");
    if (!cuenta) throw new Error('Cree primero un Administrador con bootstrap.');
    const [[previo]] = await conn.execute('SELECT COUNT(*) AS n FROM venta_operaciones WHERE clave=?', [marca]);
    if (Number(previo.n) > 0) {
      await conn.rollback();
      console.log('Datos ficticios ya presentes: se conservan sin duplicarlos.');
      return;
    }
    const [[existente]] = await conn.query("SELECT COUNT(*) AS n FROM productos WHERE nombre LIKE '%Demo%'");
    if (Number(existente.n)) throw new Error('Existen productos Demo sin marca de carga completa. Revisar sin borrar ni reemplazar datos.');
    const proveedorIds = [];
    for (const [nombre, identificacion] of proveedores) {
      const [r] = await conn.execute('INSERT INTO proveedores(nombre, identificacion) VALUES (?,?)', [nombre, identificacion]);
      proveedorIds.push(r.insertId);
    }
    const clienteIds = [];
    for (const nombre of clientes) {
      const [r] = await conn.execute('INSERT INTO clientes(nombre) VALUES (?)',[nombre]);
      clienteIds.push(r.insertId);
    }
    const ids = [];
    const fechaIngreso = require('../date-formatter').hoy();
    const fechaBase = Date.parse(fechaIngreso + 'T00:00:00Z');
    for (let i=0; i<productos.length; i++) {
      const [nombre,categoria,compra,venta,prov,cantidad,dias] = productos[i];
      const proveedor = proveedorIds[prov];
      const [r] = await conn.execute('INSERT INTO productos(nombre,categoria,precio_compra,precio_venta,proveedor_id) VALUES (?,?,?,?,?)', [nombre,categoria,compra,venta,proveedor]);
      const productoId = r.insertId;
      ids.push(productoId);
      const caducidad = dias === null ? null : new Date(fechaBase + dias*86400000).toISOString().slice(0,10);
      const [l] = await conn.execute('INSERT INTO lotes(producto_id,proveedor_id,codigo,cantidad,precio_compra,fecha_ingreso,caducidad) VALUES (?,?,?,?,?,?,?)', [productoId,proveedor,`DEMO-${String(i+1).padStart(3,'0')}`,cantidad,compra,fechaIngreso,caducidad]);
      await conn.execute("INSERT INTO movimientos_inventario(producto_id,usuario_id,tipo,cantidad,stock_antes,stock_despues,motivo,detalle) VALUES (?,?,'alta',?,0,?,'Carga inicial de demostracion',?)", [productoId,cuenta.id,cantidad,cantidad,JSON.stringify({origen:'demostracion',lote_id:l.insertId})]);
    }

    // Reutiliza las reglas de ventas, caja, abonos y auditoria dentro de la
    // transaccion global de la carga. No inicia transacciones anidadas.
    const { crearVentasRepositorio } = require('./sales-repository');
    const { crearVentasServicio } = require('./sales-service');
    const repo = crearVentasRepositorio(conn);
    repo.transaction = fn => fn(repo);
    const servicio = crearVentasServicio(repo);
    const actor = { id: cuenta.id, rol: 'administrador', activo: true };
    const detalles = items => items.map(([i,cantidad]) => ({ productoId: ids[i], cantidad, precio: productos[i][3] }));
    await servicio.crear(actor, { clave:'demo_contado_v1', tipo:'contado', clienteId:clienteIds[0], detalles:detalles([[0,2],[3,2]]) });
    const fiado = await servicio.crear(actor, { clave:'demo_fiado_v1', tipo:'fiado', clienteId:clienteIds[1], detalles:detalles([[2,2],[4,2]]) });
    await servicio.abonar(actor, fiado.id, { clave:'demo_abono_v1', importe:5 });
    const [pedido] = await conn.execute("INSERT INTO pedidos(proveedor_id,creado_por,estado,observaciones) VALUES (?,?,'Pendiente','Pedido ficticio para la presentacion')", [proveedorIds[0],cuenta.id]);
    await conn.execute('INSERT INTO pedido_detalles(pedido_id,producto_id,cantidad,precio_compra) VALUES (?,?,?,?)',[pedido.insertId,ids[0],20,productos[0][2]]);
    await conn.execute('INSERT INTO pedido_detalles(pedido_id,producto_id,cantidad,precio_compra) VALUES (?,?,?,?)',[pedido.insertId,ids[1],15,productos[1][2]]);
    await conn.execute('INSERT INTO venta_operaciones(usuario_id,clave,contenido_hash,respuesta) VALUES (?,?,?,?)',
      [cuenta.id,marca,createHash('sha256').update(marca).digest('hex'),JSON.stringify({origen:'demostracion',version:1})]);
    await conn.commit();
    console.log('Datos ficticios creados: 3 proveedores, 5 clientes, 12 productos, 12 lotes, 2 ventas, 1 abono y 1 pedido pendiente.');
  } catch(e) {
    if (conn) await conn.rollback();
    throw e;
  } finally {
    if (conn) {
      try { await conn.query("SELECT RELEASE_LOCK('micro_carmita_demo_seed')"); }
      finally { conn.release(); }
    }
    await pool.end();
  }
}
run().catch(e=>{console.error('Error al sembrar datos ficticios:',e.message);process.exitCode=1;});
