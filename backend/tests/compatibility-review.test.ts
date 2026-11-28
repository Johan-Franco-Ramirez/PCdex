// PCdex: Comprueba escenarios y límites del motor de compatibilidad.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compatibility } from '../src/compatibility.js';
import { seedData } from '../src/seed-data.js';

const ids = ['cpu-1', 'gpu-1', 'motherboard-1', 'ram-1', 'storage-1', 'psu-1', 'case-1', 'cooler-1'];
const selection = () => seedData().components.filter(item => ids.includes(item.id));
const rule = (items: ReturnType<typeof selection>, name: string) => compatibility(items).checks.find(check => check.rule === name)!;

test('una generación no incluida en una lista de referencia requiere revisión, no es rechazo confirmado', () => {
  const items = selection();
  items.find(item => item.category === 'cpu')!.specs.generation = 'Generación no listada';
  assert.equal(rule(items, 'Generación / chipset').status, 'UNVERIFIED');
  assert.equal(compatibility(items).status, 'UNVERIFIED');
});

test('los límites de longitud y altura se aceptan al coincidir y rechazan al superarse', () => {
  const items = selection();
  const gpu = items.find(item => item.category === 'gpu')!;
  const cooler = items.find(item => item.category === 'cooler')!;
  const box = items.find(item => item.category === 'case')!;
  gpu.specs.lengthMm = box.specs.maxGpuLengthMm;
  cooler.specs.heightMm = box.specs.maxCoolerHeightMm;
  assert.equal(rule(items, 'Longitud GPU').status, 'COMPATIBLE');
  assert.equal(rule(items, 'Altura del refrigerador').status, 'COMPATIBLE');
  gpu.specs.lengthMm = box.specs.maxGpuLengthMm! + 1;
  cooler.specs.heightMm = box.specs.maxCoolerHeightMm! + 1;
  assert.equal(rule(items, 'Longitud GPU').status, 'INCOMPATIBLE');
  assert.equal(rule(items, 'Altura del refrigerador').status, 'INCOMPATIBLE');
});

test('los datos físicos ausentes no se consideran verificados', () => {
  const items = selection();
  delete items.find(item => item.category === 'gpu')!.specs.lengthMm;
  assert.equal(rule(items, 'Longitud GPU').status, 'UNVERIFIED');
});

test('una interfaz expresada de otra forma requiere revisión en vez de rechazo falso', () => {
  const items = selection();
  const disk = items.find(item => item.category === 'storage')!;
  disk.specs.interface = 'PCIe 4.0 x4 NVMe';
  assert.equal(rule(items, 'Interfaz de almacenamiento').status, 'UNVERIFIED');
  assert.equal(compatibility(items).status, 'UNVERIFIED');
  disk.specs.interface = 'NVMe';
  assert.equal(rule(items, 'Interfaz de almacenamiento').status, 'COMPATIBLE');
  delete items.find(item => item.category === 'motherboard')!.specs.storageInterfaces;
  assert.equal(rule(items, 'Interfaz de almacenamiento').status, 'UNVERIFIED');
});

test('socket y RAM ignoran solo mayúsculas y espacios exteriores', () => {
  const items = selection();
  const cpu = items.find(item => item.category === 'cpu')!;
  const board = items.find(item => item.category === 'motherboard')!;
  const ram = items.find(item => item.category === 'ram')!;
  const cooler = items.find(item => item.category === 'cooler')!;
  cpu.specs.socket = ' am5 '; board.specs.socket = 'AM5';
  board.specs.memoryType = ' ddr5 '; ram.specs.memoryType = 'DDR5';
  cooler.specs.sockets = ['am5'];
  assert.equal(rule(items, 'Socket CPU / placa').status, 'COMPATIBLE');
  assert.equal(rule(items, 'Tipo de RAM').status, 'COMPATIBLE');
  assert.equal(rule(items, 'Anclaje de refrigeración').status, 'COMPATIBLE');
  board.specs.socket = 'AM4'; ram.specs.memoryType = 'DDR4';
  assert.equal(rule(items, 'Socket CPU / placa').status, 'INCOMPATIBLE');
  assert.equal(rule(items, 'Tipo de RAM').status, 'INCOMPATIBLE');
  assert.equal(compatibility(items).status, 'INCOMPATIBLE');
  delete cpu.specs.socket; delete ram.specs.memoryType;
  assert.equal(rule(items, 'Socket CPU / placa').status, 'UNVERIFIED');
  assert.equal(rule(items, 'Tipo de RAM').status, 'UNVERIFIED');
  assert.equal(rule(items, 'Anclaje de refrigeración').status, 'UNVERIFIED');
});

test('LGA115x de un cooler requiere revisar el kit sin equiparar sockets de placa', () => {
  const items = selection();
  const cpu = items.find(item => item.category === 'cpu')!;
  const board = items.find(item => item.category === 'motherboard')!;
  const cooler = items.find(item => item.category === 'cooler')!;
  cooler.specs.sockets = ['LGA115x'];
  for (const socket of ['LGA1150', 'LGA1151', 'LGA1155', 'LGA1156']) {
    cpu.specs.socket = socket;
    assert.equal(rule(items, 'Anclaje de refrigeración').status, 'UNVERIFIED');
  }
  cpu.specs.socket = 'LGA1200';
  assert.equal(rule(items, 'Anclaje de refrigeración').status, 'INCOMPATIBLE');
  cpu.specs.socket = 'LGA1150'; board.specs.socket = 'LGA1151';
  assert.equal(rule(items, 'Socket CPU / placa').status, 'INCOMPATIBLE');
});

