# Mejora integral del chatbot IA y sistema determinístico de recomendaciones — PCdex

> **Fecha:** 29 de noviembre de 2026  
> **Rama:** `main`  
> **Entorno verificado:** Despliegue Docker (`http://localhost:8081`) y batería aislada MySQL + Ollama + Chrome

---

## 1. Resumen ejecutivo y alcance

Se rediseñó la experiencia de usuario (UX/UI) del asistente de hardware de PCdex y se implementó una arquitectura determinística en el servidor para interpretar presupuesto e intención, validar compatibilidad técnica sobre el catálogo real de 75 componentes en MySQL y evitar alucinaciones numéricas o de inventario por parte de `qwen2.5:1.5b`.

Durante el trabajo se protegieron estrictamente la base oficial y las reglas de proyecto:
- El volumen oficial `pcdex-mysql_pcdex-mysql-data` se preservó intacto (`components: 75`, `activeComponents: 75`, `categories: 8`, `roles: 2`, `users: 1`, `conversations: 1`).
- No se ejecutaron `docker compose down -v`, `prisma migrate reset`, `prisma db push`, `git reset --hard`, `git clean -fd`, semillas destructivas ni descargas de nuevos modelos Ollama.
- No se expusieron secretos, tokens ni archivos `.env` en código o documentación.

---

## 2. Problemas detectados y causas raíz

1. **Campo de escritura comprimido e inutilizable en múltiples resoluciones:**
   - **Causa raíz A (herencia global de CSS):** `<header className="chat-header">` heredaba la regla global `header { height: 72px; padding: 0 42px; }` de la hoja de detalle de componente, combinada con ausencia de `min-height: 0` en contenedores flex/grid.
   - **Causa raíz B (desbordamiento vertical en `1366x768`):** `.chat-workspace--page` tenía una altura calculada que empujaba el borde inferior del formulario por debajo del viewport (`806.8 px > 768 px`).
   - **Causa raíz C (colisión de especificidad en producción):** En el bundle de producción de Vite, `.auth-submit` (`width: 100%` en `layout.css`, especificidad `(0,1,0)`) anulaba a `.chat-send-btn` (`width: auto` en `chat.css`), haciendo que el botón `Enviar` ocupara los `870 px` del formulario y comprimiera el `<textarea>` con `flex: 1 1 0%` a `30 px` totales (solo padding y borde).

2. **Falta de acceso inmediato tras iniciar sesión:**
   - El chatbot solo existía como ruta dedicada `#/ai`; no había widget flotante permanente ni estado compartido al cambiar de página.

3. **Pérdida de contexto al cambiar presupuesto y perfil (`3M -> 2M`):**
   - `detectBudgetCop()` capturaba la primera cifra mencionada en el mensaje (`3 millones` dentro de *"no cumple con los 3 millones, deseo algo de 2 millones"*), ignorando la corrección explícita del usuario.
   - `ChatPage` enviaba por defecto `budget: 10.000.000` incluso con `0` componentes seleccionados, contaminando la intención conversacional.

4. **Alucinaciones técnicas y matemáticas de `qwen2.5:1.5b`:**
   - El modelo de lenguaje generaba combinaciones incompatibles o con precios ficticios (ejemplo reportado: `ASUS PRIME B760M-A D4 + AMD Ryzen 5 7600 + DDR5 + RTX 4060 = $3.320.000`) al no existir un motor determinístico de selección ni guardia post-LLM.

5. **Límites reales del catálogo MySQL (75 componentes activos):**
   - Verificado sobre el catálogo activo de 75 piezas:
     - Mínimo verificado de **8 piezas con GPU dedicada:** **`2.950.000 COP`**.
     - Mínimo verificado de **7 piezas con gráficos integrados (iGPU) para oficina** (`cpu-1` AMD Ryzen 5 7600 con `graficosIntegrados: true` + `motherboard-3` + `ram-1` + `storage-1` + `psu-1` + `case-4` + `cooler-1`): **`2.260.000 COP`**.
   - Por consiguiente, un presupuesto de **`2.000.000 COP`** presenta un **déficit real de `260.000 COP`** respecto a la configuración mínima completa verificable del catálogo actual y no debe declararse válido.

