# Taller mecánico El Cruce · MVP

Backend en Node.js y Express para gestionar un taller mecánico; en este MVP se han construido el registro de citas de los clientes (HU-03), la elaboración de presupuestos (HU-07) y el registro de aprobación o rechazo de presupuestos (HU-09).

Equipo o estudiante: Simón, Fátima y Cristina (equipo 6) · Ingeniería del Software · Centro Universitario de Mérida · Curso 2026–2027

## 1. Qué hace

La especificación completa de cada historia está en `docs/HU-xx-especificacion.md`.

### HU-03 · Registrar cita

Como personal de recepción, quiero registrar la cita que pide un cliente por teléfono, para dejar anotado cuándo y para qué viene el coche, en lugar de usar una libreta.

- **CA1.** Dado el cliente «Marta Gil Soler» con el vehículo 1234 ABC, cuando recepción registra una cita para el 18/11/2026 a las 09:00 con el motivo «ruido al frenar», entonces la cita queda guardada y asociada al cliente y al vehículo, y puede consultarse después.
- **CA2.** Dado un cliente que aún no está registrado, cuando recepción empieza a registrar su cita, entonces el sistema le pide dar de alta antes al cliente y su vehículo (HU-01, HU-02) y después guarda la cita.
- **CA3.** Dado que el 18/11/2026 ya hay 2 citas en el hueco de las 09:00 a las 09:14, cuando recepción registra una tercera en ese hueco, entonces el sistema la rechaza. Las citas se dan en huecos de 15 minutos con un máximo de 2 coches por hueco (RN-21, propuesta de la corrección del SRS): la 1.ª y la 2.ª se aceptan, la 3.ª no, y 09:15 ya es el hueco siguiente.

Especificación: [`docs/HU-03-especificacion.md`](docs/HU-03-especificacion.md).

### HU-07 · Elaborar presupuesto

Como jefe de taller, quiero elaborar el presupuesto de una reparación con la mano de obra y los recambios, para que el sistema calcule el importe y yo lo revise antes de guardarlo.

- **CA1.** Dada una orden de entrada, cuando el jefe de taller indica las horas de mano de obra, entonces el sistema aplica la tarifa de 45 €/h (parámetro `hourlyRate`, ADR-03) si no se indica otra, y respeta una tarifa distinta si se indica.
- **CA2.** Dadas 3 horas de mano de obra a 45 €/h y 2 filtros de aceite a 12,50 €, cuando se calcula el presupuesto, entonces el sistema muestra 135 € de mano de obra, 25 € de recambios y un total de 160 €. Un recambio puede elegirse del almacén (toma de él su descripción y su precio, salvo lo que el jefe de taller escriba) o escribirse a mano.
- **CA3.** Dados datos que no son válidos (horas o tarifa que no sean mayores que 0, cantidad que no sea un entero mayor que 0, precio que no sea mayor que 0, un recambio sin descripción, una orden de entrada o un recambio del almacén que no existen, o ninguna línea), cuando se pide calcular o guardar, entonces el sistema lo rechaza con `400` y el motivo, y no guarda nada. Un presupuesto ya aprobado o rechazado no admite más líneas (`409`).
- **CA4.** Dado un presupuesto revisado, cuando el jefe de taller lo guarda, entonces queda en `PENDING`, con su id y su total, en la versión siguiente de su orden de entrada (la 2 si ya había uno), y puede consultarse después.
- **CA5.** Calcular el importe no guarda nada: un presupuesto solo calculado no puede consultarse después.

### HU-09 · Registrar aprobación o rechazo del presupuesto

Como jefe de taller, quiero registrar si el cliente aprueba o rechaza el presupuesto, para saber en todo momento si puedo reparar el coche y qué debo cobrar.

- **CA1.** Dado un presupuesto enviado, cuando se registra que el cliente lo aprueba, pasa a `APPROVED`, conserva la fecha, el canal y la persona (RNF-03) y valida plazo de 15 días (RN-18), presencia de líneas y autorización en empresas con flota (RN-19).
- **CA2.** Dado un presupuesto enviado, cuando se registra que el cliente lo rechaza, pasa a `REJECTED` y registra 25 € por el diagnóstico (RN-02, parámetro ADR-03).
- **CA3.** Dado un presupuesto sin respuesta del cliente, al consultarlo sigue en `PENDING` con `decisions: []` (y no se puede sobrescribir una decisión ya registrada).
- **CA4.** Dado un presupuesto con peticiones de cambios previas, al rechazarlo cobra los 25 € del diagnóstico y conserva el historial anterior en `decisions`.

