# Plan de trabajo PCdex — mejoramiento N.º 1

**Fecha del diagnóstico:** 6 de diciembre de 2026. **Estado:** análisis inicial, no certificación de cumplimiento. **Plazo comunicado:** 7 al 11 de diciembre; nueva sustentación con fecha y hora por comunicar, prepararse desde el 9 según el mensaje recibido.

## Fuentes y criterio de lectura

Se contrastaron el Plan de Mejoramiento N.º 1, el estándar EST-TEC-01 y el repositorio de `estudio/PCdex`: inventario documental de `docs`, extracción de párrafos relacionados de los Word oficiales, revisión focalizada de código, pruebas y bitácoras. No se han leído exhaustivamente todos los párrafos, imágenes o diagramas, ni se han ejecutado pruebas para este diagnóstico. Las evidencias históricas deben repetirse sobre la versión final. El propio plan señala que EST-TEC-01 v1.0 figura como **borrador**, sin acreditación de aprobación institucional, y se usa como referencia proporcionada. Las acciones de PCdex y sus criterios están en el plan.

**No confundir:** aprobación de la competencia Proyecto Formativo con aprobación del proyecto final, pendiente de segunda sustentación. El equipo confirma que el alcance de PCdex no incluye préstamos, pagos ni financiación. La palabra «préstamos» en el plan se conserva como observación cuya expectativa de explicación o evidencia debe aclararse con el instructor, sin añadir funcionalidades financieras.

**Etiquetas:** `[DOC]` documentos; `[COD]` implementación; `[PRUEBA]` pruebas; `[EVIDENCIA]` demostración verificable; `[DECISIÓN]` confirmar con equipo/instructor; `[CRÍTICO]` bloquea aprobación si se comprueba incumplimiento; `[CORREGIBLE]` ajustar antes del cierre; `[PREVIO]` preparación; `[FINAL]` al congelar la versión.

## Hallazgos contrastados

- El acta y los casos de uso describen la selección de componentes, la compatibilidad y el presupuesto; excluyen pagos y venta directa. El equipo confirma que PCdex no ofrece préstamos, financiación, cuotas, intereses, pagos ni compra de componentes. El presupuesto funciona como límite para estimar y comparar el costo referencial de una configuración; los precios pueden ser demostrativos, estimados o no estar disponibles. La palabra «préstamos» en la observación del plan se tratará como una solicitud de aclarar qué explicación y evidencia espera el instructor, sin incorporar una función financiera al alcance.
- `backend/src/modules/builds/builds.routes.ts` invoca `builds-generation.service.ts`. La función `proponerBuild` usa piezas fijadas, presupuesto en centavos, prioridades según perfil, compatibilidad y búsqueda acotada. Se observan subtotal conocido y `presupuesto_verificable` para precios ausentes. No se observó en esa ruta una distribución fija por porcentajes: no prometer porcentajes ni afirmar que existen sin verificación. Existe además `builds.algorithm.ts`, con otra búsqueda; primero verificar qué rutas la llaman antes de tratarla como lógica activa.
- Existen pruebas en `backend/tests/builds-generation.test.ts`, `backend/tests/api-v1.test.ts` y `backend/tests/unit.test.ts`; ya contemplan varios perfiles, presupuesto insuficiente, piezas fijadas y precios ausentes. `backend/package.json` muestra que `npm test` ejecuta `tests/unit.test.ts`, por lo que no se debe asumir que incluye las pruebas focalizadas. Las bitácoras registran ejecuciones anteriores, algunas con Prisma o proveedores simulados: no equivalen a pruebas nuevas del sistema completo.
- El catálogo distingue precios `DEMO`/`ESTIMATED` y campos de fuente y fecha; `frontend/src/components/catalog/StoreLinks.tsx` indica que algunos enlaces son búsquedas y remite a tiendas. El registro del 25 de noviembre identifica URLs y discrepancias, pero expresamente indica que no incorporó precios ni verificó todas las variantes. Faltan pruebas sobre datos reales, correspondencia de modelo, procedencia y fecha antes de presentarlos como verificables. En un diagnóstico histórico se registraron 75 componentes y 35 sin precio; **no son cifras actuales verificadas**.
- `frontend/src/pages/Builder/BuilderPersisted.tsx` muestra presupuesto, totales/subtotales y advertencias; la suficiencia de la distribución, efecto del cambio y navegación en dispositivos aún requiere prueba en la versión final.
- Divergencias localizadas: `docs/Diagrama de Despliegue PCdex.docx` menciona SQL Server en una sección y regiones/proveedores pendientes en otras; `docs/PCdex_Diagramas_Secuencia.docx` menciona Next.js, mientras que el frontend revisado usa React/Vite y el modelo relacional describe MySQL. Tratar como **hallazgos de revisión**, comprobar diagramas, fecha y versión antes de decidir correcciones; no sustituir el alcance aprobado unilateralmente.
- Git inicial: rama `main`, HEAD `ff63f35`, con cambios locales en archivos de seguimiento y archivos JavaScript sin seguimiento. No se modifican, descartan ni incorporan automáticamente. Un tag sobre HEAD no incluiría esos cambios; un tag solo debe identificar el commit final revisado y ejecutado.

