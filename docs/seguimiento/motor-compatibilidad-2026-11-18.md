# Motor de compatibilidad — revisión inicial del 18 de noviembre de 2026

## Alcance y arquitectura

Se evaluó el prompt aportado como propuesta, no como datos técnicos verificados. Se conserva React/Vite, Express/TypeScript, Prisma y MySQL. La decisión determinista permanece en backend/src/compatibility.ts y la interfaz consume los resultados; no se añadió IA ni se cambió el esquema o la base de datos.

El contrato actual mantiene COMPATIBLE, INCOMPATIBLE y UNVERIFIED. Las etiquetas y prioridades ampliadas del prompt se dejan para una etapa posterior con una estrategia de compatibilidad de clientes. La selección actual exige ocho categorías y no contempla todavía varias GPU o configuraciones sin GPU dedicada.

## Cambio realizado

La regla Generación / chipset ya no marca incompatible una generación ausente de supportedGenerations: muestra UNVERIFIED y pide consultar el modelo y la BIOS en la lista del fabricante. Una coincidencia en la lista de referencia conserva el estado anterior, pero su mensaje indica que se debe confirmar el procesador exacto y la BIOS. Esto no verifica automáticamente ni el modelo concreto ni la BIOS y no transforma el resultado global en una garantía de compatibilidad.

ASUS indica que deben comprobarse el modelo exacto de CPU y la BIOS en la lista de soporte: https://www.asus.com/global/support/faq/1043883/ .

## Hallazgos pendientes

- Las dos rutas de compatibilidad usan fórmulas diferentes para potencia: (TDP CPU + potencia GPU + 80) × 1,25 en el motor usado por el constructor; CPU + GPU + 100 frente al 80 % de la fuente en v1. Ejemplo con CPU 120 W y GPU 320 W: 650 W frente a 675 W. No se unificaron. Son estimaciones, no mediciones ni garantías; deben revisarse campos, contratos y pruebas antes de cambiar resultados. Corsair distingue TDP de consumo y picos: https://www.corsair.com/us/en/s/power-supply-calculator .
- Las especificaciones actuales no incluyen versión BIOS, conectores eléctricos, picos, altura RAM o montaje de radiador. No se infieren; las categorías avanzadas del prompt requieren diseño y fuentes adicionales. M.2 es formato, no garantía de protocolo: https://www.kingston.com/en/ssd/ssd-faq .
- Un resultado COMPATIBLE del contrato existente solo cubre las reglas y datos disponibles: no significa que BIOS, conectores o dimensiones sin datos estén comprobados. Falta revisar un estado global más conservador sin romper clientes y recomendación.
- El prompt menciona especificaciones completas de 17 categorías, pero el texto recibido las resume y remite a material original no incluido. No se declara cobertura completa.
- El catálogo contiene datos provisionales con discrepancias técnicas documentadas; no se cambiaron datos existentes ni se ejecutaron migraciones.

## Pruebas y despliegue

Las tres pruebas nuevas cubren una generación no listada, límites inclusivos de longitud y altura, y una dimensión ausente. Las pruebas unitarias existentes del backend pasaron (3); también pasaron las pruebas API v1 con Prisma simulado (3) y la construcción de la imagen backend. No se reiniciaron contenedores: la aplicación activa puede seguir usando la regla anterior hasta actualizarse y probarse de extremo a extremo.

## Propuesta Jira (no creada)

Descripción: evolucionar el motor determinista sin afirmar compatibilidad para datos no comprobados. Pasos: definir estados por regla y precedencia; conciliar fórmulas de potencia y unidades; diseñar datos de BIOS, conectores y dimensiones con fuentes y migración segura; probar límites, datos ausentes y ambos contratos. Aceptación: resultados trazables, comportamiento de clientes probado, discrepancias resueltas y sin pérdida de datos. Dependencias: fuentes verificadas, entorno aislado y autorización específica para migraciones que puedan perder datos.
## Prioridad: almacenamiento y alcance visible — 18 de noviembre