Especificación: [`docs/HU-09-especificacion.md`](docs/HU-09-especificacion.md).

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

Calcula el importe con los datos introducidos, sin guardar nada. Petición aceptada (CA2; orden de entrada 1):

```http
POST /budgets/preview
Content-Type: application/json

{
  "entryOrder": 1,
  "laborHours": 3,
  "parts": [{ "description": "Filtro de aceite", "quantity": 2, "unitPrice": 12.5 }]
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

Campos de la petición: `entryOrder` (obligatorio), `laborHours` y `hourlyRate` (opcionales; sin `hourlyRate` se aplica el parámetro de 45 €/h) y `parts` (lista de recambios, cada uno con `quantity` y, o bien `description` y `unitPrice`, o bien `part`, el id de un recambio del almacén).

Petición rechazada (CA3; 0 horas de mano de obra):

```http
POST /budgets/preview
Content-Type: application/json

{ "entryOrder": 1, "laborHours": 0 }
```

Respuesta: `400`

```json
{ "reason": "Las horas de mano de obra deben ser un número mayor que 0" }
```

Otros rechazos con `400`: `La tarifa por hora debe ser un número mayor que 0`, `La cantidad de cada recambio debe ser un entero mayor que 0`, `El precio de cada recambio debe ser un número mayor que 0`, `Cada recambio necesita una descripción`, `La orden de entrada no existe`, `El recambio <id> no existe en el almacén`, `Los recambios deben ir en una lista` y `El presupuesto necesita al menos una línea`.

### `POST /budgets` · HU-07

Guarda el presupuesto que ha revisado el jefe de taller. Acepta la misma petición que `/budgets/preview`. Petición aceptada (CA4; con los datos precargados la orden 1 ya tiene un presupuesto, así que este es la versión 2):

```http
POST /budgets
Content-Type: application/json

{
  "entryOrder": 1,
  "laborHours": 3,
  "parts": [{ "description": "Filtro de aceite", "quantity": 2, "unitPrice": 12.5 }]
}
```

Respuesta: `201`

```json
{
  "id": 6,
  "entryOrder": 1,
  "version": 2,
  "status": "PENDING",
  "hourlyRate": 45,
  "lines": [
    { "description": "Mano de obra", "type": "LABOR", "hours": 3, "hourlyRate": 45, "subtotal": 135 },
    { "description": "Filtro de aceite", "type": "PART", "quantity": 2, "unitPrice": 12.5, "subtotal": 25 }
  ],
  "total": 160
}
```

Si la solicitud no es válida responde `400` con el motivo (los mismos de `/budgets/preview`) y no guarda nada.

### `POST /budgets/:id/decisions` · HU-09

Petición aceptada al aprobar (CA1; presupuesto 1 de cliente particular):

```http
POST /budgets/1/decisions
Content-Type: application/json

{ "decision": "APPROVED", "channel": "WHATSAPP", "person": "Marta Gil Soler" }
```

Respuesta: `201` (la fecha refleja el instante de la petición)

```json
{
  "result": "REGISTRADA",
  "budget": {
    "id": 1,
    "entryOrder": 1,
    "customer": 1,
    "vehicle": 1,
    "version": 1,
    "status": "APPROVED",
    "lines": [
      { "type": "MANO_OBRA", "description": "Cambio de pastillas", "hours": 2, "hourlyRate": 45 },
      { "type": "RECAMBIO", "description": "Pastillas de freno", "quantity": 1, "unitPrice": 55 }
    ],
    "total": 145,
    "issuedAt": "2026-12-18T10:00:00Z",
    "diagnosticFee": null,
    "decisions": [
      { "decision": "APPROVED", "channel": "WHATSAPP", "person": "Marta Gil Soler", "date": "2026-12-19T11:31:29.182Z" }
    ]
  }
}
```

Petición aceptada al rechazar tras cambios previos (CA2, CA4; presupuesto 3):

```http
POST /budgets/3/decisions
Content-Type: application/json

