# HU-09 · Registrar aprobación o rechazo del presupuesto

**Caso de uso:** CU-07 · Registrar respuesta del cliente · **Requisitos:** RF-11, RF-12, RF-43 (prop.), RNF-03 · **Issue:** #11 · **Pull request:** pendiente
**Responsable:** Simón · **Equipo 6 · Taller mecánico El Cruce**

## 1. Historia

Como jefe de taller, quiero registrar si el cliente aprueba o rechaza el presupuesto, para saber en todo momento si puedo reparar el coche y qué debo cobrar.

## 2. Criterios de aceptación

| Criterio | Texto | Resultado esperado |
|---|---|---|
| CA1 | Dado un presupuesto enviado, cuando el jefe de taller registra que el cliente lo aprueba, entonces el presupuesto pasa a `APPROVED`, conserva la fecha de la decisión (junto con el canal y la persona, RNF-03) y puede usarse para crear la orden de reparación. | `POST /budgets/:id/decisions` → 201 · `GET /budgets/:id` → 200 |
| CA2 | Dado un presupuesto enviado, cuando el jefe de taller registra que el cliente lo rechaza, entonces el presupuesto pasa a `REJECTED` y el sistema registra 25 € por el diagnóstico (RN-02, parámetro ADR-03). | `POST /budgets/:id/decisions` → 201 (`diagnosticFee: 25`) · `GET /budgets/:id/diagnostic-fee` → 200 |
| CA3 | Dado un presupuesto sobre el que el cliente aún no ha respondido, cuando se consulta, entonces sigue `PENDING`. | `GET /budgets/:id` → 200 (`status: "PENDING"`, `decisions: []`) · 404 si no existe |
| CA4 | Dado un presupuesto cuyo cliente ya había pedido cambios, cuando después lo rechaza, entonces el sistema registra el rechazo, cobra los 25 € del diagnóstico y conserva el historial de decisiones anteriores sin sobrescribirlo (RNF-03). | `POST /budgets/:id/decisions` → 201 (`status: "REJECTED"`, `diagnosticFee: 25`, 2 entradas en `decisions`) |

Entradas inválidas y reglas de rechazo:

- Sin cuerpo, sin `decision`, `decision` distinta de `APPROVED`/`REJECTED`, `channel` distinto de `WHATSAPP`/`LLAMADA`/`CORREO`, o `person` vacío/ausente → `400` · «Faltan datos de la decisión o no son válidos».
- Presupuesto inexistente → `404` · «El presupuesto no existe».
- Presupuesto ya decidido (no está `PENDING`) → `409` · «El presupuesto ya no está pendiente de decisión».
- Aprobar un presupuesto sin líneas → `400` · «El presupuesto no tiene líneas».
- Aprobar un presupuesto con más de 15 días desde su emisión (RN-18) → `409` · «El presupuesto ha superado el plazo de validez de 15 días».
- Empresa con flota y persona no autorizada (RN-19 / RF-43) → `403` · «La persona no está autorizada para decidir presupuestos de esta empresa».
- Consultar cargo de diagnóstico de un presupuesto no rechazado → `409` · «El cargo de diagnóstico solo aplica a presupuestos rechazados».

## 3. Reglas de negocio

| Regla | Texto | Valores límite que se prueban |
|---|---|---|
| RN-01 | No se repara ningún vehículo sin presupuesto aprobado. | Solo pasa a `APPROVED` desde `PENDING` y con líneas |
| RN-02 | Si el cliente rechaza el presupuesto, paga 25 € por el diagnóstico (configurado en `parameters`, ADR-03). | Rechazo: `diagnosticFee = 25` (o el valor configurado) · no rechazado: `409` |
| RN-18 (prop.) | El presupuesto tiene una validez de 15 días (entrevista E-01, P-08). | 14 días: se acepta · 15 días exactos: se acepta · 15 días + 1 s y 16 días: se rechaza |
| RN-19 (prop.) | El presupuesto de una empresa con flota solo lo aprueba o rechaza una persona autorizada registrada en la empresa (entrevista E-01, RF-43). | Autorizada: 201 · No autorizada: 403 |

Decisiones sobre cuestiones abiertas y alcance:
- **[P-03]** El cliente no accede al sistema; contesta por `WHATSAPP`, `LLAMADA` o `CORREO` y el jefe de taller registra la decisión con la persona y el canal.
- **[P-08]** La validez de 15 días impide *aprobar* un presupuesto caducado (los precios pueden haber cambiado).
- **[P-09]** Se aplica RN-02 aunque hubiera peticiones de cambios previas: al rechazar tras pedir cambios se cobran 25 € de diagnóstico y se conserva la decisión previa en `decisions` (RNF-03). Si finalmente se aprueba, `diagnosticFee` permanece en `null`.
- **Alcance frente a HU-10:** registrar una nueva petición de cambios pertenece a HU-10; HU-09 gestiona únicamente `APPROVED` y `REJECTED` (respetando las decisiones previas `CHANGES_REQUESTED` en el historial para CA4).
- **Nota sobre SDD v1.2 (tabla 2.4):** la tabla 2.4 omitía la fila explícita de `Presupuesto.rechazar()`, que sí figura en la tarjeta CRC (2.1) y en el diagrama de clases (2.2). Se implementa validando estado `PENDING`.

## 4. Apartados del SDD