Se detectó que discos de la base usan una interfaz como `PCIe 4.0 x4 NVMe`, mientras otras fichas de placa usan `NVMe`. Una comparación textual desigual no demuestra incompatibilidad: la regla ahora devuelve UNVERIFIED y pide revisar protocolo, ranura y tamaño. Una coincidencia exacta mantiene el estado anterior e indica que se comprueben también las conexiones; no constituye garantía total. Se conservó el contrato de la API y no se modificaron datos.

La interfaz del constructor presenta el estado COMPATIBLE como «Compatible con las reglas comprobadas» y advierte que BIOS, conectores y otros aspectos pueden quedar sin comprobar. Se actualizó la expectativa de la prueba de navegador; el recorrido que escribe en base no se ejecutó.

Pruebas: cuatro pruebas focalizadas, incluidas interfaz expresada de otra forma y datos ausentes; tres pruebas unitarias, incluido el recomendador; tres pruebas API v1 con datos simulados en contenedor sin red; build de frontend y de la imagen backend. No se reiniciaron contenedores y la aplicación activa puede seguir usando el código anterior.

La potencia sigue como prioridad abierta: unificar o convertir sus resultados a advertencias sin adaptar ambos recomendadores y el guardado alteraría su comportamiento. Antes se deben definir supuestos y pruebas compartidas. Los 36 conflictos de la copia aislada no se consideran resueltos por estos cambios.

## Potencia y refrigeración — 19 de noviembre de 2026

Ambas rutas utilizan ahora una sola estimación provisional: TDP registrado de CPU más potencia registrada de GPU más 100 W de otros componentes, comparado con el 80 % de la fuente. En el ejemplo 120 W + 320 W, ambas calculan 675 W como referencia. Este cambio eleva el umbral anterior del constructor en ese ejemplo: es intencional, no una medición. Intel distingue potencia base y máxima turbo: https://www.intel.com/content/www/us/en/products/sku/134587/intel-core-i512400f-processor-18m-cache-up-to-4-40-ghz/specifications.html . No se conocen picos ni conectores; consulta recomendaciones del fabricante: https://www.corsair.com/us/en/s/power-supply-calculator .

Si falta un dato o la fuente queda por debajo de la referencia, el estado de potencia es UNVERIFIED, no una incompatibilidad física confirmada. En v1 compatible sigue siendo false, pero el diagnóstico de potencia pasa de errores a advertencias: es un cambio observable de contrato que los clientes deben tener en cuenta. Cumplir la estimación no garantiza seguridad eléctrica. El recomendador clásico ahora busca una fuente siguiente si la primera requiere revisión; continúa exigiendo una selección final compatible con las reglas existentes.

La altura máxima del gabinete solo se compara con refrigeradores de aire. Un AIO u otro tipo no confirmado queda UNVERIFIED para esa regla hasta conocer radiador y montaje. No se modificó el esquema, catálogo, base o contenedores activos.

Pruebas: seis pruebas focalizadas más una de regresión del recomendador; tres unitarias existentes; compilación de imagen backend; tres pruebas API v1 con Prisma simulado en contenedor sin red, incluyendo comparación de ambas rutas a 650, 674, 675 y 676 W y dato de CPU ausente. Una primera prueba HTTP falló por una expectativa del texto anterior; se corrigió y pasó. La prueba HTTP final utilizó el archivo de prueba actualizado en un contenedor temporal. No se probó la ruta contra MySQL real ni se reinició la aplicación.

Siguen pendientes potencia máxima de CPU, picos, conectores, BIOS, ranuras y radiadores con fuentes estructuradas; la heurística no debe venderse como garantía de compatibilidad. Los conflictos Git siguen pendientes. Para activar los cambios habrá que actualizar Docker y probar el recorrido completo conservando el volumen.

## Sockets, memoria y BIOS — 23 de noviembre de 2026

Se explicó en la regla de generación que la BIOS o UEFI inicia el hardware antes del sistema operativo y que se debe consultar el modelo exacto de placa y procesador. No se afirma que haya que actualizarla ni se infiere la versión instalada; el esquema sigue sin almacenar versión ni lista de soporte por modelo. ASUS: https://www.asus.com/global/support/faq/1043883/ .