{ "decision": "REJECTED", "channel": "CORREO", "person": "Marta Gil Soler" }
```

Respuesta: `201`

```json
{
  "result": "REGISTRADA",
  "budget": {
    "id": 3,
    "entryOrder": 3,
    "customer": 1,
    "vehicle": 1,
    "version": 2,
    "status": "REJECTED",
    "lines": [
      { "type": "MANO_OBRA", "description": "Sustitución de embrague", "hours": 4, "hourlyRate": 45 },
      { "type": "RECAMBIO", "description": "Kit de embrague", "quantity": 1, "unitPrice": 220 }
    ],
    "total": 400,
    "issuedAt": "2026-12-16T10:00:00Z",
    "diagnosticFee": 25,
    "decisions": [
      { "decision": "CHANGES_REQUESTED", "channel": "LLAMADA", "person": "Marta Gil Soler", "date": "2026-12-17T09:30:00.000Z" },
      { "decision": "REJECTED", "channel": "CORREO", "person": "Marta Gil Soler", "date": "2026-12-19T11:31:29.276Z" }
    ]
  }
}
```

Petición rechazada (RN-19; persona no autorizada en el presupuesto 2 de empresa con flota):

```http
POST /budgets/2/decisions
Content-Type: application/json

{ "decision": "APPROVED", "channel": "CORREO", "person": "Luis Pérez" }
```

Respuesta: `403`

```json
{ "reason": "La persona no está autorizada para decidir presupuestos de esta empresa" }
```

Petición rechazada (RN-18; presupuesto 4 con más de 15 días desde su emisión):

```http
POST /budgets/4/decisions
Content-Type: application/json