---

## 3. Mejoras visuales UX/UI, acceso flotante y corrección del campo de escritura

- **Widget flotante persistente (`ChatFloatingWidget.tsx`):**
  - Visible exclusivamente cuando el usuario está autenticado; oculto para visitantes no autenticados (manteniendo la invitación a iniciar sesión en `#/ai`).
  - Se inicia cerrado por defecto (no invasivo) en la esquina inferior derecha (`.chat-floating-root`) con etiqueta «Asistente IA de PCdex».
  - Permite abrir, minimizar sin perder la conversación, expandir a pantalla completa (`#/ai`) y cerrar con `Escape`.
- **Navegación e historial unificados (`AppRouter.tsx`, `ChatPage.tsx`):**
  - «Asistente IA» permanece integrado en la barra principal (`#/ai`).
  - El estado `activeChatId` y el catálogo/perfil se comparten desde `AppRouter.tsx` para evitar duplicar conversaciones al alternar entre panel flotante y página completa.
- **Distribución CSS Grid de 4 filas y composer fijo (`ChatWorkspace.tsx`, `chat.css`):**
  - Cambio de `<header className="chat-header">` a `<div className="chat-header">`.
  - Encabezado, barra de memoria (`chat-intent-bar`) y formulario inferior permanecen siempre fijos, mientras solo `.chat-messages` realiza scroll interno.
  - Autoajuste de altura del `<textarea>` entre `52 px` y `168 px`; `Enter` envía, `Shift + Enter` inserta salto de línea y el botón `Enviar` queda deshabilitado sin texto válido.
  - Selector `.chat-compose .chat-send-btn` con especificidad `(0,2,0)` para aislarse de `.auth-submit`.
  - Ajuste de márgenes y `height: clamp(430px, calc(100svh - 315px), 780px)` en `.chat-sidebar` y `.chat-workspace--page` para encajar sin corte en `1366x768`.
- **Tarjetas estructuradas y Markdown seguro (`ProposalCard.tsx`, `ChatMarkdown.tsx`):**
  - Renderizado Markdown seguro en React puro sin `dangerouslySetInnerHTML`.
  - Tarjetas estructuradas separan métricas en COP (presupuesto, total, diferencia/déficit), listado de piezas y precios del servidor, reglas de compatibilidad colapsables, aviso de costos externos y estado de vigencia.

---

## 4. Arquitectura de recomendaciones, presupuesto, compatibilidad y memoria conversacional

Se separó la comprensión e ingeniería de hardware del modelo generativo en tres capas:

1. **Extracción de intención (`backend/src/modules/chat/chat.intent.ts`):**
   - `normalizeText`, `extractUserName`, detección ponderada de presupuesto (`detectBudgetCop`) y uso (`detectUsageProfile`), `detectGpuPreference`, `detectPreferencesAndRestrictions`, `updateConversationIntent` y `reconstructIntentFromMessages`.
   - En frases con rechazo previo (*"no cumple con los 3 millones, deseo algo de 2 millones"*), prevalece el monto objetivo actual (`2.000.000 COP`) y el perfil nuevo (`oficina`) junto con el saludo nominal (`Alexis`).

2. **Motor exacto determinístico (`backend/src/modules/chat/chat.recommender.ts`):**
   - `recommendConfiguration` y `validateRecommendationSelection` operan en centavos enteros sobre las piezas activas de MySQL.
   - Nunca aprueba configuraciones con `totalCost > requestedBudget`.
   - Cuando no existe combinación completa dentro del presupuesto, devuelve `INSUFFICIENT_BUDGET` junto con `minimumViableAlternative` (por ejemplo, `2.260.000 COP` en oficina iGPU para una solicitud de `2.000.000 COP`).
   - Diferencia automáticamente builds de **7 piezas con iGPU** para perfiles `oficina` / `estudio` / `trabajo` frente a builds de **8 piezas con GPU dedicada**.

