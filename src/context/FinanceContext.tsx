'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  FinancialState,
  PaymentMethod,
  ExpenseCategory,
  SpecialExpenseDynamic,
  LoadedStatement,
  CreditCardAccount,
  CreditPurchase,
  DebtData,
  CustomDebtItem,
  DebtPaymentRecord,
  DebtPaymentSource,
  IncomeEntry,
  MerchantRule,
  Cajita,
  LiquidAccount,
  PersonalAsset,
} from '@/types/finance';
import { INITIAL_FINANCIAL_STATE } from '@/data/seedData';
import { validateFinancialJson } from '@/domain/jsonValidator';
import {
  applyExpenseWithMerchantRules,
  calculateUnusedFixedSurplus,
} from '@/domain/merchantRules';
import {
  transferBetweenCajitasV4,
  coverUncoveredCreditTxV4,
  deferUncoveredCreditTxV4,
  convertCredit1xToInstallmentsV4,
  payCreditCardFromReserveV4,
  deleteCajitaV4,
  revertLedgerTransactionV4,
  recordExpenseCashV4,
  recordExpenseCredit1xV4,
  recordIncomeV4,
  resolveAlreadyPaidAlertV4,
} from '@/domain/cajitasEngine';
import { applyInitialBankAccounts, migrateV3ToV4 } from '@/domain/stateMigrator';
import { closeMonthV4, CloseMonthOptions } from '@/domain/monthClosing';
import {
  getConsolidatedCards,
  getConsolidatedDebts,
  getCurrentMonthKey,
  getMonthLabelFromDate,
} from '@/domain/financialEngine';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface ToastNotification {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface FinanceContextType {
  state: FinancialState;
  isLoaded: boolean;
  toast: ToastNotification | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: () => void;
  syncToken: string;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;
  setSyncToken: (token: string) => void;
  pullFromCloud: (tokenOverride?: string) => Promise<boolean>;
  pushToCloud: (stateOverride?: FinancialState, tokenOverride?: string) => Promise<boolean>;
  toggleFixedExpenseActive: (id: string) => void;
  toggleFixedExpensePaid: (id: string) => void;
  setFixedExpenseMethod: (id: string, method: PaymentMethod) => void;
  updateFixedExpenseAmount: (id: string, amount: number) => void;
  addFixedExpense: (name: string, amount: number, method: PaymentMethod, category?: ExpenseCategory) => void;
  deleteFixedExpense: (id: string) => void;
  setSpecialExpenseNovMode: (mode: 1 | 3) => void;
  addCustomSpecialExpense: (expense: Omit<SpecialExpenseDynamic, 'id' | 'createdAt'>) => void;
  deleteCustomSpecialExpense: (id: string) => void;
  addPocketExpense: (
    description: string,
    amount: number,
    source?: 'MANUAL' | 'APPLE_PAY' | 'EXTRACTO',
    options?: { cardName?: string; isReimbursable?: boolean }
  ) => void;
  togglePocketReimbursable: (id: string) => void;
  deletePocketExpense: (id: string) => void;
  addIncomeEntry: (entry: Omit<IncomeEntry, 'id'>) => void;
  toggleIncomeEntryStatus: (id: string) => void;
  deleteIncomeEntry: (id: string) => void;
  addMerchantRule: (rule: Omit<MerchantRule, 'id'>) => void;
  deleteMerchantRule: (id: string) => void;
  uncheckAllFixedExpenses: () => void;
  addLoadedStatement: (statement: LoadedStatement) => void;
  deleteLoadedStatement: (id: string) => void;
  setActiveCard: (id: string) => void;
  addCard: (card: Omit<CreditCardAccount, 'id'>) => void;
  updateCard: (id: string, patch: Partial<CreditCardAccount>) => void;
  deleteCard: (id: string) => void;
  addCardPurchase: (cardId: string, purchase: Omit<CreditPurchase, 'id'>) => void;
  updateDebts: (patch: Partial<DebtData>) => void;
  addCustomDebt: (debt: Omit<CustomDebtItem, 'id'>) => void;
  updateCustomDebt: (id: string, patch: Partial<CustomDebtItem>) => void;
  deleteCustomDebt: (id: string) => void;
  applySavingsToDebt: (debtId: string, amount: number, source?: DebtPaymentSource) => void;
  deleteDebtPayment: (paymentId: string) => void;
  completeAccountsOnboarding: (accounts: LiquidAccount[]) => void;
  transferBetweenCajitas: (fromId: string, toId: string, amount: number, description: string) => void;
  createCajita: (cajita: Omit<Cajita, 'id'>) => void;
  deleteCajita: (cajitaId: string) => void;
  toggleCajitaPaid: (cajitaId: string) => void;
  revertTransactionV4: (txId: string) => void;
  recordExpenseV4: (input: { amount: number; description: string; cajitaId: string; cardId?: string; accountId?: string }) => void;
  recordIncomeV4Action: (input: { amount: number; description: string; accountId?: string; status: 'RECEIVED' | 'PENDING' }) => void;
  applyMonthFundingPlan: (allocations: { cajitaId: string; amount: number }[]) => void;
  coverUncoveredTx: (txId: string, fromBucketId: string) => void;
  deferUncoveredTx: (txId: string) => void;
  resolveAlreadyPaidAlert: (txId: string, resolution: 'IGNORE' | 'CHARGE_POCKET' | 'ADVANCE_NEXT_MONTH') => void;
  convertCredit1xToInstallments: (txId: string, installments: number, rateMv: number) => void;
  payCreditCardFromReserve: (cardId: string, accountId: string | undefined, amount: number) => void;
  closeMonth: (options: CloseMonthOptions) => void;
  addPersonalAsset: (asset: Omit<PersonalAsset, 'id'>) => void;
  deletePersonalAsset: (assetId: string) => void;
  updateIgnoredKeywords: (keywords: string[]) => void;
  toggleProvisionCreditFixedInFuture: () => void;
  rolloverNewMonth: () => void;
  startFromScratch: () => void;
  toggleTheme: () => void;
  updateAppTitle: (title: string) => void;
  updateTargetBuffer: (amount: number) => void;
  updateNextMonthSavings: (amount: number) => void;
  updateIncome: (field: keyof FinancialState['incomes'], amount: number) => void;
  resetToDefaults: () => void;
  exportJson: () => void;
  importJson: (jsonString: string) => boolean;
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

const STORAGE_KEY = 'mi_finanza_state_v3';
const LEGACY_STORAGE_KEY = 'tomas_g_finanzas_state_v2';
const THEME_STORAGE_KEY = 'tg_theme_v3';
const SYNC_TOKEN_STORAGE_KEY = 'mi_finanza_sync_token_v1';

const ZERO_INCOMES = {
  salary: 0,
  savingsNov: 0,
  primaDic: 0,
  extras: 0,
  savingsDic: 0,
  applePayIngresos: 0,
};

const ZERO_DEBTS = {
  motoMonthly: 0,
  uniMonthly: 0,
  uniCurrentInstallment: 0,
  uniTotalInstallments: 0,
  cellCurrentBalance: 0,
  cellRateMv: 0,
  cellMandatoryMonthly: 0,
  cellExtraPaymentNov: 0,
};

function normalizeState(
  raw: Partial<FinancialState>,
  themeOverride?: 'dark' | 'light' | null,
  isImport = false
): FinancialState {
  const currentMonthKey = getCurrentMonthKey();
  const base: FinancialState = isImport
    ? {
        appTitle: raw.appTitle || 'MI FINANZA',
        theme: themeOverride || raw.theme || 'light',
        isDemoSeed: false,
        isBlankStart: Boolean(raw.isBlankStart),
        activeMonthKey: raw.activeMonthKey || currentMonthKey,
        currentMonthLabel: raw.currentMonthLabel || getMonthLabelFromDate(0),
        targetMonthlyBuffer: raw.targetMonthlyBuffer ?? 0,
        incomes: { ...ZERO_INCOMES, ...(raw.incomes || {}) },
        incomeEntries: raw.incomeEntries || [],
        merchantRules: raw.merchantRules || [],
        provisionCreditFixedInFuture: raw.provisionCreditFixedInFuture,
        fixedExpenses: raw.fixedExpenses || [],
        pocketExpenses: raw.pocketExpenses || [],
        specialExpenseNovMode: raw.specialExpenseNovMode ?? 1,
        customSpecialExpenses: raw.customSpecialExpenses || [],
        loadedStatements: raw.loadedStatements || [],
        debts: { ...ZERO_DEBTS, ...(raw.debts || {}) },
        customDebts: raw.customDebts,
        debtPayments: raw.debtPayments || [],
        nuStatements: raw.nuStatements || [],
        nuCreditPurchases: raw.nuCreditPurchases || [],
        cards: raw.cards,
        activeCardId: raw.activeCardId,
        schemaVersion: raw.schemaVersion,
        needsAccountsOnboarding: raw.needsAccountsOnboarding,
        ignoredKeywords: raw.ignoredKeywords,
        accounts: raw.accounts,
        unassignedBalance: raw.unassignedBalance,
        cajitas: raw.cajitas,
        transactions: raw.transactions,
        assets: raw.assets,
        monthlySnapshots: raw.monthlySnapshots,
      }
    : {
        ...INITIAL_FINANCIAL_STATE,
        ...raw,
        theme: themeOverride || raw.theme || 'light',
        customSpecialExpenses: raw.customSpecialExpenses || [],
        loadedStatements: raw.loadedStatements || [],
      };

  // Si avanzó el mes calendario respecto al último mes guardado, desmarcar checks de Pagado automáticamente
  const needsMonthlyReset = Boolean(base.activeMonthKey && base.activeMonthKey < currentMonthKey);
  const fixedExpenses = needsMonthlyReset
    ? (base.fixedExpenses || []).map((f) => ({ ...f, isPaid: false }))
    : base.fixedExpenses || [];

  const merged: FinancialState = {
    ...base,
    fixedExpenses,
    activeMonthKey: currentMonthKey,
    currentMonthLabel: needsMonthlyReset ? getMonthLabelFromDate(0) : base.currentMonthLabel || getMonthLabelFromDate(0),
  };

  const cards = getConsolidatedCards(merged);
  const customDebts = getConsolidatedDebts(merged);
  const isEffectivelyBlank =
    Boolean(merged.isBlankStart) ||
    (merged.incomes.salary === 0 &&
      merged.incomes.primaDic === 0 &&
      merged.fixedExpenses.length === 0 &&
      merged.nuStatements.length === 0 &&
      cards.length === 0 &&
      (!merged.cajitas || merged.cajitas.length === 0) &&
      (!merged.accounts || merged.accounts.length === 0));
  return migrateV3ToV4({
    ...merged,
    isBlankStart: isEffectivelyBlank,
    cards,
    customDebts,
    activeCardId: merged.activeCardId && cards.some((c) => c.id === merged.activeCardId) ? merged.activeCardId : cards[0]?.id,
  });
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<FinancialState>(INITIAL_FINANCIAL_STATE);
  const [isLoaded, setIsLoaded] = useState(false);
  const [toast, setToast] = useState<ToastNotification | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    const id = Date.now();
    setToast({ id, message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3000);
  }, []);

  const [syncToken, setSyncTokenState] = useState('');
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const skipNextCloudPushRef = useRef(false);
  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stateRef = useRef(state);
  const syncTokenRef = useRef(syncToken);
  stateRef.current = state;
  syncTokenRef.current = syncToken;

  const pushToCloud = useCallback(
    async (stateOverride?: FinancialState, tokenOverride?: string): Promise<boolean> => {
      const token = (tokenOverride ?? syncTokenRef.current).trim();
      if (!token) return false;
      setSyncStatus('syncing');
      try {
        const res = await fetch('/api/sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ state: stateOverride ?? stateRef.current }),
        });
        if (!res.ok) {
          setSyncStatus('error');
          return false;
        }
        const data = (await res.json()) as { updatedAt?: string };
        setLastSyncedAt(data.updatedAt || new Date().toISOString());
        setSyncStatus('synced');
        return true;
      } catch {
        setSyncStatus('error');
        return false;
      }
    },
    []
  );

  const pullFromCloud = useCallback(
    async (tokenOverride?: string): Promise<boolean> => {
      const token = (tokenOverride ?? syncTokenRef.current).trim();
      if (!token) return false;
      if (pushTimerRef.current) {
        clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      setSyncStatus('syncing');
      try {
        const res = await fetch('/api/sync', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: 'no-store',
        });
        if (!res.ok) {
          setSyncStatus('error');
          return false;
        }
        const data = (await res.json()) as { state?: Partial<FinancialState> | null; updatedAt?: string | null };
        if (data.state) {
          skipNextCloudPushRef.current = true;
          setState((prev) => normalizeState(data.state!, prev.theme));
          setLastSyncedAt(data.updatedAt || new Date().toISOString());
          setSyncStatus('synced');
        } else {
          // Si la nube aún está vacía, subir el estado actual para inicializarla
          await pushToCloud(stateRef.current, token);
        }
        return true;
      } catch {
        setSyncStatus('error');
        return false;
      }
    },
    [pushToCloud]
  );

  const setSyncToken = useCallback(
    (token: string) => {
      const cleaned = token.trim();
      setSyncTokenState(cleaned);
      try {
        if (cleaned) {
          localStorage.setItem(SYNC_TOKEN_STORAGE_KEY, cleaned);
        } else {
          localStorage.removeItem(SYNC_TOKEN_STORAGE_KEY);
          setSyncStatus('idle');
          setLastSyncedAt(null);
        }
      } catch {
        // ignore storage errors
      }
      if (cleaned) {
        void pullFromCloud(cleaned);
      }
    },
    [pullFromCloud]
  );

  // Carga inicial desde LocalStorage (con migración de v2 a v3) + token de nube
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) as 'dark' | 'light' | null;
      const savedToken = localStorage.getItem(SYNC_TOKEN_STORAGE_KEY) || '';

      if (saved) {
        const parsed = JSON.parse(saved);
        setState(normalizeState(parsed, savedTheme));
      } else if (savedTheme) {
        setState((prev) => ({ ...prev, theme: savedTheme }));
      }
      if (savedToken) {
        setSyncTokenState(savedToken);
      }
    } catch (e) {
      console.error('Error cargando LocalStorage:', e);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // Traer datos de la nube al iniciar o al volver a abrir la PWA en iPhone
  useEffect(() => {
    if (!isLoaded || !syncToken) return;
    void pullFromCloud(syncToken);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void pullFromCloud(syncToken);
      }
    };
    const handleFocus = () => {
      void pullFromCloud(syncToken);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
    };
  }, [isLoaded, syncToken, pullFromCloud]);

  // Sincronización del tema en el elemento <html>
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (state.theme === 'light') {
        root.classList.remove('dark');
        root.classList.add('light');
      } else {
        root.classList.remove('light');
        root.classList.add('dark');
      }
      try {
        localStorage.setItem(THEME_STORAGE_KEY, state.theme);
      } catch (e) {
        console.error('Error guardando tema:', e);
      }
    }
  }, [state.theme]);

  // Guardado reactivo en LocalStorage + Push debounced a Vercel Blob si hay syncToken
  useEffect(() => {
    if (isLoaded) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        console.error('Error guardando en LocalStorage:', e);
      }

      if (syncToken) {
        if (skipNextCloudPushRef.current) {
          skipNextCloudPushRef.current = false;
          return;
        }
        if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
        pushTimerRef.current = setTimeout(() => {
          void pushToCloud(state, syncToken);
        }, 700);
      }
    }
  }, [state, isLoaded, syncToken, pushToCloud]);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const updateAppTitle = useCallback((title: string) => {
    setState((prev) => ({ ...prev, appTitle: title }));
  }, []);

  const toggleFixedExpenseActive = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      fixedExpenses: prev.fixedExpenses.map((f) =>
        f.id === id ? { ...f, isActive: !f.isActive } : f
      ),
    }));
  }, []);

  const toggleFixedExpensePaid = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      fixedExpenses: prev.fixedExpenses.map((f) =>
        f.id === id ? { ...f, isPaid: !f.isPaid } : f
      ),
    }));
  }, []);

  const setFixedExpenseMethod = useCallback((id: string, method: PaymentMethod) => {
    setState((prev) => ({
      ...prev,
      fixedExpenses: prev.fixedExpenses.map((f) =>
        f.id === id ? { ...f, paymentMethod: method } : f
      ),
    }));
  }, []);

  const updateFixedExpenseAmount = useCallback((id: string, amount: number) => {
    setState((prev) => ({
      ...prev,
      fixedExpenses: prev.fixedExpenses.map((f) =>
        f.id === id ? { ...f, amount } : f
      ),
    }));
  }, []);

  const addFixedExpense = useCallback(
    (name: string, amount: number, method: PaymentMethod, category: ExpenseCategory = 'otros') => {
      const newExpense = {
        id: `fx-${Date.now()}`,
        name,
        amount,
        isActive: true,
        isPaid: false,
        paymentMethod: method,
        category,
      };
      setState((prev) => ({
        ...prev,
        fixedExpenses: [...prev.fixedExpenses, newExpense],
      }));
    },
    []
  );

  const deleteFixedExpense = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      fixedExpenses: prev.fixedExpenses.filter((f) => f.id !== id),
    }));
  }, []);

  const setSpecialExpenseNovMode = useCallback((mode: 1 | 3) => {
    setState((prev) => ({
      ...prev,
      specialExpenseNovMode: mode,
    }));
  }, []);

  const addCustomSpecialExpense = useCallback(
    (expense: Omit<SpecialExpenseDynamic, 'id' | 'createdAt'>) => {
      const newExp: SpecialExpenseDynamic = {
        ...expense,
        id: `c-exp-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        customSpecialExpenses: [newExp, ...(prev.customSpecialExpenses || [])],
      }));
    },
    []
  );

  const deleteCustomSpecialExpense = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customSpecialExpenses: (prev.customSpecialExpenses || []).filter((e) => e.id !== id),
    }));
  }, []);

  const addPocketExpense = useCallback(
    (
      description: string,
      amount: number,
      source: 'MANUAL' | 'APPLE_PAY' | 'EXTRACTO' = 'MANUAL',
      options?: { cardName?: string; isReimbursable?: boolean }
    ) => {
      setState((prev) => {
        const result = applyExpenseWithMerchantRules({
          fixedExpenses: prev.fixedExpenses,
          pocketExpenses: prev.pocketExpenses,
          merchantRules: prev.merchantRules || [],
          description,
          amount,
          date: new Date().toISOString().split('T')[0],
          source,
          cardName: options?.cardName,
          isReimbursable: options?.isReimbursable,
          idPrefix: 'pkt',
        });

        return {
          ...prev,
          fixedExpenses: result.fixedExpenses,
          pocketExpenses: result.pocketExpenses,
        };
      });
      showToast('Gasto registrado correctamente', 'success');
    },
    [showToast]
  );

  const togglePocketReimbursable = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      pocketExpenses: prev.pocketExpenses.map((p) =>
        p.id === id ? { ...p, isReimbursable: !p.isReimbursable } : p
      ),
    }));
  }, []);

  const addIncomeEntry = useCallback(
    (entry: Omit<IncomeEntry, 'id'>) => {
      const newEntry: IncomeEntry = {
        ...entry,
        id: `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      setState((prev) => ({
        ...prev,
        incomeEntries: [newEntry, ...(prev.incomeEntries || [])],
      }));
      showToast(entry.status === 'RECEIVED' ? 'Ingreso sumado al mes' : 'Cuenta por cobrar registrada', 'success');
    },
    [showToast]
  );

  const toggleIncomeEntryStatus = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      incomeEntries: (prev.incomeEntries || []).map((e) =>
        e.id === id ? { ...e, status: e.status === 'RECEIVED' ? 'PENDING' : 'RECEIVED' } : e
      ),
    }));
  }, []);

  const deleteIncomeEntry = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        incomeEntries: (prev.incomeEntries || []).filter((e) => e.id !== id),
      }));
      showToast('Ingreso eliminado', 'info');
    },
    [showToast]
  );

  const addMerchantRule = useCallback(
    (rule: Omit<MerchantRule, 'id'>) => {
      const newRule: MerchantRule = {
        ...rule,
        id: `rule-${Date.now()}`,
      };
      setState((prev) => ({
        ...prev,
        merchantRules: [...(prev.merchantRules || []), newRule],
      }));
      showToast(`Regla "${rule.keyword}" creada`, 'success');
    },
    [showToast]
  );

  const deleteMerchantRule = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        merchantRules: (prev.merchantRules || []).filter((r) => r.id !== id),
      }));
      showToast('Regla eliminada', 'info');
    },
    [showToast]
  );

  const uncheckAllFixedExpenses = useCallback(() => {
    setState((prev) => ({
      ...prev,
      fixedExpenses: prev.fixedExpenses.map((f) => ({ ...f, isPaid: false, spentAmount: 0 })),
    }));
    showToast('Todos los fijos quedaron pendientes', 'info');
  }, [showToast]);

  const deletePocketExpense = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        pocketExpenses: prev.pocketExpenses.filter((p) => p.id !== id),
      }));
      showToast('Gasto eliminado', 'info');
    },
    [showToast]
  );

  const addLoadedStatement = useCallback((statement: LoadedStatement) => {
    setState((prev) => ({
      ...prev,
      loadedStatements: [statement, ...(prev.loadedStatements || [])],
      // Si el extracto trae débitos, se pueden reflejar en gastos o ingresos
      incomes: {
        ...prev.incomes,
        extras: prev.incomes.extras + (statement.totalCredits > 0 ? statement.totalCredits : 0),
      },
    }));
  }, []);

  const deleteLoadedStatement = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      loadedStatements: (prev.loadedStatements || []).filter((s) => s.id !== id),
    }));
  }, []);

  const updateTargetBuffer = useCallback((amount: number) => {
    setState((prev) => ({
      ...prev,
      targetMonthlyBuffer: amount,
    }));
  }, []);

  const updateNextMonthSavings = useCallback((amount: number) => {
    setState((prev) => ({
      ...prev,
      incomes: {
        ...prev.incomes,
        savingsDic: Math.max(0, amount),
      },
    }));
  }, []);

  const updateIncome = useCallback((field: keyof FinancialState['incomes'], amount: number) => {
    setState((prev) => ({
      ...prev,
      incomes: {
        ...prev.incomes,
        [field]: amount,
      },
    }));
  }, []);

  const resetToDefaults = useCallback(() => {
    setState(INITIAL_FINANCIAL_STATE);
  }, []);

  const exportJson = useCallback(() => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(state, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `mi_finanza_backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  }, [state]);

  const setActiveCard = useCallback((id: string) => {
    setState((prev) => ({ ...prev, activeCardId: id }));
  }, []);

  const addCard = useCallback((card: Omit<CreditCardAccount, 'id'>) => {
    const newCard: CreditCardAccount = {
      ...card,
      id: `card-${Date.now()}`,
    };
    setState((prev) => {
      const existing = getConsolidatedCards(prev);
      return {
        ...prev,
        cards: [...existing, newCard],
        activeCardId: newCard.id,
      };
    });
  }, []);

  const updateCard = useCallback((id: string, patch: Partial<CreditCardAccount>) => {
    setState((prev) => {
      const existing = getConsolidatedCards(prev);
      return {
        ...prev,
        cards: existing.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      };
    });
  }, []);

  const deleteCard = useCallback((id: string) => {
    setState((prev) => {
      const existing = getConsolidatedCards(prev);
      if (existing.length <= 1) return prev;
      const filtered = existing.filter((c) => c.id !== id);
      return {
        ...prev,
        cards: filtered,
        activeCardId: prev.activeCardId === id ? filtered[0]?.id : prev.activeCardId,
      };
    });
  }, []);

  const addCardPurchase = useCallback((cardId: string, purchase: Omit<CreditPurchase, 'id'>) => {
    const newPurchase: CreditPurchase = {
      ...purchase,
      id: `cp-${Date.now()}`,
    };
    setState((prev) => {
      const existing = getConsolidatedCards(prev);
      return {
        ...prev,
        cards: existing.map((c) =>
          c.id === cardId
            ? {
                ...c,
                purchases: [newPurchase, ...c.purchases],
                totalDebt: c.totalDebt + newPurchase.remainingBalance,
              }
            : c
        ),
      };
    });
  }, []);

  const updateDebts = useCallback((patch: Partial<DebtData>) => {
    setState((prev) => ({
      ...prev,
      debts: { ...prev.debts, ...patch },
    }));
  }, []);

  const addCustomDebt = useCallback((debt: Omit<CustomDebtItem, 'id'>) => {
    const newDebt: CustomDebtItem = {
      ...debt,
      id: `debt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setState((prev) => ({
      ...prev,
      customDebts: [...getConsolidatedDebts(prev), newDebt],
    }));
  }, []);

  const updateCustomDebt = useCallback((id: string, patch: Partial<CustomDebtItem>) => {
    setState((prev) => ({
      ...prev,
      customDebts: getConsolidatedDebts(prev).map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  }, []);

  const deleteCustomDebt = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customDebts: getConsolidatedDebts(prev).filter((d) => d.id !== id),
    }));
  }, []);

  const applySavingsToDebt = useCallback(
    (debtId: string, amount: number, source: DebtPaymentSource = 'SAVINGS') => {
      const cleanAmount = Math.max(0, Math.round(amount));
      if (cleanAmount <= 0) {
        showToast('Ingresa un monto mayor a $0 para abonar', 'error');
        return;
      }

      const bogotaDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Bogota',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());

      setState((prev) => {
        const consolidated = getConsolidatedDebts(prev);
        const targetDebt = consolidated.find((d) => d.id === debtId);
        if (!targetDebt) return prev;

        const appliedAmount = Math.min(cleanAmount, Math.max(0, targetDebt.remainingBalance));
        const finalAmount = appliedAmount > 0 ? appliedAmount : cleanAmount;

        let nextSavingsDic = prev.incomes.savingsDic || 0;
        let nextPocketExpenses = prev.pocketExpenses;
        let linkedPocketId: string | undefined;

        if (source === 'SAVINGS') {
          const fromDic = Math.min(nextSavingsDic, finalAmount);
          nextSavingsDic = Math.max(0, nextSavingsDic - fromDic);
        } else if (source === 'POCKET') {
          linkedPocketId = `pkt-abono-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
          nextPocketExpenses = [
            {
              id: linkedPocketId,
              description: `Abono a ${targetDebt.name}`,
              amount: finalAmount,
              date: bogotaDate,
              source: 'MANUAL',
            },
            ...prev.pocketExpenses,
          ];
        }

        const updatedDebts = consolidated.map((d) => {
          if (d.id !== debtId) return d;
          return {
            ...d,
            remainingBalance: Math.max(0, d.remainingBalance - finalAmount),
            extraPaymentThisMonth:
              source === 'SURPLUS' ? (d.extraPaymentThisMonth || 0) + finalAmount : d.extraPaymentThisMonth,
          };
        });

        const newPayment: DebtPaymentRecord = {
          id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          debtId,
          debtName: targetDebt.name,
          amount: finalAmount,
          source,
          date: bogotaDate,
          pocketExpenseId: linkedPocketId,
        };

        return {
          ...prev,
          incomes: {
            ...prev.incomes,
            savingsDic: nextSavingsDic,
          },
          pocketExpenses: nextPocketExpenses,
          customDebts: updatedDebts,
          debtPayments: [newPayment, ...(prev.debtPayments || [])],
        };
      });

      const sourceLabel =
        source === 'SURPLUS'
          ? 'Excedente libre'
          : source === 'POCKET'
          ? 'Bolsillo mensual'
          : 'Ahorro trasladado';
      showToast(`Abono registrado desde ${sourceLabel}`, 'success');
    },
    [showToast]
  );

  const deleteDebtPayment = useCallback(
    (paymentId: string) => {
      setState((prev) => {
        const record = (prev.debtPayments || []).find((p) => p.id === paymentId);
        if (!record) return prev;

        const updatedDebts = getConsolidatedDebts(prev).map((d) => {
          if (d.id !== record.debtId) return d;
          return {
            ...d,
            remainingBalance: d.remainingBalance + record.amount,
            extraPaymentThisMonth:
              record.source === 'SURPLUS'
                ? Math.max(0, (d.extraPaymentThisMonth || 0) - record.amount)
                : d.extraPaymentThisMonth,
          };
        });

        const nextSavingsDic =
          record.source === 'SAVINGS'
            ? (prev.incomes.savingsDic || 0) + record.amount
            : prev.incomes.savingsDic || 0;

        const nextPocketExpenses =
          record.source === 'POCKET' && record.pocketExpenseId
            ? prev.pocketExpenses.filter((p) => p.id !== record.pocketExpenseId)
            : prev.pocketExpenses;

        return {
          ...prev,
          incomes: {
            ...prev.incomes,
            savingsDic: nextSavingsDic,
          },
          pocketExpenses: nextPocketExpenses,
          customDebts: updatedDebts,
          debtPayments: (prev.debtPayments || []).filter((p) => p.id !== paymentId),
        };
      });
      showToast('Abono revertido y saldo restaurado', 'info');
    },
    [showToast]
  );

  const toggleProvisionCreditFixedInFuture = useCallback(() => {
    setState((prev) => ({
      ...prev,
      provisionCreditFixedInFuture: prev.provisionCreditFixedInFuture === false ? true : false,
    }));
  }, []);

  const rolloverNewMonth = useCallback(() => {
    setState((prev) => {
      const unusedSurplus = calculateUnusedFixedSurplus(prev.fixedExpenses);
      return {
        ...prev,
        activeMonthKey: getCurrentMonthKey(),
        currentMonthLabel: getMonthLabelFromDate(0),
        incomes: unusedSurplus > 0
          ? {
              ...prev.incomes,
              savingsDic: (prev.incomes.savingsDic || 0) + unusedSurplus,
            }
          : prev.incomes,
        fixedExpenses: prev.fixedExpenses.map((f) => ({ ...f, isPaid: false, spentAmount: 0 })),
        pocketExpenses: [],
      };
    });
  }, []);

  const startFromScratch = useCallback(() => {
    setState((prev) => ({
      ...INITIAL_FINANCIAL_STATE,
      theme: prev.theme,
      isDemoSeed: false,
      isBlankStart: true,
      activeMonthKey: getCurrentMonthKey(),
      currentMonthLabel: getMonthLabelFromDate(0),
      appTitle: prev.appTitle === 'MI FINANZA' ? 'MI FINANZA' : prev.appTitle,
      targetMonthlyBuffer: 0,
      specialExpenseNovMode: 1,
      incomes: {
        salary: 0,
        savingsNov: 0,
        primaDic: 0,
        extras: 0,
        savingsDic: 0,
        applePayIngresos: 0,
      },
      fixedExpenses: [],
      pocketExpenses: [],
      customSpecialExpenses: [],
      loadedStatements: [],
      customDebts: [],
      debts: {
        motoMonthly: 0,
        uniMonthly: 0,
        uniCurrentInstallment: 0,
        uniTotalInstallments: 0,
        cellCurrentBalance: 0,
        cellRateMv: 0,
        cellMandatoryMonthly: 0,
        cellExtraPaymentNov: 0,
      },
      nuStatements: [],
      nuCreditPurchases: [],
      cards: [],
      activeCardId: undefined,
    }));
  }, []);

  const importJson = useCallback((jsonString: string): boolean => {
    const validation = validateFinancialJson(jsonString);
    if (!validation.isValid || !validation.parsed) {
      return false;
    }
    setState((prev) => normalizeState(validation.parsed!, prev.theme, true));
    return true;
  }, []);

  const bogotaToday = () =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

  const completeAccountsOnboarding = useCallback(
    (accounts: LiquidAccount[]) => {
      setState((prev) => applyInitialBankAccounts(prev, accounts));
      showToast('Cuentas bancarias configuradas', 'success');
    },
    [showToast]
  );

  const transferBetweenCajitas = useCallback(
    (fromId: string, toId: string, amount: number, description: string) => {
      setState((prev) =>
        transferBetweenCajitasV4(prev, {
          fromId,
          toId,
          amount,
          description,
          date: bogotaToday(),
        })
      );
      showToast('Movimiento entre Cajitas aplicado', 'success');
    },
    [showToast]
  );

  const createCajita = useCallback(
    (cajita: Omit<Cajita, 'id'>) => {
      const created: Cajita = {
        ...cajita,
        id: `caj-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      };
      setState((prev) => ({
        ...prev,
        cajitas: [...(prev.cajitas || []), created],
      }));
      showToast(`Cajita "${cajita.name}" creada`, 'success');
    },
    [showToast]
  );

  const deleteCajita = useCallback(
    (cajitaId: string) => {
      setState((prev) => deleteCajitaV4(prev, cajitaId));
      showToast('Cajita eliminada y saldo devuelto a Sin asignar', 'info');
    },
    [showToast]
  );

  const toggleCajitaPaid = useCallback(
    (cajitaId: string) => {
      let nextPaidFlag = false;
      setState((prev) => {
        const target = (prev.cajitas || []).find((c) => c.id === cajitaId);
        if (!target) return prev;
        nextPaidFlag = !target.isPaid;
        return {
          ...prev,
          cajitas: (prev.cajitas || []).map((c) =>
            c.id === cajitaId ? { ...c, isPaid: nextPaidFlag } : c
          ),
          fixedExpenses: target.linkedFixedId
            ? (prev.fixedExpenses || []).map((f) =>
                f.id === target.linkedFixedId ? { ...f, isPaid: nextPaidFlag } : f
              )
            : prev.fixedExpenses,
        };
      });
      showToast(nextPaidFlag ? 'Marcada como separada este mes' : 'Marcada como pendiente', 'info');
    },
    [showToast]
  );

  const revertTransactionV4 = useCallback(
    (txId: string) => {
      setState((prev) => revertLedgerTransactionV4(prev, txId));
      showToast('Movimiento revertido y saldos restaurados', 'info');
    },
    [showToast]
  );

  const recordExpenseV4 = useCallback(
    (input: { amount: number; description: string; cajitaId: string; cardId?: string; accountId?: string }) => {
      const today = bogotaToday();
      setState((prev) =>
        input.cardId
          ? recordExpenseCredit1xV4(prev, {
              amount: input.amount,
              description: input.description,
              date: today,
              cardId: input.cardId,
              cajitaId: input.cajitaId,
              source: 'MANUAL',
            })
          : recordExpenseCashV4(prev, {
              amount: input.amount,
              description: input.description,
              date: today,
              accountId: input.accountId,
              cajitaId: input.cajitaId,
              source: 'MANUAL',
            })
      );
      showToast(
        input.cardId ? 'Compra a 1 cuota registrada y apartada en Reserva' : 'Gasto descontado de Cajita y Cuenta',
        'success'
      );
    },
    [showToast]
  );

  const recordIncomeV4Action = useCallback(
    (input: { amount: number; description: string; accountId?: string; status: 'RECEIVED' | 'PENDING' }) => {
      const today = bogotaToday();
      setState((prev) =>
        recordIncomeV4(prev, {
          amount: input.amount,
          description: input.description,
          date: today,
          accountId: input.accountId,
          status: input.status,
          source: 'MANUAL',
        })
      );
      showToast(input.status === 'RECEIVED' ? 'Ingreso sumado a tu cuenta y Sin asignar' : 'Cuenta por cobrar guardada', 'success');
    },
    [showToast]
  );

  const applyMonthFundingPlan = useCallback(
    (allocations: { cajitaId: string; amount: number }[]) => {
      setState((prev) => {
        let next = prev;
        const today = bogotaToday();
        for (const item of allocations) {
          if (item.amount > 0) {
            next = transferBetweenCajitasV4(next, {
              fromId: 'UNASSIGNED',
              toId: item.cajitaId,
              amount: item.amount,
              description: 'Fondeo mensual automático',
              date: today,
              countAsFunding: true,
            });
          }
        }
        return next;
      });
      showToast('Mes fondeado en tus Cajitas', 'success');
    },
    [showToast]
  );

  const coverUncoveredTx = useCallback(
    (txId: string, fromBucketId: string) => {
      setState((prev) => coverUncoveredCreditTxV4(prev, txId, fromBucketId));
      showToast('Faltante cubierto hacia Reserva Tarjeta', 'success');
    },
    [showToast]
  );

  const deferUncoveredTx = useCallback(
    (txId: string) => {
      setState((prev) => deferUncoveredCreditTxV4(prev, txId));
      showToast('Dejado para el próximo corte', 'info');
    },
    [showToast]
  );

  const resolveAlreadyPaidAlert = useCallback(
    (txId: string, resolution: 'IGNORE' | 'CHARGE_POCKET' | 'ADVANCE_NEXT_MONTH') => {
      setState((prev) => resolveAlreadyPaidAlertV4(prev, txId, resolution));
      const msg =
        resolution === 'IGNORE'
          ? 'Cobro marcado como ignorado'
          : resolution === 'CHARGE_POCKET'
          ? 'Cobro cargado a tu Bolsillo Libre'
          : 'Registrado como adelanto del próximo mes';
      showToast(msg, 'info');
    },
    [showToast]
  );

  const convertCredit1xToInstallments = useCallback(
    (txId: string, installments: number, rateMv: number) => {
      setState((prev) => convertCredit1xToInstallmentsV4(prev, txId, installments, rateMv));
      showToast(`Compra convertida a ${installments} cuotas`, 'success');
    },
    [showToast]
  );

  const payCreditCardFromReserve = useCallback(
    (cardId: string, accountId: string | undefined, amount: number) => {
      setState((prev) =>
        payCreditCardFromReserveV4(prev, {
          cardId,
          accountId,
          amount,
          date: bogotaToday(),
        })
      );
      showToast('Pago de tarjeta registrado desde su Reserva', 'success');
    },
    [showToast]
  );

  const closeMonth = useCallback(
    (options: CloseMonthOptions) => {
      setState((prev) => closeMonthV4(prev, options).state);
      showToast('Mes cerrado, snapshot guardado y cuotas actualizadas', 'success');
    },
    [showToast]
  );

  const addPersonalAsset = useCallback(
    (asset: Omit<PersonalAsset, 'id'>) => {
      const created: PersonalAsset = {
        ...asset,
        id: `ast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      };
      setState((prev) => ({
        ...prev,
        assets: [...(prev.assets || []), created],
      }));
      showToast(`Bien "${asset.name}" guardado`, 'success');
    },
    [showToast]
  );

  const deletePersonalAsset = useCallback(
    (assetId: string) => {
      setState((prev) => ({
        ...prev,
        assets: (prev.assets || []).filter((a) => a.id !== assetId),
      }));
      showToast('Bien eliminado del patrimonio', 'info');
    },
    [showToast]
  );

  const updateIgnoredKeywords = useCallback(
    (keywords: string[]) => {
      setState((prev) => ({
        ...prev,
        ignoredKeywords: keywords.map((k) => k.trim().toLowerCase()).filter(Boolean),
      }));
      showToast('Palabras ignoradas actualizadas', 'success');
    },
    [showToast]
  );

  return (
    <FinanceContext.Provider
      value={{
        state,
        isLoaded,
        toast,
        showToast,
        dismissToast,
        syncToken,
        syncStatus,
        lastSyncedAt,
        setSyncToken,
        pullFromCloud,
        pushToCloud,
        toggleFixedExpenseActive,
        toggleFixedExpensePaid,
        setFixedExpenseMethod,
        updateFixedExpenseAmount,
        addFixedExpense,
        deleteFixedExpense,
        setSpecialExpenseNovMode,
        addCustomSpecialExpense,
        deleteCustomSpecialExpense,
        addPocketExpense,
        togglePocketReimbursable,
        deletePocketExpense,
        addIncomeEntry,
        toggleIncomeEntryStatus,
        deleteIncomeEntry,
        addMerchantRule,
        deleteMerchantRule,
        uncheckAllFixedExpenses,
        addLoadedStatement,
        deleteLoadedStatement,
        setActiveCard,
        addCard,
        updateCard,
        deleteCard,
        addCardPurchase,
        updateDebts,
        addCustomDebt,
        updateCustomDebt,
        deleteCustomDebt,
        applySavingsToDebt,
        deleteDebtPayment,
        completeAccountsOnboarding,
        transferBetweenCajitas,
        createCajita,
        deleteCajita,
        toggleCajitaPaid,
        revertTransactionV4,
        recordExpenseV4,
        recordIncomeV4Action,
        applyMonthFundingPlan,
        coverUncoveredTx,
        deferUncoveredTx,
        resolveAlreadyPaidAlert,
        convertCredit1xToInstallments,
        payCreditCardFromReserve,
        closeMonth,
        addPersonalAsset,
        deletePersonalAsset,
        updateIgnoredKeywords,
        toggleProvisionCreditFixedInFuture,
        rolloverNewMonth,
        startFromScratch,
        toggleTheme,
        updateAppTitle,
        updateTargetBuffer,
        updateNextMonthSavings,
        updateIncome,
        resetToDefaults,
        exportJson,
        importJson,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context) {
    throw new Error('useFinance debe usarse dentro de un FinanceProvider');
  }
  return context;
}