## A. Trabajo documental y entregables

### D1 — `[DOC][CRÍTICO][DOC-02][DECISIÓN]` Alcance y reglas

**Hacer:** contrastar acta, requisitos, historias, casos de uso, manual, modelos y código. Documentar expresamente que PCdex no calcula préstamos, créditos, intereses, cuotas ni pagos. Consultar al instructor qué explicación o evidencia espera respecto de la observación «préstamos», sin asumir que solicite una función financiera. Explicar el flujo real de estimación en COP, datos de entrada, precios disponibles/desconocidos, perfiles, componentes fijados, reglas de compatibilidad, cálculo, límites y fuentes de información. Separar alcance aprobado, comportamiento implementado y pendientes. Incluir ejemplos calculables sin presentar precios ficticios como actuales.

**Aceptación/evidencia:** documento de reglas contrastado con capturas del producto y funciones del backend; decisión del equipo de excluir financiación registrada, junto con cualquier aclaración del instructor sobre la evidencia esperada. **Responsables propuestos:** Alexis (documentación), Juan (reglas técnicas), validación del equipo; confirmar asignación.

**Prompt:** «Revisa el acta, RF/RNF, historias, casos de uso, manual y rutas reales de PCdex. Redacta una sección DOC-02 sobre alcance, entradas, modalidades, reglas de presupuesto, manejo de precios nulos, fuentes, fecha y enlaces. Identifica las diferencias por archivo y sección, incluye ejemplos verificables y marca cualquier dato pendiente. No inventes préstamos financieros, porcentajes ni fuentes. Conserva el formato de los documentos oficiales y presenta «préstamos» como una observación fuera del alcance financiero confirmado; solicita al instructor aclarar solo la evidencia o explicación esperada, sin proponer funciones de crédito.»

### D2 — `[DOC][CRÍTICO][DOC-08]` Matriz de trazabilidad XLSX

Crear libro `.xlsx` con cuatro columnas exigidas: **Requisito | Implementación | Prueba | Evidencia**. Incluir RF y US relevantes, los cinco códigos específicos, casos de precios, presupuesto, modos, compatibilidad y navegación; referenciar ruta/función y prueba concreta con resultado y fecha. Si no existe prueba o evidencia, escribir **pendiente**, nunca inventarla. Incorporar vínculo a captura o reporte y commit evaluado cuando exista; un requisito puede requerir varias filas.

**Prompt:** «Genera una matriz XLSX de cuatro columnas (Requisito, Implementación, Prueba, Evidencia) para PCdex, a partir de RF/US, plan, código y resultados reales. Usa rutas y nombres de pruebas comprobados; separa pruebas ejecutadas, históricas y simuladas; marca como pendiente lo que no esté demostrado. Relaciona DOC-02, API-02, TST-02, PROD-01 y FE-06 y no atribuyas una prueba a un resultado sin registro.»

### D3 — `[DOC][§20.1]` Matriz de adopción

Preparar tabla para los cinco códigos indicados en el correo: DOC-02, API-02, TST-02, PROD-01 y FE-06. Columnas: código/requisito, **Aplica Sí/No**, categoría, responsable, evidencia prevista y justificación si no aplica. Propuesta inicial: todos **Sí**; los cuatro primeros son críticos y FE-06 corregible; asignaciones sujetas a confirmación. Añadir, sin perder el foco solicitado, una comprobación separada de los requisitos críticos y condicionados del estándar que correspondan: §20 exige revisarlos y no sería prudente declarar que los demás quedan dispensados solo porque esta tabla focalizada contenga cinco códigos. DOC-08, DOC-09 y PROD-03 tienen entregables explícitos propios.

**Prompt:** «Crea la matriz §20.1 focalizada en DOC-02, API-02, TST-02, PROD-01 y FE-06, con aplicabilidad, categoría oficial, responsable propuesto, evidencia prevista y justificación cuando no aplique. Distingue propuestas de datos confirmados. Agrega una lista de control separada para revisar otros requisitos críticos y condicionados pertinentes, sin presentar los cinco como únicos aplicables.»

### D4 — `[DOC][CRÍTICO][DOC-09]` Informe de pendientes y riesgos

Documento corto: versión y alcance evaluados; qué se implementó y probó; límites de IA, precios demostrativos o sin fecha, proveedores/enlaces, datos faltantes, Google/correo, publicación, pruebas no ejecutadas y otros riesgos realmente vigentes; impacto, mitigación, responsable y siguiente acción. No declarar pendientes históricos como actuales sin verificar.