3. **Compatibilidad en 3 estados e iGPU (`backend/src/modules/compatibility/rules.ts`, `compatibility.ts`, `app.ts`, `builds.service.ts`):**
   - Estados explícitos: `COMPATIBLE`, `INCOMPATIBLE` y `NO VERIFICADO`.
   - Se incorporó `CompatibilityRuleOptions` y `hasDocumentedIntegratedGraphics(cpu)` (verificado estrictamente para `cpu-1` / `AMD Ryzen 5 7600` AM5) para evaluar potencia, longitud y completitud de 7 piezas sin exigir GPU dedicada en uso de oficina cuando existe iGPU documentada.

4. **Persistencia de memoria y guardia post-LLM (`chat.repository.ts`, `chat.knowledge.ts`, `chat.service.ts`):**
   - Los metadatos (`intent` y `proposal`) se persisten en `ChatMessage.content` mediante el marcador `<!--pcdex-meta:v1:<base64url>-->` sin alterar el esquema de MySQL ni requerir migraciones destructivas; el repositorio limpia el marcador en `content` y `lastMessagePreview`.
   - Al cambiar restricciones (`changedConstraints`), las propuestas anteriores quedan marcadas como obsoletas (`Propuesta anterior reemplazada`) con su botón de carga deshabilitado.
   - `guardAssistantReply` verifica el texto generado por Ollama frente a la propuesta validada del servidor e impide mostrar combinaciones rechazadas o precios inventados.

---

## 5. Integración segura con el constructor

En `frontend/src/routes/AppRouter.tsx` y `frontend/src/pages/Builder/BuilderPersisted.tsx`:
- `applyAiRecommendation(proposal)` verifica:
  1. Que la sesión del usuario esté activa.
  2. Que `canLoadInBuilder` sea `true` y `status === 'VALID'`.
  3. Que todos los `componentId` recomendados existan en el catálogo activo cargado.
  4. Confirmación explícita (`window.confirm`) si el usuario ya tiene piezas seleccionadas en el constructor antes de sobrescribirlas.
- Transfiere `profile`, `budget` y el mapa de componentes por categoría al constructor persistido y navega a `#/builder`.

---

## 6. Evaluación técnica de hardware local y modelo Ollama

- **Hardware observado en el host y contenedor:**
  - CPU: `AMD Ryzen 7 7735HS` (8 núcleos / 16 hilos).
  - Memoria RAM host: `19.69 GB` totales (`6.86 GB` libres al momento de la inspección).
  - GPU host: `AMD Radeon(TM) Graphics` (sin `nvidia-smi` disponible dentro del contenedor; `pcdex-mysql-ollama-1` opera en CPU con `9.6 Gi` asignados y `7.3 Gi` libres).
  - Disco `C:`: `522.36 GB` libres.
- **Evaluación de `qwen2.5:1.5b`:**
  - Se conservó `qwen2.5:1.5b` sin descargar modelos adicionales sin autorización.
  - Por su tamaño (`1.5B` parámetros) y ejecución en CPU, el modelo es adecuado para redacción conversacional breve, pero no resulta fiable por sí solo para aritmética COP ni validación cruzada de sockets/RAM/dimensiones.
  - La arquitectura determinística en backend absorbe el 100 % de las decisiones de catálogo, precio y compatibilidad, dejando al LLM únicamente la redacción contextual acotada por `guardAssistantReply`.

---

## 7. Archivos creados y modificados en esta mejora

