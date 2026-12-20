# Mi Finanza — Control de Flujo de Caja, Tarjeta de Crédito y Deudas (PWA)

Aplicación web progresiva (**PWA**) de finanzas personales en español (moneda **COP**), diseñada con interfaz dual (**Modo Oscuro** y **Modo Claro**), persistencia **100% local en tu navegador (`LocalStorage`)** y cero dependencia de servidores externos.

> **Privacidad por diseño:** Tus ingresos, gastos, deudas y extractos bancarios **nunca salen de tu dispositivo**. El código fuente incluye únicamente datos de ejemplo genéricos; tus datos reales se cargan mediante importación JSON o edición directa en tu navegador.

---

## Características principales

1. **Semáforo de Liquidez en Tiempo Real:**
   - Calcula tu dinero libre del mes descontando gastos fijos activos, cuotas, deudas y el mínimo de tu tarjeta de crédito.
   - Valida si cumples tu **meta de bolsillo libre mensual** (editable, por defecto `$800.000`).
2. **Bolsillo para Gastos Personales:**
   - Registra gastos diarios (comidas, salidas, antojos) con barra de progreso y saldo disponible hoy.
3. **Proyección del Mes Siguiente y Registro de Ahorros:**
   - Simula ingresos extras (como prima legal), eventos programados y te permite registrar ahorros acumulados del mes actual para contrastar si vas mejor de lo planeado.
4. **Simulador de Compras y Cuotas:**
   - Modela compras a 1, 3, 6, 12 o 24 cuotas con tasa Mes Vencido configurable, comparador lado a lado, tabla de amortización y regla de corte de tarjeta (**corte día 15 / pago día 4**).
5. **Lector Privado de Extractos (PDF y CSV):**
   - Lee extractos PDF (incluso protegidos con contraseña) y archivos CSV **localmente en memoria** usando `pdfjs-dist`, sin subir ningún archivo a internet.
6. **Gastos Fijos y Plan de Liquidación a $0:**
   - Checklist mensual con switches Activo/Inactivo, Pagado/Pendiente, selector de medio de pago (Efectivo/Nómina vs. Tarjeta) y edición rápida de montos.
   - Curva visual y tabla multi-mes para proyectar la extinción de deudas.
7. **Exporte 1-Clic para AI y Notas de iPhone:**
   - Genera un resumen en Markdown listo para pegar en ChatGPT, Claude, Gemini o cualquier asistente, y una lista `- [ ]` compatible con la app Notas de Apple.
8. **Configuración asistida con Prompt AI y Validador JSON:**
   - Incluye un prompt guiado para que cualquier AI te entreviste y genere tu JSON automáticamente, con validación de sintaxis en tiempo real al pegarlo o subirlo.

---

## Instalación y uso en desarrollo

### Requisitos
- Node.js 18+ (probado con v22)
- npm

### Comandos
```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor de desarrollo
npm run dev

# 3. Ejecutar pruebas unitarias
npm test

# 4. Compilar versión estática de producción (genera /out)
npm run build
```

---

## Cómo cargar tus propios datos de forma privada

1. Abre la aplicación en tu navegador (local o en Vercel).
2. Haz clic en **Plantilla** (en la barra superior) o en **Guía y Plantilla JSON** en el banner inicial, y presiona **Descargar Plantilla JSON**.
3. Modifica el archivo `plantilla_mi_finanza.json` con tus ingresos, deudas y gastos reales (en pesos COP sin puntos ni comas), y guárdalo en un lugar privado (por ejemplo, **iCloud Drive** o una carpeta local fuera de Git).
4. Haz clic en **Cargar** (o **Cargar mi archivo JSON**) e importa tu archivo. Toda la información quedará guardada exclusivamente en el `LocalStorage` de ese dispositivo.

### Estructura del archivo JSON (Esquema)

Todos los valores numéricos deben ir como enteros en pesos colombianos (ej. `3500000` para `$3.500.000`).

| Campo | Tipo | Descripción |
| :--- | :--- | :--- |
| `appTitle` | `string` | Nombre visible en la cabecera y en la tarjeta 3D (ej. `"MI FINANZA"`). |
| `theme` | `"dark" \| "light"` | Tema inicial de la aplicación. |
| `targetMonthlyBuffer` | `number` | Meta mínima libre mensual para tu bolsillo personal (ej. `800000`). |
| `incomes` | `object` | `salary`, `savingsNov`, `primaDic`, `extras`, `savingsDic`, `applePayIngresos`. |
| `fixedExpenses` | `array` | Lista de gastos fijos: `{ id, name, amount, isActive, isPaid, paymentMethod ("CASH" \| "NU"), category }`. |
| `debts` | `object` | `motoMonthly`, `uniMonthly`, `uniCurrentInstallment`, `uniTotalInstallments`, `cellCurrentBalance`, `cellRateMv`, `cellMandatoryMonthly`, `cellExtraPaymentNov`. |
| `nuStatements` | `array` | Próximos extractos de tarjeta: `{ monthName, cutDate, payDate, minimumPayment, isEstimated }`. |
| `nuCreditPurchases` | `array` | Compras diferidas activas: `{ id, merchant, monthlyAmount, totalInstallments, currentInstallment, interestRateMv, remainingBalance }`. |