Las comparaciones CPU/placa, RAM y anclaje de refrigeración ignoran diferencias de mayúsculas y espacios exteriores; no equiparan modelos diferentes. DDR4 y DDR5 siguen siendo incompatibles; fuente: https://www.kingston.com/en/blog/pc-performance/ddr-memory-generation-differences .

Para refrigeradores con lista LGA115x y CPU LGA1150/1151/1155/1156 la regla exige revisión del modelo y kit, no afirma compatibilidad. No se aplica esa familia a la relación entre CPU y placa: https://cdn.noctua.at/media/noctua_nm_i115x-1200_datasheet_en.pdf?download=true ; https://www.intel.com/content/www/us/en/support/articles/000005762/processors.html . No se extrapola a LGA1200 o 1700.

Pasaron diez pruebas focalizadas, tres unitarias existentes y tres pruebas API v1 con Prisma simulado en contenedor sin red; el backend compiló. La base y los contenedores activos no se modificaron. La condición global y los recomendadores siguen con el contrato previo: un resultado compatible no garantiza BIOS, conectores ni todos los aspectos físicos.

Durante la construcción se detectó una carpeta .git dentro del contexto backend, por lo que se añadió su exclusión a backend/.dockerignore; la imagen nueva no contiene /app/.git. No se revisó su contenido ni se afirma exposición externa. La imagen activa no fue recreada.

## Normalización de texto — 23 de noviembre de 2026

Las comparaciones del motor recortan espacios exteriores, unifican espacios interiores y mayúsculas para socket, memoria, generación, formato y almacenamiento. Se aceptan las variantes AM 5/AM5, LGA 1151/LGA1151, DDR 5/DDR5 y Micro ATX/Micro-ATX o Mini ATX/Mini-ATX. Las listas vacías o con espacios no demuestran incompatibilidad de formato. Los datos originales no se modifican. AM4 y AM5, DDR4 y DDR5 y E-ATX y Micro-ATX continúan siendo distintos. Una interfaz expresada como PCIe 4.0 x4 NVMe frente a NVMe sigue sin verificarse: no se deduce una equivalencia técnica por parecido textual.

Pasaron 11 pruebas focalizadas de compatibilidad y potencia, tres unitarias y tres API v1 con Prisma simulado en contenedor sin red. La imagen backend compiló. No se reiniciaron contenedores ni se probó contra MySQL real. En el entorno local, typecheck falló por dependencias de autenticación ausentes, cliente Prisma desactualizado y errores previos en pruebas y fixtures; la prueba API local también falló por la dependencia google-auth-library ausente. No se instalaron dependencias ni se regeneró el cliente local.

Tarea propuesta para Jira, no creada: revisar normalización y datos técnicos del catálogo. Pasos: identificar variantes reales, contrastarlas con documentación de fabricantes y agregar equivalencias específicas con casos positivos y negativos. Aceptación: no se confunden modelos, se mantienen datos originales y pasan las pruebas de motor y API. Dependencias: catálogo contrastado y entorno local de dependencias funcional.

## Reglas separadas y guía de trabajo — 23 de noviembre de 2026

El archivo backend/src/compatibility.ts conserva la entrada y el resultado global usados por los clientes; backend/src/modules/compatibility/rules.ts agrupa funciones y comentarios por regla. El cálculo de potencia sigue en power.ts. Se conservaron el orden, mensajes y estados. La revisión comparó las respuestas completas anterior y posterior en 256 selecciones parciales y 1.500 combinaciones de datos de ejemplo; también pasaron 11 pruebas focalizadas, tres unitarias y tres API v1 con Prisma simulado. La imagen backend compiló; el contenedor activo no se recreó y no se comprobó MySQL real. La comparación es evidencia de regresión para esos casos, no una demostración de equivalencia para todas las entradas.

### Lo que falta, por prioridad

