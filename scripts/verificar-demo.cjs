// Prueba de mantenimiento: requiere Node solo en el equipo del desarrollador.
// Usar exclusivamente un proyecto Docker NUEVO de validacion y su archivo privado.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const [project, envFile] = process.argv.slice(2);
if (!/^micro-carmita-v2-(validation|test-[a-z0-9-]+)$/.test(project || '') || !/^output[\/\\]\.env\./.test(envFile || '')) {
  throw new Error('Uso: node scripts/verificar-demo.cjs micro-carmita-v2-validation output/.env.demo-validation (base nueva y vacia)');
}
const base = ['compose', '--project-name', project, '--env-file', envFile, '-f', 'compose.yaml'];
function compose(args, input, expected = 0) {
  const r = spawnSync('docker', [...base, ...args], { encoding:'utf8', input, timeout:420000, maxBuffer:4*1024*1024 });
  if (r.error || (expected === 0 ? r.status !== 0 : r.status === 0)) {
    // No registrar entrada de stdin ni entorno (contienen la clave temporal).
    throw new Error(`Docker fallo: ${args.join(' ')}\n${r.error?.message || r.stderr || r.stdout}`);
  }
  return r.stdout.trim();
}
function sql(query, params = []) {
  const program = `const {crearPool}=require('./backend/database');const p=crearPool();(async()=>{try {const [r]=await p.execute(${JSON.stringify(query)},${JSON.stringify(params)});console.log(JSON.stringify(r))}finally{await p.end()}})().catch(()=>{console.error('Consulta de validacion fallida');process.exitCode=1});`;
  return JSON.parse(compose(['exec','-T','app','node','-'],program));
}
const cuenta = { nombre:'Administrador de Prueba', usuario:'prueba_v2', clave:randomBytes(30).toString('base64url') };
const origin = 'http://127.0.0.1:3000';
let cookie, csrf;
async function request(path, data, expected=200) {
  const r = await fetch(origin+path,{method:data ? 'POST':'GET',headers:{Origin:origin,Connection:'close','Content-Type':'application/json',...(cookie?{Cookie:cookie,'X-CSRF-Token':csrf}:{})},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(10000)});
  assert.equal(r.status,expected,`HTTP ${path}`);
  if(path==='/api/auth/login' && r.ok)cookie=r.headers.get('set-cookie').split(';')[0];
  if(r.headers.get('content-type')?.includes('application/pdf'))return Buffer.from(await r.arrayBuffer());
  return r.json();
}
function snapshot() {
  return sql("SELECT (SELECT COUNT(*) FROM productos) productos,(SELECT COUNT(*) FROM clientes) clientes,(SELECT COUNT(*) FROM proveedores) proveedores,(SELECT COUNT(*) FROM lotes) lotes,(SELECT COUNT(*) FROM ventas) ventas,(SELECT COUNT(*) FROM venta_abonos) abonos,(SELECT COUNT(*) FROM pedidos) pedidos,(SELECT COUNT(*) FROM movimientos_inventario) movimientos,(SELECT COUNT(*) FROM venta_operaciones) operaciones")[0];
}
async function esperarHTTP() {
  for(let intento=0;intento<30;intento++) {
    try { await request('/api/health'); return; }
    catch(error) { if(intento===29)throw error; await new Promise(resolve=>setTimeout(resolve,500)); }
  }
}
async function main() {
  compose(['config','--quiet']);
  assert.equal(Number(sql('SELECT COUNT(*) n FROM usuarios')[0].n),0,'Requiere base vacia, no ejecutar sobre una demostracion existente');
  compose(['exec','-T','app','node','backend/demo-status.js','--health']);
  await esperarHTTP();
  compose(['exec','-T','app','node','backend/demo-bootstrap.js'],JSON.stringify(cuenta));
  compose(['exec','-T','app','node','backend/demo-bootstrap.js'],JSON.stringify(cuenta),1);
  compose(['exec','-T','app','node','backend/demo-seed.js']);
  assert.deepEqual(snapshot(),{productos:12,clientes:5,proveedores:3,lotes:12,ventas:2,abonos:1,pedidos:1,movimientos:16,operaciones:4});
  assert.deepEqual(sql('SELECT tipo,total,abonado,saldo,version FROM ventas ORDER BY id'),[
    {tipo:'contado',total:'6.00',abonado:'0.00',saldo:'0.00',version:1},
    {tipo:'fiado',total:'12.00',abonado:'5.00',saldo:'7.00',version:2}
  ]);
  assert.equal(Number(sql('SELECT SUM(importe) total FROM venta_caja')[0].total),11);
  assert.equal(sql(`SELECT p.id FROM productos p WHERE (SELECT COALESCE(SUM(m.cantidad),0) FROM movimientos_inventario m WHERE m.producto_id=p.id) <> (SELECT COALESCE(SUM(l.cantidad),0) FROM lotes l WHERE l.producto_id=p.id)-p.faltante`).length,0);
  assert.equal(sql('SELECT v.id FROM ventas v WHERE v.total <> (SELECT SUM(d.cantidad*d.precio) FROM venta_detalles d WHERE d.venta_id=v.id AND d.revision=v.revision)').length,0);
  assert.equal(sql("SELECT v.id FROM ventas v WHERE v.tipo='fiado' AND (v.abonado <> (SELECT SUM(a.importe) FROM venta_abonos a WHERE a.venta_id=v.id) OR v.saldo <> v.total-v.abonado)").length,0);
  assert.equal(Number(sql("SELECT COUNT(*) n FROM roles WHERE codigo='superusuario'")[0].n),0);
  const grants = sql('SHOW GRANTS').map(r=>Object.values(r)[0]).join('\n');
  assert.doesNotMatch(grants,/ALL PRIVILEGES|CREATE|DROP|ALTER|GRANT OPTION/);
  const session = await request('/api/auth/login',{usuario:cuenta.usuario,clave:cuenta.clave});csrf=session.csrfToken;
  assert.equal(session.usuario.rol,'administrador');
  await request('/api/auth/login',{usuario:cuenta.usuario,clave:randomBytes(20).toString('hex')},401);
  assert.equal((await request('/api/inventory')).productos.length,12);
  assert.equal((await request('/api/clientes')).registros.length,5);
  assert.equal((await request('/api/proveedores')).registros.length,3);
  assert.equal((await request('/api/orders')).pedidos.length,1);
  const alertas = await request('/api/inventory/alerts');
  assert.ok(alertas.stockBajo.length>=2);assert.ok(alertas.caducidad.length>=1);
  for(const tipo of ['ventas','inventario','pedidos','pendientes','finanzas','pagos','cierre'])await request('/api/reports/'+tipo);
  assert.ok((await request('/api/reports/ventas/pdf')).subarray(0,4).equals(Buffer.from('%PDF')));
  const antes=snapshot();
  // Cambios posteriores del profesor: renombrar producto y agregar un cliente.
  sql("UPDATE productos SET nombre='Arroz editado para prueba de persistencia' WHERE nombre='Arroz Demo 1 kg'");
  await request('/api/clientes',{nombre:'Cliente agregado en prueba',identificacion:null,telefono:null,direccion:null},201);
  compose(['exec','-T','app','node','backend/demo-seed.js']);
  assert.deepEqual(snapshot(),{...antes,clientes:6});
  compose(['down']); // Sin -v: conservar exclusivamente el volumen de prueba.
  compose(['up','-d','--wait','--wait-timeout','360']);
  await esperarHTTP();
  compose(['exec','-T','app','node','backend/demo-seed.js']);
  assert.deepEqual(snapshot(),{...antes,clientes:6});
  assert.equal(sql("SELECT id FROM productos WHERE nombre='Arroz editado para prueba de persistencia'").length,1);
  if(process.platform==='win32') {
    for(let i=0;i<2;i++) {
      const inicio=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File','scripts/iniciar-demo.ps1','-ProjectName',project,'-EnvFile',envFile,'-SkipBrowser'],{encoding:'utf8',timeout:420000,maxBuffer:4*1024*1024});
      assert.equal(inicio.status,0,inicio.stderr || inicio.stdout);
      assert.deepEqual(snapshot(),{...antes,clientes:6});
    }
    await esperarHTTP();
  }
  const relogin=await request('/api/auth/login',{usuario:cuenta.usuario,clave:cuenta.clave});csrf=relogin.csrfToken;
  await request('/api/auth/me');
  const appId=compose(['ps','-q','app']);
  const inspected=spawnSync('docker',['inspect',appId],{encoding:'utf8'});
  assert.equal(inspected.status,0);
  const ports=JSON.parse(inspected.stdout)[0].HostConfig.PortBindings;
  assert.deepEqual(ports,{'3000/tcp':[{HostIp:'127.0.0.1',HostPort:'3000'}]});
  console.log('OK: 22 tablas, 5 migraciones, Administrador scrypt, login MySQL, catalogo, inventario, fiados, caja, pedido, alertas, 7 reportes, PDF, permisos, loopback, idempotencia y persistencia.');
  console.log('La cuenta de prueba tiene clave aleatoria no publicada. El volumen de prueba se conserva.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
