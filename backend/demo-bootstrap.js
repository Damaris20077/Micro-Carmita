// Adaptador Docker: conserva bootstrap, validacion y scrypt originales.
const { aprovisionar } = require('./bootstrap');
const { comprobarDestino } = require('./demo-status');
async function run() {
  comprobarDestino();
  process.stdin.setEncoding('utf8');
  let entrada = '';
  for await (const parte of process.stdin) {
    entrada += parte;
    if (entrada.length > 4096) throw new Error('Entrada demasiado grande.');
  }
  const { nombre, usuario, clave } = JSON.parse(entrada.replace(/^\uFEFF/, ''));
  await aprovisionar({ args: [], env: { ...process.env, BOOTSTRAP_NAME: nombre, BOOTSTRAP_USER: usuario, BOOTSTRAP_PASSWORD: clave } });
  console.log('Administrador creado.');
}
run().catch(error => {
  console.error(error.etapa ? error.message : 'No se pudo leer la configuracion del Administrador.');
  process.exitCode = 1;
});
