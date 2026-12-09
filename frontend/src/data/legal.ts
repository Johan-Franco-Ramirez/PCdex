/* PCdex: Contenido versionado de Terminos y Condiciones y Politica de Privacidad conforme al proyecto y normativa colombiana. */

export const TERMS_VERSION = '1.0.0'
export const PRIVACY_VERSION = '1.0.0'
export const LEGAL_UPDATED_AT = '2026-12-09'

export const LEGAL_CONTROLLER_SUMMARY = {
 responsable: 'Equipo académico y de desarrollo del proyecto PCdex (SENA)',
 canalAtencion: 'Canal institucional y correo definitivo pendiente de confirmación formal por el equipo del proyecto. Mientras se publica un buzón oficial, las consultas o reclamos de titulares pueden dirigirse ante el equipo responsable del proyecto PCdex.',
 referenciaNormativa: 'Ley 1581 de 2012 y Decreto 1074 de 2015 de la República de Colombia.',
} as const

export interface LegalSection {
 id: string
 title: string
 paragraphs: readonly string[]
 bullets?: readonly string[]
}

export const TERMS_SECTIONS: readonly LegalSection[] = [
 {
  id: 'aceptacion',
  title: '1. Aceptación de los términos',
  paragraphs: [
   'PCdex es una plataforma web educativa diseñada para explorar componentes de computador, construir ensambles de manera manual, automática o mixta, calcular presupuestos orientativos en pesos colombianos (COP) y evaluar compatibilidad técnica.',
   'El acceso y navegación por las secciones públicas implica el conocimiento de estos Términos y Condiciones. La creación de una cuenta mediante registro tradicional o mediante Google OAuth requiere la aceptación previa, libre y expresa de este documento y de la Política de Privacidad aplicable.',
  ],
 },
 {
  id: 'naturaleza',
  title: '2. Naturaleza de PCdex',
  paragraphs: [
   'PCdex ofrece herramientas educativas, informativas y de apoyo técnico para orientar la selección de piezas según perfil de uso, compatibilidad y presupuesto ingresado por el usuario.',
   'PCdex no es una tienda virtual ni una entidad financiera, y las configuraciones generadas constituyen guías académicas de referencia.',
  ],
 },
 {
  id: 'registro',
  title: '3. Registro y cuenta',
  paragraphs: [
   'Para crear una cuenta o acceder a funciones personalizadas (como guardar ensambles y favoritos), el usuario debe suministrar información veraz, proteger sus credenciales y utilizar responsablemente los mecanismos de seguridad disponibles, incluyendo Cloudflare Turnstile y autenticación de dos factores (TOTP) cuando corresponda.',
   'El usuario es responsable de mantener la confidencialidad de su contraseña y de informar cualquier uso no autorizado de su sesión.',
  ],
 },
 {
  id: 'uso-permitido',
  title: '4. Uso permitido',
  paragraphs: [
   'Dentro de la plataforma está permitido:',
  ],
  bullets: [
   'Consultar el catálogo de componentes y comparar sus especificaciones técnicas.',
   'Construir configuraciones en modalidad manual, automática o mixta.',
   'Evaluar compatibilidad determinista y estimaciones de consumo eléctrico.',
   'Calcular presupuestos en COP con piezas seleccionadas y consultar enlaces o referencias comerciales disponibles.',
   'Utilizar el asistente conversacional de IA para recibir orientación educativa sobre hardware.',
  ],
 },
 {
  id: 'uso-prohibido',
  title: '5. Uso prohibido',
  paragraphs: [
   'Queda estrictamente prohibido utilizar PCdex para:',
  ],
  bullets: [
   'Intentar acceder sin autorización a cuentas, rutas administrativas, servidores o bases de datos.',
   'Suplantar la identidad de terceros o manipular respuestas de clientes para eludir validaciones económicas, técnicas o de seguridad.',
   'Eludir o automatizar ataques contra Cloudflare Turnstile, CSRF, sesiones o verificación TOTP.',
   'Introducir código malicioso, alterar indebidamente datos del catálogo o realizar actividades ilícitas.',
  ],
 },
 {
  id: 'precios',
  title: '6. Precios y presupuestos',
  paragraphs: [
   'Los valores económicos mostrados en PCdex pueden corresponder a precios demostrativos (DEMO), precios estimados (ESTIMATED), referencias consultadas con fecha y fuente registradas o componentes sin precio disponible.',
   'Un precio desconocido nunca se asume como cero; cuando falta el precio de una pieza seleccionada, el sistema reporta el subtotal conocido y marca el presupuesto total como no verificable.',
   'Los cálculos de presupuesto son estrictamente orientativos y no constituyen ofertas comerciales vinculantes ni cotizaciones garantizadas de venta.',
  ],
 },
 {
  id: 'compatibilidad',
  title: '7. Compatibilidad técnica',
  paragraphs: [
   'Las comprobaciones de compatibilidad (socket, tipo de RAM, factor de forma, dimensiones físicas de tarjeta gráfica, altura de disipador, potencia estimada y gráficos integrados) se ejecutan mediante un motor determinista basado en las especificaciones registradas en la plataforma.',
   'Cuando falten especificaciones técnicas necesarias para validar una regla, el resultado se informa como pendiente o no verificable en lugar de declarar compatibilidad absoluta. El usuario debe confirmar las especificaciones finales con el fabricante antes de adquirir componentes.',
  ],
 },
 {
  id: 'inteligencia-artificial',
  title: '8. Inteligencia artificial (Google Gemini)',
  paragraphs: [
   'Cuando el entorno del servidor cuenta con configuración válida, el asistente de IA de PCdex opera a través de Google Gemini para brindar explicaciones educativas y orientación basada en el catálogo del sistema.',
   'Las respuestas de inteligencia artificial son orientativas, pueden requerir verificación adicional y no sustituyen el motor determinista de compatibilidad y cálculo de presupuesto del servidor.',
   'El usuario debe abstenerse de ingresar contraseñas, datos bancarios, números de identificación, tarjetas o información personal sensible en el chat del asistente.',
  ],
 },
 {
  id: 'proveedores',
  title: '9. Proveedores externos',
  paragraphs: [
   'Las referencias comerciales y enlaces externos hacia comercios tienen carácter exclusivamente informativo y facilitan la consulta manual en sitios de terceros.',
   'PCdex no controla la disponibilidad real, garantías, condiciones de envío ni transacciones realizadas en portales externos.',
  ],
 },
 {
  id: 'sin-servicios-financieros',
  title: '10. Exclusión de servicios financieros y comercio electrónico',
  paragraphs: [
   'PCdex no concede préstamos, créditos ni financiación bajo ninguna modalidad. El término presupuesto corresponde exclusivamente a la capacidad de gasto ingresada por el propio usuario para orientar su ensamble.',
   'PCdex no procesa pagos, no administra carritos de compra de venta comercial, no realiza ventas ni facturación y no gestiona pedidos ni envíos.',
  ],
 },
 {
  id: 'propiedad-intelectual',
  title: '11. Propiedad intelectual',
  paragraphs: [
   'Los signos distintivos, nombres comerciales, marcas de fabricantes y referencias de productos pertenecen a sus respectivos titulares y se muestran con fines descriptivos y educativos.',
   'El repositorio actual del proyecto PCdex no incluye un archivo LICENSE específico publicado en su raíz; el uso, copia o modificación del código fuente queda sujeto a la autorización de los autores del proyecto educativo.',
  ],
 },
 {
  id: 'disponibilidad',
  title: '12. Disponibilidad',
  paragraphs: [
   'El servicio puede presentar interrupciones temporales por mantenimiento técnico, actualizaciones, disponibilidad de base de datos o fallos en servicios externos (como autenticación de terceros o APIs de IA). El constructor determinista puede continuar operando aun si el asistente de IA no se encuentra disponible.',
  ],
 },
 {
  id: 'responsabilidad',
  title: '13. Alcance de la orientación y responsabilidad',
  paragraphs: [
   'Las recomendaciones y cálculos son herramientas de apoyo educativo cuyo resultado depende de la precisión de los datos técnicos disponibles en el momento de la consulta.',
   'Nada en estos términos excluye ni limita derechos irrenunciables reconocidos al usuario o titular por la legislación colombiana aplicable.',
  ],
 },
 {
  id: 'datos',
  title: '14. Protección de datos personales',
  paragraphs: [
   'El tratamiento de los datos suministrados en PCdex se rige por la Política de Privacidad y Tratamiento de Datos Personales, disponible públicamente en la sección de Privacidad (#/privacy).',
  ],
 },
 {
  id: 'actualizaciones',
  title: '15. Actualizaciones de los términos',
  paragraphs: [
   'PCdex podrá actualizar estos Términos y Condiciones cuando cambien sus funcionalidades, proveedores tecnológicos o requisitos normativos. Los cambios sustanciales indicarán nueva versión y fecha de actualización y, cuando corresponda, requerirán una nueva aceptación expresa.',
  ],
 },
 {
  id: 'legislacion',
  title: '16. Legislación aplicable',
  paragraphs: [
   'Estos Términos y Condiciones se interpretan en armonía con la normativa vigente de la República de Colombia que resulte aplicable al entorno educativo y digital, incluyendo la Ley 1581 de 2012 y el Decreto 1074 de 2015 en materia de protección de datos personales.',
  ],
 },
 {
  id: 'contacto',
  title: '17. Contacto',
  paragraphs: [
   LEGAL_CONTROLLER_SUMMARY.canalAtencion,
  ],
 },
]