**Prompt:** «Redacta informe de cierre DOC-09 para PCdex, con estado de la versión evaluada, alcance excluido, limitaciones y tabla riesgo/impacto/mitigación/responsable/evidencia. Contrasta bitácoras y código actuales, señala fechas y pruebas simuladas, y marca como no verificado todo lo no comprobado hoy.»

### D5 — `[DOC][EVIDENCIA][FINAL]` Guion y soporte de sustentación

Preparar recorrido para explicar presupuesto, distribución real por componente, efecto de sustituir uno, precio con fuente/fecha y proveedor, y evidencia automatizada. Usar capturas y resultados del commit evaluado. Ensayar desde el 9; la fecha exacta no fue comunicada. No afirmar que la demo pública existe si no se comprueba.

**Prompt:** «Prepara guion de sustentación para cinco integrantes basado en el producto y pruebas finales: problema, DOC-02 y alcance sin financiación, reglas reales de cálculo del presupuesto y consulta verificable de precios, demostración y cierre. Incluye un caso normal, límite y precio desconocido; asigna tiempos y plan alternativo con capturas. Identifica claramente lo pendiente.»

## B. Trabajo de código, pruebas y producto

### C1 — `[COD][CRÍTICO][API-02]` Reglas de presupuesto y estimación

Identificar rutas reales, cálculo y condiciones de manual/automático/mixto; documentar algoritmo existente y decidir junto al equipo cómo explicar el reparto. Si se requiere una distribución objetivo, definirla y validarla explícitamente; distinguir porcentajes orientativos de importes realmente seleccionados. Implementar en backend/dominio validación de entradas, centavos, cálculos, límites, selección, sustitución y estado de datos faltantes. Evitar un segundo cálculo contradictorio solo en frontend. Asegurar que no se pueda evadir la regla mediante petición directa.

**Aceptación:** ejemplos con costo por componente, subtotal, presupuesto y diferencia; respuestas coherentes en caso normal, precio faltante y cambios; endpoints directos no eluden validaciones. No afirmar reparto por porcentaje si el producto utiliza prioridades y búsqueda.

**Prompt:** «Audita las rutas activas y servicios de generación y cálculo de PCdex. Compara su comportamiento con el acta/RF/US y DOC-02. Implementa o corrige las reglas faltantes en backend, mostrando reparto real por componente y estados de presupuesto verificable/no verificable, sin introducir financiación ni porcentajes no aprobados. Incluye errores, dinero en centavos y compatibilidad, conserva contratos existentes cuando sea posible; documenta archivos y decisiones y ejecuta pruebas pertinentes. Respeta AGENTS.md, cambios locales y base de datos.»

### C2 — `[PRUEBA][CRÍTICO][TST-02]` Suite de reglas y API

Revisar y ampliar pruebas existentes con valores esperados exactos y bordes: cero/negativo/no numérico, decimales, límite máximo y redondeo, suma igual/un centavo por debajo/encima, cambio de pieza, fijo agotando presupuesto, duplicados/inactivos, incompatibilidad, sin precio (`null`, subtotal y no verificable), catálogo insuficiente y búsqueda agotada, perfiles y llamadas directas. Verificar contratos HTTP, diferenciar mocks de integración real y conectar pruebas a comando reproducible. Verificar scripts antes de ejecutarlos y no sustituir pruebas con afirmaciones.

**Prompt:** «Amplía las pruebas automatizadas de reglas críticas de presupuesto y generación de PCdex. Para cada caso incluye valores exactos y fronteras, ausencia de precio, fichas fijadas, incompatibilidad y llamadas directas a API. Reutiliza fixtures, distingue mocks de integración, revisa si `npm test` ejecuta la suite y proporciona comando reproducible y resultado real. No uses ni alteres datos de producción.»

### C3 — `[COD][EVIDENCIA][CRÍTICO][PROD-01]` Precios y proveedores

Revisar catálogo real, metadatos, UI, persistencia y enlace de tienda. Para cada muestra de demostración documentar modelo/SKU, tienda identificada, URL directa o búsqueda etiquetada, precio y moneda si realmente verificables, fecha/hora y fuente; si no, declarar estimado/demo/sin información y no atribuirle una oferta verificada. Mostrar información y fecha de manera clara, consulta y selección efectivas según el alcance. No prometer tiempo real, stock, compra, historial ni asociación precio-oferta que la aplicación no implemente. Verificar fuentes de manera legítima, sin eludir bloqueos. Antes de cualquier importación o migración a una base, seguir salvaguardas y respaldo del proyecto.

