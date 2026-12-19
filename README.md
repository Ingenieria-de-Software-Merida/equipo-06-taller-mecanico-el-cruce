# Taller mecánico El Cruce · MVP

Backend en Node.js y Express para gestionar un taller mecánico; en este MVP se han construido el registro de citas de los clientes (HU-03) y la elaboración de presupuestos (HU-07).

Equipo o estudiante: Simón, Fátima y Cristina (equipo 6) · Ingeniería del Software · Centro Universitario de Mérida · Curso 2026–2027

## 1. Qué hace

La especificación completa de cada historia está en `docs/HU-xx-especificacion.md`.

### HU-03 · Registrar cita

Como personal de recepción, quiero registrar la cita que pide un cliente por teléfono, para dejar anotado cuándo y para qué viene el coche, en lugar de usar una libreta.

- **CA1.** Dado el cliente «Marta Gil Soler» con el vehículo 1234 ABC, cuando recepción registra una cita para el 18/11/2026 a las 09:00 con el motivo «ruido al frenar», entonces la cita queda guardada y asociada al cliente y al vehículo, y puede consultarse después.
- **CA2.** Dado un cliente que aún no está registrado, cuando recepción empieza a registrar su cita, entonces el sistema le pide dar de alta antes al cliente y su vehículo (HU-01, HU-02) y después guarda la cita.
- **CA3.** Dado que el 18/11/2026 ya hay 2 citas en el hueco de las 09:00 a las 09:14, cuando recepción registra una tercera en ese hueco, entonces el sistema la rechaza. Las citas se dan en huecos de 15 minutos con un máximo de 2 coches por hueco (RN-21, propuesta de la corrección del SRS): la 1.ª y la 2.ª se aceptan, la 3.ª no, y 09:15 ya es el hueco siguiente.

Especificación: [`docs/HU-03-especificacion.md`](docs/HU-03-especificacion.md).

### HU-07 · Elaborar presupuesto (CU-05)

Como jefe de taller, quiero elaborar un presupuesto con las horas de mano de obra y los recambios con su precio, para proponer al cliente un importe claro y desglosado.

- **CA1.** Dada una orden de entrada, cuando el jefe de taller no indica tarifa, entonces el sistema aplica la tarifa vigente de 45 €/h, que es un parámetro de negocio; si indica otra tarifa, se respeta. Los importes van sin IVA.
- **CA2.** Dada la orden de entrada 1, cuando el jefe de taller introduce 3 h de mano de obra a 45 €/h y 2 filtros de aceite a 12,50 €, entonces el sistema calcula 135 € de mano de obra y 25 € de recambios, y un total de 160 €. Un recambio del almacén toma del catálogo su descripción y su precio, y lo que escriba el jefe de taller manda sobre el catálogo.
- **CA3.** Dados unos datos no válidos (orden de entrada inexistente, horas, tarifa, cantidad o precio que no son un número mayor que 0, recambio sin descripción o que no existe en el almacén, o ninguna línea), cuando el jefe de taller calcula o guarda el presupuesto, entonces el sistema lo rechaza con `400`, con el motivo, y no guarda nada.
- **CA4.** Dado un presupuesto revisado, cuando el jefe de taller lo guarda, entonces queda guardado como `PENDING` (pendiente de la decisión del cliente), con su id y su total, y puede consultarse después. Un segundo presupuesto de la misma orden de entrada es la versión 2.
- **CA5.** Dado un presupuesto calculado, cuando el jefe de taller solo lo calcula, entonces el sistema no guarda nada: no puede consultarse después.

Especificación: [`docs/HU-07-especificacion.md`](docs/HU-07-especificacion.md).

## 2. Endpoints

Con los datos precargados (apartado 6) se pueden probar todas estas peticiones tras `npm start`.

### `POST /appointments` · HU-03

Petición aceptada (CA1; el hueco de las 09:15 del 22/12/2026 está libre):

```http
POST /appointments
Content-Type: application/json

{ "customer": 1, "vehicle": 1, "start": "2026-12-22T09:15:00", "reason": "ruido al frenar" }
```

Respuesta: `201`

```json
{ "id": 3, "customer": 1, "vehicle": 1, "start": "2026-12-22T09:15:00", "reason": "ruido al frenar" }
```

Petición rechazada (CA3; el hueco de las 09:00 del 22/12/2026 ya tiene 2 coches):

```http
POST /appointments
Content-Type: application/json

{ "customer": 1, "vehicle": 1, "start": "2026-12-22T09:10:00", "reason": "revisión" }
```

