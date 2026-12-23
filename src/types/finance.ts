export type PaymentMethod = 'CASH' | 'CREDIT' | 'NU';
export type PaymentFrequency = 'MONTHLY' | 'BIWEEKLY';
export type ExpenseCategory = 'vivienda' | 'transporte' | 'servicios' | 'personal' | 'otros';
export type BankId = 'nu' | 'bancolombia' | 'davivienda' | 'rappicard' | 'lulo' | 'bogota' | 'custom';

export interface CreditCardAccount {
  id: string;
  bankId: BankId;
  bankName: string;
  alias: string;
  last4: string;
  cutDay: number;
  payDay: number;
  minimumPayment: number;
  totalDebt: number;
  creditLimit?: number;
  purchases: CreditPurchase[];
  statements: NuStatement[];
}

export interface FixedExpense {
  id: string;
  name: string;
  amount: number;
  spentAmount?: number;
  isActive: boolean;
  isPaid: boolean;
  paymentMethod: PaymentMethod;
  frequency?: PaymentFrequency;
  category?: ExpenseCategory;
}

export interface PocketExpense {
  id: string;
  description: string;
  amount: number;
  date: string;
  source?: 'MANUAL' | 'APPLE_PAY' | 'EXTRACTO';
  cardName?: string;
  isReimbursable?: boolean;
}

export type IncomeCategory = 'SALARY' | 'OVERTIME' | 'REIMBURSEMENT' | 'YIELD' | 'OTHER';

export interface IncomeEntry {
  id: string;
  description: string;
  amount: number;
  date: string;
  category: IncomeCategory;
  status: 'RECEIVED' | 'PENDING';
}

export interface MerchantRule {
  id: string;
  keyword: string;
  targetType: 'FIXED' | 'POCKET';
  fixedExpenseId?: string;
}

export interface CreditPurchase {
  id: string;
  merchant: string;
  monthlyAmount: number;
  totalInstallments: number;
  currentInstallment: number;
  interestRateMv: number; // Tasa Mes Vencido (0% o ~2.1%)
  remainingBalance: number;
}

export interface NuStatement {
  monthName: string; // ej: 'Diciembre 2026'
  cutDate: string; // '15 Nov 2026'
  payDate: string; // 'Antes del 4 Dic'
  minimumPayment: number;
  isEstimated?: boolean;
}

export interface SpecialExpense {
  id: string;
  name: string;
  amount: number;
  month: 'NOV_2026' | 'DIC_2026' | 'ENE_2027';
  installments: number; // 1 cuota o 3 cuotas
  monthlyCuota?: number;
}

export interface SpecialExpenseDynamic {
  id: string;
  name: string;
  totalAmount: number;
  installments: number; // 1, 3, 6, 12, 24, custom
  monthlyPayment: number; // calculado
  interestRateMv: number; // 0, 1.75, 2.1, custom
  startMonth: string; // 'NOV_2026' | 'DIC_2026' | 'ENE_2027' | 'FEB_2027'
  totalWithInterest: number;
  remainingInstallments: number;
  cardId?: string;
  createdAt: string;
}

export interface StatementTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  amount: number;
  type: 'DEBIT' | 'CREDIT';
  category?: string;
  isDuplicate?: boolean;
}

export interface LoadedStatement {
  id: string;
  source: 'NU' | 'BANCOLOMBIA' | 'OTHER';
  period: string; // ej: 'Nov 2026'
  fileName: string;
  transactions: StatementTransaction[];
  totalDebits: number;
  totalCredits: number;
  loadedAt: string;
}

export interface IncomesData {
  salary: number; // Salario neto mensual
  savingsNov: number; // $972.000 (ya incluye $120k pagados por terceros)
  primaDic: number; // $2.150.000
  extras: number; // $0 u obtenido dinámicamente
  savingsDic?: number; // Ahorros o excedentes adicionales registrados para Diciembre
  applePayIngresos?: number; // Ingresos adicionales registrados
}

export interface DebtData {
  motoMonthly: number; // $316.732 (56% de $565.592)
  uniMonthly: number; // $200.000
  uniCurrentInstallment: number; // 4
  uniTotalInstallments: number; // 9
  cellCurrentBalance: number; // Saldo actual de la deuda prioritaria
  cellRateMv: number; // 1.75%
  cellMandatoryMonthly: number; // $224.000
  cellExtraPaymentNov: number; // $800.000
}

export type DebtPaymentSource = 'SURPLUS' | 'SAVINGS' | 'POCKET';

export interface DebtPaymentRecord {
  id: string;
  debtId: string;
  debtName: string;
  amount: number;
  source: DebtPaymentSource;
  date: string;
  pocketExpenseId?: string;
}

export interface CustomDebtItem {
  id: string;
  name: string;
  monthlyQuota: number;
  frequency?: PaymentFrequency;
  remainingBalance: number;
  extraPaymentThisMonth: number;
  interestRateMv?: number;
  isPriority?: boolean;
  isActive: boolean;
}

export interface FinancialState {
  appTitle: string;
  theme: 'dark' | 'light';
  isBlankStart?: boolean;
  isDemoSeed?: boolean;
  activeMonthKey?: string;
  currentMonthLabel?: string;
  provisionCreditFixedInFuture?: boolean;
  targetMonthlyBuffer: number; // Meta fija de $800.000 libres (Bolsillo Intocable)
  incomes: IncomesData;
  incomeEntries?: IncomeEntry[];
  merchantRules?: MerchantRule[];
  fixedExpenses: FixedExpense[];
  pocketExpenses: PocketExpense[]; // Gastos diarios sueltos
  specialExpenseNovMode: 1 | 3; // Gasto de $350k a 1 cuota o a 3 cuotas
  customSpecialExpenses: SpecialExpenseDynamic[]; // Gastos simulados y registrados libremente
  loadedStatements: LoadedStatement[]; // Historial de extractos cargados
  debts: DebtData;
  customDebts?: CustomDebtItem[];
  debtPayments?: DebtPaymentRecord[];
  nuStatements: NuStatement[];
  nuCreditPurchases: CreditPurchase[];
  cards?: CreditCardAccount[];
  activeCardId?: string;
}