1. Datos de referencia: completar y contrastar modelos exactos, unidades y fuentes oficiales de los 74 componentes; distinguir datos provisionales y desconocidos.
2. CPU/placa/BIOS: almacenar y consultar soporte de CPU por modelo exacto y versión de BIOS; una generación listada no comprueba automáticamente la BIOS instalada.
3. Electricidad: añadir conectores de placa y GPU, potencia máxima y recomendaciones verificadas; la fórmula actual es una estimación y no calcula picos.
4. Memoria: capacidad máxima, número de ranuras y módulos, velocidad compatible y perfiles; el motor hoy compara el tipo DDR.
5. Almacenamiento: protocolo y formato por ranura, longitudes, cantidad y puertos compartidos; la comparación textual actual no comprueba el montaje.
6. Espacio y refrigeración: grosor de GPU y obstrucciones, radiadores por posición y dimensiones, y holgura RAM/disipador.
7. Configuración y contrato: contemplar equipos sin GPU dedicada cuando se confirme video integrado, varias unidades y cantidades; acordar un resultado global que distinga cobertura incompleta sin romper clientes.
8. Validación: pruebas de ambos endpoints y del recorrido real en entorno controlado; arreglar dependencias locales y typecheck ya reportados; actualizar Docker cuando corresponda sin borrar volúmenes.

### Guía para recopilar especificaciones

1. Escoge de dos a cinco componentes del catálogo y anota el nombre y modelo completos, sin modificar aún la base.
2. Busca en la página oficial del fabricante el modelo exacto y guarda el enlace de sus especificaciones o manual. Comprueba variantes y revisiones antes de atribuir datos.
3. Crea una tabla con columnas: modelo, categoría, característica, valor, unidad, enlace y observaciones. Si no aparece un dato, escribe «no encontrado»; no lo deduzcas.
4. Para una placa, prioriza socket, lista de CPU compatibles, BIOS requerida, memoria, ranuras de almacenamiento, formato y conectores de energía. Para gabinete y GPU, registra dimensiones y condiciones que el fabricante indique. Para fuente y refrigeración, registra conectores o montaje especificados.
5. Entrega la tabla para revisar discrepancias; primero se diseñarán campos, reglas y pruebas. No se hará importación ni migración destructiva solo con la tabla.

### Tareas propuestas para Jira (no creadas)

- Datos y fuentes: documentar el modelo exacto y sus especificaciones. Pasos: seleccionar piezas, consultar fichas oficiales y registrar fuente, unidad e incertidumbre. Aceptación: registros trazables, sin datos supuestos ni duplicados. Dependencias: catálogo actual y fuentes del fabricante.
- BIOS y soporte CPU: diseñar datos por modelo y versión; probar versiones conocidas, ausentes y distintas. Aceptación: no presentar como verificada una BIOS desconocida y conservar compatibilidad de API. Dependencias: datos oficiales y estrategia segura de esquema.
- Conectores y dimensiones: modelar conexiones y medidas, implementar reglas por datos confirmados y probar límites y datos ausentes. Aceptación: diagnósticos explicables, sin inferencias de campos ausentes. Dependencias: catálogo contrastado y diseño de datos.

## Fuentes de hardware — 25 de noviembre de 2026

La revisión de fichas y enlaces de compra distingue versiones y productos cuya identidad no pudo confirmarse. Las fuentes de ARCTIC separan Liquid Freezer III 240 y III Pro 240. Hay discrepancias pendientes en datos de Ryzen 5 7600. No se modificaron motor, catálogo ni base. Consultar [revisión de enlaces](revision-fuentes-2026-11-25.md).

La Liquid Freezer III Pro 240 A-RGB Black se identificó como SKU ACFRE00182A en fabricante y oferta; se mantiene separada de las otras variantes. Ver [fuentes](revision-fuentes-2026-11-25.md).

## Revisión con fabricantes y primera mejora — 25 de noviembre de 2026

Se revisaron fichas oficiales de piezas aportadas, entre ellas AMD, MSI, Sapphire, Corsair, Samsung, Crucial, DeepCool y ARCTIC; la revisión de enlaces está en revision-fuentes-2026-11-25.md. Se permite escribir Mini-ITX, Mini ITX o MiniITX y Micro-ATX o MicroATX sin equiparar formatos distintos ni modificar el dato guardado. Las advertencias en las dos rutas recuerdan que el mínimo de fuente recomendado por el fabricante no se comprueba: no se cambió el estado compatible existente ni se asegura la potencia real.

