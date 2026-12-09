# Corrección de pruebas tras actualizar precios — 9 de diciembre de 2026

## Motivo

La ejecución de CI de `npm run test:unit:all --prefix backend` fallaba en dos casos de `backend/tests/chat.test.ts` después de aplicar los precios de 35 componentes en `a955763`.

Las fallas no indicaban una regresión de Prisma, TypeScript ni del recomendador: las pruebas mantenían expectativas de precios antiguos. En particular, la ASUS PRIME B760M-A D4 ya tiene precio y la alternativa mínima de oficina se recalcula con el catálogo actualizado.

## Cambio

- La prueba de incompatibilidad conserva la validación de socket y memoria DDR4/DDR5, pero verifica que la placa ya no figura como precio faltante y que el total conocido es positivo.
- La prueba de presupuesto insuficiente deja de fijar un importe que depende del catálogo. Comprueba que la alternativa supera el presupuesto y que el déficit es exactamente la diferencia entre ambos importes. También reconoce que, con el catálogo actualizado, 5 M COP es insuficiente para gaming y suficiente para oficina sin GPU dedicada.

No se modificó la lógica de recomendación, el catálogo, Prisma, migraciones ni MySQL.

## Verificación

Se ejecutó `npm run test:unit:all --prefix backend` localmente antes del ajuste y reprodujo 46 pruebas aprobadas y 2 fallidas. Tras el ajuste, la suite pasó con 48 de 48 pruebas. También pasó `npm run validate:catalog:example --prefix backend` con 75 componentes, sin conexión ni escritura en MySQL. `typecheck`, `build` y la prueba básica habían pasado en la reproducción inicial.

`prisma:validate` no se pudo repetir localmente porque este entorno no tiene `DATABASE_URL`; la falla P1012 corresponde a esa ausencia de configuración, no al esquema. El log de CI aportado sí define la variable enmascarada y validó el esquema antes de alcanzar las pruebas.

## Pendientes

- Publicar el cambio solo tras revisar el diff y la ejecución satisfactoria de CI.