Respuesta: `409`

```json
{ "reason": "Máximo de 2 coches por hueco" }
```

Petición rechazada (CA2; el cliente 9 no está registrado):

```http
POST /appointments
Content-Type: application/json

{ "customer": 9, "vehicle": 1, "start": "2026-12-22T10:00:00", "reason": "revisión" }
```

Respuesta: `400`

```json
{ "reason": "Dar de alta antes al cliente y su vehículo" }
```

### `GET /appointments/:id` · HU-03

Petición aceptada (CA1, la cita creada antes):

```http
GET /appointments/3
```

Respuesta: `200`

```json
{ "id": 3, "customer": 1, "vehicle": 1, "start": "2026-12-22T09:15:00", "reason": "ruido al frenar" }
```

Petición rechazada (la cita no existe):

```http
GET /appointments/99
```

Respuesta: `404`

```json
{ "reason": "La cita no existe" }
```

### `POST /budgets/preview` · HU-07

Calcula el importe sin guardar nada (pasos 3 a 5 del caso de uso).

Petición aceptada (CA2):

```http
POST /budgets/preview
Content-Type: application/json

{
  "entryOrder": 1,
  "laborHours": 3,
  "hourlyRate": 45,
  "parts": [ { "description": "Filtro de aceite", "quantity": 2, "unitPrice": 12.5 } ]
}
```

Respuesta: `200`

```json
{
  "entryOrder": 1,
  "version": 1,
  "status": "PENDING",
  "hourlyRate": 45,
  "lines": [
    { "description": "Mano de obra", "type": "LABOR", "hours": 3, "hourlyRate": 45, "subtotal": 135 },
    { "description": "Filtro de aceite", "type": "PART", "quantity": 2, "unitPrice": 12.5, "subtotal": 25 }
  ],
  "total": 160
}
```

Petición rechazada (CA3; la orden de entrada 99 no existe):

```http
POST /budgets/preview
Content-Type: application/json

{ "entryOrder": 99, "laborHours": 1 }
```

Respuesta: `400`

```json
{ "reason": "La orden de entrada no existe" }
```

### `POST /budgets` · HU-07

Guarda el presupuesto que ha revisado el jefe de taller (paso 6). Admite la misma solicitud que `/budgets/preview`.

Petición aceptada (CA1 y CA4; sin tarifa aplica la de 45 €/h, y el recambio 2 del almacén toma su descripción y su precio del catálogo):

```http
POST /budgets
Content-Type: application/json

{ "entryOrder": 1, "laborHours": 2, "parts": [ { "part": 2, "quantity": 1 } ] }
```

Respuesta: `201`

```json
{
  "id": 1,
  "entryOrder": 1,
  "version": 1,
  "status": "PENDING",
  "hourlyRate": 45,
  "lines": [
    { "description": "Mano de obra", "type": "LABOR", "hours": 2, "hourlyRate": 45, "subtotal": 90 },
    { "description": "Pastillas de freno", "type": "PART", "quantity": 1, "unitPrice": 38, "part": 2, "subtotal": 38 }
  ],
  "total": 128
}
```

Petición rechazada (CA3; 0 horas de mano de obra):

```http
POST /budgets
Content-Type: application/json

{ "entryOrder": 1, "laborHours": 0 }
```

Respuesta: `400`

```json
{ "reason": "Las horas de mano de obra deben ser un número mayor que 0" }
```

### `GET /budgets/:id` · HU-07

Petición aceptada (CA4, el presupuesto guardado antes):

```http
GET /budgets/1
```

Respuesta: `200`, con el mismo cuerpo que devolvió `POST /budgets`.

Petición rechazada (el presupuesto no existe):

```http
GET /budgets/42
```

Respuesta: `404`

```json
{ "reason": "El presupuesto no existe" }
```

## 3. Construir y probar