Para Sapphire PULSE RX 7600 XT 16 GB el fabricante indica 192 W de placa, fuente mínima 600 W y dos conectores de 8 pines: https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-7600-xt-16g-gddr6 . Con 88 W de CPU provisional y 192 W de GPU, la fórmula actual daría 475 W, por debajo de esa recomendación. Por ello se retiró el dato de GPU que se había preparado en esta etapa: una cifra aislada no debe activar una estimación optimista. Faltan campos y reglas de mínimo del fabricante y conectores; el aviso reduce ambigüedad pero NO evita que una configuración con otros datos reciba COMPATIBLE por la fórmula. El contrato v1 puede seguir indicando compatible=true junto a la advertencia general. Esto debe corregirse mediante diseño y pruebas de compatibilidad de clientes y recomendadores.

El catálogo de ejemplo contiene 75 registros al agregar Liquid Freezer III Pro 240 A-RGB Black ACFRE00182A, como variante separada, sin precio ni sockets registrados hasta modelar kits y versiones. ARCTIC identifica este SKU y las medidas del radiador en https://www.arctic.de/en/Liquid-Freezer-III-Pro-240-A-RGB/ACFRE00182A . La API consulta la base existente: no se importó el registro y no se cambió la base. La altura de radiador y su posición no se verifican automáticamente. Se conservaron los valores provisionales existentes de CPU; AMD indica 65 W para el Ryzen 5 7600, pero sustituir los 88 almacenados como TDP alteraría la estimación, por lo que se necesita separar TDP y potencia utilizada para estimar: https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-5-7600.html .

Pruebas: 14 pruebas focalizadas, tres unitarias, validación del ejemplo de 75 registros, compilación de imagen y tres pruebas de API con Prisma simulado en contenedor sin red. No se probó la base MySQL real ni se recrearon contenedores; no se realizaron migraciones ni se instalaron paquetes locales. La imagen se construyó con una versión actualizada de la imagen base Node 22; el servicio activo no se sustituyó.

Pendiente prioritario: modelar por SKU datos de fuente mínima y conectores y distinguir consumo máximo/TDP con procedencia; luego BIOS por modelo y revisión, ranuras y protocolos, capacidades de RAM, restricciones físicas de radiadores y múltiples componentes. Es necesario un diseño compatible con la base existente, migración segura y ensayos con clientes y recomendadores. Las fuentes de fabricante no cubren automáticamente todas las variantes ni los 75 registros; no se declara completo el motor.

Tarea propuesta para Jira, no creada: implementar potencia y conectores. Pasos: diseñar campos opcionales trazables; diferenciar TDP y consumo máximo; evaluar mayor valor entre estimación y mínimo oficial cuando esté confirmado; verificar conectores, variantes y valores ausentes; ensayar ambas APIs y recomendadores. Aceptación: no marcar verificado un mínimo o conector ausente ni recomendar fuente inferior al mínimo documentado; preservar datos y contratos acordados. Dependencias: especificaciones oficiales por SKU, plan de esquema compatible y pruebas con base aislada.

## Fichas documentales — 25 de noviembre de 2026

Se preservó el material del usuario y se enlazaron 17 fichas de fabricante en el JSON de ejemplo. Solo la frecuencia base CPU-1 y las interfaces de MSI B550M se actualizaron en specs; el resto es documental y no lo consume la API ni el motor. La base no se modificó. Pendientes: TDP erróneo en datos provisionales, mínimos de fuente, conectores, BIOS, radiadores y procedencia por SKU. Ver [catálogo](catalogo-74-integracion.md).

## Potencia documentada, espacio de montaje y fichas — 25 de noviembre de 2026

