# Guía de pruebas del motor PCdex — 25 de noviembre de 2026

## Objetivo y alcance

Mostrar cómo el backend aplica reglas deterministas a una selección de componentes y comunica información comprobada, incompatibilidades y datos pendientes. La interfaz consume la API; los resultados no dependen de una IA.

Los datos y precios del catálogo son de demostración o provisionales. Un resultado compatible solo cubre las reglas que se han podido aplicar; no garantiza el funcionamiento completo ni sustituye los manuales. Hay límites pendientes en BIOS por modelo, conectores, alimentación máxima, almacenamiento por ranura y montaje físico.

## Preparación

1. Abre Docker Desktop y Visual Studio Code en la carpeta original de PCdex.
2. En PowerShell, desde la raíz del proyecto, construye la imagen del backend con el archivo de configuración local que ya tienes. Esta acción no recrea el servicio ni cambia la base:

   ```powershell
   docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile app build backend
   ```

3. Ejecuta las pruebas del motor en un contenedor temporal sin conexión de red ni acceso a MySQL:

   ```powershell
   docker run --rm --network none pcdex-mysql-backend node --import tsx --test tests/catalog-compatibility.test.ts tests/compatibility-review.test.ts tests/power.test.ts
   ```

4. Comprueba ambas rutas HTTP con Prisma simulado, también sin usar la base real:

   ```powershell
   docker run --rm --network none pcdex-mysql-backend npm run test:api:v1
   ```

5. Para revisar la interfaz desde PowerShell, en la carpeta `frontend` ejecuta:

   ```powershell
   npm test
   npm run test:store-links
   npm run build
   ```

Las pruebas deben indicar cero fallos. Se ejecutaron el 25 de noviembre: 18 focalizadas, tres unitarias del backend, tres de API simulada, pruebas del frontend y compilaciones. Si se modifica el código o los datos después de esa fecha, hay que repetirlas.

## Casos que se pueden explicar

| Caso | Resultado que se comprueba |
|---|---|
| Socket o generación DDR diferente | La regla correspondiente identifica la diferencia; si faltan datos, queda sin verificar. |
| `Mini ITX` frente a `Mini-ITX` | Se reconoce la misma escritura de formato sin equipararlo a ATX o Micro-ATX. |
| Refrigerador con `LGA115x` y CPU de esa familia | Se pide revisar el socket concreto y el kit; no se asume que cualquier placa sea equivalente. |
| Sapphire PULSE RX 7600 XT y fuente inferior a 600 W | Para la ficha que coincide por identidad, la potencia queda por revisar aunque una fórmula provisional resulte menor. Si falta la potencia de la GPU, la ficha puede orientar el cálculo, pero no confirma la revisión concreta. |
| Corsair 4000D con AIO y GPU de 340–360 mm | La longitud queda por revisar porque la posición del radiador puede reducir el espacio. Más de 360 mm supera el límite general registrado. |
| Datos que faltan | La regla correspondiente comunica que está sin verificar; no inventa el valor. |

El fabricante recomienda 600 W para la [Sapphire PULSE RX 7600 XT](https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-7600-xt-16g-gddr6). [Corsair](https://www.corsair.com/us/en/p/pc-cases/cc-9011200-ww/4000d-airflow-tempered-glass-mid-tower-atx-case-black-cc-9011200-ww) describe el efecto del radiador frontal en el espacio de la GPU. La coincidencia de ficha por nombre e ID no demuestra el SKU de la unidad física.

## Qué se puede mostrar en la aplicación

La versión nueva prepara una sección «Información del fabricante» para fichas con identidad coincidente. La consulta de solo lectura del 25 de noviembre encontró 16 identidades coincidentes en la API activa y una variante A-RGB que aún no está en la base. Esa consulta usó los contenedores que ya estaban funcionando, que todavía utilizan imágenes anteriores: la nueva sección y las nuevas reglas no estarán activas hasta actualizar ambos servicios y probarlos con la base real.

La sección de fuente muestra referencias documentales y advertencias por variante. No cambia las especificaciones guardadas ni valida automáticamente todos sus datos. El ejemplo local contiene 75 componentes; la API activa devolvió 74 el día de la comprobación. No se ejecutó importación ni migración.

## Pendientes antes de presentar como producto terminado

- Separar TDP de potencia máxima estimada o documentada y corregir el dato provisional de 88 W en los Ryzen 5 revisados mediante conciliación segura.
- Persistir datos y fuentes verificadas por SKU, junto con conectores, BIOS por CPU, ranuras de almacenamiento y montaje de radiadores; verificar actualizaciones contra respaldo y base aislada.
- Revisar los contratos del recomendador y de ambas APIs ante información incompleta; ahora el estado `COMPATIBLE` no representa cobertura completa.
- Actualizar los contenedores sin borrar volúmenes y hacer una prueba de página → API → MySQL → respuesta, sin afectar los datos actuales.
- Revisar después la integración Git sin descartar cambios locales.

## Actualización posterior: vista local de prueba

El 25 de noviembre se aplicaron en MySQL las tres correcciones documentadas, después de verificar un respaldo y ensayar la transacción en una copia aislada. La API respondió con 75 componentes y la comparación posterior no encontró diferencias en los campos que revisa. Esto actualiza la información anterior de esta guía que describía 74 registros y la variante pendiente de importar.

La vista nueva está disponible mientras sigan activos sus contenedores de prueba en http://127.0.0.1:18082. La aplicación anterior permanece en su dirección habitual. En Chrome se revisaron el catálogo, la ficha AMD, su fuente y la variante ARCTIC. Con la API de esta vista y MySQL real se verificaron mensajes de fuente Sapphire, datos de consumo pendientes, socket diferente y radiador frontal. Se crearon sesiones temporales; no se guardaron builds ni se iniciaron sesiones de Google. La autenticación de Google y el envío de correo solo se verificaron con proveedores simulados.

La última revisión de potencia usa el mayor valor entre la estimación y la referencia del fabricante. En pruebas con datos de ejemplo Sapphire, el mensaje muestra al menos 600 W cuando la fórmula es menor y al menos 740 W cuando la fórmula es mayor; ambos siguen sujetos a revisión cuando se usa el dato documental de GPU. La vista :18082 es temporal y usa la misma base local, por lo que cualquier cambio que se haga allí también afecta a la aplicación anterior.

La última imagen incorpora la regla de cantidad de módulos y capacidad para MSI PRO B650-P WIFI y MSI B550M PRO-VDH WIFI. Se probaron límites, datos faltantes e identidad distinta con datos simulados y un kit real mediante la API. La imagen final pasó 19 pruebas focalizadas más una de comparación de catálogo. El comando de pruebas de la guía ejecuta las focalizadas; para incluir la comparación agrega `tests/catalog-diff.test.ts` al final.

La revisión final también presenta una advertencia de conectores cuando coinciden las dos GPU documentadas y la fuente MSI MAG A650BN PCIE5 III: muestra cantidades de las fichas y exige confirmar cables físicos. Se comprobó la combinación Sapphire + MSI contra MySQL en la vista temporal. La imagen pasó 20 pruebas focalizadas más una de comparación y tres de API simulada.

En la vista :18082 se probó además desde Chrome el constructor con ocho piezas reales: Ryzen 5 7600, Sapphire PULSE RX 7600 XT, MSI PRO B650-P WIFI, RAM-1, Samsung 990 PRO 1 TB, MSI MAG A650BN PCIE5 III, Corsair 4000D y DeepCool AK400. Se observaron la regla de RAM, la advertencia de conectores y Requiere revisión. No se guardó el ensamble ni se inició sesión.
