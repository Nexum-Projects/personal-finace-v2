# Préstamos entre personas

**Versión:** `v1.0`
**Fecha:** 2026-11-29

---

## 1. Qué es

Registro de dinero prestado a otra persona (*me deben*, `LENT`) o recibido de ella (*debo*, `BORROWED`), con:

- **Abonos** con fecha y monto.
- **Interés opcional:** cuota fija o interés sobre lo pendiente.
- **Cuenta opcional:** si el préstamo o el abono tiene cuenta, el saldo de esa cuenta se mueve.

Un préstamo no crea transacciones de ingreso ni de gasto, así que la analítica (`/api/transactions/analytics/*`) no cambia.

## 2. Modelo

| Tabla | Guarda |
|---|---|
| `loans` | `person_name`, `direction`, `principal_cents`, `loan_date`, `due_date` (opcional), `note`, `account_id` (opcional), `interest_model`, `interest_rate_percent`, `interest_rate_period`, `term_months`, `is_active` |
| `loan_payments` | `loan_id`, `amount_cents`, `payment_date`, `account_id` (opcional), `note`, `is_active` |

Solo se guardan los datos introducidos. Pendiente, interés, estado, tabla de pagos y próxima fecha se calculan en cada lectura (`src/loans/loan-calc.ts`).

Migración: `src/migrations/1796000000000-add-loans.ts`.

## 3. Interés

| `interest_model` | Uso | Campos requeridos |
|---|---|---|
| `NONE` | Sin interés: pendiente = monto − abonos | — |
| `FIXED_INSTALLMENT` | Cuota fija mensual (sistema francés), como un préstamo bancario | tasa, periodo y `term_months` |
| `ON_BALANCE` | Interés mensual sobre el capital pendiente, sin plazo | tasa y periodo |

- **Tasa:** se guarda tal como se introduce (`2` = 2 %). Con `ANNUAL` se divide entre 12.
- **Meses:** se cuentan desde `loan_date`, el mismo día de cada mes. Si ese día no existe, se usa el último día del mes (31/01 → 28/02 → 31/03).
- **Redondeo:** a centavos.

### 3.1 Cuota fija

```
cuota = P · r / (1 − (1 + r)^−n)      (con r = 0: P / n)
```

- La tabla tiene `n` cuotas. Cada cuota separa interés (`saldo · r`) y capital (`cuota − interés`).
- La última cuota ajusta el redondeo para que el capital sume exactamente `P`.
- Pendiente = total de cuotas − abonos. La próxima fecha es la primera cuota que los abonos acumulados no cubren.
- Pagar por adelantado no recalcula el interés.

Ejemplo: Q 10,000 al 2 % mensual a 12 meses → cuota de Q 945.60, última cuota de Q 945.55 y total de Q 11,347.15.

### 3.2 Interés sobre saldo

- En cada aniversario mensual se suma `capital pendiente · r` como interés no pagado.
- Cada abono cubre primero el interés no pagado y después el capital. Si el aniversario y el abono caen el mismo día, primero se suma el interés.
- El interés no pagado no genera más interés.

Ejemplo: Q 10,000 al 2 % mensual desde el 10/01, con un abono de Q 1,000 el 15/03:

| Fecha | Movimiento | Interés no pagado | Capital |
|---|---|---|---|
| 10/02 | + Q 200 de interés | Q 200 | Q 10,000 |
| 10/03 | + Q 200 de interés | Q 400 | Q 10,000 |
| 15/03 | abono de Q 1,000 | Q 0 | Q 9,400 |
| 10/04 | + Q 188 de interés | Q 188 | Q 9,400 |

## 4. Estado

| `status` | Condición |
|---|---|
| `PAID` | pendiente ≤ 0 |
| `OVERDUE` | queda pendiente y ya pasó la próxima cuota o el `due_date` |
| `OPEN` | el resto |

«Hoy» se calcula en la zona horaria del usuario.

## 5. Saldo de la cuenta

| Operación | `LENT` (me deben) | `BORROWED` (debo) |
|---|---|---|
| Crear préstamo con cuenta | cuenta − monto | cuenta + monto |
| Abono con cuenta | cuenta + abono | cuenta − abono |

- Una salida de dinero valida fondos con el mismo criterio que las transferencias. En tarjetas de crédito cuenta el límite. Si no alcanza, responde `INSUFFICIENT_FUNDS`.
- **Editar** un préstamo o un abono revierte el movimiento anterior y aplica el nuevo, aunque cambie la cuenta.
- **Eliminar un préstamo** lo borra lógicamente junto con sus abonos y revierte todos sus movimientos.
- **Eliminar un abono** revierte solo ese movimiento.
- Las reversiones no se bloquean por saldo ni por cuenta inactiva.
- `direction` no se puede editar.

## 6. Reglas de validación (400)

- Un abono que deja el pendiente por debajo de 0.
- Un abono con fecha anterior a `loan_date`, o un `loan_date` editado que quede después de algún abono.
- `FIXED_INSTALLMENT` sin `termMonths`, o un modelo con interés sin `interestRatePercent` o `interestRatePeriod`.
- Si `interestModel` es `NONE`, la tasa y el periodo se descartan. El plazo solo se guarda en `FIXED_INSTALLMENT`.

## 7. Endpoints

Todos requieren `Authorization: Bearer <token>` y solo ven préstamos del usuario autenticado. Si el préstamo es de otro usuario, responden 404.

| Método y ruta | Uso |
|---|---|
| `GET /api/loans` | Lista. Filtros: `search` (persona), `direction`, `status`, `page`, `limit`, `pagination`, `orderBy` (`loanDate`, `principalCents`, `personName`, `createdAt`) y `order`. Por defecto, los más recientes primero. |
| `POST /api/loans` | Alta → 201 |
| `GET /api/loans/:loanId` | Detalle, con `schedule` (solo en cuota fija) y `payments` |
| `PUT /api/loans/:loanId` | Edición parcial. `accountId: null` quita la cuenta. |
| `DELETE /api/loans/:loanId` | Borrado lógico y reversión → 204 |
| `POST /api/loans/:loanId/payments` | Alta de abono → 201, devuelve el préstamo actualizado |
| `PUT /api/loans/:loanId/payments/:paymentId` | Edición de abono |
| `DELETE /api/loans/:loanId/payments/:paymentId` | Borrado de abono → 204 |

Campos calculados de cada préstamo: `paidCents`, `pendingCents`, `accruedInterestCents`, `installmentCents` (solo en cuota fija), `totalToPayCents` (nulo en interés sobre saldo), `status` y `nextDueDate`.

Ejemplo de alta:

```bash
curl -X POST "$API/api/loans" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{
  "personName": "Persona C",
  "direction": "LENT",
  "principalCents": 1000000,
  "loanDate": "2026-10-15",
  "interestModel": "FIXED_INSTALLMENT",
  "interestRatePercent": 2,
  "interestRatePeriod": "MONTHLY",
  "termMonths": 12
}'
# 201 → installmentCents 94560, totalToPayCents 1134715, nextDueDate "2026-11-15"
```

## 8. Límites conocidos

- El filtro por `status` y la paginación se hacen en memoria, porque el estado se calcula. Si un usuario llegara a miles de préstamos, habría que pasarlos a SQL.
- Los pagos adelantados en cuota fija no recalculan la tabla.

---

## Changelog

| Versión | Fecha | Cambio |
|---|---|---|
| `v1.0` | 2026-11-29 | Versión inicial |