Se añadió una comprobación conservadora de mínimos de fuente para dos identificadores de GPU, solo si marca, modelo, memoria y longitud coinciden con la ficha: Sapphire PULSE RX 7600 XT 16 GB (600 W) y MSI GeForce RTX 4060 VENTUS 2X BLACK 8G OC (550 W). Fuentes: https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-7600-xt-16g-gddr6 y https://www.msi.com/Graphics-Card/GeForce-RTX-4060-VENTUS-2X-BLACK-8G-OC/Specification . El código conserva la fuente y los valores de manera determinista; es una referencia por modelo, no una prueba de SKU o conectores. Si la fuente queda por debajo, la regla pasa a UNVERIFIED incluso si la fórmula numérica es favorable. Si no hay consumo de GPU, puede orientar con 192 W de Sapphire o 120 W de MSI (la ficha indica 115 o 120), manteniendo UNVERIFIED. Con un consumo propio y la fuente igual o superior al mínimo, se conserva el contrato anterior y la advertencia de verificar SKU, picos y conectores. Datos no coincidentes no heredan la referencia; las demás gráficas conservan el comportamiento previo y su mínimo no se valida.

Para Corsair 4000D Airflow identificado como case-1 y con ficha coincidente, una gráfica de 340 a 360 mm y refrigeración líquida se deja UNVERIFIED: el modelo no guarda la posición del radiador. Con más de 360 mm se conserva la incompatibilidad del límite general; con menos de 340 se mantiene la comprobación anterior. Fuente: https://www.corsair.com/us/en/p/pc-cases/cc-9011200-ww/4000d-airflow-tempered-glass-mid-tower-atx-case-black-cc-9011200-ww . Esto no certifica grosor ni compatibilidad total del radiador.

El presentador del catálogo incorpora referencia_fabricante a las dos rutas al coincidir ID, categoría, nombre, marca y modelo con el ejemplo. Lee únicamente las fichas documentales suministradas con el backend; no sustituye specs ni escribe en MySQL. Falta el dato o no coincide identidad: referencia null. Ante archivo ausente o inválido, el catálogo sigue funcionando sin referencias. La ficha muestra fuente, valores, fecha y nota, y avisa de verificar SKU; enlaces inválidos no se muestran. En consulta de solo lectura a la aplicación antigua se encontraron 74 componentes activos, 16 identidades coincidentes de 17 fichas y una variante A-RGB ausente. Los servicios antiguos siguen activos; no se comprobó la interfaz nueva en navegador contra MySQL.

Pruebas: 18 focalizadas de motor, tres unitarias de backend, tres de API con Prisma simulado en contenedor sin red, pruebas de frontend y compilaciones de ambos. La primera prueba y compilación locales del frontend fallaron por permisos al escribir archivos temporales; se repitieron con autorización y pasaron. También se comprobó la imagen backend final con 18 pruebas dentro de un contenedor sin red. git diff --check no mostró errores de espacios; solo avisos de conversión de fin de línea. La base y los contenedores activos no se modificaron; no se instalaron paquetes locales ni se aplicaron migraciones.

Límites: el motor no está completo. La fórmula sigue usando un TDP provisional que no representa necesariamente el consumo máximo; la base mantiene 88 W en el campo de TDP de Ryzen 5 7600 y 5600, aunque AMD indica 65 W. No se comprueban automáticamente conectores, BIOS instalada, radiador ni todos los casos para los 75 ejemplos. El importador no actualiza IDs existentes. La API v1 mantiene el contrato compatible=true para comprobaciones existentes aunque la advertencia general indique cobertura incompleta.

Tareas propuestas para Jira (no creadas):
- Potencia y conectores por SKU: pasos: separar TDP y consumo, almacenar fuente y mínimo por modelo/revisión, validar conectores y datos faltantes, probar ambos recomendadores y rutas. Aceptación: no confirmar potencia o conector desconocido ni proponer por debajo del mínimo aplicable. Dependencias: esquema y datos oficiales por SKU, estrategia de compatibilidad de clientes.
- Conciliar y presentar datos: pasos: comparar fichas de ejemplo con base, preparar respaldo y prueba de restauración aislada, revisar cambios campo por campo y después probar UI/API/base. Aceptación: datos conservados, variantes sin duplicados erróneos, fuentes visibles y prueba de extremo a extremo. Dependencias: respaldo recuperable y autorización específica si la actualización puede perder datos.

## Conciliación y pruebas de extremo a extremo — 25 de noviembre de 2026