Requisitos: Node.js 22, que trae npm (<https://nodejs.org/en/download>), y Git.

| Paso | Orden |
|---|---|
| Instalar las dependencias | `npm install` |
| Ejecutar todas las pruebas (unitarias y HTTP) | `npm test` |
| Arrancar el backend | `npm start` · http://localhost:3000 |

Estructura del código:

| Carpeta | Capa | Apartado del SDD |
|---|---|---|
| `src/http/` | Rutas de Express: reciben la petición, llaman al servicio y responden | 5.3 |
| `src/services/` | Reglas de negocio de cada historia | 2.4 |
| `src/domain/` | Clases del dominio y sus estados | 2.1 |
| `src/repositories/` | Datos en memoria (`InMemoryRepository`, `AppointmentRepository`, `BudgetRepository`) | 3 |
| `data/preloaded.json` | Datos con los que arranca el backend | 3 |
| `test/unit/` · `test/http/` | Pruebas con Jest y con Supertest | — |

## 4. Pruebas

| Prueba | Tipo | Criterio que comprueba |
|---|---|---|
| `HU-03 CA1 · guarda la cita asociada al cliente y al vehículo` | Unitaria | HU-03 CA1 |
| `HU-03 CA1 · la cita guardada puede consultarse por su id` | Unitaria | HU-03 CA1 |
| `HU-03 CA1 · consultar una cita que no existe da 404` | Unitaria | HU-03 CA1 |
| `HU-03 CA1 · responde 201 con la cita creada` | HTTP | HU-03 CA1 |
| `HU-03 CA1 · responde 200 con la cita guardada` | HTTP | HU-03 CA1 |
| `HU-03 CA1 · responde 404 si la cita no existe` | HTTP | HU-03 CA1 |
| `HU-03 CA2 · rechaza una cita con un cliente que no existe` | Unitaria | HU-03 CA2 |
| `HU-03 CA2 · rechaza una cita con un vehículo que no existe` | Unitaria | HU-03 CA2 |
| `HU-03 CA2 · rechaza una cita con un vehículo que es de otro cliente` | Unitaria | HU-03 CA2 |
| `HU-03 CA2 · responde 400 si el cliente no está registrado` | HTTP | HU-03 CA2 |
| `HU-03 CA2 · responde 400 si el vehículo no está registrado` | HTTP | HU-03 CA2 |
| `HU-03 CA2 · responde 400 si el vehículo es de otro cliente` | HTTP | HU-03 CA2 |
| `HU-03 regla de huecos · acepta la 2.ª cita del mismo hueco` | Unitaria | HU-03 CA3 |
| `HU-03 regla de huecos · acepta a las 09:14 la 2.ª cita del hueco de las 09:00` | Unitaria | HU-03 CA3 |
| `HU-03 regla de huecos · rechaza la 3.ª cita del mismo hueco` | Unitaria | HU-03 CA3 |
| `HU-03 regla de huecos · acepta una cita en el hueco siguiente (09:15)` | Unitaria | HU-03 CA3 |
| `HU-03 regla de huecos · responde 409 a la 3.ª cita del hueco` | HTTP | HU-03 CA3 |
| `HU-03 regla de huecos · responde 201 a las 09:14 con 1 cita en el hueco` | HTTP | HU-03 CA3 |
| `HU-03 regla de huecos · responde 201 a la cita del hueco siguiente (09:15)` | HTTP | HU-03 CA3 |
| `HU-03 · rechaza una cita sin fecha` y otras 3 de entradas inválidas | Unitaria | HU-03 (entradas inválidas) |
| `HU-03 · responde 400 a una cita sin motivo` y otras 2 de entradas inválidas | HTTP | HU-03 (entradas inválidas) |
| `HU-07 CA1 · 3 horas a 45 €/h son 135 € de mano de obra` y otra con 1,5 h | Unitaria | HU-07 CA1 |
| `HU-07 CA1 · sin tarifa en la solicitud aplica la del parámetro (45 €/h)` | Unitaria | HU-07 CA1 |
| `HU-07 CA1 · si el parámetro cambia, la siguiente tarifa por defecto también` | Unitaria | HU-07 CA1 |
| `HU-07 CA1 · una tarifa distinta de la habitual se respeta` | Unitaria | HU-07 CA1 |
| `HU-07 CA1 · sin tarifa aplica la de 45 €/h` | HTTP | HU-07 CA1 |
| `HU-07 CA2 · calcula 135 € de mano de obra + 25 € de recambios = 160 €` | Unitaria | HU-07 CA2 |
| `HU-07 CA2 · 2 unidades a 12,50 € son 25 €` y otras 2 del cálculo del importe | Unitaria | HU-07 CA2 |
| `HU-07 CA2 · el total suma la mano de obra y los recambios: 135 + 25 = 160 €` | Unitaria | HU-07 CA2 |
| `HU-07 CA2 · un recambio del almacén toma su descripción y su precio del catálogo` | Unitaria | HU-07 CA2 |
| `HU-07 CA2 · el precio escrito por el jefe de taller manda sobre el del catálogo` | Unitaria | HU-07 CA2 |
| `HU-07 CA2 · admite solo recambios, sin mano de obra` | Unitaria | HU-07 CA2 |
| `HU-07 CA2 · responde 200 con las líneas, sus subtotales y el total de 160 €` | HTTP | HU-07 CA2 |
| `HU-07 CA3 · rechaza una solicitud sin orden de entrada` y otras 12 de entradas inválidas | Unitaria | HU-07 CA3 |
| `HU-07 CA3 · rechaza cero horas con 400` y otras 9 de líneas inválidas | Unitaria | HU-07 CA3 |
| `HU-07 CA3 · no admite más líneas si está APPROVED` y otra con REJECTED (409) | Unitaria | HU-07 CA3 |
| `HU-07 CA3 · responde 400 con el motivo si las horas son 0` y otras 3 de entradas inválidas | HTTP | HU-07 CA3 |
| `HU-07 CA3 · responde 400 y no guarda nada si falta cualquier línea` | HTTP | HU-07 CA3 |
| `HU-07 CA4 · guarda el presupuesto PENDIENTE con su id y su total` | Unitaria | HU-07 CA4 |
| `HU-07 CA4 · un segundo presupuesto de la misma orden es la versión 2` | Unitaria | HU-07 CA4 |
| `HU-07 CA4 · una solicitud inválida no guarda nada` | Unitaria | HU-07 CA4 |
| `HU-07 CA4 · devuelve el presupuesto guardado` | Unitaria | HU-07 CA4 |
| `HU-07 CA4 · un presupuesto que no existe es un 404` | Unitaria | HU-07 CA4 |
| `HU-07 CA4 · toJSON devuelve las líneas con su subtotal y el total` | Unitaria | HU-07 CA4 |
| `HU-07 CA4 · responde 201 con el presupuesto guardado, su id y su total` | HTTP | HU-07 CA4 |
| `HU-07 CA4 · el presupuesto guardado se puede consultar con GET /budgets/:id` | HTTP | HU-07 CA4 |
| `HU-07 CA4 · el segundo presupuesto de la misma orden es la versión 2` | HTTP | HU-07 CA4 |
| `HU-07 CA4 · responde 404 con el motivo si el presupuesto no existe` y otra con un id que no es un número | HTTP | HU-07 CA4 |
| `HU-07 CA5 · no guarda nada: calcular no es guardar` | Unitaria | HU-07 CA5 |
| `HU-07 CA5 · no guarda: el presupuesto calculado no se puede consultar después` | HTTP | HU-07 CA5 |

## 5. Evidencias de CI

- Ejecución correcta: https://github.com/Ingenieria-de-Software-Merida/equipo-06-taller-mecanico-el-cruce/actions/runs/50276200464
- Ejecución roja que impidió fusionar: https://github.com/Ingenieria-de-Software-Merida/equipo-06-taller-mecanico-el-cruce/actions/runs/50274073060 · https://github.com/Ingenieria-de-Software-Merida/equipo-06-taller-mecanico-el-cruce/pull/4
- Corrección en verde: https://github.com/Ingenieria-de-Software-Merida/equipo-06-taller-mecanico-el-cruce/actions/runs/50275194727

## 6. Datos precargados

`data/preloaded.json` es lo que carga `npm start`. Con él se pueden probar la HU-03 y la HU-07 sin dar nada de alta.

| Colección | Qué contiene | Historia que lo usa |
|---|---|---|
| `customers` | La cliente Marta Gil Soler (id 1) | HU-03 (CA1, CA2) |
| `vehicles` | El vehículo 1234 ABC (id 1), de Marta Gil Soler | HU-03 (CA1, CA2) |
| `appointments` | 2 citas del 22/12/2026, a las 09:00 y a las 09:05, que llenan el hueco de las 09:00 | HU-03 (CA3: `POST /appointments` a las 09:10 da 409; a las 09:15, 201) |
| `entryOrders` | La orden de entrada 1, del cliente 1 y el vehículo 1 («Ruido al frenar») | HU-07 (todas las peticiones usan `"entryOrder": 1`) |
| `parts` | 2 recambios del almacén: el 1 «Filtro de aceite» (12,50 €) y el 2 «Pastillas de freno» (38 €) | HU-07 (CA2: `{ "part": 2, "quantity": 1 }` toma su descripción y su precio) |
| `parameters` | La tarifa por hora, `hourlyRate`: 45 €/h | HU-07 (CA1: sin tarifa en la solicitud se aplica esta) |
| `budgets` | Vacía: el backend arranca sin presupuestos | HU-07 (CA4: `POST /budgets` crea el 1 y `GET /budgets/1` lo consulta) 
