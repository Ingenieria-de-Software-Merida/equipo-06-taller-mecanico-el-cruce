# HU-03 · Registrar cita

**Caso de uso:** CU-02 · Gestionar citas · **Requisito:** RF-03 · **Issue:** #5 · **Pull request:** #6
**Responsable:** Fátima · **Equipo 6 · Taller mecánico El Cruce**

## 1. Historia

Como personal de recepción, quiero registrar la cita que pide un cliente por teléfono, para dejar anotado cuándo y para qué viene el coche, en lugar de usar una libreta.

## 2. Criterios de aceptación

| Criterio | Texto | Resultado esperado |
|---|---|---|
| CA1 | Dado el cliente «Marta Gil Soler» con el vehículo 1234 ABC, cuando recepción registra una cita para el 18/11/2026 a las 09:00 con el motivo «ruido al frenar», entonces la cita queda guardada y asociada al cliente y al vehículo, y puede consultarse después. | `POST /appointments` → 201 · `GET /appointments/:id` → 200 (404 si no existe) |
| CA2 | Dado un cliente que aún no está registrado, cuando recepción empieza a registrar su cita, entonces el sistema le pide dar de alta antes al cliente y su vehículo (HU-01, HU-02) y después guarda la cita. | 400 · «Dar de alta antes al cliente y su vehículo» |
| CA3 | Dado que el 18/11/2026 ya hay 2 citas en el hueco de las 09:00 a las 09:14, cuando recepción registra una tercera en ese hueco (por ejemplo a las 09:14), entonces el sistema la rechaza. Con 1 cita en el hueco, la segunda se acepta; una cita a las 09:15 es del hueco siguiente y se acepta. | 409 · «Máximo de 2 coches por hueco» |

Entradas inválidas (no son un criterio del SRS, pero se rechazan sin guardar nada): sin fecha, fecha que no es una fecha, sin motivo o con el motivo vacío, y petición sin cuerpo → 400 · «Faltan datos de la cita o no son válidos».

## 3. Reglas de negocio

| Regla | Texto | Valores límite que se prueban |
|---|---|---|
| RN-21 (propuesta, corrección del SRS) | Las citas se dan en huecos de 15 minutos y cada hueco admite como máximo 2 coches. | 1 cita: se acepta la 2.ª · 2 citas: se rechaza la 3.ª · 09:14 es el hueco de las 09:00 · 09:15 es el hueco siguiente |

Decisión sobre [P-05]: el sistema solo aplica la regla de huecos. No gestiona cancelaciones, duración ni recordatorios, porque ningún criterio con números los pide.

## 4. Apartados del SDD

| Capa | Archivo | SDD |
|---|---|---|
| HTTP | `src/http/appointmentRoutes.js` | 5.3 |
| Servicio | `src/services/AppointmentService.js` | 2.4 |
| Dominio | `src/domain/Appointment.js` | 2.1 (clase Cita) |
| Repositorio en memoria | `src/repositories/AppointmentRepository.js` | 2.4 (RepositorioCitas) |

## 5. Endpoints

### `POST /appointments`

Cuerpo: `{ "customer": 1, "vehicle": 1, "start": "2026-11-18T09:00:00", "reason": "ruido al frenar" }`

| Caso | Código | Respuesta |
|---|---|---|
| Éxito (CA1) | 201 | `{ "id": 1, "customer": 1, "vehicle": 1, "start": "2026-11-18T09:00:00", "reason": "ruido al frenar" }` |
| Cliente o vehículo no registrado, o vehículo de otro cliente (CA2) | 400 | `{ "reason": "Dar de alta antes al cliente y su vehículo" }` |
| Tercera cita del hueco (CA3) | 409 | `{ "reason": "Máximo de 2 coches por hueco" }` |
| Fecha o motivo que faltan o no son válidos | 400 | `{ "reason": "Faltan datos de la cita o no son válidos" }` |

### `GET /appointments/:id`

| Caso | Código | Respuesta |
|---|---|---|
| La cita existe (CA1) | 200 | La cita, con la misma forma que en el 201 |
| No existe | 404 | `{ "reason": "La cita no existe" }` |

## 6. Pruebas

Cada criterio tiene una prueba unitaria (`test/unit/HU-03-book-appointment.test.js`) y una HTTP (`test/http/HU-03-book-appointment.test.js`).

| Criterio | Unitaria | HTTP |
|---|---|---|
| CA1 | guarda la cita asociada al cliente y al vehículo; se consulta por su id; consultar una cita que no existe da 404 | responde 201 con la cita creada; GET responde 200; GET responde 404 |
| CA2 | rechaza con un cliente que no existe, un vehículo que no existe y un vehículo de otro cliente | responde 400 con cliente no registrado, vehículo no registrado y vehículo de otro cliente |
| CA3 / RN-21 | acepta la 2.ª cita; acepta a las 09:14 la 2.ª; rechaza la 3.ª; acepta a las 09:15 | responde 409 a la 3.ª; 201 a las 09:14 con 1 cita; 201 a las 09:15 |
| Entradas inválidas | sin fecha, fecha no válida, sin motivo, motivo vacío | fecha no válida, sin motivo, sin cuerpo |

## 7. Datos precargados

`data/preloaded.json` trae la cliente Marta Gil Soler (id 1), su vehículo 1234 ABC (id 1) y dos citas el 22/12/2026, a las 09:00 y a las 09:05. Con ellas, una tercera cita entre las 09:00 y las 09:14 de ese día da 409, y una a las 09:15 se acepta.
