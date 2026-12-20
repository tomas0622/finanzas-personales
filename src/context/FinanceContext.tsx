'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  FinancialState,
  PaymentMethod,
  PocketExpense,
  ExpenseCategory,
  SpecialExpenseDynamic,
  LoadedStatement,
} from '@/types/finance';
import { INITIAL_FINANCIAL_STATE } from '@/data/seedData';
import { validateFinancialJson } from '@/domain/jsonValidator';

interface FinanceContextType {
  state: FinancialState;
  isLoaded: boolean;
  toggleFixedExpenseActive: (id: string) => void;
  toggleFixedExpensePaid: (id: string) => void;
  setFixedExpenseMethod: (id: string, method: PaymentMethod) => void;
  updateFixedExpenseAmount: (id: string, amount: number) => void;
  addFixedExpense: (name: string, amount: number, method: PaymentMethod, category?: ExpenseCategory) => void;
  deleteFixedExpense: (id: string) => void;
  setSpecialExpenseNovMode: (mode: 1 | 3) => void;
  addCustomSpecialExpense: (expense: Omit<SpecialExpenseDynamic, 'id' | 'createdAt'>) => void;
  deleteCustomSpecialExpense: (id: string) => void;
  addPocketExpense: (description: string, amount: number, source?: 'MANUAL' | 'APPLE_PAY' | 'EXTRACTO') => void;
  deletePocketExpense: (id: string) => void;
  addLoadedStatement: (statement: LoadedStatement) => void;
  deleteLoadedStatement: (id: string) => void;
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

const STORAGE_KEY = 'tomas_g_finanzas_state_v2';
const THEME_STORAGE_KEY = 'tg_theme';

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<FinancialState>(INITIAL_FINANCIAL_STATE);
  const [isLoaded, setIsLoaded] = useState(false);

  // Carga inicial desde LocalStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) as 'dark' | 'light' | null;

      if (saved) {
        const parsed = JSON.parse(saved);
        setState({
          ...INITIAL_FINANCIAL_STATE,
          ...parsed,
          theme: savedTheme || parsed.theme || 'dark',
          customSpecialExpenses: parsed.customSpecialExpenses || [],
          loadedStatements: parsed.loadedStatements || [],
        });
      } else if (savedTheme) {
        setState((prev) => ({ ...prev, theme: savedTheme }));
      }
    } catch (e) {
      console.error('Error cargando LocalStorage:', e);
    } finally {
      setIsLoaded(true);
    }
  }, []);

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

  // Guardado reactivo en LocalStorage
  useEffect(() => {
    if (isLoaded) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        console.error('Error guardando en LocalStorage:', e);
      }
    }
  }, [state, isLoaded]);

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
    (description: string, amount: number, source: 'MANUAL' | 'APPLE_PAY' | 'EXTRACTO' = 'MANUAL') => {
      const newPocket: PocketExpense = {
        id: `pkt-${Date.now()}`,
        description,
        amount,
        date: new Date().toISOString(),
        source,
      };
      setState((prev) => ({
        ...prev,
        pocketExpenses: [newPocket, ...prev.pocketExpenses],
      }));
    },
    []
  );

  const deletePocketExpense = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      pocketExpenses: prev.pocketExpenses.filter((p) => p.id !== id),
    }));
  }, []);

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

  const importJson = useCallback((jsonString: string): boolean => {
    const validation = validateFinancialJson(jsonString);
    if (!validation.isValid || !validation.parsed) {
      return false;
    }
    const parsed = validation.parsed;
    setState({
      ...INITIAL_FINANCIAL_STATE,
      ...parsed,
      customSpecialExpenses: parsed.customSpecialExpenses || [],
      loadedStatements: parsed.loadedStatements || [],
    });
    return true;
  }, []);

  return (
    <FinanceContext.Provider
      value={{
        state,
        isLoaded,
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
        deletePocketExpense,
        addLoadedStatement,
        deleteLoadedStatement,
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