### Backend
- `backend/src/modules/compatibility/rules.ts`
- `backend/src/compatibility.ts`
- `backend/src/app.ts`
- `backend/src/modules/builds/builds.service.ts`
- `backend/src/modules/chat/chat.types.ts`
- `backend/src/modules/chat/chat.intent.ts` *(nuevo)*
- `backend/src/modules/chat/chat.recommender.ts` *(nuevo)*
- `backend/src/modules/chat/chat.repository.ts`
- `backend/src/modules/chat/chat.knowledge.ts`
- `backend/src/modules/chat/chat.service.ts`
- `backend/tests/chat.test.ts`
- `backend/tests/chat.integration.ts`
- `backend/scripts/test-mysql-isolated.mjs`

### Frontend
- `frontend/src/services/chat.ts`
- `frontend/src/pages/Chat/ChatMarkdown.tsx` *(nuevo)*
- `frontend/src/pages/Chat/ProposalCard.tsx` *(nuevo)*
- `frontend/src/pages/Chat/ChatWorkspace.tsx` *(nuevo)*
- `frontend/src/pages/Chat/ChatFloatingWidget.tsx` *(nuevo)*
- `frontend/src/pages/Chat/ChatPage.tsx`
- `frontend/src/pages/Chat/chat.css`
- `frontend/src/routes/AppRouter.tsx`
- `frontend/src/pages/Builder/BuilderPersisted.tsx`
- `frontend/scripts/functional.spec.ts`

### Documentación
- `docs/seguimiento/mejora-chatbot-recomendaciones-pcdex.md` *(este informe)*
- `docs/seguimiento/bitacora.md`
- `docs/seguimiento/estado-proyecto.md`
- `docs/seguimiento/README.md`
- `docs/README.md`

---

## 8. Pruebas ejecutadas y resultados reales

### A. Pruebas unitarias, de compilación y con respuestas simuladas
- `npm --prefix backend run test:unit:all`: **40/40 pruebas aprobadas** (incluye regresión exacta `ASUS B760M-A D4 + Ryzen 5 7600 + DDR5` y precios nulos, y flujo `3M gaming -> 2M oficina (Alexis) -> 2.5M oficina iGPU`; el proveedor LLM en unitarias utiliza transporte simulado cuando aplica).
- `npm --prefix frontend run lint`: **0 errores**.
- `npm --prefix frontend run build`: **`tsc -b && vite build` sin errores**.
- `npm --prefix frontend test`: **aprobada** (`check-domain.cjs` y `test:auth-ui` verificados con datos y respuestas HTTP simuladas).
- `npm --prefix frontend run test:store-links`: **aprobada**.

### B. Pruebas reales (MySQL aislado, Docker, Ollama real y Chrome con Playwright)
- `node backend/scripts/test-mysql-isolated.mjs`: **5/5 suites aprobadas** (`chatbot MySQL`, `recorrido MySQL` y 3 suites de cuentas/perfil/favoritos sobre MySQL temporal aislado).
- `node backend/scripts/test-mysql-isolated.mjs --browser` (con `pcdex-mysql-ollama-1`, Chrome real y `CATALOG_ISOLATED_COUNT=75`):
  - `smoke-docker.mjs` + **3/3 pruebas Playwright (`functional.spec.ts`) aprobadas**:
    - Ocultamiento a invitados, botón flotante tras login, envío con `Enter`, salto de línea con `Shift + Enter`, botón deshabilitado cuando está vacío y persistencia al navegar al catálogo.
    - Verificación en 5 resoluciones (`360x800`, `390x844`, `768x1024`, `1920x1080`, `1366x768`) sin desbordamiento horizontal y con `textarea.width >= 170`, `textarea.height >= 48` y `sendBtn.width <= 140` íntegramente dentro del viewport.
    - Flujo real con Ollama `qwen2.5:1.5b`: `3M gaming` (válida y cargable) -> `2M oficina + saludo Alexis` (invalida propuesta anterior de `3M`, reporta `PRESUPUESTO INSUFICIENTE` con alternativa mínima de `2.260.000 COP`, sin alucinar `B760M-A D4`) -> `2.5M oficina` (7 piezas iGPU compatibles y carga verificada al constructor).
