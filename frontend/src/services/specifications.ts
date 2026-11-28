/* PCdex: Traduce nombres técnicos de especificaciones a etiquetas y explicaciones que pueda comprender una persona principiante. */
type SpecificationInfo = { label: string; explanation: string; unit?: string }

const specifications: Record<string, SpecificationInfo> = {
  supportedFormFactors: { label: 'Tamaños de placa compatibles', explanation: 'Indica qué tamaños de placa madre caben en el gabinete.' },
  maxGpuLengthMm: { label: 'Longitud máxima de la tarjeta gráfica', explanation: 'La tarjeta gráfica debe medir como máximo esta longitud.', unit: 'mm' },
  maxCoolerHeightMm: { label: 'Altura máxima del disipador', explanation: 'El disipador del procesador debe caber bajo esta altura.', unit: 'mm' },
  socket: { label: 'Socket del procesador', explanation: 'Es el tipo de conexión entre el procesador y la placa madre; ambos deben coincidir.' },
  sockets: { label: 'Sockets compatibles', explanation: 'Son los tipos de conexión de procesador que admite esta refrigeración.' },
  cores: { label: 'Núcleos', explanation: 'Son las unidades del procesador que trabajan en tareas.' },
  threads: { label: 'Hilos', explanation: 'Indican cuántas tareas puede gestionar el procesador al mismo tiempo.' },
  frequencyGHz: { label: 'Frecuencia', explanation: 'Indica una velocidad de referencia del procesador.', unit: 'GHz' },
  tdp: { label: 'Potencia térmica de referencia', explanation: 'Ayuda a elegir refrigeración; no es una medición exacta del consumo.', unit: 'W' },
  generation: { label: 'Generación', explanation: 'Identifica la familia o arquitectura del componente.' },
  vramGB: { label: 'Memoria de la tarjeta gráfica', explanation: 'Es la memoria que usa la tarjeta gráfica para imágenes y otros datos.', unit: 'GB' },
  memoryType: { label: 'Tipo de memoria', explanation: 'Identifica la tecnología de memoria; revisa que coincida con la placa cuando corresponda.' },
  watts: { label: 'Potencia', explanation: 'Valor de potencia indicado en la ficha; consulta el modelo para conocer las condiciones.', unit: 'W' },
  lengthMm: { label: 'Longitud', explanation: 'Sirve para comprobar si la pieza cabe en el gabinete.', unit: 'mm' },
  chipset: { label: 'Chipset', explanation: 'Es el conjunto de funciones que ofrece la placa madre.' },
  supportedGenerations: { label: 'Generaciones compatibles', explanation: 'Son las familias de procesadores indicadas; confirma también la versión de BIOS.' },
  formFactor: { label: 'Formato', explanation: 'Describe el tamaño o formato físico de la pieza.' },
  storageInterfaces: { label: 'Conexiones de almacenamiento', explanation: 'Indica los tipos de conexión de unidades de almacenamiento admitidos.' },
  capacityGB: { label: 'Capacidad', explanation: 'Indica la cantidad de memoria o almacenamiento de la pieza.', unit: 'GB' },
  frequencyMHz: { label: 'Frecuencia de referencia', explanation: 'Valor de frecuencia registrado para la memoria; confirma la unidad en la ficha del fabricante.', unit: 'MHz' },
  modules: { label: 'Número de módulos', explanation: 'Indica cuántas piezas de memoria incluye el kit.' },
  type: { label: 'Tipo', explanation: 'Describe la clase de componente o de tecnología.' },
  interface: { label: 'Interfaz de conexión', explanation: 'Es la forma en que la unidad se comunica con el equipo.' },
  certification: { label: 'Certificación', explanation: 'Identifica la certificación de eficiencia indicada para la fuente.' },
  heightMm: { label: 'Altura', explanation: 'Sirve para comprobar que la refrigeración cabe en el gabinete.', unit: 'mm' },
}

/** Obtiene una etiqueta, unidad y explicación para un campo técnico conocido. */
export function describeSpecification(key: string, value: string) {
  const entry = specifications[key]
  if (!entry) return { label: key.replace(/([a-z])([A-Z])/g, '$1 $2'), value, explanation: '' }
  return { label: entry.label, value: entry.unit ? `${value} ${entry.unit}` : value, explanation: entry.explanation }
}
