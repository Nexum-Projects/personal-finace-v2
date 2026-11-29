# Préstamos entre personas y metas de ahorro — diseño

**Fecha:** 2026-11-29
**Tanda:** 0.4.15
**Referencias:** issue #5 (metas de ahorro). Préstamos: issue pendiente de abrir.

Dos funcionalidades independientes, cada una con su PR en el API y en el front:

| Funcionalidad | API | Front |
|---|---|---|
| Préstamos | `feature/loans` | `feat/loans` |
| Metas de ahorro | `feature/savings-goals` | `feat/savings-goals` |

Fuera de alcance: gráficas, 2FA y el bump de versión.

---

## 1. Préstamos entre personas

### 1.1 Qué resuelve

Registrar dinero prestado a otra persona (*me deben*) o recibido de ella (*debo*), con abonos, interés opcional y, si se elige una cuenta, el movimiento real del saldo.

### 1.2 Modelo

**`loans`**

| Columna | Tipo | Nota |
|---|---|---|
| `id` | uuid | |
| `user_id` | uuid, FK `users` | aislamiento por usuario |
| `person_name` | varchar(255) | |
| `direction` | enum `LENT` / `BORROWED` | `LENT` = me deben, `BORROWED` = debo |
| `principal_cents` | bigint, > 0 | |
| `loan_date` | date | |
| `due_date` | date, nulo | vencimiento opcional |
| `note` | text, nulo | |
| `account_id` | uuid, nulo, FK `accounts` | si tiene valor, mueve el saldo |
| `interest_model` | enum `NONE` / `FIXED_INSTALLMENT` / `ON_BALANCE` | por defecto `NONE` |
| `interest_rate_percent` | numeric(7,4), nulo | obligatorio si el modelo no es `NONE` |
| `interest_rate_period` | enum `MONTHLY` / `ANNUAL`, nulo | obligatorio si el modelo no es `NONE` |
| `term_months` | int, nulo | obligatorio y > 0 en `FIXED_INSTALLMENT` |
| `is_active` | boolean | borrado lógico |
| `created_at`, `updated_at` | timestamptz | |

**`loan_payments`**

| Columna | Tipo | Nota |
|---|---|---|
| `id` | uuid | |
| `loan_id` | uuid, FK `loans` | |
| `user_id` | uuid, FK `users` | |
| `amount_cents` | bigint, > 0 | |
| `payment_date` | date | no anterior a `loan_date` |
| `account_id` | uuid, nulo, FK `accounts` | si tiene valor, mueve el saldo |
| `note` | text, nulo | |
| `is_active` | boolean | |
| `created_at`, `updated_at` | timestamptz | |

Se guardan solo los datos introducidos. Pendiente, interés, estado, tabla de pagos y próxima fecha se calculan en cada lectura.

### 1.3 Cálculo (`src/loans/loan-calc.ts`, utilidad pura)

**Tasa mensual:** `r = interest_rate_percent / 100`, dividida entre 12 si el periodo es `ANNUAL`.

**Sumar meses:** mismo día del mes; si no existe, último día del mes (31/01 + 1 mes = 28/02 o 29/02).

**Redondeo:** a centavos, mitad hacia arriba.

**`NONE`**

- Pendiente = `principal − Σ abonos`.
- Próxima fecha = `due_date` si queda pendiente.

**`FIXED_INSTALLMENT`** (cuota fija, sistema francés)

- Cuota = `P·r / (1 − (1+r)^−n)`; si `r = 0`, `P / n`.
- La tabla tiene `n` filas. La cuota *k* vence en `loan_date + k meses`. Cada fila lleva interés (`saldo·r`), capital (`cuota − interés`) y saldo restante. La última cuota ajusta el residuo de redondeo para que el capital sume exactamente `P`.
- Total a pagar = suma de las cuotas.
- Pendiente = `total − Σ abonos`.
- Próxima fecha = vencimiento de la primera cuota que los abonos acumulados no cubren por completo.
- Los pagos adelantados no recalculan el interés. Es una simplificación deliberada de la v1, marcada en el código con un comentario `ponytail:`.

Ejemplo: Q 10,000 al 2 % mensual a 12 meses → cuota de Q 945.60, última cuota de Q 945.55 y total de Q 11,347.15.

**`ON_BALANCE`** (interés sobre el capital pendiente, sin plazo)

- Los eventos se recorren en orden de fecha hasta hoy:
  - En cada aniversario mensual de `loan_date` se devenga `capital_pendiente · r` como interés no pagado.
  - Cada abono cubre primero el interés no pagado y después el capital.
  - Si coinciden en la misma fecha, primero se devenga y después se aplica el abono.