- **Verificación sobre el despliegue vivo `http://localhost:8081`:**
  - Reconstrucción de imágenes preservando `pcdex-mysql_pcdex-mysql-data`; los 4 servicios (`pcdex-db`, `ollama`, `backend`, `frontend`) quedaron `Healthy`.
  - `npm --prefix frontend run test:docker`: **aprobada**.
  - Lectura de solo lectura sobre MySQL oficial: `components: 75`, `activeComponents: 75`, `categories: 8`, `roles: 2`, `users: 1`, `conversations: 1`.
  - Sonda real de Chrome en `http://localhost:8081/#/ai`: `GET /api/chat/status` devuelve `configured: true`, `provider: "ollama"`, `model: "qwen2.5:1.5b"`; en las 5 resoluciones (`360x800`, `390x844`, `768x1024`, `1366x768`, `1920x1080`), `hasHorizontalOverflow: false`, `textarea` con `height: 52 px` y `width` entre `208.2 px` (`360x800`) y `762.2 px` (`1366x768` y `1920x1080`), botón `Enviar` entre `89.8 px` y `97.8 px`, y sin widget flotante visible para invitados.

---

## 9. Resumen operativo (instalado, configurado, probado y pendiente)

- **Instalado:** Ninguna dependencia npm nueva ni modelo adicional de Ollama; únicamente reconstrucción de imágenes Docker `pcdex-mysql-backend` y `pcdex-mysql-frontend`.
- **Configurado:** Reglas iGPU para oficina/estudio/trabajo, motor determinístico en backend, persistencia de intención/propuesta por metadato codificado, widget flotante global y estilos responsive del composer.
- **Probado:** Todo lo listado en la sección 8.
- **Pendiente / Bloqueado y mejoras futuras:**
  1. La latencia de `qwen2.5:1.5b` en CPU oscila alrededor de ~15–35 segundos por respuesta en conversación real; mejorarla requiere GPU dedicada o mayor asignación de cómputo/proveedor remoto configurado.
  2. El catálogo oficial actual de 75 piezas tiene un piso mínimo verificado de `2.260.000 COP` en iGPU y `2.950.000 COP` con GPU dedicada; soportar presupuestos de `<= 2.000.000 COP` requiere incorporar piezas económicas verificadas al catálogo con autorización explícita.
  3. El flujo Google OAuth en vivo sigue dependiendo de la configuración de URIs autorizadas y pantalla de consentimiento en Google Cloud Console fuera del repositorio.

---

## 10. Propuestas de tareas para Jira (preparadas localmente — NO creadas en Jira)

> **Nota:** Las siguientes incidencias están redactadas únicamente como propuesta local; **no** han sido creadas en Jira.

### Jira-Propuesta 1: Incorporar gama de componentes de entrada (< 2.000.000 COP) verificados al catálogo
- **Descripción:** Ampliar el catálogo oficial más allá de los 75 componentes actuales con procesador con iGPU, placa base, RAM, almacenamiento y fuente/chasis económicos verificados para habilitar configuraciones completas de oficina por `<= 2.000.000 COP`.
- **Pasos:** Recolectar fichas técnicas oficiales -> validar reglas en `backend/src/modules/compatibility/rules.ts` -> preparar migración/script aditivo revisado -> verificar con `recommendConfiguration` y `test:unit:all`.
- **Criterios de aceptación:** `recommendConfiguration` retorna `status: 'VALID'` para `oficina` con `2.000.000 COP`, costo total `<= 2.000.000 COP`, compatibilidad `COMPATIBLE` y carga funcional al constructor.
- **Dependencias:** Autorización de negocio/datos para ampliar catálogo oficial.

