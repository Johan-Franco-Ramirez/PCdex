# Catálogo consolidado de PCdex

Se preparó un catálogo local con 74 componentes: se conservaron sin cambios los 40 registros obtenidos de la API local y se añadieron componentes de la lista aportada y de la muestra anterior. Se identificaron 14 coincidencias por nombre normalizado y categoría; el registro de coincidencias conserva los IDs descartados y el ID preservado. No se asegura que modelos escritos de manera distinta no sean duplicados.

El archivo con nombre histórico `catalogo-verificado.json` incluye ahora datos provisionales: ese nombre no significa que los 74 registros estén contrastados con fabricantes. Los precios presentes son de demostración; muchos de los componentes nuevos no tienen precio. Las rutas de imagen aportadas son ubicaciones previstas, no prueban que exista una imagen. La interfaz puede mostrar una ilustración genérica cuando falta.

Se conservan por separado la muestra original de ocho registros, el JSON aportado completo, la copia de 40 registros y las coincidencias. Algunos campos aportados no caben en el esquema vigente y se conservaron únicamente en el JSON original. Las conversiones realizadas se limitan a equivalencias de nombre y cantidad de módulos; no se convirtió MT/s a MHz ni TDP de GPU a potencia de consumo sin validación.

El catálogo preparado pasó el validador de componentes del backend para 74 elementos. La comparación confirmó que los 40 registros originales, con IDs y campos, siguen íntegros. No se importó a MySQL ni se actualizó la página: la API actual sirve los datos de la base. El importador existente tiene efectos adicionales y no debe ejecutarse sobre datos útiles sin revisar respaldo, destino e historial de migraciones. Las pruebas reales de autenticación Google y la integración con `main` siguen pendientes.

En la copia original, el filtro de catálogo dejó de depender de los datos estáticos por defecto; las pruebas del frontend y su compilación pasaron. La API que ya estaba corriendo respondió con 40 elementos. El frontend compilado no se desplegó al contenedor. Al consultar GitHub, main estaba en a52222203f20154b327cf7d3ba58ad6f52bfab01, más reciente que la referencia de la integración aislada; aún no se ha comparado ni integrado esa nueva referencia.

Comparación remota posterior: se obtuvo main a522222 y se comparó con b5a601d. La diferencia comprende el merge #14 y su commit para enlaces a tiendas; afecta siete archivos de catálogo, frontend y pruebas. Esos cambios todavía no se han combinado ni probado con la rama local.

## Actualización posterior: importación y revisión

El catálogo se reunió en un único JSON válido: `components` contiene 74 registros y `fuentes` conserva los datos aportados, provisionales, muestra de ocho y coincidencias. JSON no admite comentarios. Las copias separadas se trasladaron a `backups/catalogo-consolidado-20261118`, ignorado por Git. Las afirmaciones anteriores de que no se importó describen el estado anterior a esta actualización.

Se creó un respaldo privado MySQL; no se ha comprobado su restauración. En MySQL aislado se probó el importador y quedaron 74 componentes junto con una cuenta ficticia. Después se importó a la base local: el importador conservó los 40 IDs existentes y ambas rutas de API respondieron con 74. No se aplicaron migraciones a la base local.

Las coincidencias por nombre no prueban automáticamente que las fichas sean idénticas. Las fuentes originales se conservaron y quedan posibles variantes y diferencias técnicas por revisar. En particular, en la fuente previa los Ryzen 5 5600 y 7600 tienen TDP 88 W, mientras AMD indica 65 W de TDP predeterminado para ambos; el i5-12400F figura con 3,5 GHz y 117 W en la ficha anterior, mientras Intel documenta frecuencia base de 2,5 GHz, potencia base de 65 W y potencia turbo máxima de 117 W. La base existente no se modificó para cambiar esas cifras, pues la distinción entre TDP y potencia máxima afecta el cálculo y debe resolverse con pruebas.

Fuentes: https://www.amd.com/en/support/downloads/drivers.html/processors/ryzen/ryzen-5000-series/amd-ryzen-5-5600.html ; https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-5-7600.html ; https://www.intel.com/content/www/us/en/products/sku/134587/intel-core-i512400f-processor-18m-cache-up-to-4-40-ghz/specifications.html .

La cuenta supportpcdex@gmail.com existe y está vinculada a Google, pero aún no tiene rol ADMIN ni segundo factor configurado. Google OAuth bloquea actualmente a administradores antes de la comprobación TOTP; no se cambió el rol para evitar bloquear el acceso. El remitente SMTP coincide y tiene contraseña configurada; no se enviaron correos ni se comprobó la entrega real. El registro y el correo de recuperación siguen sujetos a sus respectivas implementaciones y pruebas.

La copia aislada de integración muestra 42 rutas conflictivas iniciales entre las referencias originales, seis marcadas como resueltas y 36 pendientes. GitHub main avanzó después de la referencia usada en esa integración, por lo que el resultado debe revisarse nuevamente al integrarla.

Limpieza posterior: el catálogo y las reglas de demostración usadas solo por las pruebas fueron trasladados a fixtures históricos bajo backend/tests. Una ficha demo sin ruta se conservó en docs/seguimiento. El constructor activo continúa consultando la API. Pasaron npm test, test:store-links y build; las ofertas y benchmarks demo activos todavía permanecen en frontend y no se reconstruyeron contenedores.

