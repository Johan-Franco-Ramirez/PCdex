# Comentarios educativos del código

## 24 de noviembre de 2026

Se agregaron cabeceras de propósito a 64 archivos de `backend/src` y `frontend/src`, incluyendo estilos y archivos reservados que actualmente están vacíos. Las cabeceras indican para qué participa cada archivo en el proyecto. Se añadieron explicaciones internas en los flujos de autenticación, protección de códigos, consulta del catálogo, compatibilidad, estimación eléctrica, generación de builds y comunicación HTTP de React.

También se añadieron comentarios a 81 declaraciones de funciones y cabeceras a 22 scripts y archivos de prueba. Las funciones flecha, manejadores anónimos, partes extensas de JSX, configuración y archivos auxiliares aún requieren revisión individual.

Estos comentarios describen el código existente: no cambian las reglas, los datos, las contraseñas ni los archivos de entorno. Los archivos JSON no aceptan comentarios estándar; agregarles `//` rompería su formato. Tampoco se comentaron automáticamente dependencias, compilados, respaldos, imágenes ni migraciones históricas.

El trabajo **no documenta todavía cada función, rama y línea de todos los archivos**. Para cumplir la documentación exhaustiva quedan pendientes una revisión función por función y la explicación detallada de los scripts, pruebas, configuración, esquema Prisma y datos JSON en documentos separados. No se debe inferir que las cabeceras certifican el funcionamiento del código.

## Verificación

El frontend compiló después de los cambios. Las tres pruebas unitarias principales del backend pasaron; la compilación local del backend informó que faltan las dependencias `nodemailer` y `google-auth-library` en la instalación local y que el cliente Prisma generado no incluye los modelos de autenticación actuales. Un intento de verificar mediante dependencias preparadas en una copia aislada encontró acceso denegado al crear un enlace de directorio. No se actualizó la instalación local ni se cambiaron datos o credenciales. Estos resultados no verifican el flujo real de Google ni el envío de correo.

## Propuesta para Jira

**Tarea:** completar documentación educativa por módulo. **Pasos:** inventariar funciones y entradas/salidas, documentar reglas y errores, explicar JSON sin modificar su formato y revisar que el código y los comentarios coincidan. **Criterios:** todos los módulos activos tienen una guía verificable; se explican límites y ejemplos; pruebas de backend y frontend siguen pasando. **Dependencia:** acordar el orden de los módulos con el equipo. Esta tarea es una propuesta y no se ha creado en Jira.