### Jira-Propuesta 2: Evaluar aceleración o modelo LLM alternativo para reducir latencia en CPU
- **Descripción:** Medir tiempos p50/p95 y calidad de redacción de modelos cuantizados (`qwen2.5:3b` o proveedor HTTP configurable) respetando los límites de RAM del servidor sin alterar el motor determinístico.
- **Pasos:** Definir benchmark de mensajes reales -> probar configuración opcional por variables de entorno -> medir RAM y latencia -> documentar umbral mínimo de hardware.
- **Criterios de aceptación:** Reducción medible de latencia o mejora de redacción sin degradar la tasa de cumplimiento de `guardAssistantReply`.
- **Dependencias:** Disponibilidad de recursos de cómputo o API Key aprobada.

### Jira-Propuesta 3: Cobertura E2E de accesibilidad por teclado (WCAG) del widget flotante y tarjetas de propuesta
- **Descripción:** Añadir pruebas Playwright automatizadas de navegación completa por `Tab`, foco inicial al abrir el diálogo flotante, retorno del foco al minimizar/cerrar y contraste de insignias de estado.
- **Pasos:** Extender `frontend/scripts/functional.spec.ts` -> verificar foco en `ChatFloatingWidget.tsx` -> ejecutar suite en las 5 resoluciones clave.
- **Criterios de aceptación:** Navegación 100 % operable sin ratón entre botón flotante, selector de historial, composer, botón de expandir y botón de carga al constructor.
- **Dependencias:** Ninguna externa.

---

## 11. Calificación justificada (0 a 10)

| Dimensión | Nota | Justificación técnica objetiva |
| --- | :---: | --- |
| **Diseño UX/UI** | **9.0 / 10** | Widget flotante persistente no invasivo tras login, página `#/ai` estable, tarjetas estructuradas legibles y composer fijo verificado sin desbordamiento ni colisiones en las 5 resoluciones (`360x800` a `1920x1080`). Resta pulir cobertura WCAG automatizada por `Tab`. |
| **Razonamiento conversacional** | **8.4 / 10** | Extrae con precisión cambios de presupuesto (`3M -> 2M`), cambio de perfil (`gaming -> oficina`), nombre del usuario y restricciones sobre el historial completo, invalidando propuestas previas. Limitado a reglas NLU explícitas + redacción de `qwen2.5:1.5b` (1.5B). |
| **Precisión de recomendaciones** | **9.3 / 10** | Selección exacta por centavos sobre el inventario real de MySQL, rechazo estricto de `costo > presupuesto`, alternativa mínima real (`2.260.000 COP`) ante déficit y bloqueo de alucinaciones mediante `guardAssistantReply`. |
| **Compatibilidad técnica** | **9.2 / 10** | Motor de 3 estados (`COMPATIBLE`, `INCOMPATIBLE`, `NO VERIFICADO`) con soporte documentado de iGPU en 7 piezas para oficina/estudio/trabajo, validación cruzada socket/RAM/formato/fuente/dimensiones y regresión cubierta para `B760M-A D4 + Ryzen 5 7600 + DDR5`. |
| **Integración con el catálogo** | **9.5 / 10** | Opera directamente sobre los 75 componentes activos reales de MySQL sin inventar precios ni productos y recuerda los costos externos excluidos. |
| **Integración con el constructor** | **9.2 / 10** | `applyAiRecommendation` valida sesión, vigencia (`status === 'VALID'`), disponibilidad real en catálogo y pide confirmación si existen piezas seleccionadas antes de transferir perfil, presupuesto e IDs. |
| **Seguridad** | **9.0 / 10** | Aislamiento estricto por usuario en conversaciones, cookie `HttpOnly` + CSRF, sanitización de entrada, renderizado Markdown sin HTML crudo (`ChatMarkdown.tsx`) y ausencia de credenciales expuestas. |
| **Rendimiento** | **7.8 / 10** | El motor determinístico, el frontend compilado (`738 ms`–`1.62 s`) y las consultas MySQL responden en milisegundos; la nota baja por el tiempo de inferencia de `qwen2.5:1.5b` ejecutándose solo en CPU (~15–35 s por turno) en el entorno Docker local. |