export const PRIVACY_SECTIONS: readonly LegalSection[] = [
 {
  id: 'responsable',
  title: '1. Identificación del responsable del tratamiento',
  paragraphs: [
   `Responsable operativo actual: ${LEGAL_CONTROLLER_SUMMARY.responsable}.`,
   `Canal de atención: ${LEGAL_CONTROLLER_SUMMARY.canalAtencion}`,
   'Nota de transparencia: los datos societarios formales o correo institucional definitivo se completarán cuando el equipo titular confirme los datos oficiales de publicación.',
  ],
 },
 {
  id: 'datos-recopilados',
  title: '2. Datos personales recopilados',
  paragraphs: [
   'Según la forma en que utilices la plataforma, PCdex trata únicamente los siguientes datos mínimos:',
  ],
  bullets: [
   'Registro e inicio de sesión tradicional: nombre de usuario, correo electrónico y credencial transformada mediante hash criptográfico en el servidor (no almacenamos contraseñas en texto plano).',
   'Acceso con Google OAuth: identificador único de Google (sub), correo electrónico verificado y nombre público devuelto por Google.',
   'Seguridad adicional (cuando el usuario la habilita): configuración de segundo factor TOTP protegida en el servidor.',
   'Uso funcional autenticado: ensambles guardados, componentes favoritos e historial de consultas del asistente de IA asociado a tu cuenta.',
   'Metadatos de seguridad y sesión: token técnico de sesión, protección CSRF y verificación antibot Turnstile.',
  ],
 },
 {
  id: 'finalidades',
  title: '3. Finalidades del tratamiento',
  paragraphs: [
   'Los datos personales se tratan exclusivamente para:',
  ],
  bullets: [
   'Crear, autenticar y administrar tu cuenta de usuario y sus permisos de acceso.',
   'Guardar y recuperar tus configuraciones de computador y componentes favoritos.',
   'Proteger los formularios y sesiones contra accesos automatizados abusivos o suplantación.',
   'Procesar solicitudes de orientación técnica enviadas voluntariamente al asistente de IA.',
   'Conservar evidencia verificable de las versiones de Términos y Política de Privacidad aceptadas en tu sesión.',
  ],
 },
 {
  id: 'autorizacion',
  title: '4. Autorización previa y expresa del titular',
  paragraphs: [
   'Conforme a la Ley 1581 de 2012 y el Decreto 1074 de 2015 de Colombia, la recolección y tratamiento de tus datos requiere autorización previa, expresa e informada mediante las casillas de aceptación independientes dispuestas en el registro tradicional, en el paso de confirmación para usuarios nuevos de Google OAuth y en el módulo de Mi perfil.',
   'Ninguna casilla legal aparece preseleccionada y el acceso con Google por sí solo no sustituye tu consentimiento expreso.',
  ],
 },
 {
  id: 'google-oauth',
  title: '5. Proveedor de autenticación: Google OAuth',
  paragraphs: [
   'Cuando eliges continuar con Google, el backend ejecuta el intercambio autorizado mediante OAuth 2.0 con PKCE, state y nonce para comprobar tu identidad y correo verificado. Si corresponde a una cuenta nueva, el registro no se completa hasta que aceptes expresamente los Términos y Condiciones y esta Política de Privacidad.',
  ],
 },
 {
  id: 'turnstile',
  title: '6. Protección antibots: Cloudflare Turnstile',
  paragraphs: [
   'En las operaciones sensibles configuradas (como inicio de sesión, registro, recuperación de contraseña y preparación de acceso con Google), la interfaz integra el widget de Cloudflare Turnstile. El token generado es verificado por el servidor frente a Cloudflare para prevenir tráfico automatizado indebido.',
  ],
 },
 {
  id: 'gemini',
  title: '7. Asistente con Google Gemini',
  paragraphs: [
   'Cuando el usuario envía un mensaje en el asistente de IA y el servicio está configurado con Google Gemini en el servidor, PCdex transmite únicamente el texto de la consulta, los turnos recientes necesarios de la conversación actual y el contexto técnico de hardware o presupuesto del catálogo.',
   'El backend no envía contraseñas, tokens de sesión, cookies ni credenciales secretas a Google Gemini. Tampoco la clave de API es visible en el navegador.',
   'Las condiciones de retención temporal, registro operativo o uso de datos procesados por la API de Google Gemini dependen del plan y configuración de la cuenta de API contratada en Google AI Studio / Google Cloud; por ello, PCdex no afirma que Google nunca conserve registros fuera del alcance garantizado por dicha cuenta y recomienda no ingresar datos personales sensibles en el chat.',
  ],
 },
 {
  id: 'proveedores-tecnologicos',
  title: '8. Otros proveedores tecnológicos y de infraestructura',
  paragraphs: [
   'Según el entorno donde opere PCdex (ejecución nativa local o despliegue autorizado en infraestructura como Vercel, Railway, base de datos MySQL o servicio SMTP cuando el envío de códigos está habilitado), los datos necesarios transitan o se alojan en dichos servicios bajo las medidas de control configuradas en el servidor.',
  ],
 },
 {
  id: 'seguridad',
  title: '9. Seguridad de la información',
  paragraphs: [
   'PCdex implementa medidas técnicas acordes con su arquitectura actual:',
  ],
  bullets: [
   'Almacenamiento de contraseñas mediante hashes criptográficos seguros con sal individual.',
   'Cookies de sesión con atributos HttpOnly y SameSite, además de tokens CSRF para operaciones de escritura.',
   'Validación de entradas en el servidor, límites de tasa (rate limiting) y protección TOTP cifrada cuando está configurada.',
   'Aislamiento de la clave de Google Gemini exclusivamente en variables privadas del backend.',
  ],
 },
 {
  id: 'cookies',
  title: '10. Cookies y almacenamiento local',
  paragraphs: [
   'PCdex utiliza una cookie técnica de sesión (`pcdex.sid`, configurada como HttpOnly) indispensable para mantener tu sesión autenticada, el estado de verificación MFA y el token CSRF asociado. La aplicación evita el uso de cookies publicitarias o de rastreo comercial.',
  ],
 },
 {
  id: 'conservacion',
  title: '11. Conservación y vigencia de los datos',
  paragraphs: [
   'Los datos de cuenta, favoritos y ensambles guardados permanecen almacenados mientras mantengas activa tu cuenta y sean necesarios para las finalidades descritas.',
   'Nota de transparencia sobre consentimiento y eliminación: en la versión actual con historiales de migración pendientes de conciliación en MySQL, la aceptación legal queda validada por el servidor en la sesión activa (`persistedInDatabase: false`), mientras la tabla histórica dedicada avanza con su propuesta de migración. La eliminación definitiva de cuentas requiere gestión ante el responsable mientras se habilita un flujo automatizado.',
  ],
 },
 {
  id: 'derechos',
  title: '12. Derechos del titular (Ley 1581 de 2012)',
  paragraphs: [
   'Como titular de datos personales tienes derecho a:',
  ],
  bullets: [
   'Conocer, actualizar y rectificar tus datos personales frente al responsable.',
   'Solicitar prueba de la autorización otorgada, salvo excepciones legales.',
   'Ser informado respecto al uso que se ha dado a tus datos.',
   'Presentar quejas ante la Superintendencia de Industria y Comercio (SIC) cuando proceda conforme a la ley.',
   'Revocar la autorización o solicitar la supresión del dato cuando no exista deber legal o contractual de permanencia.',
   'Acceder en forma gratuita a tus datos personales tratados.',
  ],
 },
 {
  id: 'procedimiento',
  title: '13. Procedimiento de consultas y reclamos',
  paragraphs: [
   'Conforme a la Ley 1581 de 2012 y el Decreto 1074 de 2015, las consultas se atenderán dentro del término legal máximo de diez (10) días hábiles contados a partir de su recibo, y los reclamos (corrección, actualización, supresión o revocatoria) dentro de quince (15) días hábiles siguientes a su recepción, con las prórrogas legales justificadas cuando apliquen.',
   LEGAL_CONTROLLER_SUMMARY.canalAtencion,
  ],
 },
 {
  id: 'menores',
  title: '14. Tratamiento de datos de menores',
  paragraphs: [
   'PCdex no está dirigido de manera directa a niños, niñas o adolescentes sin la autorización y acompañamiento de sus padres o representantes legales, en respeto al principio del interés superior del menor establecido en la legislación colombiana.',
  ],
 },
 {
  id: 'enlaces-externos',
  title: '15. Enlaces a terceros',
  paragraphs: [
   'Las fichas técnicas pueden incluir enlaces hacia comercios externos o búsquedas comerciales. Al abandonar PCdex, el tratamiento de datos en dichos sitios queda sujeto a las políticas de privacidad propias de cada proveedor externo.',
  ],
 },
 {
  id: 'actualizaciones-contacto',
  title: '16. Vigencia, actualizaciones y contacto',
  paragraphs: [
   `Documento vigente desde ${LEGAL_UPDATED_AT} (Versión ${PRIVACY_VERSION}). Cualquier actualización sustancial se reflejará con un nuevo número de versión y fecha visible en esta página y en el apartado de privacidad de Mi perfil.`,
  ],
 },
]