<details>
<summary>Ver ejemplo completo de JSON válido</summary>

```json
{
  "appTitle": "MI FINANZA",
  "theme": "dark",
  "targetMonthlyBuffer": 800000,
  "incomes": {
    "salary": 3500000,
    "savingsNov": 600000,
    "primaDic": 1750000,
    "extras": 0,
    "savingsDic": 0,
    "applePayIngresos": 0
  },
  "fixedExpenses": [
    { "id": "fx-casa", "name": "Vivienda / Arriendo", "amount": 800000, "isActive": true, "isPaid": false, "paymentMethod": "CASH", "category": "vivienda" },
    { "id": "fx-plan", "name": "Plan Móvil", "amount": 60000, "isActive": true, "isPaid": false, "paymentMethod": "NU", "category": "servicios" }
  ],
  "pocketExpenses": [],
  "specialExpenseNovMode": 3,
  "customSpecialExpenses": [],
  "loadedStatements": [],
  "debts": {
    "motoMonthly": 300000,
    "uniMonthly": 200000,
    "uniCurrentInstallment": 4,
    "uniTotalInstallments": 9,
    "cellCurrentBalance": 2000000,
    "cellRateMv": 1.75,
    "cellMandatoryMonthly": 200000,
    "cellExtraPaymentNov": 500000
  },
  "nuStatements": [
    {
      "monthName": "Diciembre 2026",
      "cutDate": "Corte 15 Nov 2026",
      "payDate": "Pagar antes del 4 Dic 2026",
      "minimumPayment": 550000,
      "isEstimated": false
    }
  ],
  "nuCreditPurchases": [
    {
      "id": "nu-demo-1",
      "merchant": "Comercio Demo A",
      "monthlyAmount": 150000,
      "totalInstallments": 4,
      "currentInstallment": 2,
      "interestRateMv": 0,
      "remainingBalance": 300000
    }
  ]
}
```

</details>

---

## Configuración en el celular (iPhone / Android)

### 1. Instalar como App nativa (PWA) en iPhone
1. Abre la URL de tu app desplegada (por ejemplo en Vercel) desde **Safari**.
2. Toca el botón **Compartir** (ícono cuadrado con flecha hacia arriba en la barra inferior).
3. Selecciona **"Agregar a pantalla de inicio"**.
4. Confirma el nombre y toca **Agregar**. Se abrirá en pantalla completa sin barras del navegador.

### 2. Configurar Atajos de iPhone (Siri y Apple Pay)
La aplicación escucha parámetros directos en la URL para registrar gastos en tu bolsillo diario automáticamente:

```text
https://TU-DOMINIO.vercel.app/?gasto=25000&desc=Almuerzo
```

#### Opción A: Atajo con dictado por voz ("Oye Siri")
1. Abre la app **Atajos** en tu iPhone y crea un nuevo atajo (`+`).
2. Agrega la acción **Solicitar entrada** (Tipo: *Número*, Pregunta: *"¿Cuánto gastaste?"*).
3. Agrega la acción **Solicitar entrada** (Tipo: *Texto*, Pregunta: *"¿En qué fue el gasto?"*).
4. Agrega la acción **URL** con:
   `https://TU-DOMINIO.vercel.app/?gasto=[Entrada 1]&desc=[Entrada 2]`
5. Agrega la acción **Abrir URLs**.
6. Nombra el atajo *"Anotar gasto"*. Ahora puedes decir **"Oye Siri, anotar gasto"**.

#### Opción B: Automatización al pagar con Apple Pay / Wallet
1. En la app **Atajos**, ve a la pestaña **Automatización** -> **`+`**.
2. Selecciona **Transacción** (Apple Pay / Wallet) o **Al recibir notificación** de tu app bancaria.
3. Elige **Ejecutar inmediatamente** y conéctalo con el atajo de registro rápido para abrir la app con el monto precargado.

---

## Despliegue gratuito en Vercel

1. Sube este repositorio a tu cuenta de GitHub.
2. Ingresa a [vercel.com](https://vercel.com), haz clic en **Add New Project** e importa el repositorio.
3. Vercel detectará **Next.js** automáticamente.
4. Haz clic en **Deploy** (no requiere variables de entorno ni base de datos externa).

---

## Licencia

Distribuido bajo la licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para más información.