{ "decision": "APPROVED", "channel": "LLAMADA", "person": "Marta Gil Soler" }
```

Respuesta: `409`

```json
{ "reason": "El presupuesto ha superado el plazo de validez de 15 días" }
```

### `GET /budgets/:id` · HU-07 y HU-09

Devuelve un presupuesto guardado, tanto el elaborado en la HU-07 (CA4, por ejemplo `GET /budgets/6` tras el `POST` anterior) como uno de la HU-09. Todos incluyen `total`. Petición aceptada (HU-09 CA3; presupuesto 5 pendiente):

```http
GET /budgets/5
```

Respuesta: `200`

```json
{
  "id": 5,
  "entryOrder": 5,
  "customer": 1,
  "vehicle": 1,
  "version": 1,
  "status": "PENDING",
  "lines": [
    { "type": "MANO_OBRA", "description": "Diagnóstico electrónico", "hours": 1, "hourlyRate": 45 }
  ],
  "total": 45,
  "issuedAt": "2026-12-18T11:00:00Z",
  "diagnosticFee": null,
  "decisions": []
}
```

Si el presupuesto no existe (o el id no es un número), responde `404` con `{ "reason": "El presupuesto no existe" }` (HU-07 CA4).

### `GET /budgets/:id/diagnostic-fee` · HU-09

Petición aceptada (CA2; tras rechazar el presupuesto 3):

```http
GET /budgets/3/diagnostic-fee
```

Respuesta: `200`

```json
{ "budgetId": 3, "diagnosticFee": 25 }
```

Si no está rechazado responde `409` (`{ "reason": "El cargo de diagnóstico solo aplica a presupuestos rechazados" }`), y si no existe responde `404` (`{ "reason": "El presupuesto no existe" }`).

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
| `src/repositories/` | Datos en memoria (`InMemoryRepository`, `BudgetRepository`, `CustomerRepository`) | 3 |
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
| `HU-07 CA1 · 3 horas a 45 €/h son 135 € de mano de obra` y `admite horas con decimales: 1,5 h a 45 €/h son 67,50 €` (2 pruebas) | Unitaria | HU-07 CA1 |
| `HU-07 CA2 · 2 unidades a 12,50 € son 25 €` y `redondea el subtotal a céntimos: 3 unidades a 0,10 € son 0,30 €` (2 pruebas) | Unitaria | HU-07 CA2 |
| `HU-07 CA2 · nace PENDIENTE, en su versión 1 y con total 0`, `el total suma la mano de obra y los recambios: 135 + 25 = 160 €` y `el total no acumula errores de coma flotante` (3 pruebas) | Unitaria | HU-07 CA2 |
| `HU-07 CA3 · rechaza ... con 400` en mano de obra (cero horas, horas negativas, tarifa cero, horas que no son un número) y en recambios (cantidad cero, negativa o con decimales, precio cero o negativo, sin descripción) (10 pruebas) | Unitaria | HU-07 CA3 |
| `HU-07 CA3 · no admite más líneas si está APPROVED` y `... REJECTED (PRESUPUESTO_CERRADO)` (2 pruebas) | Unitaria | HU-07 CA3 |
| `HU-07 CA4 · toJSON devuelve las líneas con su subtotal y el total` | Unitaria | HU-07 CA4 |
| `HU-07 CA2 · calcula 135 € de mano de obra + 25 € de recambios = 160 €` | Unitaria | HU-07 CA2 |
| `HU-07 CA2 · un recambio del almacén toma su descripción y su precio del catálogo`, `el precio escrito por el jefe de taller manda sobre el del catálogo` y `admite solo recambios, sin mano de obra` (3 pruebas) | Unitaria | HU-07 CA2 |
| `HU-07 CA1 · sin tarifa en la solicitud aplica la del parámetro (45 €/h)`, `si el parámetro cambia, la siguiente tarifa por defecto también` y `una tarifa distinta de la habitual se respeta` (3 pruebas) | Unitaria | HU-07 CA1, ADR-03 |
| `HU-07 CA3 · rechaza una solicitud ...` sin orden de entrada, con una que no existe, con 0 horas, horas negativas o no numéricas, con tarifa 0, sin ninguna línea, con los recambios fuera de una lista, con un recambio de cantidad 0, sin precio, sin descripción ni id o del almacén que no existe, y una solicitud vacía (13 pruebas) | Unitaria | HU-07 CA3 |
| `HU-07 CA5 · no guarda nada: calcular no es guardar` | Unitaria | HU-07 CA5 |
| `HU-07 CA4 · guarda el presupuesto PENDIENTE con su id y su total`, `un segundo presupuesto de la misma orden es la versión 2` y `una solicitud inválida no guarda nada` (3 pruebas) | Unitaria | HU-07 CA4 |
| `HU-07 CA4 · devuelve el presupuesto guardado` y `un presupuesto que no existe es un 404` (2 pruebas) | Unitaria | HU-07 CA4 |
| `HU-07 CA2 · responde 200 con las líneas, sus subtotales y el total de 160 €` | HTTP | HU-07 CA2 |
| `HU-07 CA1 · sin tarifa aplica la de 45 €/h` | HTTP | HU-07 CA1, ADR-03 |
| `HU-07 CA3 · responde 400` con 0 horas, cantidad 0, orden de entrada inexistente y cuerpo vacío (4 pruebas) | HTTP | HU-07 CA3 |
| `HU-07 CA5 · no guarda: el presupuesto calculado no se puede consultar después` | HTTP | HU-07 CA5 |
| `HU-07 CA4 · responde 201 con el presupuesto guardado, su id y su total`, `se puede consultar con GET /budgets/:id` y `el segundo presupuesto de la misma orden es la versión 2` (3 pruebas) | HTTP | HU-07 CA4 |
| `HU-07 CA3 · responde 400 y no guarda nada si falta cualquier línea` | HTTP | HU-07 CA3 |
| `HU-07 CA4 · responde 404 con el motivo si el presupuesto no existe` y `un id que no es un número responde 404, no 500` (2 pruebas) | HTTP | HU-07 CA4 |
| `HU-09 CA1 · aprueba un presupuesto pendiente y conserva fecha, canal y persona` | Unitaria | HU-09 CA1 |
| `HU-09 CA1 · permite aprobar a una persona autorizada de una empresa con flota` | Unitaria | HU-09 CA1, RN-19 |
| `HU-09 CA1 · rechaza aprobar por una persona no autorizada en empresa con flota` | Unitaria | HU-09 CA1, RN-19 |
| `HU-09 CA1 · validez de ... al aprobar` (14 d, 15 d, 15 d + 1 s, 16 d) | Unitaria | HU-09 CA1, RN-18 |
| `HU-09 CA1 · rechaza aprobar un presupuesto sin líneas` | Unitaria | HU-09 CA1 |
| `HU-09 CA1 · responde 201 al aprobar...`, `403` no autorizada, `201` a 15 d, `409` a 16 d y `400` sin líneas (6 pruebas) | HTTP | HU-09 CA1, RN-18, RN-19 |
| `HU-09 CA2 · rechaza un presupuesto pendiente y registra 25 € de diagnóstico` | Unitaria | HU-09 CA2, RN-02 |
| `HU-09 CA2 · lee el importe del diagnóstico desde parameters (ADR-03)` | Unitaria | HU-09 CA2, RN-02 |
| `HU-09 CA2 · rechaza consultar cargo de diagnóstico si el presupuesto no está rechazado` | Unitaria | HU-09 CA2, RN-02 |
| `HU-09 CA2 · rechaza el rechazo por una persona no autorizada en empresa con flota` | Unitaria | HU-09 CA2, RN-19 |
| `HU-09 CA2 · responde 201 al rechazar...`, `403` no autorizada, `200`/`409`/`404` en `/diagnostic-fee` (5 pruebas) | HTTP | HU-09 CA2, RN-02, RN-19 |
| `HU-09 CA3 · consulta un presupuesto pendiente sin decisiones previas` | Unitaria | HU-09 CA3 |
| `HU-09 CA3 · falla al consultar un presupuesto o su cargo si no existe` | Unitaria | HU-09 CA3 |
| `HU-09 CA3 · impide sobrescribir una decisión ya registrada (RNF-03)` | Unitaria | HU-09 CA3, RNF-03 |
| `HU-09 CA3 · responde 409 si el presupuesto ya está decidido (RNF-03)`, `200` pendiente y `404` inexistente (3 pruebas) | HTTP | HU-09 CA3, RNF-03 |
| `HU-09 CA4 · rechaza tras peticiones de cambios previas conservando el historial y cobrando 25 €` | Unitaria | HU-09 CA4, RN-02, RNF-03 |
| `HU-09 CA4 · responde 201 al rechazar tras cambios previos conservando el historial` | HTTP | HU-09 CA4, RN-02, RNF-03 |
| `HU-09 · falla al registrar decisión sobre un presupuesto inexistente` y 8 de entrada inválida | Unitaria | HU-09 (entradas inválidas) |
| `HU-09 · responde 404` inexistente, `400` datos inválidos (3 casos), sin cuerpo y JSON inválido (6 pruebas) | HTTP | HU-09 (entradas inválidas) |

## 5. Evidencias de CI

- Ejecución correcta: https://github.com/Ingenieria-de-Software-Merida/equipo-06-taller-mecanico-el-cruce/actions/runs/50276200464
- Ejecución roja que impidió fusionar: https://github.com/Ingenieria-de-Software-Merida/equipo-06-taller-mecanico-el-cruce/actions/runs/50274073060 · https://github.com/Ingenieria-de-Software-Merida/equipo-06-taller-mecanico-el-cruce/pull/4
- Corrección en verde: https://github.com/Ingenieria-de-Software-Merida/equipo-06-taller-mecanico-el-cruce/actions/runs/50275194727

## 6. Datos precargados

`data/preloaded.json` es lo que carga `npm start`. Con él se pueden probar la HU-03, la HU-07 y la HU-09 sin dar nada de alta.

| Colección | Qué contiene | Historia que lo usa |
|---|---|---|
| `customers` | Marta Gil Soler (id 1, particular) y `Transportes Ruiz S.L.` (id 2, empresa con flota; autorizadas: `Ana Ruiz`, `Carlos Ruiz`) | HU-03 (CA1, CA2), HU-09 (RN-19) |
| `vehicles` | `1234 ABC` (id 1, Marta Gil Soler) y `5678 DEF` (id 2, `Transportes Ruiz S.L.`) | HU-03 (CA1, CA2), HU-09 |
| `appointments` | 2 citas del 22/12/2026, a las 09:00 y a las 09:05, que llenan el hueco de las 09:00 | HU-03 (CA3: `POST /appointments` a las 09:10 da 409; a las 09:15, 201) |
| `parameters` | `hourlyRate: 45`, `validityDays: 15`, `diagnosticFee: 25` | HU-07 (CA1, ADR-03), HU-09 (RN-02, RN-18, ADR-03) |
| `entryOrders` | 5 órdenes de entrada (ids 1 a 5), una por cada presupuesto precargado; la 1 es de Marta Gil Soler, vehículo 1, con el informe «Ruido al frenar» | HU-07 (CA2 a CA4: `POST /budgets/preview` y `POST /budgets` con `entryOrder`) |
| `parts` | 2 recambios del almacén: id 1 `FIL-001` «Filtro de aceite» (12,50 €, 10 en stock) e id 2 `PAS-014` «Pastillas de freno» (38 €, 4 en stock) | HU-07 (CA2: recambio elegido con `part`) |
| `budgets` | 5 presupuestos: id 1 (particular, vigente), id 2 (flota, vigente), id 3 (con `CHANGES_REQUESTED` previo), id 4 (emitido el 01/11/2026, caducado) e id 5 (pendiente para consulta) | HU-09 (CA1–CA4, RN-02, RN-18, RN-19) |