Ofertas y benchmarks de demostración trasladados al endpoint GET /api/demo en backend; la interfaz los solicita por HTTP y conserva avisos de simulación. Los archivos antiguos se conservaron en la referencia histórica. Pasaron el build y pruebas del frontend, build de imagen backend y prueba HTTP aislada de cuatro ofertas y tres benchmarks. Los contenedores en ejecución no se reiniciaron; la versión activa aún no incluye la ruta nueva.

La ficha de componentes ahora traduce los nombres técnicos del esquema, añade unidades conocidas y ofrece explicaciones breves sin cambiar los datos de la API. Campos desconocidos conservan su valor. Pasaron npm test y el build de frontend. El contenedor activo aún no se reconstruyó; se requiere actualizarlo para ver la ficha nueva.

## Ejemplo de variante A-RGB — 25 de noviembre de 2026

El archivo de ejemplo contiene 75 registros al añadir ARCTIC Liquid Freezer III Pro 240 A-RGB Black ACFRE00182A, sin precio y sin atribuir sockets o montaje no modelados. No se importó a la base; el conteo activo requiere comprobarse. Ver [motor](motor-compatibilidad-2026-11-18.md).

## Información aportada y fichas de referencia — 25 de noviembre de 2026

Se conserva íntegro el texto recibido del usuario en informacion-aportada-hardware-2026-11-25.txt. Es material aportado, no una certificación de todas sus afirmaciones ni de precios o disponibilidad. En el JSON de ejemplo se añadieron 17 referencias documentales bajo fuentes.fichasInvestigadas20261125, vinculadas a IDs existentes y con enlaces oficiales, valores revisados y notas sobre SKU, variantes o condiciones. La página oficial de Crucial no se pudo leer durante esta revisión y esa ficha está marcada como no verificada. Los enlaces de tiendas se conservan en el material aportado y en revision-fuentes-2026-11-25.md; no se incorporaron precios sin fecha ni comprobación.

Se corrigió en el ejemplo la frecuencia base del Ryzen 5 7600 a 3,8 GHz según AMD, y se añadieron NVMe y SATA a la lista de referencia de MSI B550M PRO-VDH WIFI según MSI. No se verifican ranura, longitud, ni restricciones de CPU o puertos compartidos solo por aparecer la interfaz. Fuentes: https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-5-7600.html y https://www.msi.com/Motherboard/B550M-PRO-VDH-WIFI/Specification . Los 75 IDs y las fuentes históricas se conservaron.

Los valores adicionales son documentales: ni la API ni el motor los cargan desde fuentes.fichasInvestigadas20261125; se requiere diseñar y probar persistencia, procedencia y representación antes de poder usarlos. El catálogo de ejemplo todavía registra TDP 88 W para los Ryzen 5 7600 y 5600 mientras AMD indica 65 W: no se cambió ese campo porque alimenta la fórmula provisional de potencia. Esto es una discrepancia conocida, no un dato verificado, y debe resolverse separando TDP de potencia estimada.

La API en ejecución consulta MySQL, no el archivo de ejemplo. No se actualizó la base ni se importaron los nuevos datos. Además, import-json conserva IDs existentes y no actualiza sus fichas: ejecutar una importación ordinaria no aplicaría las correcciones a esos registros. Se requiere preparar comparación, respaldo recuperable, estrategia de actualización y prueba aislada antes de escribir datos existentes. No se aplicaron migraciones ni se reiniciaron servicios.

Pruebas: validador de 75 ejemplos, 15 pruebas focalizadas, tres pruebas unitarias, compilación de imagen backend y tres pruebas API con Prisma simulado en contenedor sin red. No se comprobó la API contra la base real ni la pantalla. Los resultados no verifican todos los datos aportados.

Tareas propuestas para Jira (no creadas):
- Especificaciones trazables: diseñar campos por categoría y fuentes por SKU; pasos: identificar referencias exactas, conservar valores y unidades, añadir almacenamiento seguro y probar serialización; aceptación: cada dato visible identifica su procedencia y los desconocidos no se inventan; dependencias: esquema compatible y plan de base segura.
- Conciliación de catálogo: comparar base y archivo por ID, preparar cambios campo por campo y respaldo, ensayar en base aislada; aceptación: registros existentes actualizados solo de forma revisada, sin borrar datos ni duplicar variantes; dependencias: referencias confirmadas y entorno de prueba.

## Fuentes en la respuesta de catálogo — 25 de noviembre de 2026

Las rutas de catálogo incluyen referencia_fabricante solo con identidad coincidente; el dato se lee del JSON documental empaquetado y no cambia specs ni base. La nueva interfaz muestra la referencia y sus condiciones. La consulta de solo lectura encontró 74 piezas activas y 16 identidades de referencia coincidentes; la A-RGB está ausente. Servicios activos siguen en la versión anterior. Ver [motor](motor-compatibilidad-2026-11-18.md).

## Actualización transaccional de tres fichas — 25 de noviembre de 2026

Con respaldo restaurado de prueba y ensayo aislado se actualizó CPU-1 (3,8 GHz), se añadieron NVMe/SATA a B550M y se creó la variante ARCTIC A-RGB sin precio. La API de lectura mostró 75 y el comparador mostró cero diferencias en los campos que compara. El TDP provisional de 88 W no se corrigió. La vista de prueba :18082 muestra 75 piezas y referencias; el servicio anterior sigue activo. Ver [motor](motor-compatibilidad-2026-11-18.md).
