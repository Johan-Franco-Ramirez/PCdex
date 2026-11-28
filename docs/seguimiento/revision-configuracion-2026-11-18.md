# Revisión de archivos y configuraciones — 18 de noviembre de 2026

Se revisaron configuraciones, referencias y estado Git antes de editar. En frontend había cuatro archivos tsconfig: uno de referencias, uno para la aplicación, otro para Vite/Node y otro para Playwright. Se incorporaron Playwright y su prueba al tsconfig.node.json, manteniendo comprobación estricta; tsconfig.e2e.json se retiró del frontend. Las versiones anteriores están en backups/configuracion-typescript-20261118. Quedan tres configuraciones porque el proyecto de aplicación y el de herramientas tienen bibliotecas, resolución y tipos distintos; el archivo principal los enlaza.

El backend conserva tsconfig.json para compilar src y tsconfig.check.json para comprobar también scripts y pruebas. Los lockfiles pertenecen a paquetes npm distintos y las entradas Compose son compatibles con usos y documentación existentes; no se eliminaron. Los archivos vacíos del backend se conservaron.

Se verificó que frontend/src/services/saved.ts no tenía consumidores en el código o pruebas revisados, y no difería de la referencia main descargada. Se trasladó a docs/seguimiento/referencia-frontend-demo-2026-11-18/saved.ts. No se borraron datos del navegador ni se alteraron favoritos. La integración de ramas sigue pendiente y debe considerar este cambio.

Pruebas: tsc de la configuración candidata y de la anterior, build y npm test frontend, detección de dos pruebas Playwright y build de imagen Docker frontend. Tras retirar saved.ts pasaron nuevamente build y npm test. No se ejecutó el recorrido Playwright que escribe datos, no se reiniciaron contenedores y no se alteró MySQL.

## Propuesta para Jira (no creada)

Descripción: revisar y conciliar las configuraciones de PCdex al integrar main. Pasos: comparar configuraciones y dependencias, conservar las verificaciones necesarias, construir imágenes y probar en entorno aislado. Aceptación: frontend y backend compilan, pruebas aplicables pasan, configuraciones antiguas no utilizadas se documentan y no se pierden datos. Dependencias: resolver conflictos de las ramas y disponer de entorno de prueba.
La prueba Playwright de servidor no disponible también pasó sobre el frontend que ya estaba corriendo; el recorrido con escritura se mantuvo sin ejecutar.

## Consolidación de configuraciones — 18 de noviembre de 2026

Se revisaron estado Git, configuraciones de TypeScript, Docker, npm, archivos de entrada y referencias sin abrir archivos privados de credenciales. El frontend y el backend se construyen con contextos Docker distintos: sus archivos .dockerignore filtran cada contexto por separado. Un .dockerignore colocado únicamente en la raíz no cubriría esas construcciones, por lo que se conservaron ambos. Modificar los contextos para compartir uno exigiría revisar el envío de secretos y archivos grandes, Dockerfiles y pruebas.

Se conservaron package.json y package-lock.json por aplicación: declaran y fijan dependencias diferentes. También se conservaron los tsconfig de aplicación y herramientas frontend, los dos de backend y las configuraciones de Vite y Playwright: tienen responsabilidades y opciones distintas. Los tres archivos Compose pequeños son entradas de compatibilidad que apuntan a la configuración común; hay documentación que los menciona, por lo que no se retiraron sin adaptar antes a sus usuarios.

Se retiraron los .gitkeep vacíos de Admin, Builder y Comparison porque las carpetas ya contienen páginas. Los marcadores de carpetas vacías y los archivos vacíos del backend se conservaron. Se intentó trasladar main.js y css/style-dark.css, pero el CSS compilado cambió; ambos se devolvieron a su ubicación antes de finalizar y el build volvió al resultado anterior. Hay que investigar el escaneo indirecto antes de decidir sobre ellos.

La configuración privada backend/.env.mysql sigue en su ubicación actual: los scripts y Compose dependen de ella. Git la ignora en el estado actual y no figura entre los archivos de entorno rastreados comprobados; no se inspeccionó su contenido ni el historial. Una ubicación futura fuera del repositorio es posible, pero requiere adaptar todas las rutas, comprobar Docker y scripts y preservar una copia privada; no se realizó esa migración.

Pruebas: revisión de referencias, tsc del frontend, build y npm test, y docker compose config --quiet. El build posterior a restaurar los archivos antiguos volvió a generar los mismos nombres de salida que antes de moverlos. No se reiniciaron contenedores ni se accedió al contenido de credenciales.

## Propuesta para Jira (no creada)

Descripción: evaluar la consolidación de contextos y entradas Docker sin exponer archivos privados. Pasos: inventariar consumidores, definir contextos, comprobar exclusiones y ejecutar builds y pruebas en aislamiento. Aceptación: mismos servicios y comportamiento, sin envío de secretos o respaldos al contexto, y rutas documentadas. Dependencias: resolver la integración con main y disponer de pruebas de extremo a extremo.