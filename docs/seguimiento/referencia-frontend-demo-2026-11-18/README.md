# Referencia de ficha demo anterior

Esta copia conserva una ficha de demostración, sus ofertas y su componente visual. No está conectada a las rutas de la aplicación y se conserva como referencia histórica; no se ejecuta desde el frontend activo.

También se conservan aquí las fuentes previas de ofertas y benchmarks de demostración, trasladados al módulo demo del backend.

Se conserva saved.ts como referencia: no tenía consumidores en la aplicación ni en las pruebas revisadas; no se borraron datos de navegador.

Las pantallas y estilos de la demo de IA de main también se conservan aquí. Su lógica y datos ficticios están en los fixtures históricos de backend; no forman parte del constructor activo.

## Descripción anterior de PCdex AI y la importación

La demo anterior aceptaba instrucciones de ejemplo como «Arma un PC con presupuesto de 4 millones», cambios de procesador o RAM y consultas de compatibilidad. El chat compartía una selección temporal con el constructor y se reiniciaba al recargar. Los antiguos servicios `aiService.ts`, `componentService.ts` y `buildService.ts` usaban contratos de `src/types/ai.ts` y datos locales; no eran un modelo de lenguaje ni requerían una API externa. El generador elegía una combinación dentro del presupuesto o mostraba una alternativa y su exceso, con las reglas locales disponibles.

La importación administrativa antigua aceptaba un arreglo JSON de hasta 100 componentes con `id`, `name`, `brand`, `category`, `price`, `summary`, `badge` y `specs`, además de campos opcionales de especificaciones. El lote se validaba antes de agregar o actualizar los identificadores. Esta descripción es histórica y no documenta el formulario administrativo activo.
