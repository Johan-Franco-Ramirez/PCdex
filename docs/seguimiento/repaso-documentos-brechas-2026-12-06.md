# Repaso documental y brechas de PCdex — 6 de diciembre de 2026

Alcance de la revisión: inventario de Word en Documentos/PCdex y docs del repositorio, estructura, párrafos y tablas focalizados en alcance, precios, presupuesto, stack y requisitos; contraste puntual con rutas, código y registros. No se inspeccionaron exhaustivamente las imágenes ni todos los párrafos ni se ejecutaron pruebas nuevas. Las hojas de Google solo se conocen por capturas del usuario. EST-TEC-01 y plan de mejoramiento se contrastaron con análisis previo.

## Inventario y brechas detectadas

- Acta: define modalidades, presupuesto y exclusiones de venta; dice «Next.js / React» aunque frontend es React/Vite. Precisar versiones y trazabilidad con el alcance aprobado.
- Requisitos: RF-10 selección, ocho categorías y total; RF-11 alerta; precisar reglas, datos faltantes, fuentes y evidencia de pruebas de manera trazable.
- Historias: US-05 a US-11 relevantes; US-01 afirma que menciones de Prisma/Docker son obsoletas, pero US-09 y código usan Prisma y repositorio usa Docker. Revisar y corregir contradicción tras validar stack.
- Casos de uso: describe modalidades, estimación y enlaces externos; contrastar diagramas, reglas reales y escenarios de precio faltante.
- Actividades: siete imágenes y relación con reglas; verificar ramas de datos faltantes, exceso de presupuesto y proveedores contra producto.
- Clases: tres diagramas, diccionario y clases de catálogo/build; comprobar modelo implementado y manejo de precios/fecha y marcas.
- Modelo Relacionales (Base de Datos) PCdex: documento seleccionado por el usuario, con siete imágenes; menciona ofertas, precio actual e historial, contrastar como diseño frente al esquema y servicio activos; no sustituir por modelo corregido.
- Modelo Relacional PCdex corregido: copia alternativa en Documentos, no seleccionada como oficial; usar solo para comparación, no reemplazar.
- Paquetes: diagrama y descripción de dependencias; confirmar estructura y dependencias implementadas sin recargar con despliegue/API.
- Secuencia: ocho escenarios y tablas; texto menciona Next.js, verificar imágenes y contratos, precios/proveedores, datos faltantes.
- Despliegue: texto mezcla SQL Server con diagrama de MySQL en Aiven; Vercel/Render/Aiven descritos como propuesta. Actualizar únicamente tras corroborar el estado de despliegue y regiones, sin inventar publicación.
- API: en carpeta Documentos, no aparece en docs del repositorio. Documento menciona /api/v1/recommendations y /api/v1/configurations; app.ts registra /api/v1/builds y /api/builds, además de catálogo y compatibilidad. Contrastarlo con todas las rutas y pruebas; no dar por inexistentes sin revisar resto del servidor. Filtrado/paginación del documento también requiere contraste.
- Manual: estructura amplia y sin inline_shapes detectadas por python-docx; puede haber imágenes flotantes u otro tipo, por tanto revisar visualmente y contrastar pantallas, modalidades y precios.
- Cronograma y Entregables Finales.pdf: inventariado, no releído en esta revisión; contrastar contra entregas y versión si sigue vigente.
- Plan de Mejoramiento y EST-TEC-01: se revisaron previamente; estándares y plan deben leerse con el instructor. El plan advierte estado borrador del estándar.
- Matrices: plantilla local XLSX disponible; usuario mostró dos hojas Google preparadas y mayormente vacías, no verificadas posteriormente. No equivalen a evidencias finales completas.
- Seguimiento: bitácoras e índices existen; mezclar estados históricos y ramas puede confundir. Citar fecha/commit y repetir pruebas en versión final.

## Brechas que prioriza el plan

1. DOC-02 crítico: aclarar con instructor el término préstamos; no se encontró financiación en extractos revisados. Documentar estimación real y alcance.
2. API-02/TST-02 críticos: existe generación backend y pruebas, pero falta demostrar cobertura de extremos y verificación directa en la versión final; no afirmar reparto fijo por porcentajes.
3. PROD-01 crítico: trazabilidad verificable de precios, fuente, fecha, moneda, tienda y SKU; distinguir DEMO/estimado, nulos y enlaces de búsqueda. No se exige tiempo real si no aprobado.
4. FE-06 corregible: evidencia de comprensión del presupuesto, reparto real y cambios de componentes en dispositivos definidos; no presume que esté roto.
5. Soportes: matriz DOC-08 completa, adopción 20.1, cierre DOC-09 y versión etiquetada PROD-03. No hay tags locales listados; estado remoto no verificado. Plantillas vacías no son entrega completa.

## Otras condiciones a validar

Registros históricos del 2 de diciembre señalan 75 componentes, 35 sin precio, proveedores simulados en pruebas, Google/correo/IA real y pruebas completas pendientes en esa fecha; no se afirma que sea el estado presente. No se revisó QR ni publicación actual. Hay archivos locales sin seguimiento y cambios existentes que deben conservarse. Ninguna prueba nueva, migración o cambio de código se realizó en esta revisión.

## Actualización del 8 de diciembre de 2026

El responsable del proyecto confirmó que PCdex no ofrece préstamos, financiación, cuotas, intereses, pagos ni compra de componentes. El presupuesto es un límite para comparar costos referenciales. Esta decisión posterior aclara el alcance respecto del análisis inicial del 6 de diciembre; solo queda consultar al instructor qué explicación o evidencia espera sobre la observación «préstamos», sin tratarla como una función por implementar.