| Capa | Archivo | SDD |
|---|---|---|
| HTTP | `src/http/budgetRoutes.js` | 5.3 |
| Servicio | `src/services/BudgetService.js` | 2.4, 4.2 (Secuencia 3) |
| Dominio | `src/domain/Budget.js` | 2.1 (Presupuesto, DecisionPresupuesto), 2.4 |
| Repositorios en memoria | `src/repositories/BudgetRepository.js` y `src/repositories/CustomerRepository.js` | 2.2, 3.1, 3.2 (RepositorioPresupuestos, RepositorioClientes) |
| Parámetros (ADR-03) | Objeto `parameters` en `data/preloaded.json` | 1.1, 3.1, ADR-03 |

## 5. Endpoints

### `POST /budgets/:id/decisions`

Cuerpo: `{ "decision": "APPROVED", "channel": "WHATSAPP", "person": "Marta Gil Soler" }`

| Caso | Código | Respuesta |
|---|---|---|
| Éxito al aprobar (CA1) | 201 | `{ "result": "REGISTRADA", "budget": { ..., "status": "APPROVED", "diagnosticFee": null, "decisions": [{ "decision": "APPROVED", "channel": "WHATSAPP", "person": "Marta Gil Soler", "date": "..." }] } }` |
| Éxito al rechazar (CA2, CA4) | 201 | `{ "result": "REGISTRADA", "budget": { ..., "status": "REJECTED", "diagnosticFee": 25, "decisions": [...] } }` |
| Faltan datos o no son válidos | 400 | `{ "reason": "Faltan datos de la decisión o no son válidos" }` |
| Presupuesto sin líneas | 400 | `{ "reason": "El presupuesto no tiene líneas" }` |
| Persona no autorizada (flota, RN-19) | 403 | `{ "reason": "La persona no está autorizada para decidir presupuestos de esta empresa" }` |
| Presupuesto no existe | 404 | `{ "reason": "El presupuesto no existe" }` |
| Presupuesto caducado (> 15 días, RN-18) | 409 | `{ "reason": "El presupuesto ha superado el plazo de validez de 15 días" }` |
| Presupuesto ya decidido (RNF-03) | 409 | `{ "reason": "El presupuesto ya no está pendiente de decisión" }` |

### `GET /budgets/:id` (compartido con la elaboración del presupuesto)

| Caso | Código | Respuesta |
|---|---|---|
| El presupuesto existe (CA1, CA2, CA3) | 200 | El objeto `Budget` con su estado, `diagnosticFee` e historial `decisions` |
| No existe | 404 | `{ "reason": "El presupuesto no existe" }` |

### `GET /budgets/:id/diagnostic-fee`

| Caso | Código | Respuesta |
|---|---|---|
| Presupuesto rechazado (CA2) | 200 | `{ "budgetId": 1, "diagnosticFee": 25 }` |
| Presupuesto no rechazado (CA2) | 409 | `{ "reason": "El cargo de diagnóstico solo aplica a presupuestos rechazados" }` |
| No existe | 404 | `{ "reason": "El presupuesto no existe" }` |

## 6. Pruebas

Cada criterio tendrá pruebas unitarias (`test/unit/HU-09-budget-decision.test.js`) y pruebas HTTP (`test/http/HU-09-budget-decision.test.js`).

| Criterio | Unitaria | HTTP |
|---|---|---|
| CA1 | aprueba particular; aprueba flota autorizada; rechaza flota no autorizada; validez 14/15/15+1s/16 días (RN-18); rechaza sin líneas | 201 particular; 201 flota autorizada; 403 flota no autorizada; 201 a los 15 días y 409 a los 16; 400 sin líneas |
| CA2 | rechaza y fija 25 €; lee parámetro ADR-03; falla al pedir cargo si no está rechazado; rechaza rechazo no autorizado en flota | 201 al rechazar con `diagnosticFee: 25`; `GET /diagnostic-fee` 200 si rechazado y 409 si no; 403 flota no autorizada |
| CA3 | consulta pendiente; error si no existe; impide sobrescribir decisión ya registrada | `GET /budgets/:id` 200 pendiente y 404 inexistente; 409 al decidir dos veces |
| CA4 | rechaza tras cambios previos conservando historial y cobrando 25 € | 201 al rechazar tras cambios previos con 2 decisiones y `diagnosticFee: 25` |
| Entradas inválidas | decisión/canal/persona inválidos y presupuesto inexistente | 400 decisión/canal/persona inválidos, sin cuerpo y JSON inválido; 404 inexistente |

## 7. Datos precargados

Al integrar HU-09 en `data/preloaded.json` se añadirán (sin alterar los datos de HU-03 ni los de elaboración de presupuestos):
- `customers`: empresa con flota `Transportes Ruiz S.L.` (id 2, personas autorizadas: `Ana Ruiz` y `Carlos Ruiz`).
- `vehicles`: vehículo `5678 DEF` (id 2) de `Transportes Ruiz S.L.`.
- `parameters`: `validityDays` = 15 y `diagnosticFee` = 25 (conservando `hourlyRate` = 45).
- `budgets`: 5 presupuestos para probar aprobación particular (id 1), flota autorizada/no autorizada (id 2), rechazo tras cambios previos (id 3), caducado > 15 días (id 4) y consulta pendiente (id 5).