**Prompt:** «Traza el flujo de catálogo, precio de referencia y enlaces a proveedores en PCdex, desde persistencia hasta pantalla. Mejora únicamente lo necesario para mostrar origen, fecha, moneda y estado cuando existan, y distinguir ofertas específicas, enlaces de búsqueda, precios demostrativos y desconocidos. Prepara una muestra trazable de productos y sus fuentes verificadas sin inventar precios ni disponibilidad; documenta las limitaciones y prueba el recorrido. No modifiques la base real sin respaldo y autorización específicos.»

### C4 — `[COD][PRUEBA][CORREGIBLE][FE-06]` Navegación y presupuesto

En los dispositivos objetivo que acuerde el equipo, hacer visible presupuesto, total o subtotal conocido, restante/exceso cuando corresponda, reparto real por pieza y efecto de sustituir; mostrar lo no verificable sin dar una falsa garantía. Comprobar navegación con teclado y móvil/escritorio, estados de carga y errores, regreso y cambios; documentar resoluciones utilizadas y evidencias. Evitar prometer que probaron dispositivos físicos si solo se emula navegador.

**Prompt:** «Revisa el constructor manual, automático y mixto de PCdex. Mejora la navegación para mostrar presupuesto, coste por componente, saldo o exceso y cambios al sustituir una pieza, con avisos claros para precios desconocidos. Usa resultados del backend, no inventes reparto. Prueba los recorridos y las resoluciones acordadas, incluyendo teclado, móvil y escritorio; registra dispositivo real o emulado y captura evidencia.»

### C5 — `[FINAL][CRÍTICO][PROD-03]` Versión congelada

Después de corregir, revisar y ejecutar verificaciones: identificar cambios locales, decidir con el equipo qué archivos y datos entran, revisar diferencias y seguridad, generar commit trazable, validar el mismo commit y crear etiqueta o release inequívoco, por ejemplo `v1.0-mejoramiento`, solo cuando corresponda. Registrar hash, fecha, instrucciones de ejecución y vincular evidencias. Un tag no incluye cambios no confirmados. No publicar secretos ni crear release/push sin la autorización o instrucciones aplicables de la sesión.

**Prompt:** «Revisa `git status`, diferencias y pruebas de PCdex para preparar la versión de mejoramiento. Conserva cambios existentes y no uses reset/clean. Identifica qué falta incorporar y documenta los resultados del commit candidato. Una vez aprobado y probado el contenido, crea una versión identificable y registra hash, etiqueta, instrucciones y vínculo con evidencias, sin publicar secretos ni ejecutar un despliegue de producción.»

## Orden sugerido y responsables propuestos

| Orden | Trabajo | Responsable sugerido | Dependencia |
|---|---|---|---|
| 1 | Documentar la exclusión de financiación, el presupuesto y los datos para la demostración; aclarar la observación «préstamos» | Johan + equipo; instructor para aclaración | Alcance confirmado y criterio de evidencia, si aplica |
| 2 | Auditar reglas y definir casos verificables | Juan + Yeiker | Decisión de alcance |
| 3 | Corregir backend y pruebas | Juan, apoyo de Yeiker | Reglas aceptadas |
| 4 | Recorrido de precios, fuentes y navegación | Jhon + Johan, apoyo técnico de Juan | Muestra verificable y API |
| 5 | DOC-02, trazabilidad, adopción y riesgos | Alexis + equipo | Evidencias de 2–4 |
| 6 | Ensayo, verificación final y versión identificable | Todo el equipo; Johan coordina | Pruebas y documentación completas |

Asignaciones propuestas basadas en responsabilidades previas; no constituyen asignación confirmada. Empezar documentos y pruebas en paralelo; actualizar matrices hasta la versión final. Preparar un caso de demostración desde el 9 sin tratar esa fecha como citación confirmada.

## Límites de este diagnóstico

No se ha verificado el estado actual de servicios externos, datos reales, navegador, especificaciones completas de cada archivo Word, ni se han ejecutado pruebas nuevas. El estado histórico puede estar desactualizado; volver a verificar y registrar los resultados con su fecha y versión. Este documento no declara cumplimiento ni aprobación.

## Avance verificado — 8 de diciembre de 2026

El constructor activo del frontend llama /api/v1/builds/generate y /api/v1/builds/mixed. Se incorporó un caso automatizado para el presupuesto exacto y un centavo por debajo/encima (backend/tests/builds-generation.test.ts, commit fd2ebac). Verificaciones ejecutadas: suite focalizada, 4/4; suite unitaria ampliada npm run test:unit:all, 43/43; npm run typecheck, correcto; npm run test:api:v1, 3/3 con fixtures y Prisma simulado. La primera ejecución HTTP se detuvo por variables requeridas ausentes; se repitió con valores ficticios solo en el proceso. No se conectó ni migró una base real. Esto es avance parcial de API-02/TST-02; no acredita todos los criterios del plan ni compatibilidad en producción.