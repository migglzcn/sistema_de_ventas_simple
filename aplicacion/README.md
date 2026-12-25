# CRM de Ventas

Aplicación local en español para Windows de 64 bits. La carpeta de entrega incluye el instalador, una guía de cuatro páginas y una imagen de la demostración. Para ejecutar la copia sin instalación se necesita la carpeta completa «Abrir sin instalar».

## Datos

La base SQLite se crea al primer inicio en `%LOCALAPPDATA%\CRM de Ventas\datos\ventas.sqlite`. El instalador y la copia sin instalación usan los mismos datos por perfil de Windows. La base es local, sin sincronización entre equipos, inicio de sesión propio ni cifrado adicional. El acceso depende de los permisos de Windows. Mantén los respaldos bajo el mismo cuidado que los registros de venta.

- Los importes se almacenan en centavos. Las cantidades usan milésimas de unidad. El descuento es una cantidad fija sobre la venta.
- Se puede vender al público general de contado. El crédito requiere cliente y fecha de vencimiento. Los cobros se contabilizan según su propia fecha.
- Las anulaciones requieren un motivo y se conservan en el historial. Los documentos tienen fines de control interno. La aplicación no procesa pagos bancarios ni genera facturas fiscales.
- La demostración usa otra base en memoria. Al salir se descarta. El directorio de datos de uso real no se distribuye con el programa.
- Al abrir o cambiar el día se mantiene un máximo de siete copias diarias y al cerrar con cambios se actualiza la copia de cierre. Una restauración guarda antes una copia de rescate. Para trasladar la aplicación, exporta un respaldo y restáuralo en el equipo de destino.

## Desarrollo

La interfaz usa React, Lucide y CSS. Electron se comunica mediante un conjunto acotado de operaciones IPC. El proceso principal gestiona SQLite, las transacciones, las copias y los documentos. Los reportes se producen como libros XLSX mediante OOXML y fflate.

Para preparar un entorno de desarrollo nuevo usa Windows x64, Node.js 24, npm, Python 3 con pywin32 y NSIS 3 Unicode. En esta carpeta ejecuta los siguientes comandos según sea necesario.

- `npm install` instala las dependencias en un entorno nuevo.
- `npm run build` compila la interfaz en dist.
- `npm start` abre la interfaz ya compilada con el perfil local. Para trabajar con datos de prueba utiliza la demostración.
- `npm test` valida importes, fechas, estados, anulaciones, reportes, concurrencia y recuperación.
- `npm run test:ui` prueba el recorrido de venta y cobro en un perfil temporal, incluidas las salidas PDF y XLSX. `npm run test:review` captura las pantallas de revisión.
- `npm run package` vuelve a compilar y crea el instalador en entrega. Define la variable MAKENSIS con la ruta de makensis.exe si no está en PATH ni en la caché de electron-builder. Comprueba que la aplicación de prueba está cerrada antes de recompilar.
- Para reconstruir la guía, usa las capturas de `node tests/review.cjs` y `node tests/manual.cjs`, luego ejecuta `python scripts/guia.py` con ReportLab y fuentes Segoe UI. La salida queda en output/pdf.

La compilación entregada utiliza Electron 43.1.0 y SQLite integrada. La distribución contiene sus avisos de licencia y los de las bibliotecas incluidas. El ejecutable y el instalador se distribuyen sin firma de editor.