Se preparó una comparación de solo lectura scripts/preview-catalog.ts y se contrastó la base MySQL con el ejemplo: antes de los cambios había 74 registros, uno nuevo, dos diferencias de campos y ninguna identidad distinta. Se creó un respaldo privado en backups/mysql (ignorado por Git) y se verificó su restauración en MySQL temporal sin red ni volumen persistente: 19 tablas y conteos de 17 tablas estables coincidieron; sesiones y códigos se excluyeron por ser cambiantes. Se creó un respaldo actualizado y también se verificó su restauración.

En una copia aislada de ese respaldo se ensayó scripts/apply-reviewed-catalog.ts: previsualización sin escritura, transacción de tres cambios, comprobación de revisiones e intento repetido rechazado. Después se aplicaron en la base local: cpu-1 frecuencia base 3,5 a 3,8 GHz; mb-msi-b550m-pro-vdh-wifi interfaces ausentes a NVMe/SATA; nuevo cooler ARCTIC Liquid Freezer III Pro 240 A-RGB Black ACFRE00182A, sin precio. El script exige identidad y valores previos exactos, no ejecuta seed ni migraciones y actualiza revisiones. No altera el TDP: 88 W sigue siendo un dato provisional que contradice el TDP de 65 W publicado por AMD. La API activa consultada en lectura devolvió 75 registros; el comparador posterior informó 75 frente a 75, cero nuevos, cero identidades diferentes y cero campos comparados diferentes. Eso no verifica que todas las especificaciones provisionales sean verdaderas ni identifica campos ausentes en el ejemplo como borrados.

Se amplió la estimación para GPU coincidentes con las dos referencias documentadas: si falta el consumo de la GPU, la fuente de fabricante aporta una estimación orientativa de 192 W Sapphire o 120 W MSI (MSI indica 115 o 120); se mantiene UNVERIFIED hasta confirmar el dato propio y revisión. Se muestra cuándo la fuente queda por debajo del cálculo y se conserva el mínimo recomendado por modelo. El comportamiento se probó con límites, datos ausentes y variantes distintas. No se valida automáticamente SKU, picos ni conectores.

Ambas imágenes nuevas se construyeron. No se reemplazó el servicio anterior porque Docker no permitió identificar una imagen antigua recuperable por su ID. Para evitar interrumpirlo se levantó una vista de prueba local en http://127.0.0.1:18082, con frontend y backend separados que consultan la misma base. El servicio anterior permanece en su dirección habitual. La prueba en Chrome mostró 75 tarjetas, la ficha AMD con referencia y la variante ARCTIC. Con la API de prueba y MySQL real se comprobó fuente inferior a 600 W para Sapphire, estimación documental pendiente cuando falta consumo, socket diferente y aviso de radiador frontal. Las pruebas HTTP reales crearon sesiones temporales, pero no builds ni cuentas. El flujo real de Google/correo no se probó; sus proveedores simulados pasaron.

Pruebas adicionales: comparador puro (1), 18 focalizadas, tres unitarias backend, tres API simuladas, prueba de proveedores simulados (1), prueba de frontend y build de frontend y backend. La vista de prueba no garantiza comportamiento completo de autenticación, guardado, BIOS, conectores ni de todos los modelos. Las referencias documentales se muestran desde el archivo de ejemplo empaquetado, no desde un modelo de fuentes persistido en MySQL. La comparación no valida la exactitud técnica de todas las fichas.

Pendientes prioritarios: separar TDP y consumo en modelo y motor, recopilar fuentes exactas por SKU para todas las fichas, persistir procedencia y conectores con diseño de base seguro, modelar BIOS y montaje de radiadores, probar recorridos autenticados con permiso y acordar actualización definitiva de servicios. Después revisar Git e integración sin descartar modificaciones locales.

Tarea propuesta para Jira (no creada): preparación de presentación SENA. Pasos: documentar escenarios y límites, ampliar casos por hardware real, probar interfaz/API/base y autenticación en entorno de demostración. Aceptación: casos reproducibles, resultados comprobables, datos provisionales identificados y respaldo verificable. Dependencias: fuentes por modelo, autorización para pruebas autenticadas y resolución de discrepancias de TDP.

