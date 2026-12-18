# Taller mecánico El Cruce · MVP

Backend en Node.js y Express para gestionar un taller mecánico; en este MVP se ha construido el registro de citas de los clientes (HU-03).

Equipo o estudiante: Simón, Fátima y Cristina (equipo 6) · Ingeniería del Software · Centro Universitario de Mérida · Curso 2026–2027

## 1. Qué hace

La especificación completa de cada historia está en `docs/HU-xx-especificacion.md`.

### HU-03 · Registrar cita

Como personal de recepción, quiero registrar la cita que pide un cliente por teléfono, para dejar anotado cuándo y para qué viene el coche, en lugar de usar una libreta.

- **CA1.** Dado el cliente «Marta Gil Soler» con el vehículo 1234 ABC, cuando recepción registra una cita para el 18/11/2026 a las 09:00 con el motivo «ruido al frenar», entonces la cita queda guardada y asociada al cliente y al vehículo, y puede consultarse después.
- **CA2.** Dado un cliente que aún no está registrado, cuando recepción empieza a registrar su cita, entonces el sistema le pide dar de alta antes al cliente y su vehículo (HU-01, HU-02) y después guarda la cita.
- **CA3.** Dado que el 18/11/2026 ya hay 2 citas en el hueco de las 09:00 a las 09:14, cuando recepción registra una tercera en ese hueco, entonces el sistema la rechaza. Las citas se dan en huecos de 15 minutos con un máximo de 2 coches por hueco (RN-21, propuesta de la corrección del SRS): la 1.ª y la 2.ª se aceptan, la 3.ª no, y 09:15 ya es el hueco siguiente.

Especificación: [`docs/HU-03-especificacion.md`](docs/HU-03-especificacion.md).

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
| `src/repositories/` | Datos en memoria (`InMemoryRepository`) | 3 |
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

## 5. Evidencias de CI

- Ejecución correcta: https://github.com/Ingenieria-de-Software-Merida/equipo-06-taller-mecanico-el-cruce/actions/runs/50276200464
- Ejecución roja que impidió fusionar: https://github.com/Ingenieria-de-Software-Merida/equipo-06-taller-mecanico-el-cruce/actions/runs/50274073060 · https://github.com/Ingenieria-de-Software-Merida/equipo-06-taller-mecanico-el-cruce/pull/4
- Corrección en verde: https://github.com/Ingenieria-de-Software-Merida/equipo-06-taller-mecanico-el-cruce/actions/runs/50275194727

## 6. Datos precargados

`data/preloaded.json` es lo que carga `npm start`. Con él se puede probar la HU-03 sin dar nada de alta.

| Colección | Qué contiene | Historia que lo usa |
|---|---|---|
| `customers` | La cliente Marta Gil Soler (id 1) | HU-03 (CA1, CA2) |
| `vehicles` | El vehículo 1234 ABC (id 1), de Marta Gil Soler | HU-03 (CA1, CA2) |
| `appointments` | 2 citas del 22/12/2026, a las 09:00 y a las 09:05, que llenan el hueco de las 09:00 | HU-03 (CA3: `POST /appointments` a las 09:10 da 409; a las 09:15, 201) |