test('el aviso de BIOS no afirma que deba actualizarse y conserva el estado actual', () => {
  const items = selection();
  const generation = rule(items, 'Generación / chipset');
  assert.equal(generation.status, 'COMPATIBLE');
  assert.match(generation.message, /BIOS o UEFI/);
  assert.match(generation.message, /consulta al fabricante/);
  assert.doesNotMatch(generation.message, /debes actualizar/i);
});

test('las listas técnicas aceptan variaciones de mayúsculas y espacios sin modificar los datos', () => {
  const items = selection();
  const cpu = items.find(item => item.category === 'cpu')!;
  const board = items.find(item => item.category === 'motherboard')!;
  const ram = items.find(item => item.category === 'ram')!;
  const box = items.find(item => item.category === 'case')!;
  const disk = items.find(item => item.category === 'storage')!;
  const cooler = items.find(item => item.category === 'cooler')!;
  cpu.specs.socket = ' aM   5 '; board.specs.socket = 'AM5';
  board.specs.memoryType = 'ddr  5'; ram.specs.memoryType = 'DDR5';
  cpu.specs.generation = ' zen   4 '; board.specs.supportedGenerations = ['ZEN 4'];
  board.specs.formFactor = ' micro   atx '; box.specs.supportedFormFactors = ['Micro-ATX'];
  disk.specs.interface = ' nvme '; board.specs.storageInterfaces = ['NVME'];
  cooler.specs.sockets = [' AM 5 '];
  for (const name of ['Socket CPU / placa', 'Tipo de RAM', 'Generación / chipset', 'Formato de placa / gabinete', 'Interfaz de almacenamiento', 'Anclaje de refrigeración']) assert.equal(rule(items, name).status, 'COMPATIBLE', name);
  assert.equal(cpu.specs.socket, ' aM   5 ');
  assert.equal(board.specs.formFactor, ' micro   atx ');
  board.specs.socket = 'AM4'; ram.specs.memoryType = 'DDR4';
  board.specs.formFactor = 'E-ATX';
  assert.equal(rule(items, 'Socket CPU / placa').status, 'INCOMPATIBLE');
  assert.equal(rule(items, 'Tipo de RAM').status, 'INCOMPATIBLE');
  assert.equal(rule(items, 'Formato de placa / gabinete').status, 'INCOMPATIBLE');
  disk.specs.interface = 'PCIe 4.0 x4 NVMe';
  assert.equal(rule(items, 'Interfaz de almacenamiento').status, 'UNVERIFIED');
  box.specs.supportedFormFactors = ['   '];
  assert.equal(rule(items, 'Formato de placa / gabinete').status, 'UNVERIFIED');
});

test('el formato Mini-ITX admite variantes de escritura sin confundir otros formatos', () => {
  const items = selection();
  const board = items.find(item => item.category === 'motherboard')!;
  const box = items.find(item => item.category === 'case')!;
  box.specs.supportedFormFactors = [' Mini - ITX '];
  for (const format of ['mini itx', 'MiniITX', 'MINI-ITX']) {
    board.specs.formFactor = format;
    assert.equal(rule(items, 'Formato de placa / gabinete').status, 'COMPATIBLE');
    assert.equal(board.specs.formFactor, format);
  }
  for (const format of ['ATX', 'Micro-ATX', 'Mini-ATX']) {
    board.specs.formFactor = format;
    assert.equal(rule(items, 'Formato de placa / gabinete').status, 'INCOMPATIBLE');
  }
  box.specs.supportedFormFactors = ['microatx'];
  board.specs.formFactor = 'Micro ATX';
  assert.equal(rule(items, 'Formato de placa / gabinete').status, 'COMPATIBLE');
});

test('4000D y radiador frontal: las gráficas cercanas al límite necesitan revisar la posición', () => {
  const items = selection();
  const gpu = items.find(item => item.category === 'gpu')!;
  const box = items.find(item => item.category === 'case')!;
  const cooler = items.find(item => item.category === 'cooler')!;
  if (gpu.category !== 'gpu' || box.category !== 'case' || cooler.category !== 'cooler') throw new Error('Categorías incorrectas.');
  cooler.specs.type = 'Liquid (AIO)';
  const get = () => rule(items, 'Longitud GPU');
  gpu.specs.lengthMm = 339;
  assert.equal(get().status, 'COMPATIBLE');
  for (const length of [340, 350, 360]) {
    gpu.specs.lengthMm = length;
    assert.equal(get().status, 'UNVERIFIED');
    assert.match(get().message, /radiador frontal/);
  }
  gpu.specs.lengthMm = 361;
  assert.equal(get().status, 'INCOMPATIBLE');
  gpu.specs.lengthMm = 350;
  cooler.specs.type = 'Aire';
  assert.equal(get().status, 'COMPATIBLE');
  cooler.specs.type = 'Liquid (AIO)';
  box.model = 'Otro gabinete';
  assert.equal(get().status, 'COMPATIBLE');
});
