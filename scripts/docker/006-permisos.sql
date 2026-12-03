-- La imagen oficial crea micro_app con ALL sobre la base; limitarlo tras migrar.
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'micro_app'@'%';
-- FOR UPDATE sobre roles requiere LOCK TABLES sin permitir modificar los roles.
GRANT SELECT, LOCK TABLES ON `micro\_carmita\_demo`.* TO 'micro_app'@'%';
GRANT INSERT, UPDATE ON micro_carmita_demo.usuarios TO 'micro_app'@'%';
GRANT INSERT, UPDATE ON micro_carmita_demo.sesiones TO 'micro_app'@'%';
GRANT INSERT ON micro_carmita_demo.auditoria_usuarios TO 'micro_app'@'%';
GRANT INSERT, UPDATE ON micro_carmita_demo.clientes TO 'micro_app'@'%';
GRANT INSERT, UPDATE ON micro_carmita_demo.proveedores TO 'micro_app'@'%';
GRANT INSERT, UPDATE ON micro_carmita_demo.productos TO 'micro_app'@'%';
GRANT INSERT, UPDATE ON micro_carmita_demo.lotes TO 'micro_app'@'%';
GRANT INSERT ON micro_carmita_demo.movimientos_inventario TO 'micro_app'@'%';
GRANT INSERT, UPDATE ON micro_carmita_demo.pedidos TO 'micro_app'@'%';
GRANT INSERT, UPDATE ON micro_carmita_demo.pedido_detalles TO 'micro_app'@'%';
GRANT INSERT ON micro_carmita_demo.recepciones TO 'micro_app'@'%';
GRANT INSERT ON micro_carmita_demo.recepcion_detalles TO 'micro_app'@'%';
GRANT INSERT, UPDATE ON micro_carmita_demo.ventas TO 'micro_app'@'%';
GRANT INSERT ON micro_carmita_demo.venta_detalles TO 'micro_app'@'%';
GRANT INSERT ON micro_carmita_demo.venta_lotes TO 'micro_app'@'%';
GRANT INSERT ON micro_carmita_demo.venta_abonos TO 'micro_app'@'%';
GRANT INSERT ON micro_carmita_demo.venta_caja TO 'micro_app'@'%';
GRANT INSERT ON micro_carmita_demo.venta_historial TO 'micro_app'@'%';
GRANT INSERT ON micro_carmita_demo.venta_operaciones TO 'micro_app'@'%';
GRANT INSERT ON micro_carmita_demo.movimientos_financieros TO 'micro_app'@'%';