La estimación basada en ficha de GPU se ajustó posteriormente para mostrar como referencia el mayor valor entre la fórmula y el mínimo conocido del fabricante. Sigue siendo UNVERIFIED cuando falta el consumo propio o confirmar la revisión. Se probó tanto el caso de 600 W mínimo como una estimación superior de 740 W. La API de la vista previa con MySQL real confirmó el mensaje de al menos 600 W. La vista previa se actualizó sin reemplazar el servicio original y se repitió la comprobación de las fichas en Chrome. En la imagen final pasaron 19 pruebas focalizadas y de comparación y tres pruebas de API simulada.

## Capacidad y ranuras de RAM — 25 de noviembre de 2026

Se añadieron límites de referencia para MSI PRO B650-P WIFI (4 ranuras, 256 GB) y MSI B550M PRO-VDH WIFI (4 ranuras, 128 GB), aplicados únicamente si ID, nombre, marca, modelo, socket y tipo de memoria coinciden. Fuentes: https://www.msi.com/Motherboard/PRO-B650-P-WIFI/Specification y https://www.msi.com/Motherboard/B550M-PRO-VDH-WIFI/Specification . Un kit con más módulos que ranuras es INCOMPATIBLE; capacidad superior al dato publicado, módulos o capacidad faltantes quedan UNVERIFIED. Cantidad y capacidad dentro de los límites se marcan COMPATIBLE para esa regla solamente, recordando comprobar CPU, BIOS, velocidad y lista de memoria compatible. No se verifica la capacidad de otras placas ni se infiere compatibilidad del kit completo.

Pasaron 19 pruebas focalizadas y una de comparación de catálogo, tres pruebas de API simulada y tres unitarias. Se probó la regla compatible con los componentes existentes y MySQL real en la vista temporal :18082; los casos de límite y ausencia se ensayaron con datos simulados. Se recompiló el backend y se actualizó solo la vista de prueba; el servicio habitual no se reemplazó. No se hicieron cambios adicionales al catálogo o base para esta regla. Quedan pendientes BIOS por modelo, velocidad de memoria y listas QVL, conectores, almacenamiento por ranura y TDP/consumo separados.

## Referencias de conectores de GPU — 25 de noviembre de 2026

Para las dos GPU cuya identidad coincide con las referencias de potencia y la fuente MSI MAG A650BN PCIE5 III con identidad, potencia y certificación coincidentes, el motor muestra las cantidades publicadas de conectores: la Sapphire PULSE RX 7600 XT indica dos de 8 pines, la MSI RTX 4060 Ventus indicada uno de 8 pines, y la fuente MSI dos de 6+2 pines. Fuentes: https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-7600-xt-16g-gddr6 ; https://www.msi.com/Graphics-Card/GeForce-RTX-4060-VENTUS-2X-BLACK-8G-OC/Specification ; https://www.msi.com/Power-Supply/MAG-A650BN-PCIE5-III/Specification . La regla siempre queda UNVERIFIED: las fichas no prueban que el usuario tenga los cables, que correspondan a la revisión ni que su montaje sea correcto. No se transforma una cabecera de 16 pines en conectores de 8 mediante adaptadores inferidos. Las demás fuentes y GPU no quedan verificadas por esta regla.

Se ejecutaron 20 pruebas focalizadas de compatibilidad y una de comparación de catálogo, tres unitarias y tres pruebas de API simulada; la imagen backend compiló. La vista temporal :18082 consultó MySQL real y mostró la advertencia de conectores para la combinación Sapphire + MSI; Chrome volvió a mostrar las fichas. La regla puede impedir que los recomendadores declaren plenamente compatible una configuración con esa combinación, puesto que exige revisar cables. No se alteró la base ni se reemplazó el servicio habitual para esta etapa.

También se probó en Chrome el constructor de la vista :18082 seleccionando ocho componentes reales, sin guardar ensamble ni iniciar sesión: aparecieron la regla de RAM, la advertencia de conectores y el estado Requiere revisión. La aplicación creó una sesión temporal para las solicitudes; no se comprobó la autenticación Google real.