- El interés no pagado no genera más interés: no hay capitalización.
- Pendiente = `capital_pendiente + interés_no_pagado`.
- Próxima fecha = el siguiente aniversario mensual, o `due_date` si es anterior.

Ejemplo: Q 10,000 al 2 % mensual el 10/01 y un abono de Q 1,000 el 15/03 → se devengan Q 200 el 10/02 y Q 200 el 10/03. El abono cubre Q 400 de interés y Q 600 de capital. El capital queda en Q 9,400 y el 10/04 se devengan Q 188.

**Estado**

| Estado | Condición |
|---|---|
| `PAID` | pendiente ≤ 0 |
| `OVERDUE` | sin saldar, y la próxima cuota o el `due_date` ya pasaron |
| `OPEN` | el resto |

«Hoy» se calcula en la zona horaria del usuario, con `ianaTimeZone`.

### 1.4 Reglas

- Un abono que deja el pendiente por debajo de 0 se rechaza con un 400. En `ON_BALANCE`, el pendiente se calcula a la fecha del abono.
- Editar un préstamo que dejaría el pendiente negativo con los abonos existentes también se rechaza con un 400.
- Las cuentas del préstamo y de los abonos deben ser del usuario y estar activas; si no, 404, como en transferencias.

### 1.5 Movimiento de saldo

Se hace en una transacción de base de datos (`queryRunner`), igual que `transfers.service.ts`.

| Operación | `LENT` | `BORROWED` |
|---|---|---|
| Crear préstamo con cuenta | cuenta − monto, con `spendableCents` | cuenta + monto |
| Abono con cuenta | cuenta + abono | cuenta − abono, con `spendableCents` |

- **Editar** un préstamo o un abono: se revierte el movimiento anterior y se aplica el nuevo, aunque haya cambiado la cuenta.
- **Eliminar un préstamo:** se borra lógicamente junto con sus abonos y se revierten todos los movimientos.
- **Eliminar un abono:** se borra lógicamente y se revierte su movimiento.
- Si no hay saldo suficiente en una salida, se lanza `InsufficientFundsException`, que el filtro global ya mapea.
- No se crean transacciones de ingreso o gasto. La analítica (`analytics/trends`) y el ritmo de las metas de ahorro no cambian.

### 1.6 Endpoints

| Método y ruta | Uso |
|---|---|
| `GET /api/loans` | Lista paginada: `search` (persona), `direction`, `status`, `page`, `limit`, orden |
| `POST /api/loans` | Alta |
| `GET /api/loans/:id` | Detalle con `schedule` (solo en `FIXED_INSTALLMENT`) y `payments` |
| `PUT /api/loans/:id` | Edición |
| `DELETE /api/loans/:id` | Borrado lógico y reversión de saldos |
| `POST /api/loans/:id/payments` | Alta de abono |
| `PUT /api/loans/:id/payments/:paymentId` | Edición de abono |
| `DELETE /api/loans/:id/payments/:paymentId` | Borrado de abono |

Cada préstamo de la respuesta incluye `paidCents`, `pendingCents`, `accruedInterestCents`, `installmentCents` (en cuota fija), `totalToPayCents`, `status` y `nextDueDate`.

---

## 2. Metas de ahorro (issue #5)

### 2.1 Modelo

**`savings_goals`**

| Columna | Tipo | Nota |
|---|---|---|
| `id` | uuid | |
| `user_id` | uuid, FK `users` | |
| `name` | varchar(255) | |
| `target_amount_cents` | bigint, > 0 | |
| `target_date` | date, nulo | |
| `priority` | int | orden de reparto (menor = primero) |
| `status` | enum `ACTIVE` / `ACHIEVED` / `CANCELLED` | |
| `cancelled_at` | timestamptz, nulo | |
| `is_active` | boolean | borrado lógico |
| `created_at`, `updated_at` | timestamptz | |

**`savings_goal_accounts`:** (`goal_id`, `account_id`), PK compuesta. Solo admite cuentas del usuario y activas.

### 2.2 Cálculo (`src/savings-goals/savings-goal-calc.ts`, utilidad pura)

- **Reparto:**
  - Participan solo las metas `ACTIVE`, ordenadas por `priority` y, en caso de empate, por `created_at`.
  - El disponible de cada cuenta es `max(0, saldo)`. No cuentan las cuentas inactivas.
  - Cada meta toma de sus cuentas vinculadas lo que quede disponible, hasta su objetivo, y descuenta lo tomado del disponible de esas cuentas. El resto queda para la siguiente meta. El mismo dinero nunca se cuenta dos veces.
- **Ritmo:**
  - Promedio del neto mensual (ingresos − gastos) de los últimos 6 meses cerrados en la zona horaria del usuario.
  - Reutiliza la consulta de `getTrends` con `groupBy=month`.
  - Divide entre los meses con movimientos. Con 0 meses, el ritmo es 0.
- **Proyección:**
  - `projectedMonths = ceil((objetivo − asignado) / ritmo)` y `projectedDate` = mes actual + `projectedMonths`.
  - Si el ritmo es 0 o negativo: `projectedMonths` y `projectedDate` valen `null`.
  - Si la meta ya está cubierta: 0 meses.
- **Adelanto o retraso:** si hay `target_date`, `monthsAheadOrBehind` = meses entre `projectedDate` y `target_date` (positivo = adelantado).
- **`reachable`:** `asignado ≥ objetivo`.

### 2.3 Estados

- **`ACHIEVED`:** se marca a mano. Si dependiera del saldo, la meta volvería a activa al gastar el dinero en la compra. Deja de participar en el reparto.
- **`CANCELLED`:** guarda `cancelled_at` y conserva la meta en el historial.
- **Eliminar:** `is_active = false`.

### 2.4 Endpoints

| Método y ruta | Uso |
|---|---|
| `GET /api/savings-goals` | Lista ordenada por prioridad, con filtro `status`, sin paginación |
| `POST /api/savings-goals` | Alta con `accountIds` |
| `GET /api/savings-goals/:id` | Detalle |
| `PUT /api/savings-goals/:id` | Edición |
| `DELETE /api/savings-goals/:id` | Borrado lógico |
| `POST /api/savings-goals/:id/achieve` | Marcar como cumplida |
| `POST /api/savings-goals/:id/cancel` | Cancelar |

Cada meta de la respuesta incluye `accounts`, `allocatedCents`, `progressPercent`, `reachable`, `monthlyRateCents`, `projectedMonths`, `projectedDate` y `monthsAheadOrBehind`.

---

## 3. Front

### 3.1 Préstamos

- **`/dashboard/loans`:**
  - Pestañas «Me deben» y «Debo».
  - Tabla paginada con búsqueda y filtro de estado, con el patrón de `transfers-table.tsx`.
  - Menú «⋯» con ver, editar y eliminar, con confirmación.
- **`/dashboard/loans/new` y `/dashboard/loans/[id]/edit`:**
  - Formulario con persona, dirección, monto, fecha, vencimiento, nota y cuenta opcional.
  - Sección «Interés» plegada, con modelo, tasa (mensual o anual) y plazo.
  - Vista previa de la cuota y el total, con un helper que replica las fórmulas del §1.3.
- **`/dashboard/loans/[id]`:**
  - Resumen y tabla de pagos.
  - Abonos con alta, edición y eliminación. El formulario rellena la cuenta del préstamo.

### 3.2 Metas de ahorro

- **`/dashboard/savings-goals`:**
  - Tarjetas con barra de progreso, «Q X de Q Y (Z %)», proyección y adelanto o retraso.
  - Filtro por estado.
  - Acciones: editar, cumplida, cancelar y eliminar.
- **Formulario:** nombre, objetivo, fecha deseada, prioridad y selección múltiple de cuentas.

### 3.3 Inicio y navegación

- **Inicio:**
  - «Próximos pagos» sale de `credit-cards-overview.tsx` a un componente propio. Mezcla tarjetas y préstamos con `nextDueDate` («Cobrar a X» / «Pagar a X»), ordenados por fecha, y aparece aunque no haya tarjetas.
  - Nueva tarjeta «Metas de ahorro» con las 3 metas activas de mayor prioridad.
- **Navegación:**
  - Barra lateral: «Préstamos» y «Metas» después de «Tarjetas».
  - Móvil: las secciones nuevas van solo al menú.
  - El «+» abre el alta de la sección actual.
- **i18n:** `utils/i18n/messages/loans.ts` y `savings-goals.ts`, en ES, EN y PT.

---

## 4. Pruebas y evidencia

- **API:**
  - Tests de `loan-calc` (los tres modelos, redondeo, fin de mes, estados) y de `savings-goal-calc` (reparto con cuentas compartidas y ritmo ≤ 0).
  - Tests de los servicios para el movimiento de saldo y su reversión.
  - Lint de los archivos tocados.
  - Comprobar `DB_HOST` antes de `yarn build`, porque ejecuta las migraciones.
- **Front:** vitest de páginas y componentes, y la batería de /frontend-checks con SonarQube como `0.4.15-<rama>`.
- **Evidencia local:** scripts contra el API local. Crean préstamos y abonos con y sin cuenta y comprueban saldos, pendiente, estado y reversión; también prueban el reparto y la proyección de las metas.
- **Documentación:** `docs/loans.md` y `docs/savings-goals.md` en el API (modelo, fórmulas, contrato y ejemplos), y las rutas nuevas en `CLAUDE.md` del front.
