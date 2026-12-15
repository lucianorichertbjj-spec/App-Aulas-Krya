import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Users, DollarSign, CheckCircle2, Clock, Search,
  LogOut, UserPlus, Camera, KeyRound, Copy, Check,
  QrCode, ChevronRight, AlertCircle, Folder, ArrowLeft, Settings, Trash2, X, Mail, Calendar, Download, FileText, History, ShieldCheck, RefreshCw, Package, Plus, Eye
} from 'lucide-react';

// =========================================================================
// CONEXÃO DIRETA COM O SUPABASE
// =========================================================================
const envUrl =
  (typeof import.meta !== 'undefined' && import.meta.env && (import.meta.env.VITE_SUPABASE_URL || import.meta.env.MY_SUPABASE_URL)) ||
  (typeof process !== 'undefined' && process.env && (process.env.VITE_SUPABASE_URL || process.env.MY_SUPABASE_URL)) ||
  '';

const envKey =
  (typeof import.meta !== 'undefined' && import.meta.env && (import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)) ||
  (typeof process !== 'undefined' && process.env && (process.env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY)) ||
  '';

const SUPABASE_URL = envUrl || 'https://rihcrmjdryqjyuqxdapk.supabase.co';
const SUPABASE_ANON_KEY = envKey || 'sb_publishable_ZD9Lf2vJhoTUKXs1jl971A_viY2Ql9A';

const supabase = (() => {
  try {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
    return createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  } catch {
    return null;
  }
})();

const SCHEDULES_CLOUD_ID = '__krya_schedules__';
const CONFIG_CLOUD_ID = '__krya_config__';
const AUDIT_LOGS_CLOUD_ID = '__krya_audit_logs__';
const FINANCES_STOCK_CLOUD_ID = '__krya_finances_stock__';
const PREREGS_TABLE = 'Krya_preregs';
const MEDICAL_REPORT_GRACE_DAYS = 30;

const DEFAULT_ADMIN_PERMISSIONS = {
  deleteStudents: false,
  graduateStudents: false,
  deletePreRegs: true,
  editFees: true,
  manageFinance: true,
  editStudents: true,
  manageSchedules: false,
  confirmCheckins: true
};

const ADMIN_PERMISSION_OPTIONS = [
  { key: 'deleteStudents', label: 'Permitir excluir alunos' },
  { key: 'graduateStudents', label: 'Permitir graduar alunos (faixa/graus)' },
  { key: 'deletePreRegs', label: 'Permitir excluir pré-cadastros' },
  { key: 'editFees', label: 'Permitir alterar valor de mensalidades' },
  { key: 'manageFinance', label: 'Permitir dar baixa / aprovar pagamentos' },
  { key: 'editStudents', label: 'Permitir editar fichas de alunos' },
  { key: 'manageSchedules', label: 'Permitir gerenciar grade de horários' },
  { key: 'confirmCheckins', label: 'Permitir confirmar presenças' },
];

const INITIAL_STOCK_ITEMS = [
  { id: 'item_refri', name: 'Refrigerante (Lata)', stockQty: 24, soldQty: 0, costPrice: 3, sellPrice: 6 },
  { id: 'item_gatorade', name: 'Gatorade', stockQty: 20, soldQty: 0, costPrice: 5, sellPrice: 9 },
  { id: 'item_agua', name: 'Água', stockQty: 30, soldQty: 0, costPrice: 2, sellPrice: 4 },
  { id: 'item_quimono', name: 'Quimono Krya BJJ', stockQty: 10, soldQty: 0, costPrice: 220, sellPrice: 360 },
  { id: 'item_faixa', name: 'Faixa Krya BJJ', stockQty: 15, soldQty: 0, costPrice: 35, sellPrice: 70 },
];

const INITIAL_MASTER_FINANCE = {
  waterBill: 0,
  electricityBill: 0,
  otherExpenses: 0,
  stockItems: INITIAL_STOCK_ITEMS
};

function normalizeMasterFinance(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      ...INITIAL_MASTER_FINANCE,
      stockItems: INITIAL_STOCK_ITEMS.map(x => ({ ...x }))
    };
  }
  const items = Array.isArray(raw.stockItems) && raw.stockItems.length > 0
    ? raw.stockItems.map((it, idx) => ({
        id: it.id || `item_${idx}`,
        name: String(it.name || 'Item'),
        stockQty: Math.max(0, Number(it.stockQty) || 0),
        soldQty: Math.max(0, Number(it.soldQty) || 0),
        costPrice: Math.max(0, Number(it.costPrice) || 0),
        sellPrice: Math.max(0, Number(it.sellPrice) || 0)
      }))
    : INITIAL_STOCK_ITEMS.map(x => ({ ...x }));

  return {
    waterBill: Math.max(0, Number(raw.waterBill) || 0),
    electricityBill: Math.max(0, Number(raw.electricityBill) || 0),
    otherExpenses: Math.max(0, Number(raw.otherExpenses) || 0),
    stockItems: items
  };
}

function getNormalizedAdminPermissions(member) {
  return {
    ...DEFAULT_ADMIN_PERMISSIONS,
    ...(member?.adminPermissions && typeof member.adminPermissions === 'object' ? member.adminPermissions : {}),
    editStudents: true
  };
}

function safeReadStorage(key, fallback) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function safeWriteStorage(key, value) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {}
}

function normalizeSearchText(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function generateUniqueId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function getStaffRoleLabel(memberRole) {
  if (memberRole === 'reception_admin') return 'Admin Recepção';
  if (memberRole === 'admin') return 'Admin';
  return 'Prof';
}

function isValidCpfInput(cpf = '') {
  const digits = String(cpf).replace(/\D/g, '');
  return digits.length === 11 && !/^(\d)\1{10}$/.test(digits);
}

function isValidRgInput(rg = '') {
  const clean = String(rg).replace(/[^a-zA-Z0-9]/g, '');
  return clean.length >= 5;
}

function isValidPasswordInput(pass = '') {
  return String(pass).trim().length >= 4;
}

function calculateExactAgeFromBirthDate(birthDateStr) {
  if (!birthDateStr || !String(birthDateStr).includes('-')) return null;
  const parts = String(birthDateStr).split('-').map(Number);
  if (parts.length < 3 || parts.some(Number.isNaN)) return null;
  const [year, month, day] = parts;
  const birth = new Date(year, month - 1, day);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

function getTodayDatePtBr(date = new Date()) {
  return date.toLocaleDateString('pt-BR');
}

function isLastDayOfMonth(date = new Date()) {
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return date.getDate() === lastDay;
}

function getProfessorMonthlyStats(prof, ratePerClass = 36, now = new Date()) {
  const currentComp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevComp = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  const history = Array.isArray(prof?.taughtHistory) ? prof.taughtHistory : [];
  const currentClasses = history.filter(item => item.competence === currentComp).length;
  const previousClasses = history.filter(item => item.competence === prevComp).length;
  const unitRate = Math.max(0, Number(prof?.ratePerClass ?? ratePerClass ?? 36) || 0);

  return {
    currentComp,
    prevComp,
    currentClasses,
    previousClasses,
    unitRate,
    currentEarned: currentClasses * unitRate,
    previousEarned: previousClasses * unitRate,
    isMonthEnd: isLastDayOfMonth(now),
    history
  };
}

function parseAcceptedDateMs(student) {
  if (student?.termsAcceptedIso) {
    const isoMs = new Date(student.termsAcceptedIso).getTime();
    if (!Number.isNaN(isoMs)) return isoMs;
  }
  if (student?.termsAcceptedAt) {
    const ptMatch = String(student.termsAcceptedAt).match(
      /^(\d{2})\/(\d{2})\/(\d{4})(?:,\s*(\d{2}):(\d{2})(?::(\d{2}))?)?/
    );
    if (ptMatch) {
      const day = Number(ptMatch[1]);
      const month = Number(ptMatch[2]) - 1;
      const year = Number(ptMatch[3]);
      const hour = Number(ptMatch[4] || 0);
      const min = Number(ptMatch[5] || 0);
      const sec = Number(ptMatch[6] || 0);
      const dt = new Date(year, month, day, hour, min, sec).getTime();
      if (!Number.isNaN(dt)) return dt;
    }
    const nativeMs = new Date(student.termsAcceptedAt).getTime();
    if (!Number.isNaN(nativeMs)) return nativeMs;
  }
  return Date.now();
}

function getMedicalReportDeadlineMs(student) {
  if (!student?.hasSpecialCondition) return null;
  if (student.medicalReportDeadlineMs) return Number(student.medicalReportDeadlineMs);
  if (student.medicalReportDeadlineAt) {
    const parsed = new Date(student.medicalReportDeadlineAt).getTime();
    if (!Number.isNaN(parsed)) return parsed;
  }
  const baseMs = parseAcceptedDateMs(student);
  return baseMs + MEDICAL_REPORT_GRACE_DAYS * 24 * 60 * 60 * 1000;
}

function getMedicalReportState(student, nowMs = Date.now()) {
  if (!student?.hasSpecialCondition) {
    return {
      requiresReport: false,
      hasReport: true,
      isExpired: false,
      daysRemaining: null,
      deadlineStr: ''
    };
  }

  const hasReport = Boolean(student.medicalReportPhoto);
  const deadlineMs = getMedicalReportDeadlineMs(student);
  const deadlineStr = deadlineMs ? new Date(deadlineMs).toLocaleDateString('pt-BR') : '';
  const diffDays = deadlineMs
    ? Math.ceil((deadlineMs - nowMs) / (1000 * 60 * 60 * 24))
    : MEDICAL_REPORT_GRACE_DAYS;

  const isExpired = !hasReport && deadlineMs !== null && nowMs > deadlineMs;

  return {
    requiresReport: true,
    hasReport,
    isExpired,
    daysRemaining: Math.max(0, diffDays),
    deadlineStr
  };
}

function buildMergedStudent(existing, st) {
  const preservedDeadlineMs = st.hasSpecialCondition
    ? (st.medicalReportDeadlineMs || existing?.medicalReportDeadlineMs || (parseAcceptedDateMs(st) + MEDICAL_REPORT_GRACE_DAYS * 24 * 60 * 60 * 1000))
    : null;

  if (existing) {
    return {
      ...existing,
      ...st,
      isPromotedAdmin: st.isPromotedAdmin !== undefined ? Boolean(st.isPromotedAdmin) : Boolean(existing.isPromotedAdmin),
      adminPermissions: st.adminPermissions !== undefined
        ? getNormalizedAdminPermissions(st)
        : getNormalizedAdminPermissions(existing),
      photo: st.photo !== undefined ? st.photo : (existing.photo || ''),
      medicalReportPhoto: st.medicalReportPhoto !== undefined ? st.medicalReportPhoto : (existing.medicalReportPhoto || ''),
      medicalReportDeadlineMs: preservedDeadlineMs,
      pendingCheckin: st.pendingCheckin !== undefined ? st.pendingCheckin : existing.pendingCheckin,
      attendanceHistory:
        Array.isArray(st.attendanceHistory) && st.attendanceHistory.length >= (existing.attendanceHistory?.length || 0)
          ? st.attendanceHistory
          : (existing.attendanceHistory || [])
    };
  }

  return {
    ...st,
    isPromotedAdmin: Boolean(st.isPromotedAdmin),
    adminPermissions: getNormalizedAdminPermissions(st),
    medicalReportDeadlineMs: preservedDeadlineMs
  };
}

function calculateProportionalFee(monthlyFee, dueDay, fromDate = new Date()) {
  const baseFee = Number(monthlyFee || 0);
  if (baseFee <= 0) {
    return { amount: 0, days: 0, isProportional: false, nextDueDateStr: '' };
  }

  const targetDue = Math.min(28, Math.max(1, Number(dueDay || 5)));
  const start = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());

  let targetYear = start.getFullYear();
  let targetMonth = start.getMonth();
  const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  let nextDue = new Date(targetYear, targetMonth, Math.min(targetDue, daysInTargetMonth));

  if (nextDue <= start) {
    targetMonth += 1;
    if (targetMonth > 11) {
      targetMonth = 0;
      targetYear += 1;
    }
    const nextMonthDays = new Date(targetYear, targetMonth + 1, 0).getDate();
    nextDue = new Date(targetYear, targetMonth, Math.min(targetDue, nextMonthDays));
  }

  const diffDays = Math.max(1, Math.round((nextDue.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  const amount = Math.max(1, Math.round((baseFee * diffDays) / 30));

  return {
    amount,
    days: diffDays,
    isProportional: true,
    nextDueDateStr: nextDue.toLocaleDateString('pt-BR')
  };
}

function parseIsoDateLocal(dateStr) {
  if (!dateStr || !String(dateStr).includes('-')) return null;
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length < 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function calculateCreditFromPayment(monthlyFee, dueDay, paidDateStr, paidAmountOverride = null) {
  const baseFee = Number(monthlyFee || 0);
  const paidDate = parseIsoDateLocal(paidDateStr);
  if (!paidDate || baseFee <= 0) {
    return {
      valid: false,
      days: 0,
      proportionalAmount: 0,
      creditAmount: 0,
      nextDueDateStr: '',
      paidAmount: Number(paidAmountOverride ?? baseFee) || 0
    };
  }

  const paidAmount = paidAmountOverride !== null && paidAmountOverride !== undefined && paidAmountOverride !== ''
    ? Math.max(0, Number(paidAmountOverride) || 0)
    : baseFee;

  const prop = calculateProportionalFee(baseFee, dueDay, paidDate);
  const creditAmount = Math.max(0, paidAmount - prop.amount);

  return {
    valid: true,
    days: prop.days,
    proportionalAmount: prop.amount,
    creditAmount,
    nextDueDateStr: prop.nextDueDateStr,
    paidAmount
  };
}

function isPreRegUsed(val) {
  return val === true || val === 'true' || val === 1 || val === '1';
}

function getDaysUntilBirthday(birthDateStr) {
  if (!birthDateStr || !birthDateStr.includes('-')) return null;
  const parts = birthDateStr.split('-');
  if (parts.length < 3) return null;
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (Number.isNaN(month) || Number.isNaN(day)) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let nextBday = new Date(now.getFullYear(), month, day);
  if (nextBday < today) {
    nextBday = new Date(now.getFullYear() + 1, month, day);
  }
  const diffMs = nextBday.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

function isBirthdayToday(birthDateStr) {
  return getDaysUntilBirthday(birthDateStr) === 0;
}

function getTurningAge(birthDateStr, fallbackAge = 0) {
  if (!birthDateStr || !birthDateStr.includes('-')) return fallbackAge;
  const birthYear = Number(birthDateStr.split('-')[0]);
  if (Number.isNaN(birthYear)) return fallbackAge;
  return Math.max(1, new Date().getFullYear() - birthYear);
}

function formatBirthDayMonth(birthDateStr) {
  if (!birthDateStr || !birthDateStr.includes('-')) return '';
  const [, m, d] = birthDateStr.split('-');
  return `${d}/${m}`;
}

function buildBirthdayWhatsAppLink(student) {
  const firstName = (student.name || 'Atleta').split(' ')[0];
  const isMinor = student.age < 18 && student.guardianName;
  const greeting = isMinor
    ? `Olá ${student.guardianName}! Hoje é um dia muito especial: aniversário do(a) ${firstName}! 🎉🥋`
    : `Parabéns, ${firstName}! 🎉🥋`;
  const msg = `${greeting}\n\nA família Krya BJJ deseja muita saúde, disciplina, alegrias e grandes conquistas dentro e fora do tatame! Feliz aniversário! Oss! 🖤💛`;
  const digits = (student.phone || '').replace(/\D/g, '');
  const prefix = digits ? `https://wa.me/55${digits}?text=` : 'https://wa.me/?text=';
  return `${prefix}${encodeURIComponent(msg)}`;
}

const INITIAL_SCHEDULES = [
  { id: 'h_1830_baby', time: '18:30', title: 'Baby Kids (4-6)', tatame: 'Tatame 2', days: 'Seg / Qua / Sex' },
  { id: 'h_1830_kids', time: '18:30', title: 'Kids / Juvenil (7-15)', tatame: 'Tatame 1', days: 'Seg a Sex' },
  { id: 'h_1930_inic', time: '19:30', title: 'Adultos Iniciantes', tatame: 'Tatame 2', days: 'Seg a Sex' },
  { id: 'h_1930_adul', time: '19:30', title: 'Adultos (16+)', tatame: 'Tatame 1', days: 'Seg a Sex' },
  { id: 'h_2030_spar', time: '20:30', title: 'Adultos / Sparring', tatame: 'Tatame 1', days: 'Seg a Sex' },
];

function generateStaffCredentials(name, memberRole = 'prof') {
  const fallback = memberRole === 'reception_admin' ? 'RECEPCAO' : memberRole === 'admin' ? 'ADMIN' : 'PROF';
  const cleanFirst = (name || fallback)
    .replace(/^(prof\.?|admin\.?|adm\.?|recep[cç][aã]o\.?)\s*/i, '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .split(' ')[0]
    .toUpperCase()
    .replace(/[^A-Z]/g, '') || fallback;

  const login = `${cleanFirst}${String(Math.floor(10 + Math.random() * 89))}`;
  const password = String(Math.floor(100000 + Math.random() * 900000));
  return { login, password };
}

function generateUniqueStudentCode(fullName, age, existingStudents = [], preferredCode = '') {
  const existingSet = new Set(
    (existingStudents || []).map(s => (s?.code || '').trim().toUpperCase()).filter(Boolean)
  );

  if (preferredCode) {
    const cleanPref = preferredCode.trim().toUpperCase();
    if (!existingSet.has(cleanPref)) return cleanPref;
  }

  const firstName = (fullName || 'ALUNO')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .split(' ')[0]
    .toUpperCase()
    .replace(/[^A-Z]/g, '') || 'ALUNO';

  const baseCode = `${firstName}${String(age).padStart(2, '0')}`;
  if (!existingSet.has(baseCode)) return baseCode;

  for (let i = 2; i <= 99; i++) {
    const candidate = `${baseCode}_${i}`;
    if (!existingSet.has(candidate)) return candidate;
  }

  return `${baseCode}_${Math.floor(100 + Math.random() * 900)}`;
}

function getCurrentCompetence(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function getEffectiveFinancialState(student, allStudents, toleranceDays = 3) {
  const isDependent = student.familyRole === 'dependente' && Boolean(student.familyTitularId);
  const titular = isDependent
    ? allStudents.find(s => s.id === student.familyTitularId)
    : student;
  const ref = titular || student;

  const currentComp = getCurrentCompetence();
  const paidThisMonthByDate =
    typeof ref.lastPaidDate === 'string' && ref.lastPaidDate.startsWith(currentComp);
  const isPaidThisMonth =
    ref.paymentStatus === 'Em dia' &&
    (ref.paidCompetence === currentComp || paidThisMonthByDate);

  const now = new Date();
  const todayDay = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dueDay = Number(ref.dueDay || 5);
  const dueLimit = Math.min(daysInMonth, dueDay + Number(toleranceDays || 0));

  const isOverdue =
    !isPaidThisMonth &&
    ref.paymentStatus !== 'Aguardando aprovação' &&
    (ref.paymentStatus === 'Vencido' || todayDay > dueLimit);

  const effectiveStatus = isPaidThisMonth
    ? 'Em dia'
    : ref.paymentStatus === 'Aguardando aprovação'
    ? 'Aguardando aprovação'
    : isOverdue
    ? 'Vencido'
    : 'Pendente';

  const reportState = getMedicalReportState(student, now.getTime());
  const isBlocked =
    student.status === 'Inativo' ||
    ref.status === 'Inativo' ||
    isOverdue ||
    reportState.isExpired;

  const creditBalance = isDependent ? 0 : Math.max(0, Number(ref.creditBalance || 0));
  const rawChargeInfo = isDependent
    ? { amount: 0, days: 0, isProportional: false, nextDueDateStr: '' }
    : calculateProportionalFee(ref.fee, dueDay, now);

  const discountApplied = isDependent ? 0 : Math.min(rawChargeInfo.amount, creditBalance);
  const finalChargeAmount = isDependent ? 0 : Math.max(0, rawChargeInfo.amount - discountApplied);

  return {
    isDependent,
    titular: ref,
    paymentStatus: effectiveStatus,
    pendingPaymentMethod: ref.pendingPaymentMethod || '',
    dueDay,
    fee: isDependent ? 0 : ref.fee,
    creditBalance,
    discountApplied,
    chargeAmount: finalChargeAmount,
    rawChargeAmount: rawChargeInfo.amount,
    chargeDays: rawChargeInfo.days,
    isProportional: rawChargeInfo.isProportional,
    nextDueDateStr: rawChargeInfo.nextDueDateStr,
    lastPaidDate: ref.lastPaidDate || '',
    lastPaidAmount: ref.lastPaidAmount ?? '',
    isBlocked,
    isOverdue,
    medicalReportExpired: reportState.isExpired,
    medicalReportDaysRemaining: reportState.daysRemaining,
    medicalReportDeadlineStr: reportState.deadlineStr,
    hasMedicalReport: reportState.hasReport
  };
}

const FAMILY_PLANS = [
  { id: '1a_1k', name: '1 Adulto + 1 Kids (2 pessoas)', fee: 350 },
  { id: '2a', name: '2 Adultos (2 pessoas)', fee: 360 },
  { id: '3p', name: 'Plano Familiar (3 pessoas)', fee: 500 },
  { id: '2a_2k', name: '2 Adultos + 2 Kids (4 pessoas)', fee: 650 },
];

function getFamilyPlanById(planId) {
  return FAMILY_PLANS.find(p => p.id === planId) || null;
}

function dedupePreRegs(list) {
  const byToken = new Map();
  for (const item of list || []) {
    if (!item || !item.token) continue;
    const normalized = { ...item, used: isPreRegUsed(item.used) };
    const prev = byToken.get(normalized.token);
    if (!prev || (normalized.used && !prev.used)) {
      byToken.set(normalized.token, normalized);
    }
  }
  return Array.from(byToken.values());
}

function buildPreRegLink(pr) {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams();
  params.set('token', pr.token);
  if (pr.name) params.set('n', pr.name);
  if (pr.phone) params.set('p', pr.phone);
  if (pr.email) params.set('e', pr.email);
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
}

function buildPreRegWhatsAppLink(pr) {
  const link = buildPreRegLink(pr);
  const firstName = (pr.name || 'Atleta').trim();
  const msg = `Olá ${firstName}! Complete sua ficha de matrícula na Krya BJJ pelo link exclusivo: ${link}`;
  const digits = (pr.phone || '').replace(/\D/g, '');
  const prefix = digits ? `https://wa.me/55${digits}?text=` : 'https://wa.me/?text=';
  return `${prefix}${encodeURIComponent(msg)}`;
}

function getInitialUrlPreReg() {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');
  if (!token) return null;
  return {
    token: token.trim().toUpperCase(),
    name: params.get('n') || '',
    phone: params.get('p') || '',
    email: params.get('e') || '',
    used: false
  };
}

function crc16CCITT(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
      } else {
        crc = (crc << 1) & 0xFFFF;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function formatEMV(id, value) {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

function generatePixPayload({ key, name, city, amount, txid = '***' }) {
  const cleanKey = String(key || '').trim() || '5a8175ab-ae1e-4866-918e-6842e331bbc0';
  const cleanName = (name || 'CRISTIANE M G NASCIMENT')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .toUpperCase()
    .slice(0, 25);

  const cleanCity = (city || 'PORTO ALEGRE')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .toUpperCase()
    .slice(0, 15);

  const cleanTxid = (txid || '***').replace(/[^a-zA-Z0-9]/g, '').slice(0, 25) || '***';
  const merchantAccount = formatEMV('00', 'br.gov.bcb.pix') + formatEMV('01', cleanKey);
  const additionalData = formatEMV('05', cleanTxid);

  const payload =
    formatEMV('00', '01') +
    formatEMV('26', merchantAccount) +
    formatEMV('52', '0000') +
    formatEMV('53', '986') +
    (amount ? formatEMV('54', Number(amount).toFixed(2)) : '') +
    formatEMV('58', 'BR') +
    formatEMV('59', cleanName) +
    formatEMV('60', cleanCity) +
    formatEMV('62', additionalData) +
    '6304';

  return payload + crc16CCITT(payload);
}

const ADULT_BELTS = [
  { id: 'branca', name: 'Branca', bgClass: 'bg-slate-100', borderClass: 'border-slate-300', barClass: 'bg-zinc-950', hex: '#f1f5f9', barHex: '#09090b', classesPerDegree: 30, maxDegrees: 4 },
  { id: 'azul', name: 'Azul', bgClass: 'bg-blue-600', borderClass: 'border-blue-400', barClass: 'bg-zinc-950', hex: '#2563eb', barHex: '#09090b', classesPerDegree: 65, maxDegrees: 4 },
  { id: 'roxa', name: 'Roxa', bgClass: 'bg-purple-600', borderClass: 'border-purple-400', barClass: 'bg-zinc-950', hex: '#9333ea', barHex: '#09090b', classesPerDegree: 75, maxDegrees: 4 },
  { id: 'marrom', name: 'Marrom', bgClass: 'bg-amber-900', borderClass: 'border-amber-700', barClass: 'bg-zinc-950', hex: '#78350f', barHex: '#09090b', classesPerDegree: 85, maxDegrees: 4 },
  { id: 'preta', name: 'Preta', bgClass: 'bg-zinc-950', borderClass: 'border-slate-600', barClass: 'bg-red-600', hex: '#09090b', barHex: '#dc2626', classesPerDegree: 0, maxDegrees: 6, ibjjf: true },
];

const KIDS_BELTS = [
  { id: 'branca', name: 'Branca', bgClass: 'bg-slate-100', mainHex: '#f1f5f9', stripeClass: null, stripeHex: null },
  { id: 'cinza_branca', name: 'Cinza / Branca', bgClass: 'bg-slate-500', mainHex: '#64748b', stripeClass: 'bg-white', stripeHex: '#ffffff' },
  { id: 'cinza', name: 'Cinza', bgClass: 'bg-slate-500', mainHex: '#64748b', stripeClass: null, stripeHex: null },
  { id: 'cinza_preta', name: 'Cinza / Preta', bgClass: 'bg-slate-500', mainHex: '#64748b', stripeClass: 'bg-zinc-950', stripeHex: '#09090b' },
  { id: 'amarela_branca', name: 'Amarela / Branca', bgClass: 'bg-yellow-400', mainHex: '#facc15', stripeClass: 'bg-white', stripeHex: '#ffffff' },
  { id: 'amarela', name: 'Amarela', bgClass: 'bg-yellow-400', mainHex: '#facc15', stripeClass: null, stripeHex: null },
  { id: 'amarela_preta', name: 'Amarela / Preta', bgClass: 'bg-yellow-400', mainHex: '#facc15', stripeClass: 'bg-zinc-950', stripeHex: '#09090b' },
  { id: 'laranja_branca', name: 'Laranja / Branca', bgClass: 'bg-orange-500', mainHex: '#f97316', stripeClass: 'bg-white', stripeHex: '#ffffff' },
  { id: 'laranja', name: 'Laranja', bgClass: 'bg-orange-500', mainHex: '#f97316', stripeClass: null, stripeHex: null },
  { id: 'laranja_preta', name: 'Laranja / Preta', bgClass: 'bg-orange-500', mainHex: '#f97316', stripeClass: 'bg-zinc-950', stripeHex: '#09090b' },
  { id: 'verde_branca', name: 'Verde / Branca', bgClass: 'bg-emerald-600', mainHex: '#059669', stripeClass: 'bg-white', stripeHex: '#ffffff' },
  { id: 'verde', name: 'Verde', bgClass: 'bg-emerald-600', mainHex: '#059669', stripeClass: null, stripeHex: null },
  { id: 'verde_preta', name: 'Verde / Preta', bgClass: 'bg-emerald-600', mainHex: '#059669', stripeClass: 'bg-zinc-950', stripeHex: '#09090b' },
];

function isAdultBeltId(beltId) {
  return ['azul', 'roxa', 'marrom', 'preta'].includes(beltId);
}

function getGraduationRankValue(person) {
  const beltId = person?.beltId || 'branca';
  const category = person?.category || '';
  const isAdult = category === 'Adultos (16+)' || isAdultBeltId(beltId);

  let beltTier = 0;
  if (isAdult) {
    const idx = ADULT_BELTS.findIndex(b => b.id === beltId);
    beltTier = 100 + (idx >= 0 ? idx + 1 : 1) * 10;
  } else {
    const idx = KIDS_BELTS.findIndex(b => b.id === beltId);
    beltTier = (idx >= 0 ? idx + 1 : 1) * 5;
  }

  const degrees = Number(person?.degrees) || 0;
  const classes = Number(person?.classesInCurrentDegree) || 0;
  return beltTier * 100000 + degrees * 1000 + classes;
}

function compareByGraduationDesc(a, b) {
  const diff = getGraduationRankValue(b) - getGraduationRankValue(a);
  if (diff !== 0) return diff;
  return String(a?.name || '').localeCompare(String(b?.name || ''), 'pt-BR');
}

function getMaxDegreesForBelt(category, beltId) {
  const isAdultBelt = category === 'Adultos (16+)' || isAdultBeltId(beltId);
  if (isAdultBelt) {
    const b = ADULT_BELTS.find(x => x.id === beltId);
    return b ? b.maxDegrees : 4;
  }
  return 8;
}

function getKidsClassesPerDegree(age, beltId) {
  const isBrancaCinza = beltId.startsWith('branca') || beltId.startsWith('cinza');
  const isAmarelaLaranja = beltId.startsWith('amarela') || beltId.startsWith('laranja');
  if (age <= 6) return 12;
  if (age <= 12) {
    if (isBrancaCinza) return 15;
    if (isAmarelaLaranja) return 20;
    return 22;
  }
  if (isBrancaCinza) return 20;
  if (isAmarelaLaranja) return 22;
  return 25;
}

function getAdultClassesPerDegree(beltId) {
  const b = ADULT_BELTS.find(x => x.id === beltId);
  return b ? b.classesPerDegree : 30;
}

function calculateAge(birthDateStr) {
  if (!birthDateStr || !String(birthDateStr).includes('-')) return null;
  const parts = String(birthDateStr).split('-').map(Number);
  if (parts.length < 3 || parts.some(Number.isNaN)) return null;
  const [year, month, day] = parts;
  const birth = new Date(year, month - 1, day);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (birth > todayMidnight) return null;
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age >= 4 ? age : null;
}

function getGraduationYearAge(birthDateStr, fallbackAge = 18) {
  if (!birthDateStr) return fallbackAge;
  const birthYear = new Date(birthDateStr + 'T12:00:00').getFullYear();
  if (Number.isNaN(birthYear)) return fallbackAge;
  return new Date().getFullYear() - birthYear;
}

function getCategoryFromAge(age, birthDateStr = null) {
  const yearAge = getGraduationYearAge(birthDateStr, age ?? 18);
  if (yearAge >= 16) return 'Adultos (16+)';
  if ((age ?? 18) <= 6) return 'Baby Kids (4-6)';
  return 'Kids / Juvenil (7-15)';
}

function isKidsOrJuvenilCategory(category) {
  return category === 'Kids / Juvenil (7-15)' || category === 'Kids / Juvenil (7-16)';
}

function getAvailableBelts(category, birthDateStr, age) {
  if (category === 'Adultos (16+)') return ADULT_BELTS;
  const yearAge = getGraduationYearAge(birthDateStr, age ?? 12);
  if (yearAge >= 15) {
    const blueBelt = ADULT_BELTS.find(b => b.id === 'azul');
    return [...KIDS_BELTS, { ...blueBelt, name: 'Azul (Juvenil / Adulto)' }];
  }
  return KIDS_BELTS;
}

function needsBlueBeltTransition(student) {
  if (!student || student.category === 'Adultos (16+)') return false;
  return getGraduationYearAge(student.birthDate, student.age) >= 16;
}

function appendAttendanceRecord(student, label, confirmedBy = 'Tatame/Admin') {
  const prevHistory = Array.isArray(student.attendanceHistory) ? student.attendanceHistory : [];
  const entry = {
    id: generateUniqueId('att'),
    date: new Date().toLocaleDateString('pt-BR'),
    label: label || student.pendingCheckin?.label || 'Aula Confirmada',
    confirmedBy
  };
  return [entry, ...prevHistory].slice(0, 60);
}

function compressImage(file, maxDimension = 300, quality = 0.75) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const max = maxDimension;
        let w = img.width;
        let h = img.height;
        if (w > h) { if (w > max) { h *= max / w; w = max; } }
        else { if (h > max) { w *= max / h; h = max; } }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function buildCredentialsWhatsAppLink(phone, name, code, password) {
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const msg = `Olá ${name}! Seu acesso ao aplicativo Krya BJJ está ativo.\n\nAcesse: ${appUrl}\nLogin: ${code}\nSenha: ${password}`;
  const digits = (phone || '').replace(/\D/g, '');
  const prefix = digits ? `https://wa.me/55${digits}?text=` : 'https://wa.me/?text=';
  return `${prefix}${encodeURIComponent(msg)}`;
}

function buildTermWhatsAppLink(targetPhone, student, recipientLabel = 'Aluno') {
  const isMinor = Number(student.age) < 18;
  const guardianName = student.guardianFullName || student.guardianName || 'Responsável Legal';
  const docLines = isMinor
    ? `\nResponsável Legal: ${guardianName}\nCPF do Responsável: ${student.guardianCpf || 'Não informado'}\nRG do Responsável: ${student.guardianRg || 'Não informado'}\nConcordância do Aluno(a)/Juvenil: ${student.studentConductAgreed ? 'Confirmada' : 'Registrada'}`
    : '';
  const reportState = getMedicalReportState(student);
  const specialLines = student.hasSpecialCondition
    ? `\nCondição Especial / Deficiência: ${student.specialConditionDesc || 'Informada'}\nLaudo Médico Específico p/ Jiu-Jitsu: ${reportState.hasReport ? 'Anexado na ficha' : `Prazo até ${reportState.deadlineStr} (30 dias)`}`
    : '';
  const acceptedAt = student.termsAcceptedAt || new Date().toLocaleString('pt-BR');
  const msg =
    `COMPROVAÇÃO DE ACEITE DO TERMO — KRYA BJJ\n\n` +
    `Destinatário: ${recipientLabel}\n` +
    `Atleta/Aluno: ${student.name} (Código: ${student.code})\n` +
    `Status: ACEITO DIGITALMENTE ✓\n` +
    `Data/Hora do Aceite: ${acceptedAt}` +
    `${docLines}${specialLines}\n\n` +
    `Cláusulas aceitas: ciência dos riscos do Jiu-Jitsu, aptidão física, respeito ao tatame/professor/colegas, higiene/conduta e uso de imagem na Krya BJJ. Oss! 🖤💛`;

  const digits = (targetPhone || '').replace(/\D/g, '');
  const prefix = digits ? `https://wa.me/55${digits}?text=` : 'https://wa.me/?text=';
  return `${prefix}${encodeURIComponent(msg)}`;
}

function buildRenewalWhatsAppLink(student, fin) {
  const firstName = (student.name || 'Atleta').split(' ')[0];
  const isMinor = student.age < 18 && (student.guardianFullName || student.guardianName);
  const guardianLabel = student.guardianFullName || student.guardianName;
  const greeting = isMinor
    ? `Olá ${guardianLabel}! Passando para lembrar da renovação do plano de ${firstName} na Krya BJJ.`
    : `Olá ${firstName}! Passando para lembrar da renovação do seu plano na Krya BJJ.`;
  const plan = student.familyRole === 'titular' ? getFamilyPlanById(student.familyPlanId) : null;
  const planLine = plan ? `\nPlano: ${plan.name}` : `\nCategoria: ${student.category}`;
  const amount = fin?.chargeAmount ?? student.fee;
  const amountLine = fin?.isProportional
    ? `\nValor proporcional (${fin.chargeDays}d): R$ ${amount},00 (mensalidade cheia: R$ ${student.fee},00)`
    : `\nValor da mensalidade: R$ ${amount},00`;
  const dueLine = fin?.nextDueDateStr
    ? `\nPróximo vencimento: ${fin.nextDueDateStr}`
    : `\nDia de vencimento: todo dia ${student.dueDay}`;
  const msg = `${greeting}${planLine}${amountLine}${dueLine}\n\nQualquer dúvida ou comprovante, estamos à disposição. Oss! 🖤💛`;
  const digits = (student.phone || '').replace(/\D/g, '');
  const prefix = digits ? `https://wa.me/55${digits}?text=` : 'https://wa.me/?text=';
  return `${prefix}${encodeURIComponent(msg)}`;
}

function buildRecoveryMailtoLink(email, name, code, password) {
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const subject = 'Recuperação de Senha - Krya BJJ';
  const body = `Olá ${name},\n\nAqui estão seus dados de acesso ao aplicativo Krya BJJ:\n\nLink: ${appUrl}\nLogin / Código: ${code}\nSenha: ${password}\n\nOss!`;
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function BeltVisual({ category, beltId, degrees = 0, behavioral = {} }) {
  const useAdultVisual = category === 'Adultos (16+)' || isAdultBeltId(beltId);

  if (useAdultVisual) {
    const b = ADULT_BELTS.find(x => x.id === beltId) || ADULT_BELTS[0];
    return (
      <div className="w-full max-w-xs mx-auto my-2">
        <div
          className={`h-8 rounded-md shadow-md flex items-center justify-end overflow-hidden border-2 ${b.bgClass} ${b.borderClass}`}
          style={{ backgroundColor: b.hex }}
        >
          <div
            className={`h-full w-24 flex items-center justify-evenly px-1.5 border-x border-slate-700/70 ${b.barClass}`}
            style={{ backgroundColor: b.barHex }}
          >
            {Array.from({ length: b.maxDegrees }).map((_, i) => (
              <div
                key={i}
                className={`h-full w-1.5 transition-all ${
                  i < degrees ? 'bg-white shadow-sm' : 'bg-white/20'
                }`}
              />
            ))}
          </div>
          <div
            className={`w-4 h-full ${b.bgClass}`}
            style={{ backgroundColor: b.hex }}
          />
        </div>
      </div>
    );
  }

  const kb = KIDS_BELTS.find(x => x.id === beltId) || KIDS_BELTS[0];
  const baseDegrees = Math.min(4, degrees);
  const overlapDegrees = Math.max(0, Math.min(4, degrees - 4));

  return (
    <div className="w-full max-w-xs mx-auto my-2">
      <div
        className={`h-8 rounded-md shadow-md relative flex items-center justify-end overflow-hidden border-2 border-slate-500/80 ${kb.bgClass}`}
        style={{ backgroundColor: kb.mainHex }}
      >
        {kb.stripeClass && (
          <div
            className={`absolute inset-x-0 h-2.5 shadow-xs ${kb.stripeClass}`}
            style={{ backgroundColor: kb.stripeHex }}
          />
        )}

        <div
          className="relative z-10 h-full w-24 bg-zinc-950 border-x border-slate-700/80 flex items-center justify-evenly px-1.5"
          style={{ backgroundColor: '#09090b' }}
        >
          {[0, 1, 2, 3].map((idx) => {
            const hasRed = idx < overlapDegrees;
            const hasWhite = idx < baseDegrees;
            return (
              <div
                key={idx}
                className={`h-full w-2 transition-all ${
                  hasRed ? 'bg-red-500' : hasWhite ? 'bg-white' : 'bg-white/20'
                }`}
              />
            );
          })}
        </div>

        <div
          className={`relative z-10 w-4 h-full ${kb.bgClass}`}
          style={{ backgroundColor: kb.mainHex }}
        />
      </div>

      <div className="flex justify-center gap-2 mt-1.5">
        {[
          { key: 'rel', label: 'Relacionamento', color: 'bg-yellow-400' },
          { key: 'comp', label: 'Comportamento', color: 'bg-blue-500' },
          { key: 'notas', label: 'Notas/Org.', color: 'bg-red-500' },
          { key: 'hab', label: 'Bons Hábitos', color: 'bg-emerald-500' },
        ].map(tag => (
          <span
            key={tag.key}
            title={tag.label}
            className={`w-3 h-3 rounded-full border border-slate-600 ${
              behavioral?.[tag.key] ? tag.color : 'bg-slate-800 opacity-40'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

const INITIAL_STUDENTS = [
  {
    id: 'HEITOR12',
    code: 'HEITOR12',
    password: '1234',
    name: 'Heitor Campos',
    email: 'gabriela@kryabjj.com.br',
    phone: '(51) 99999-1111',
    birthDate: '2014-09-22',
    age: 12,
    category: 'Kids / Juvenil (7-15)',
    beltId: 'amarela',
    degrees: 2,
    classesInCurrentDegree: 14,
    monthsInBelt: 5,
    behavioral: { rel: true, comp: true, notas: false, hab: true },
    guardianName: 'Gabriela Campos de Oliveira',
    guardianFullName: 'Gabriela Campos de Oliveira',
    guardianCpf: '',
    guardianRg: '',
    guardianPhone: '(51) 99999-1111',
    studentConductAgreed: true,
    hasSpecialCondition: false,
    specialConditionDesc: '',
    medicalReportPhoto: '',
    medicalReportDeadlineMs: null,
    address: 'Porto Alegre, RS',
    dueDay: 5,
    fee: 185,
    creditBalance: 0,
    lastPaidDate: '',
    lastPaidAmount: '',
    paymentStatus: 'Em dia',
    paidCompetence: getCurrentCompetence(),
    pendingPaymentMethod: '',
    lastPaymentMethod: 'Pix',
    status: 'Ativo',
    familyRole: 'individual',
    familyPlanId: '',
    familyTitularId: '',
    familyMembersNote: '',
    familyRequest: null,
    pendingCheckin: null,
    attendanceHistory: [],
    isPromotedAdmin: false,
    adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
    photo: ''
  },
  {
    id: 'LUCAS05',
    code: 'LUCAS05',
    password: '1234',
    name: 'Lucas Oliveira',
    email: 'pais.lucas@email.com',
    phone: '(51) 99999-2222',
    birthDate: '2021-04-10',
    age: 5,
    category: 'Baby Kids (4-6)',
    beltId: 'cinza_branca',
    degrees: 1,
    classesInCurrentDegree: 10,
    monthsInBelt: 4,
    behavioral: { rel: true, comp: false, notas: false, hab: true },
    guardianName: 'Mariana Oliveira',
    guardianFullName: 'Mariana Oliveira',
    guardianCpf: '',
    guardianRg: '',
    guardianPhone: '(51) 99999-2222',
    studentConductAgreed: true,
    hasSpecialCondition: false,
    specialConditionDesc: '',
    medicalReportPhoto: '',
    medicalReportDeadlineMs: null,
    address: 'Porto Alegre, RS',
    dueDay: 10,
    fee: 185,
    creditBalance: 0,
    lastPaidDate: '',
    lastPaidAmount: '',
    paymentStatus: 'Pendente',
    paidCompetence: '',
    pendingPaymentMethod: '',
    lastPaymentMethod: '',
    status: 'Ativo',
    familyRole: 'individual',
    familyPlanId: '',
    familyTitularId: '',
    familyMembersNote: '',
    familyRequest: null,
    pendingCheckin: null,
    attendanceHistory: [],
    isPromotedAdmin: false,
    adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
    photo: ''
  },
  {
    id: 'MATHEUS14',
    code: 'MATHEUS14',
    password: '1234',
    name: 'Matheus Silva',
    email: 'silva.familia@email.com',
    phone: '(51) 99999-3333',
    birthDate: '2012-03-15',
    age: 14,
    category: 'Kids / Juvenil (7-15)',
    beltId: 'laranja',
    degrees: 6,
    classesInCurrentDegree: 19,
    monthsInBelt: 7,
    behavioral: { rel: true, comp: true, notas: true, hab: true },
    guardianName: 'Carlos Silva',
    guardianFullName: 'Carlos Silva',
    guardianCpf: '',
    guardianRg: '',
    guardianPhone: '(51) 99999-3333',
    studentConductAgreed: true,
    hasSpecialCondition: false,
    specialConditionDesc: '',
    medicalReportPhoto: '',
    medicalReportDeadlineMs: null,
    address: 'Porto Alegre, RS',
    dueDay: 5,
    fee: 185,
    creditBalance: 0,
    lastPaidDate: '',
    lastPaidAmount: '',
    paymentStatus: 'Em dia',
    paidCompetence: getCurrentCompetence(),
    pendingPaymentMethod: '',
    lastPaymentMethod: 'Cartão Crédito',
    status: 'Ativo',
    familyRole: 'individual',
    familyPlanId: '',
    familyTitularId: '',
    familyMembersNote: '',
    familyRequest: null,
    pendingCheckin: null,
    attendanceHistory: [],
    isPromotedAdmin: false,
    adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
    photo: ''
  },
  {
    id: 'FULANO18',
    code: 'FULANO18',
    password: '1234',
    name: 'Fulano de Tal',
    email: 'fulano@email.com',
    phone: '(51) 99999-4444',
    birthDate: '2005-06-20',
    age: 21,
    category: 'Adultos (16+)',
    beltId: 'branca',
    degrees: 2,
    classesInCurrentDegree: 24,
    monthsInBelt: 6,
    behavioral: {},
    guardianName: '',
    guardianFullName: '',
    guardianCpf: '',
    guardianRg: '',
    guardianPhone: '',
    studentConductAgreed: true,
    hasSpecialCondition: false,
    specialConditionDesc: '',
    medicalReportPhoto: '',
    medicalReportDeadlineMs: null,
    address: 'Porto Alegre, RS',
    dueDay: 5,
    fee: 200,
    creditBalance: 0,
    lastPaidDate: '',
    lastPaidAmount: '',
    paymentStatus: 'Pendente',
    paidCompetence: '',
    pendingPaymentMethod: '',
    lastPaymentMethod: '',
    status: 'Ativo',
    familyRole: 'individual',
    familyPlanId: '',
    familyTitularId: '',
    familyMembersNote: '',
    familyRequest: null,
    pendingCheckin: null,
    attendanceHistory: [],
    isPromotedAdmin: false,
    adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
    photo: ''
  }
];

const INITIAL_PROFESSORS = [
  { id: 'prof-luciano', name: 'Prof. Luciano Richert', role: 'prof', login: 'LUCIANO01', password: '123456', birthDate: '1991-06-07', beltId: 'preta', degrees: 1, classes: 'Adultos, Kids & Baby Kids', ratePerClass: 36, taughtHistory: [], pendingTeacherCheckin: null, photo: '' },
  { id: 'prof-cris', name: 'Prof. Cris', role: 'prof', login: 'CRIS02', password: '123456', birthDate: '', beltId: 'marrom', degrees: 2, classes: 'Adultos & Kids Juvenil', ratePerClass: 36, taughtHistory: [], pendingTeacherCheckin: null, photo: '' },
  { id: 'admin-krya', name: 'Admin Krya', role: 'admin', login: 'ADMIN01', password: '123456', birthDate: '', beltId: 'preta', degrees: 0, classes: 'Administração & Recepção', adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS }, photo: '' },
  { id: 'recep-krya', name: 'Admin Recepção', role: 'reception_admin', login: 'RECEPCAO01', password: '123456', birthDate: '', beltId: 'preta', degrees: 0, classes: 'Recepção • Acesso Operacional Total', photo: '' }
];

const INITIAL_PRE_REGS = [
  {
    token: 'KRYA-4829',
    name: 'Gabriel Martins',
    phone: '(51) 98888-7766',
    email: 'gabriel.martins@email.com',
    createdAt: 'Hoje',
    used: false
  }
];

const INITIAL_CONFIG = {
  masterPass: 'krya',
  adminPass: 'admin',
  profPass: 'prof',
  kidsFee: 185,
  adultFee: 200,
  teacherClassRate: 36,
  dueToleranceDays: 3,
  pixKey: '5a8175ab-ae1e-4866-918e-6842e331bbc0',
  pixBeneficiary: 'CRISTIANE M G NASCIMENT',
  pixFullName: 'Cristiane Maizonetti Guimarães Nascimento',
  pixCity: 'PORTO ALEGRE',
  whatsappNumber: '51995667443'
};

function normalizeConfig(parsed) {
  if (!parsed || typeof parsed !== 'object') return { ...INITIAL_CONFIG };
  return {
    ...INITIAL_CONFIG,
    ...parsed,
    pixKey: parsed.pixKey !== undefined ? String(parsed.pixKey) : INITIAL_CONFIG.pixKey,
    pixBeneficiary: parsed.pixBeneficiary || INITIAL_CONFIG.pixBeneficiary,
    pixFullName: parsed.pixFullName || INITIAL_CONFIG.pixFullName,
    pixCity: parsed.pixCity || INITIAL_CONFIG.pixCity,
    whatsappNumber: parsed.whatsappNumber || INITIAL_CONFIG.whatsappNumber
  };
}

function extractRecord(row) {
  if (!row) return null;
  return row.data && typeof row.data === 'object' ? row.data : row;
}

export default function App() {
  const initialUrlPreReg = useMemo(() => getInitialUrlPreReg(), []);

  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);
  const [isAppInstalled, setIsAppInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator?.standalone === true;
  });
  const [showInstallModal, setShowInstallModal] = useState(false);

  const isIOS = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    const handleAppInstalled = () => {
      setIsAppInstalled(true);
      setDeferredInstallPrompt(null);
      setShowInstallModal(false);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsAppInstalled(true);
      }
      setDeferredInstallPrompt(null);
    } else {
      setShowInstallModal(true);
    }
  };

  const [cloudConnected, setCloudConnected] = useState(false);
  const [cloudStatusMsg, setCloudStatusMsg] = useState('Sincronizando com Supabase...');
  const [loadingCloud, setLoadingCloud] = useState(true);
  const [syncAlert, setSyncAlert] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  const notifySyncError = (msg) => {
    setSyncAlert(msg);
    setTimeout(() => {
      setSyncAlert(prev => (prev === msg ? '' : prev));
    }, 5000);
  };

  const notifyInfoToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? '' : prev));
    }, 3500);
  };

  const renderFeedbackBanners = () => (
    <>
      {toastMessage && (
        <div className="bg-emerald-950/80 border border-emerald-500/60 text-emerald-200 rounded-2xl p-3 text-xs font-semibold">
          {toastMessage}
        </div>
      )}
      {syncAlert && (
        <div className="bg-red-950/80 border border-red-600/60 text-red-200 rounded-2xl p-3 text-xs">
          {syncAlert}
        </div>
      )}
    </>
  );

  const copyWithFeedback = async (text, successMsg, onSuccessState) => {
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        if (onSuccessState) onSuccessState(true);
        if (successMsg) notifyInfoToast(successMsg);
        return;
      }
      throw new Error('Clipboard indisponível');
    } catch {
      if (onSuccessState) onSuccessState(false);
      notifySyncError('Não foi possível copiar automaticamente. Selecione e copie manualmente.');
    }
  };

  const [students, setStudents] = useState(() => safeReadStorage('krya_students_v1', INITIAL_STUDENTS));
  const [professors, setProfessors] = useState(() => safeReadStorage('krya_profs_v1', INITIAL_PROFESSORS));
  const [preRegs, setPreRegs] = useState(() => dedupePreRegs(safeReadStorage('krya_preregs_v1', INITIAL_PRE_REGS)));
  const [schedules, setSchedules] = useState(() => safeReadStorage('krya_schedules_v1', INITIAL_SCHEDULES));
  const [config, setConfig] = useState(() => normalizeConfig(safeReadStorage('krya_config_v1', INITIAL_CONFIG)));
  const [masterFinance, setMasterFinance] = useState(() => normalizeMasterFinance(safeReadStorage('krya_finances_stock_v1', INITIAL_MASTER_FINANCE)));
  const [auditLogs, setAuditLogs] = useState(() => {
    const saved = safeReadStorage('krya_audit_logs_v1', []);
    return Array.isArray(saved) ? saved : [];
  });

  const [newStockName, setNewStockName] = useState('');
  const [newStockQty, setNewStockQty] = useState('10');
  const [newStockCost, setNewStockCost] = useState('0');
  const [newStockPrice, setNewStockPrice] = useState('0');

  const [editingPixKeyInModal, setEditingPixKeyInModal] = useState(false);
  const [pixKeyDraft, setPixKeyDraft] = useState('');

  const studentsRef = useRef(students);
  studentsRef.current = students;

  const professorsRef = useRef(professors);
  professorsRef.current = professors;

  const auditLogsRef = useRef(auditLogs);
  auditLogsRef.current = auditLogs;

  const auditQueueRef = useRef(Promise.resolve());
  const studentSaveQueueRef = useRef(Promise.resolve());

  const [studentSelectedScheduleId, setStudentSelectedScheduleId] = useState(() => INITIAL_SCHEDULES[0]?.id || '');
  const [studentTab, setStudentTab] = useState('meu_perfil');
  const [teamCategoryFilter, setTeamCategoryFilter] = useState('todos');
  const [teamSearch, setTeamSearch] = useState('');

  const [staffActiveScheduleId, setStaffActiveScheduleId] = useState(() => INITIAL_SCHEDULES[0]?.id || '');
  const [profTab, setProfTab] = useState('chamada');
  const [promotedPanelMode, setPromotedPanelMode] = useState('student');
  const [adminView, setAdminView] = useState('menu');
  const [adminGlobalSearch, setAdminGlobalSearch] = useState('');
  const [adminOnlyPendingFilter, setAdminOnlyPendingFilter] = useState(false);
  const [createdPreRegShare, setCreatedPreRegShare] = useState(null);

  const [newSchedTime, setNewSchedTime] = useState('18:30');
  const [newSchedTitle, setNewSchedTitle] = useState('');
  const [newSchedTatame, setNewSchedTatame] = useState('Tatame 1');
  const [newSchedDays, setNewSchedDays] = useState('Seg a Sex');
  const [editingSchedule, setEditingSchedule] = useState(null);

  const [role, setRole] = useState(() => {
    if (initialUrlPreReg) return 'complete_prereg';
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem('krya_role_v1') : null;
      return saved && saved !== 'complete_prereg' ? saved : null;
    } catch {
      return null;
    }
  });
  const [loggedStudentId, setLoggedStudentId] = useState(() => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem('krya_student_id_v1') : null;
    } catch {
      return null;
    }
  });
  const [loggedProfId, setLoggedProfId] = useState(() => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem('krya_prof_id_v1') : null;
    } catch {
      return null;
    }
  });

  const [loginInput, setLoginInput] = useState('');
  const [passInput, setPassInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [activeTab, setActiveTab] = useState('alunos');
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [search, setSearch] = useState('');
  const [financeFilter, setFinanceFilter] = useState('todos');

  const [showProfProfileModal, setShowProfProfileModal] = useState(false);
  const [profProfileName, setProfProfileName] = useState('');
  const [profProfileBirthDate, setProfProfileBirthDate] = useState('');
  const [profProfilePhoto, setProfProfilePhoto] = useState('');

  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotVerifier, setForgotVerifier] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [recoveredStudent, setRecoveredStudent] = useState(null);
  const [searchingRecovery, setSearchingRecovery] = useState(false);

  const [activePreRegToken, setActivePreRegToken] = useState(() => initialUrlPreReg?.token || null);
  const [urlPreRegFallback, setUrlPreRegFallback] = useState(() => initialUrlPreReg);
  const [showPreRegModal, setShowPreRegModal] = useState(false);
  const [newPreName, setNewPreName] = useState('');
  const [newPrePhone, setNewPrePhone] = useState('');
  const [newPreEmail, setNewPreEmail] = useState('');
  const [completedCredentials, setCompletedCredentials] = useState(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [submittingPreReg, setSubmittingPreReg] = useState(false);

  const [compName, setCompName] = useState(() => initialUrlPreReg?.name || '');
  const [compPhone, setCompPhone] = useState(() => initialUrlPreReg?.phone || '');
  const [compEmail, setCompEmail] = useState(() => initialUrlPreReg?.email || '');
  const [compBirth, setCompBirth] = useState('');
  const [compGuardianName, setCompGuardianName] = useState('');
  const [compGuardianCpf, setCompGuardianCpf] = useState('');
  const [compGuardianRg, setCompGuardianRg] = useState('');
  const [compGuardianPhone, setCompGuardianPhone] = useState('');
  const [compStudentConductAgreed, setCompStudentConductAgreed] = useState(false);
  const [compHasSpecialCondition, setCompHasSpecialCondition] = useState(false);
  const [compSpecialConditionDesc, setCompSpecialConditionDesc] = useState('');
  const [compMedicalReportPhoto, setCompMedicalReportPhoto] = useState('');
  const [compCep, setCompCep] = useState('');
  const [compAddress, setCompAddress] = useState('');
  const [compNumber, setCompNumber] = useState('');
  const [compDueDay, setCompDueDay] = useState(5);
  const [compPhoto, setCompPhoto] = useState('');
  const [compWantFamily, setCompWantFamily] = useState(false);
  const [compFamilyPlanId, setCompFamilyPlanId] = useState('1a_1k');
  const [compFamilyMembers, setCompFamilyMembers] = useState('');
  const [compAcceptedTerms, setCompAcceptedTerms] = useState(false);

  const [retroGuardianName, setRetroGuardianName] = useState('');
  const [retroGuardianCpf, setRetroGuardianCpf] = useState('');
  const [retroGuardianRg, setRetroGuardianRg] = useState('');
  const [retroGuardianPhone, setRetroGuardianPhone] = useState('');
  const [retroStudentConductAgreed, setRetroStudentConductAgreed] = useState(false);
  const [retroHasSpecialCondition, setRetroHasSpecialCondition] = useState(false);
  const [retroSpecialConditionDesc, setRetroSpecialConditionDesc] = useState('');
  const [retroMedicalReportPhoto, setRetroMedicalReportPhoto] = useState('');
  const [retroAcceptedTerms, setRetroAcceptedTerms] = useState(false);
  const [savingRetroTerm, setSavingRetroTerm] = useState(false);

  const [showFamilyReqModal, setShowFamilyReqModal] = useState(false);
  const [reqFamilyPlanId, setReqFamilyPlanId] = useState('1a_1k');
  const [reqFamilyMembers, setReqFamilyMembers] = useState('');

  const [showPassModal, setShowPassModal] = useState(false);
  const [newStudentPass, setNewStudentPass] = useState('');

  const [showPixModal, setShowPixModal] = useState(false);
  const [payModalStep, setPayModalStep] = useState('choose');
  const [copiedPix, setCopiedPix] = useState(false);

  const [manualPayStudent, setManualPayStudent] = useState(null);
  const [feeEditStudent, setFeeEditStudent] = useState(null);
  const [feeEditValue, setFeeEditValue] = useState('');

  const [creditModalStudent, setCreditModalStudent] = useState(null);
  const [creditPaidDate, setCreditPaidDate] = useState('');
  const [creditPaidAmount, setCreditPaidAmount] = useState('');
  const [creditBalanceInput, setCreditBalanceInput] = useState('');

  const [editingStudent, setEditingStudent] = useState(null);
  const [editingProf, setEditingProf] = useState(null);
  const [editingPreReg, setEditingPreReg] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [newProfName, setNewProfName] = useState('');
  const [newProfRole, setNewProfRole] = useState('prof');
  const [newProfBelt, setNewProfBelt] = useState('preta');
  const [newProfDegrees, setNewProfDegrees] = useState(0);
  const [newProfPhoto, setNewProfPhoto] = useState('');
  const [lastCreatedProf, setLastCreatedProf] = useState(null);

  useEffect(() => { safeWriteStorage('krya_students_v1', students); }, [students]);
  useEffect(() => { safeWriteStorage('krya_profs_v1', professors); }, [professors]);
  useEffect(() => { safeWriteStorage('krya_preregs_v1', preRegs); }, [preRegs]);
  useEffect(() => { safeWriteStorage('krya_schedules_v1', schedules); }, [schedules]);
  useEffect(() => { safeWriteStorage('krya_config_v1', config); }, [config]);
  useEffect(() => { safeWriteStorage('krya_finances_stock_v1', masterFinance); }, [masterFinance]);
  useEffect(() => { safeWriteStorage('krya_audit_logs_v1', auditLogs); }, [auditLogs]);

  useEffect(() => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      if (role && role !== 'complete_prereg') {
        window.localStorage.setItem('krya_role_v1', role);
      } else if (!role) {
        window.localStorage.removeItem('krya_role_v1');
      }
    } catch {}
  }, [role]);

  useEffect(() => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      if (loggedStudentId) {
        window.localStorage.setItem('krya_student_id_v1', loggedStudentId);
      } else {
        window.localStorage.removeItem('krya_student_id_v1');
      }
    } catch {}
  }, [loggedStudentId]);

  useEffect(() => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      if (loggedProfId) {
        window.localStorage.setItem('krya_prof_id_v1', loggedProfId);
      } else {
        window.localStorage.removeItem('krya_prof_id_v1');
      }
    } catch {}
  }, [loggedProfId]);

  useEffect(() => {
    if (role === 'complete_prereg' && activePreRegToken) {
      const pr = preRegs.find(p => p.token === activePreRegToken);
      if (pr) {
        setCompName(prev => prev || pr.name || '');
        setCompPhone(prev => prev || pr.phone || '');
        setCompEmail(prev => prev || pr.email || '');
      }
    }
  }, [role, activePreRegToken, preRegs]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = (event) => {
      const state = event.state;
      if (state && typeof state === 'object') {
        setSelectedFolder(state.kryaFolder || null);
        if (state.kryaTab) setActiveTab(state.kryaTab);
      } else {
        setSelectedFolder(null);
        setActiveTab('alunos');
      }
      setAdminView('menu');
      setAdminGlobalSearch('');
      setAdminOnlyPendingFilter(false);
      setCreatedPreRegShare(null);
      setStudentTab('meu_perfil');
      setTeamSearch('');
      setSearch('');
      setShowPreRegModal(false);
      setShowPassModal(false);
      setShowPixModal(false);
      setEditingPixKeyInModal(false);
      setShowForgotModal(false);
      setShowFamilyReqModal(false);
      setShowInstallModal(false);
      setShowProfProfileModal(false);
      setManualPayStudent(null);
      setFeeEditStudent(null);
      setCreditModalStudent(null);
      setEditingStudent(null);
      setEditingProf(null);
      setEditingPreReg(null);
      setEditingSchedule(null);
      setConfirmDelete(false);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleOpenFolder = (folderId) => {
    try {
      if (typeof window !== 'undefined' && window.history?.pushState) {
        window.history.pushState({ kryaTab: activeTab, kryaFolder: folderId }, '');
      }
    } catch {}
    setSelectedFolder(folderId);
    setSearch('');
  };

  const handleBackToFolders = () => {
    setSelectedFolder(null);
    setSearch('');
    try {
      if (typeof window !== 'undefined' && window.history?.state?.kryaFolder && window.history?.replaceState) {
        window.history.replaceState({ kryaTab: activeTab, kryaFolder: null }, '');
      }
    } catch {}
  };

  const handleSelectTab = (tabId) => {
    try {
      if (typeof window !== 'undefined' && window.history?.pushState && (tabId !== activeTab || selectedFolder)) {
        window.history.pushState({ kryaTab: tabId, kryaFolder: null }, '');
      }
    } catch {}
    setActiveTab(tabId);
    setSelectedFolder(null);
    setSearch('');
  };

  const handleLogout = () => {
    setRole(null);
    setLoggedStudentId(null);
    setLoggedProfId(null);
    setSelectedFolder(null);
    setAdminView('menu');
    setAdminGlobalSearch('');
    setAdminOnlyPendingFilter(false);
    setCreatedPreRegShare(null);
    setStudentTab('meu_perfil');
    setTeamSearch('');
    setProfTab('chamada');
    setPromotedPanelMode('student');
    setActivePreRegToken(null);
    setUrlPreRegFallback(null);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem('krya_role_v1');
        window.localStorage.removeItem('krya_student_id_v1');
        window.localStorage.removeItem('krya_prof_id_v1');
      }
      if (typeof window !== 'undefined' && window.location.search.includes('token=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {}
  };

  const currentStudent = useMemo(
    () => students.find(s => s.id === loggedStudentId) || null,
    [students, loggedStudentId]
  );

  const currentProfessor = useMemo(
    () => professors.find(p => p.id === loggedProfId) || null,
    [professors, loggedProfId]
  );

  const isPromotedStudentAdmin = Boolean(role === 'student' && currentStudent?.isPromotedAdmin);

  const actorName = useMemo(() => {
    if (isPromotedStudentAdmin && currentStudent?.name) {
      return `${currentStudent.name} (Aluno/Admin)`;
    }
    if (currentProfessor?.name) return currentProfessor.name;
    if (role === 'master') return 'Master';
    if (role === 'reception_admin') return 'Admin Recepção';
    if (role === 'admin') return 'Admin';
    if (role === 'prof') return 'Professor';
    return 'Sistema';
  }, [currentProfessor, currentStudent, isPromotedStudentAdmin, role]);

  const recordAuditLog = (actionType, description) => {
    const entry = {
      id: generateUniqueId('log'),
      timestamp: new Date().toLocaleString('pt-BR'),
      actorName,
      actorRole: role || 'system',
      actionType,
      description
    };

    const nextLogs = [entry, ...(Array.isArray(auditLogsRef.current) ? auditLogsRef.current : [])].slice(0, 300);
    auditLogsRef.current = nextLogs;
    setAuditLogs(nextLogs);
    safeWriteStorage('krya_audit_logs_v1', nextLogs);

    auditQueueRef.current = auditQueueRef.current.then(async () => {
      if (!supabase) return;
      const payload = {
        id: AUDIT_LOGS_CLOUD_ID,
        isSystemConfig: true,
        logs: nextLogs
      };
      const { error } = await supabase.from('krya_professors').upsert({
        id: AUDIT_LOGS_CLOUD_ID,
        data: payload
      });
      if (error) {
        await supabase.from('krya_professors').upsert(payload);
      }
    }).catch(() => {});

    return auditQueueRef.current;
  };

  const saveMasterFinance = async (nextFin, logDescription = '') => {
    const normalized = normalizeMasterFinance(nextFin);
    setMasterFinance(normalized);
    safeWriteStorage('krya_finances_stock_v1', normalized);
    if (supabase) {
      const payload = {
        id: FINANCES_STOCK_CLOUD_ID,
        isSystemConfig: true,
        masterFinance: normalized
      };
      const { error } = await supabase.from('krya_professors').upsert({
        id: FINANCES_STOCK_CLOUD_ID,
        data: payload
      });
      if (error) {
        await supabase.from('krya_professors').upsert(payload);
      }
    }
    if (logDescription) {
      await recordAuditLog('FINANCAS_ESTOQUE', `${actorName} ${logDescription}`);
    }
  };

  useEffect(() => {
    if (!supabase) {
      setLoadingCloud(false);
      setCloudStatusMsg('Modo local ativo');
      return;
    }

    let channel = null;

    async function loadFromSupabase() {
      try {
        const [stRes, prRes, preRes] = await Promise.all([
          supabase.from('krya_students').select('*'),
          supabase.from('krya_professors').select('*'),
          supabase.from(PREREGS_TABLE).select('*')
        ]);

        const firstError = stRes.error || prRes.error;
        if (!firstError) {
          setCloudConnected(true);
          setCloudStatusMsg('Conectado ao Supabase Nuvem');
          if (stRes.data?.length) setStudents(stRes.data.map(extractRecord).filter(Boolean));
          if (prRes.data?.length) {
            const allPr = prRes.data.map(extractRecord).filter(Boolean);
            const schedRecord = allPr.find(x => x.id === SCHEDULES_CLOUD_ID);
            if (schedRecord && Array.isArray(schedRecord.schedules)) {
              setSchedules(schedRecord.schedules);
            }
            const cfgRecord = allPr.find(x => x.id === CONFIG_CLOUD_ID);
            if (cfgRecord && cfgRecord.config && typeof cfgRecord.config === 'object') {
              setConfig(normalizeConfig(cfgRecord.config));
            }
            const finRecord = allPr.find(x => x.id === FINANCES_STOCK_CLOUD_ID);
            if (finRecord && finRecord.masterFinance && typeof finRecord.masterFinance === 'object') {
              setMasterFinance(normalizeMasterFinance(finRecord.masterFinance));
            }
            const logRecord = allPr.find(x => x.id === AUDIT_LOGS_CLOUD_ID);
            if (logRecord && Array.isArray(logRecord.logs)) {
              setAuditLogs(logRecord.logs);
            }
            const realProfs = allPr.filter(
              x =>
                x.id !== SCHEDULES_CLOUD_ID &&
                x.id !== CONFIG_CLOUD_ID &&
                x.id !== AUDIT_LOGS_CLOUD_ID &&
                x.id !== FINANCES_STOCK_CLOUD_ID &&
                !x.isSystemConfig
            );
            if (realProfs.length) setProfessors(realProfs);
          }
          if (!preRes.error && preRes.data?.length) {
            setPreRegs(dedupePreRegs(preRes.data.map(extractRecord)));
          }
        } else {
          setCloudStatusMsg('Modo local (sem conexão com nuvem)');
        }
      } catch {
        setCloudStatusMsg('Modo local (sem conexão com nuvem)');
      } finally {
        setLoadingCloud(false);
      }
    }

    loadFromSupabase();

    try {
      channel = supabase
        .channel('krya-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'krya_students' }, (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldId = payload.old?.id;
            if (oldId) setStudents(prev => prev.filter(x => x.id !== oldId));
            return;
          }
          const rec = extractRecord(payload.new);
          if (rec?.id) {
            setStudents(prev => {
              const exists = prev.some(x => x.id === rec.id);
              return exists ? prev.map(x => x.id === rec.id ? rec : x) : [...prev, rec];
            });
          }
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'krya_professors' }, (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldId = payload.old?.id;
            if (
              oldId &&
              oldId !== SCHEDULES_CLOUD_ID &&
              oldId !== CONFIG_CLOUD_ID &&
              oldId !== AUDIT_LOGS_CLOUD_ID &&
              oldId !== FINANCES_STOCK_CLOUD_ID
            ) {
              setProfessors(prev => prev.filter(x => x.id !== oldId));
            }
            return;
          }
          const rec = extractRecord(payload.new);
          if (rec?.id === SCHEDULES_CLOUD_ID && Array.isArray(rec.schedules)) {
            setSchedules(rec.schedules);
            return;
          }
          if (rec?.id === CONFIG_CLOUD_ID && rec.config && typeof rec.config === 'object') {
            setConfig(normalizeConfig(rec.config));
            return;
          }
          if (rec?.id === FINANCES_STOCK_CLOUD_ID && rec.masterFinance && typeof rec.masterFinance === 'object') {
            setMasterFinance(normalizeMasterFinance(rec.masterFinance));
            return;
          }
          if (rec?.id === AUDIT_LOGS_CLOUD_ID && Array.isArray(rec.logs)) {
            setAuditLogs(rec.logs);
            return;
          }
          if (rec?.id && !rec.isSystemConfig) {
            setProfessors(prev => {
              const exists = prev.some(x => x.id === rec.id);
              return exists ? prev.map(x => x.id === rec.id ? rec : x) : [...prev, rec];
            });
          }
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: PREREGS_TABLE }, (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldToken = payload.old?.token;
            if (oldToken) setPreRegs(prev => prev.filter(x => x.token !== oldToken));
            return;
          }
          const rec = extractRecord(payload.new);
          if (rec?.token) {
            const normalized = { ...rec, used: isPreRegUsed(rec.used) };
            setPreRegs(prev => {
              const exists = prev.some(x => x.token === normalized.token);
              const updated = exists ? prev.map(x => x.token === normalized.token ? normalized : x) : [normalized, ...prev];
              return dedupePreRegs(updated);
            });
          }
        })
        .subscribe();
    } catch {}

    return () => {
      try {
        if (channel && supabase) supabase.removeChannel(channel);
      } catch {}
    };
  }, []);

  useEffect(() => {
    if (!initialUrlPreReg || !supabase) return;

    supabase
      .from(PREREGS_TABLE)
      .select('*')
      .eq('token', initialUrlPreReg.token)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!error && data) {
          const rec = extractRecord(data);
          const normalized = { ...rec, used: isPreRegUsed(rec.used) };
          setCompName(prev => prev || normalized.name || '');
          setCompPhone(prev => prev || normalized.phone || '');
          setCompEmail(prev => prev || normalized.email || '');
          setPreRegs(prev => {
            const exists = prev.some(p => p.token === normalized.token);
            const updated = exists ? prev.map(p => p.token === normalized.token ? normalized : p) : [normalized, ...prev];
            return dedupePreRegs(updated);
          });
        }
      })
      .catch(() => {});
  }, [initialUrlPreReg]);

  const saveConfig = async (nextConfig) => {
    const normalized = normalizeConfig(nextConfig);
    setConfig(normalized);
    safeWriteStorage('krya_config_v1', normalized);
    if (supabase) {
      const payload = {
        id: CONFIG_CLOUD_ID,
        isSystemConfig: true,
        config: normalized
      };
      const { error } = await supabase.from('krya_professors').upsert({
        id: CONFIG_CLOUD_ID,
        data: payload
      });
      if (error) {
        const { error: fallbackError } = await supabase.from('krya_professors').upsert(payload);
        if (fallbackError) {
          notifySyncError('Configuração salva no aparelho, mas falhou ao sincronizar na nuvem.');
        }
      }
    }
  };

  const saveSchedules = async (nextSchedules, logDescription = '') => {
    setSchedules(nextSchedules);
    safeWriteStorage('krya_schedules_v1', nextSchedules);
    if (supabase) {
      const payload = {
        id: SCHEDULES_CLOUD_ID,
        isSystemConfig: true,
        schedules: nextSchedules
      };
      const { error } = await supabase.from('krya_professors').upsert({
        id: SCHEDULES_CLOUD_ID,
        data: payload
      });
      if (error) {
        const { error: fallbackError } = await supabase.from('krya_professors').upsert(payload);
        if (fallbackError) {
          notifySyncError('Horário salvo no aparelho, mas falhou ao sincronizar na nuvem.');
        }
      }
    }
    if (logDescription) {
      await recordAuditLog('GRADE_HORARIOS', `${actorName} ${logDescription}`);
    }
  };

  const saveStudent = (st, auditMeta = null) => {
    studentSaveQueueRef.current = studentSaveQueueRef.current.then(async () => {
      const existing = studentsRef.current.find(x => x.id === st.id);
      const wasExisting = Boolean(existing);
      const mergedStudent = buildMergedStudent(existing, st);

      const nextList = studentsRef.current.some(x => x.id === mergedStudent.id)
        ? studentsRef.current.map(x => x.id === mergedStudent.id ? mergedStudent : x)
        : [...studentsRef.current, mergedStudent];

      studentsRef.current = nextList;
      setStudents(nextList);

      if (supabase) {
        const { error } = await supabase.from('krya_students').upsert({ id: mergedStudent.id, data: mergedStudent });
        if (error) {
          const { error: fallbackError } = await supabase.from('krya_students').upsert(mergedStudent);
          if (fallbackError) {
            notifySyncError(`Erro ao sincronizar aluno (${mergedStudent.name}): ${fallbackError.message || error.message}`);
          }
        }
      }

      if (auditMeta?.description) {
        await recordAuditLog(auditMeta.type || 'ALUNO', `${actorName} ${auditMeta.description}`);
      } else if (!wasExisting) {
        await recordAuditLog('CADASTRO_ALUNO', `${actorName} cadastrou o aluno ${mergedStudent.name} (${mergedStudent.code})`);
      }
    }).catch(() => {});

    return studentSaveQueueRef.current;
  };

  const deleteStudent = async (studentId) => {
    const targetStudent = studentsRef.current.find(s => s.id === studentId);
    const dependentsToUnlink = studentsRef.current.filter(
      s => s.familyRole === 'dependente' && s.familyTitularId === studentId
    );

    setStudents(prev =>
      prev
        .filter(x => x.id !== studentId)
        .map(s => {
          if (s.familyRole === 'dependente' && s.familyTitularId === studentId) {
            return {
              ...s,
              familyRole: 'individual',
              familyTitularId: '',
              familyPlanId: '',
              familyMembersNote: '',
              paymentStatus: 'Pendente',
              paidCompetence: '',
              pendingPaymentMethod: '',
              fee: s.category === 'Adultos (16+)' ? config.adultFee : config.kidsFee
            };
          }
          return s;
        })
    );

    if (supabase) {
      const { error } = await supabase.from('krya_students').delete().eq('id', studentId);
      if (error) {
        notifySyncError('Erro ao excluir aluno no Supabase.');
      }
      for (const dep of dependentsToUnlink) {
        const updatedDep = {
          ...dep,
          familyRole: 'individual',
          familyTitularId: '',
          familyPlanId: '',
          familyMembersNote: '',
          paymentStatus: 'Pendente',
          paidCompetence: '',
          pendingPaymentMethod: '',
          fee: dep.category === 'Adultos (16+)' ? config.adultFee : config.kidsFee
        };
        await supabase.from('krya_students').upsert({ id: updatedDep.id, data: updatedDep });
      }
    }

    if (targetStudent) {
      await recordAuditLog(
        'EXCLUSAO_ALUNO',
        `${actorName} excluiu o aluno ${targetStudent.name} (${targetStudent.code})`
      );
    }
  };

  const saveProfessor = async (prof, auditMeta = null) => {
    const existing = professorsRef.current.find(x => x.id === prof.id);
    const mergedProf = existing
      ? {
          ...existing,
          ...prof,
          birthDate: prof.birthDate !== undefined ? prof.birthDate : (existing.birthDate || ''),
          ratePerClass: prof.ratePerClass !== undefined ? Number(prof.ratePerClass) : (existing.ratePerClass ?? config.teacherClassRate ?? 36),
          taughtHistory: Array.isArray(prof.taughtHistory) ? prof.taughtHistory : (existing.taughtHistory || []),
          pendingTeacherCheckin: prof.pendingTeacherCheckin !== undefined ? prof.pendingTeacherCheckin : (existing.pendingTeacherCheckin || null),
          adminPermissions: getNormalizedAdminPermissions(prof),
          photo: prof.photo !== undefined ? prof.photo : (existing.photo || '')
        }
      : {
          ...prof,
          birthDate: prof.birthDate || '',
          ratePerClass: Number(prof.ratePerClass ?? config.teacherClassRate ?? 36),
          taughtHistory: Array.isArray(prof.taughtHistory) ? prof.taughtHistory : [],
          pendingTeacherCheckin: prof.pendingTeacherCheckin || null,
          adminPermissions: getNormalizedAdminPermissions(prof),
          photo: prof.photo || ''
        };

    const nextProfs = professorsRef.current.some(x => x.id === mergedProf.id)
      ? professorsRef.current.map(x => x.id === mergedProf.id ? mergedProf : x)
      : [...professorsRef.current, mergedProf];

    professorsRef.current = nextProfs;
    setProfessors(nextProfs);

    if (supabase) {
      const { error } = await supabase.from('krya_professors').upsert({ id: mergedProf.id, data: mergedProf });
      if (error) {
        const { error: fallbackError } = await supabase.from('krya_professors').upsert(mergedProf);
        if (fallbackError) {
          notifySyncError('Erro ao sincronizar equipe com o Supabase.');
        }
      }
    }

    if (auditMeta?.description) {
      await recordAuditLog(auditMeta.type || 'EQUIPE', `${actorName} ${auditMeta.description}`);
    }
  };

  const deleteProfessor = async (profId) => {
    const targetProf = professorsRef.current.find(p => p.id === profId);
    const nextProfs = professorsRef.current.filter(x => x.id !== profId);
    professorsRef.current = nextProfs;
    setProfessors(nextProfs);
    if (supabase) {
      const { error } = await supabase.from('krya_professors').delete().eq('id', profId);
      if (error) {
        notifySyncError('Erro ao excluir membro da equipe no Supabase.');
      }
    }
    if (targetProf) {
      await recordAuditLog(
        'EXCLUSAO_EQUIPE',
        `${actorName} excluiu ${targetProf.name} (${getStaffRoleLabel(targetProf.role)})`
      );
    }
  };

  const savePreReg = async (pr) => {
    const normalized = { ...pr, used: isPreRegUsed(pr.used) };
    setPreRegs(prev => {
      const exists = prev.some(x => x.token === normalized.token);
      const updated = exists ? prev.map(x => x.token === normalized.token ? normalized : x) : [normalized, ...prev];
      return dedupePreRegs(updated);
    });
    if (supabase) {
      const { error } = await supabase.from(PREREGS_TABLE).upsert({
        token: normalized.token,
        name: normalized.name,
        phone: normalized.phone,
        email: normalized.email,
        used: normalized.used
      });
      if (error) {
        const { error: fallbackError } = await supabase.from(PREREGS_TABLE).upsert({ token: normalized.token, data: normalized });
        if (fallbackError) {
          notifySyncError('Erro ao sincronizar pré-cadastro com o Supabase.');
        }
      }
    }
  };

  const deletePreReg = async (token) => {
    const targetPr = preRegs.find(p => p.token === token);
    setPreRegs(prev => prev.filter(x => x.token !== token));
    if (supabase) {
      const { error } = await supabase.from(PREREGS_TABLE).delete().eq('token', token);
      if (error) {
        notifySyncError('Erro ao excluir pré-cadastro no Supabase.');
      }
    }
    if (targetPr) {
      await recordAuditLog(
        'EXCLUSAO_PRE_CADASTRO',
        `${actorName} excluiu o pré-cadastro de ${targetPr.name} (${targetPr.token})`
      );
    }
  };

  const activateStudentFromPreReg = async (pr) => {
    const code = generateUniqueStudentCode(pr.name, 26, students, pr.generatedCode);
    const generatedPass = String(Math.floor(100000 + Math.random() * 900000));

    const newStudent = {
      id: generateUniqueId(code),
      code,
      password: generatedPass,
      name: pr.name,
      email: pr.email || '',
      phone: pr.phone || '',
      birthDate: '2000-01-01',
      age: 26,
      category: 'Adultos (16+)',
      beltId: 'branca',
      degrees: 0,
      classesInCurrentDegree: 0,
      monthsInBelt: 0,
      behavioral: { rel: false, comp: false, notas: false, hab: false },
      guardianName: '',
      guardianFullName: '',
      guardianCpf: '',
      guardianRg: '',
      guardianPhone: '',
      studentConductAgreed: true,
      hasSpecialCondition: false,
      specialConditionDesc: '',
      medicalReportPhoto: '',
      medicalReportDeadlineMs: null,
      address: 'Porto Alegre, RS',
      dueDay: 5,
      fee: config.adultFee,
      creditBalance: 0,
      lastPaidDate: '',
      lastPaidAmount: '',
      paymentStatus: 'Pendente',
      paidCompetence: '',
      pendingPaymentMethod: '',
      lastPaymentMethod: '',
      status: 'Ativo',
      familyRole: 'individual',
      familyPlanId: '',
      familyTitularId: '',
      familyMembersNote: '',
      familyRequest: null,
      pendingCheckin: null,
      attendanceHistory: [],
      isPromotedAdmin: false,
      adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
      photo: ''
    };

    await saveStudent(newStudent, {
      type: 'ATIVACAO_ALUNO',
      description: `ativou a ficha do aluno ${newStudent.name} (${newStudent.code}) via pré-cadastro ${pr.token}`
    });
    await savePreReg({ ...pr, used: true, generatedCode: code });
    setEditingPreReg(null);
    setConfirmDelete(false);
    openAdminStudentFicha(newStudent);
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setLoginError('');
    setPromotedPanelMode('student');
    setStudentTab('meu_perfil');
    setTeamSearch('');
    setAdminView('menu');
    setAdminGlobalSearch('');
    setAdminOnlyPendingFilter(false);
    setCreatedPreRegShare(null);
    const user = loginInput.trim();
    const pass = passInput.trim();

    if (!user || !pass) {
      setLoginError('Informe seu login/código/e-mail e senha para entrar.');
      return;
    }

    if (user.toLowerCase() === 'master' && pass === config.masterPass) {
      setLoggedProfId(null);
      setRole('master'); setActiveTab('alunos'); setSelectedFolder(null); return;
    }

    const foundStaff = professors.find(
      p => p.login && p.login.toLowerCase() === user.toLowerCase() && p.password === pass
    );
    if (foundStaff) {
      setLoggedProfId(foundStaff.id);
      if (foundStaff.role === 'admin' || foundStaff.role === 'reception_admin') {
        setRole(foundStaff.role);
        setAdminView('menu');
        setActiveTab('alunos');
        setSelectedFolder(null);
      } else {
        setProfTab('chamada');
        setRole('prof');
      }
      return;
    }

    if (user.toLowerCase() === 'admin' && pass === config.adminPass) {
      setLoggedProfId(null);
      setRole('admin'); setAdminView('menu'); setActiveTab('alunos'); setSelectedFolder(null); return;
    }

    if (user.toLowerCase() === 'prof' && pass === config.profPass) {
      setLoggedProfId(null);
      setProfTab('chamada');
      setRole('prof');
      return;
    }

    const found = students.find(
      s => s.code.toLowerCase() === user.toLowerCase() || (s.email && s.email.toLowerCase() === user.toLowerCase())
    );
    if (found && pass === found.password) {
      setLoggedStudentId(found.id);
      setPromotedPanelMode('student');
      setStudentTab('meu_perfil');
      setAdminView('menu');
      setRole('student');
      return;
    }
    setLoginError('Login ou senha inválidos. Verifique seu código de aluno ou senha da equipe.');
  };

  const handleRecoverPassword = async (e) => {
    e.preventDefault();
    setForgotError('');
    setRecoveredStudent(null);
    const emailClean = forgotEmail.trim().toLowerCase();
    const verifierClean = forgotVerifier.trim();
    if (!emailClean || !verifierClean) return;

    setSearchingRecovery(true);
    try {
      let candidates = students.filter(
        s => s.email && s.email.trim().toLowerCase() === emailClean
      );

      if (candidates.length === 0 && supabase) {
        const { data } = await supabase
          .from('krya_students')
          .select('*')
          .ilike('email', emailClean);
        if (data?.length) {
          candidates = data.map(extractRecord).filter(Boolean);
        } else {
          const { data: allData } = await supabase.from('krya_students').select('*');
          if (allData?.length) {
            const parsedAll = allData.map(extractRecord).filter(Boolean);
            setStudents(parsedAll);
            candidates = parsedAll.filter(
              s => s.email && s.email.trim().toLowerCase() === emailClean
            );
          }
        }
      }

      const found = candidates.find(s => {
        const phoneDigits = (s.phone || '').replace(/\D/g, '');
        const last4 = phoneDigits.slice(-4);
        const matchesBirth = Boolean(s.birthDate && s.birthDate === verifierClean);
        const matchesPhone4 = Boolean(last4.length === 4 && verifierClean.replace(/\D/g, '') === last4);
        return matchesBirth || matchesPhone4;
      });

      if (found) {
        setRecoveredStudent(found);
      } else {
        setForgotError('Dados não conferem. Confira o e-mail e a data de nascimento (AAAA-MM-DD) ou os 4 últimos dígitos do WhatsApp.');
      }
    } finally {
      setSearchingRecovery(false);
    }
  };

  const handleCreatePreReg = async (e) => {
    e.preventDefault();
    if (!newPreName.trim()) return;
    const token = 'KRYA-' + Math.floor(1000 + Math.random() * 9000);
    const pr = {
      token,
      name: newPreName.trim(),
      phone: newPrePhone.trim(),
      email: newPreEmail.trim(),
      createdAt: new Date().toLocaleDateString('pt-BR'),
      used: false
    };
    await savePreReg(pr);
    await recordAuditLog('PRE_CADASTRO', `${actorName} gerou pré-cadastro para ${pr.name} (${pr.token})`);
    setNewPreName(''); setNewPrePhone(''); setNewPreEmail('');
    setShowPreRegModal(false);
    if (role === 'admin' || role === 'reception_admin' || (role === 'student' && promotedPanelMode === 'admin')) {
      setCreatedPreRegShare(pr);
      setAdminView('menu');
    } else {
      handleSelectTab('precadastro');
      notifyInfoToast(`Pré-cadastro criado para ${pr.name}!`);
    }
  };

  const handleCepLookup = async (cepVal) => {
    const clean = cepVal.replace(/\D/g, '');
    setCompCep(clean);
    if (clean.length === 8) {
      try {
        const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
        const data = await res.json();
        if (!data.erro) {
          setCompAddress(`${data.logradouro}, ${data.bairro} - ${data.localidade}/${data.uf}`);
        }
      } catch {}
    }
  };

  const handleFinishPreReg = async (e) => {
    e.preventDefault();
    if (!compBirth || !compAcceptedTerms) return;

    const age = calculateAge(compBirth);
    if (age === null) return;
    const isMinor = age < 18;
    if (
      isMinor &&
      (
        !compGuardianName.trim() ||
        !isValidCpfInput(compGuardianCpf) ||
        !isValidRgInput(compGuardianRg) ||
        !compGuardianPhone.trim() ||
        !compStudentConductAgreed
      )
    ) {
      return;
    }
    if (compHasSpecialCondition && !compSpecialConditionDesc.trim()) {
      return;
    }

    const pr =
      preRegs.find(p => p.token === activePreRegToken) ||
      urlPreRegFallback ||
      (activePreRegToken ? { token: activePreRegToken, name: compName, phone: compPhone, email: compEmail, used: false } : null);

    if (!pr || isPreRegUsed(pr.used) || submittingPreReg) return;

    setSubmittingPreReg(true);
    try {
      const finalName = compName.trim() || pr.name || 'Aluno Krya';
      const finalPhone = compPhone.trim() || pr.phone || '';
      const finalEmail = compEmail.trim() || pr.email || '';
      const category = getCategoryFromAge(age, compBirth);
      const isAdultGrad = category === 'Adultos (16+)';
      const fee = isAdultGrad ? config.adultFee : config.kidsFee;
      const code = generateUniqueStudentCode(finalName, age, students);
      const generatedPass = String(Math.floor(100000 + Math.random() * 900000));
      const nowMs = Date.now();
      const acceptedAt = new Date(nowMs).toLocaleString('pt-BR');
      const acceptedIso = new Date(nowMs).toISOString();
      const deadlineMs = compHasSpecialCondition
        ? nowMs + MEDICAL_REPORT_GRACE_DAYS * 24 * 60 * 60 * 1000
        : null;
      const guardianCleanName = compGuardianName.trim();
      const acceptedBy = isMinor ? `${guardianCleanName} (Responsável) + ${finalName} (Aluno/Juvenil)` : finalName;

      const newStudent = {
        id: generateUniqueId(code),
        code,
        password: generatedPass,
        name: finalName,
        email: finalEmail,
        phone: finalPhone,
        birthDate: compBirth,
        age,
        category,
        beltId: 'branca',
        degrees: 0,
        classesInCurrentDegree: 0,
        monthsInBelt: 0,
        behavioral: { rel: false, comp: false, notas: false, hab: false },
        guardianName: isMinor ? guardianCleanName : '',
        guardianFullName: isMinor ? guardianCleanName : '',
        guardianCpf: isMinor ? compGuardianCpf.trim() : '',
        guardianRg: isMinor ? compGuardianRg.trim() : '',
        guardianPhone: isMinor ? compGuardianPhone.trim() : '',
        studentConductAgreed: isMinor ? Boolean(compStudentConductAgreed) : true,
        hasSpecialCondition: Boolean(compHasSpecialCondition),
        specialConditionDesc: compHasSpecialCondition ? compSpecialConditionDesc.trim() : '',
        medicalReportPhoto: compHasSpecialCondition ? compMedicalReportPhoto : '',
        medicalReportDeadlineMs: deadlineMs,
        address: `${compAddress}${compNumber ? ', nº ' + compNumber : ''}`,
        dueDay: Number(compDueDay),
        fee,
        creditBalance: 0,
        lastPaidDate: '',
        lastPaidAmount: '',
        paymentStatus: 'Pendente',
        paidCompetence: '',
        pendingPaymentMethod: '',
        lastPaymentMethod: '',
        status: 'Ativo',
        familyRole: 'individual',
        familyPlanId: '',
        familyTitularId: '',
        familyMembersNote: '',
        familyRequest: compWantFamily
          ? { planId: compFamilyPlanId, membersText: compFamilyMembers.trim(), status: 'pending' }
          : null,
        pendingCheckin: null,
        attendanceHistory: [],
        isPromotedAdmin: false,
        adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
        termsAccepted: true,
        termsAcceptedAt: acceptedAt,
        termsAcceptedIso: acceptedIso,
        termsAcceptedBy: acceptedBy,
        photo: compPhoto
      };

      const specialLogNote = compHasSpecialCondition
        ? (compMedicalReportPhoto
            ? ' [Condição Especial + Laudo Anexado]'
            : ` [Condição Especial • Prazo 30d p/ Laudo até ${new Date(deadlineMs).toLocaleDateString('pt-BR')}]`)
        : '';

      await saveStudent(newStudent, {
        type: 'CADASTRO_ALUNO',
        description: `concluiu o cadastro do aluno ${newStudent.name} (${newStudent.code})${specialLogNote}`
      });
      await savePreReg({
        ...pr,
        name: finalName,
        phone: finalPhone,
        email: finalEmail,
        used: true,
        generatedCode: code
      });
      setCompletedCredentials({
        name: newStudent.name,
        phone: newStudent.phone,
        guardianPhone: newStudent.guardianPhone,
        isMinor,
        code,
        password: generatedPass,
        studentId: newStudent.id
      });
    } finally {
      setSubmittingPreReg(false);
    }
  };

  const onlyProfessors = useMemo(
    () => professors.filter(p => p.role !== 'admin' && p.role !== 'reception_admin'),
    [professors]
  );

  const pendingPreRegs = useMemo(
    () => dedupePreRegs(preRegs).filter(p => !isPreRegUsed(p.used)),
    [preRegs]
  );

  const todayBirthdays = useMemo(
    () => students.filter(s => isBirthdayToday(s.birthDate)),
    [students]
  );

  const upcomingBirthdays = useMemo(
    () => students
      .map(s => ({ student: s, days: getDaysUntilBirthday(s.birthDate) }))
      .filter(x => x.days !== null && x.days >= 1 && x.days <= 7)
      .sort((a, b) => a.days - b.days),
    [students]
  );

  const allPendingCheckinStudents = useMemo(
    () => students.filter(s => Boolean(s.pendingCheckin?.scheduleId)),
    [students]
  );

  const pendingTeacherCheckinProfs = useMemo(
    () => professors.filter(p => Boolean(p.pendingTeacherCheckin?.scheduleId)),
    [professors]
  );

  const activeStaffSchedule = useMemo(
    () => schedules.find(sc => sc.id === staffActiveScheduleId) || schedules[0] || null,
    [schedules, staffActiveScheduleId]
  );

  const checkinsForActiveSchedule = useMemo(
    () => allPendingCheckinStudents.filter(s => s.pendingCheckin?.scheduleId === activeStaffSchedule?.id),
    [allPendingCheckinStudents, activeStaffSchedule]
  );

  const teamMembers = useMemo(() => {
    const activeStudents = [...students]
      .filter(s => s.status !== 'Inativo')
      .sort(compareByGraduationDesc);

    if (teamCategoryFilter === 'professores') {
      return onlyProfessors.map(p => ({ kind: 'prof', data: p }));
    }
    if (teamCategoryFilter === 'adultos') {
      return activeStudents
        .filter(s => s.category === 'Adultos (16+)')
        .map(s => ({ kind: 'student', data: s }));
    }
    if (teamCategoryFilter === 'kids') {
      return activeStudents
        .filter(s => isKidsOrJuvenilCategory(s.category))
        .map(s => ({ kind: 'student', data: s }));
    }
    if (teamCategoryFilter === 'baby_kids') {
      return activeStudents
        .filter(s => s.category === 'Baby Kids (4-6)')
        .map(s => ({ kind: 'student', data: s }));
    }
    return [
      ...onlyProfessors.map(p => ({ kind: 'prof', data: p })),
      ...activeStudents.map(s => ({ kind: 'student', data: s }))
    ];
  }, [students, onlyProfessors, teamCategoryFilter]);

  const searchNorm = normalizeSearchText(search);
  const adminGlobalSearchNorm = normalizeSearchText(adminGlobalSearch);
  const teamSearchNorm = normalizeSearchText(teamSearch);

  const openAdminStudentFicha = (targetStudent) => {
    const eff = getEffectiveFinancialState(targetStudent, students, config.dueToleranceDays);
    setEditingStudent({
      ...targetStudent,
      paymentStatus: eff.paymentStatus
    });
    setConfirmDelete(false);
  };

  const renderAdminStudentCard = (targetStudent) => {
    const fin = getEffectiveFinancialState(targetStudent, students, config.dueToleranceDays);
    const hasPendingIssue =
      fin.isBlocked ||
      fin.paymentStatus !== 'Em dia' ||
      (targetStudent.hasSpecialCondition && !fin.hasMedicalReport) ||
      !targetStudent.termsAccepted;

    return (
      <div
        key={targetStudent.id}
        onClick={() => openAdminStudentFicha(targetStudent)}
        className={`w-full bg-slate-900 hover:bg-slate-800/90 border rounded-2xl p-3.5 flex items-center justify-between gap-2.5 text-left transition cursor-pointer ${
          hasPendingIssue ? 'border-amber-500/40' : 'border-slate-800 hover:border-amber-500/50'
        }`}
      >
        <div
          onClick={() => openAdminStudentFicha(targetStudent)}
          className="flex items-center gap-3 min-w-0 flex-1"
        >
          {targetStudent.photo ? (
            <img src={targetStudent.photo} alt={targetStudent.name} className="w-12 h-12 rounded-full object-cover border border-amber-500/30 shrink-0" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center font-bold text-amber-400 shrink-0">
              {targetStudent.name[0]}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="font-bold text-sm text-white truncate flex items-center gap-1.5 hover:text-amber-300 transition">
              <span className="truncate underline decoration-amber-500/40 underline-offset-2">{targetStudent.name}</span>
              {isBirthdayToday(targetStudent.birthDate) && <span>🎂</span>}
            </div>
            <div className="text-xs text-slate-400 truncate">
              {targetStudent.code} • Faixa {targetStudent.beltId} ({targetStudent.degrees}º) • Venc. dia {targetStudent.dueDay}
            </div>
            <div className="flex flex-wrap gap-1 mt-1">
              {fin.isBlocked && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
                  {fin.isOverdue ? 'Mensalidade Vencida' : 'Bloqueado / Inativo'}
                </span>
              )}
              {targetStudent.hasSpecialCondition && !fin.hasMedicalReport && (
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  fin.medicalReportExpired
                    ? 'bg-red-500/20 text-red-300 border-red-500/30'
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                }`}>
                  {fin.medicalReportExpired ? 'Laudo Vencido' : `Laudo (${fin.medicalReportDaysRemaining}d)`}
                </span>
              )}
              {!targetStudent.termsAccepted && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  Termo Pendente
                </span>
              )}
              {!hasPendingIssue && (
                <span className="text-[10px] text-amber-300">
                  Toque no nome ou na engrenagem para abrir ficha
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${
            fin.paymentStatus === 'Em dia'
              ? 'bg-emerald-500/15 text-emerald-400'
              : fin.paymentStatus === 'Vencido'
              ? 'bg-red-500/20 text-red-300 border border-red-500/40'
              : fin.paymentStatus === 'Aguardando aprovação'
              ? 'bg-blue-500/15 text-blue-300'
              : 'bg-amber-500/15 text-amber-300'
          }`}>
            {fin.paymentStatus === 'Aguardando aprovação' ? 'Em análise' : fin.paymentStatus}
          </span>
          <button
            type="button"
            title="Abrir ficha cadastral do aluno"
            onClick={(e) => {
              e.stopPropagation();
              openAdminStudentFicha(targetStudent);
            }}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-amber-500 text-amber-400 hover:text-slate-950 border border-slate-700 transition"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  const renderCreatedPreRegBanner = () => {
    if (!createdPreRegShare) return null;
    return (
      <div className="bg-emerald-950/90 border-2 border-emerald-500 rounded-3xl p-4 space-y-3 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-emerald-300 font-black text-sm">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>Pré-cadastro de {createdPreRegShare.name} pronto!</span>
          </div>
          <button
            type="button"
            onClick={() => setCreatedPreRegShare(null)}
            className="p-1 rounded-lg bg-emerald-900/60 text-emerald-200 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-emerald-100/90">
          Envie agora o link exclusivo para <strong>{createdPreRegShare.name}</strong> preencher a ficha de matrícula:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <a
            href={buildPreRegWhatsAppLink(createdPreRegShare)}
            target="_blank"
            rel="noreferrer"
            onClick={() => setCreatedPreRegShare(null)}
            className="py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs text-center shadow transition"
          >
            Enviar Link Agora no WhatsApp
          </a>
          <button
            type="button"
            onClick={() => copyWithFeedback(buildPreRegLink(createdPreRegShare), 'Link de matrícula copiado!')}
            className="py-3 px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-emerald-200 font-bold text-xs flex items-center justify-center gap-1.5 transition"
          >
            <Copy className="w-4 h-4" /> Copiar Link
          </button>
        </div>
      </div>
    );
  };

  const renderBirthdayBanner = (showUpcoming = false) => {
    if (todayBirthdays.length === 0 && (!showUpcoming || upcomingBirthdays.length === 0)) {
      return null;
    }

    return (
      <div className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-3.5 space-y-2.5">
        {todayBirthdays.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
              <span>🎂</span>
              {todayBirthdays.length === 1
                ? 'Aniversariante do Dia!'
                : `Aniversariantes do Dia (${todayBirthdays.length})!`}
            </div>
            {todayBirthdays.map(st => {
              const turning = getTurningAge(st.birthDate, st.age);
              const guardianLabel = st.guardianFullName || st.guardianName;
              return (
                <div
                  key={st.id}
                  className="bg-slate-900/90 border border-amber-500/30 rounded-xl p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-white truncate">
                      {st.name} <span className="text-amber-400">({turning} anos)</span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {st.category}{guardianLabel ? ` • Resp.: ${guardianLabel}` : ''}
                    </div>
                  </div>
                  <a
                    href={buildBirthdayWhatsAppLink(st)}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shrink-0 transition"
                  >
                    Mandar Parabéns
                  </a>
                </div>
              );
            })}
          </div>
        )}

        {showUpcoming && upcomingBirthdays.length > 0 && (
          <div className={todayBirthdays.length > 0 ? 'pt-2 border-t border-amber-500/20' : ''}>
            <div className="text-[11px] font-bold text-slate-300 mb-1">
              🎉 Próximos 7 dias:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {upcomingBirthdays.map(({ student: st, days }) => (
                <span
                  key={st.id}
                  className="text-[11px] bg-slate-900 border border-slate-700 text-slate-200 px-2.5 py-1 rounded-lg"
                >
                  <strong>{st.name.split(' ')[0]}</strong> • {formatBirthDayMonth(st.birthDate)} ({days === 1 ? 'amanhã' : `em ${days} dias`})
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderInstallModal = () => {
    if (!showInstallModal) return null;
    return (
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
        <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base text-amber-400 flex items-center gap-2">
              <Download className="w-4 h-4" /> Instalar App Krya BJJ
            </h3>
            <button
              type="button"
              onClick={() => setShowInstallModal(false)}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isIOS ? (
            <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
              <p>Para instalar no <strong>iPhone (Safari)</strong>:</p>
              <ol className="list-decimal list-inside space-y-1.5 text-slate-200">
                <li>Toque no botão <strong>Compartilhar</strong> (quadrado com seta para cima) na barra inferior do Safari.</li>
                <li>Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.</li>
                <li>Toque em <strong>Adicionar</strong> no canto superior direito.</li>
              </ol>
            </div>
          ) : (
            <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
              <p>Para instalar no <strong>Android (Chrome)</strong>:</p>
              <ol className="list-decimal list-inside space-y-1.5 text-slate-200">
                <li>Toque nos <strong>3 pontinhos (⋮)</strong> no canto superior direito do navegador.</li>
                <li>Toque em <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.</li>
                <li>Confirme em <strong>Instalar</strong>.</li>
              </ol>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowInstallModal(false)}
            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
          >
            Entendi
          </button>
        </div>
      </div>
    );
  };

  if (role === 'complete_prereg') {
    const pr =
      preRegs.find(p => p.token === activePreRegToken) ||
      urlPreRegFallback ||
      (activePreRegToken ? { token: activePreRegToken, name: compName, phone: compPhone, email: compEmail, used: false } : null);

    const previewAge = calculateAge(compBirth);
    const previewCat = previewAge !== null ? getCategoryFromAge(previewAge, compBirth) : 'Preencha a data de nascimento';
    const previewFee = previewCat === 'Adultos (16+)' ? config.adultFee : config.kidsFee;
    const previewProportional = previewAge !== null ? calculateProportionalFee(previewFee, compDueDay) : { isProportional: false };
    const isMinor = previewAge !== null && previewAge < 18;
    const completedStudentObj = completedCredentials
      ? students.find(s => s.id === completedCredentials.studentId)
      : null;

    const allRequiredFilled =
      Boolean(compName.trim()) &&
      Boolean(compPhone.trim()) &&
      Boolean(compEmail.trim()) &&
      Boolean(compBirth) &&
      previewAge !== null &&
      Boolean(compAddress.trim()) &&
      Boolean(compNumber.trim()) &&
      compAcceptedTerms &&
      (!isMinor || (
        Boolean(compGuardianName.trim()) &&
        isValidCpfInput(compGuardianCpf) &&
        isValidRgInput(compGuardianRg) &&
        Boolean(compGuardianPhone.trim()) &&
        compStudentConductAgreed
      )) &&
      (!compHasSpecialCondition || Boolean(compSpecialConditionDesc.trim())) &&
      (!compWantFamily || Boolean(compFamilyMembers.trim()));

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 p-4 flex items-center justify-center">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo-krya.jpg"
                alt="Krya BJJ"
                className="w-10 h-10 rounded-xl object-contain bg-black border border-amber-500/30 p-0.5 shrink-0"
              />
              <span className="font-bold tracking-wide text-base">KRYA BJJ — Ficha Cadastral</span>
            </div>
            <button
              onClick={() => { setCompletedCredentials(null); handleLogout(); }}
              className="text-xs text-slate-400 hover:text-white"
            >
              Voltar ao Login
            </button>
          </div>

          {!pr ? (
            <div className="text-center py-8">
              <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3" />
              <h2 className="font-bold text-lg">Link inválido ou expirado</h2>
              <p className="text-sm text-slate-400 mt-1">Solicite um novo link de pré-cadastro na recepção da Krya BJJ.</p>
            </div>
          ) : completedCredentials ? (
            <div className="text-center py-4 space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold text-white">Cadastro Salvo com Sucesso!</h2>
              <p className="text-sm text-slate-300">
                Seja bem-vindo(a) à <strong>Krya BJJ</strong>, {completedCredentials.name}. Guarde seu login e senha abaixo:
              </p>
              <div className="bg-slate-950 border border-amber-500/40 rounded-xl p-4 space-y-2 text-left">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Login / Código:</span>
                  <span className="font-mono font-bold text-amber-400 text-base">{completedCredentials.code}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Senha de Acesso:</span>
                  <span className="font-mono font-bold text-emerald-400 text-base">{completedCredentials.password}</span>
                </div>
              </div>

              <div className="space-y-2">
                {completedCredentials.isMinor && completedStudentObj && (
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={buildTermWhatsAppLink(
                        completedCredentials.guardianPhone || completedCredentials.phone,
                        completedStudentObj,
                        'Responsável Legal'
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="py-2.5 px-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-200 font-bold text-xs text-center transition"
                    >
                      Termo p/ Responsável
                    </a>
                    <a
                      href={buildTermWhatsAppLink(
                        completedCredentials.phone,
                        completedStudentObj,
                        'Aluno / Juvenil'
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="py-2.5 px-2 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/50 text-blue-200 font-bold text-xs text-center transition"
                    >
                      Termo p/ Aluno
                    </a>
                  </div>
                )}

                <a
                  href={buildCredentialsWhatsAppLink(
                    completedCredentials.phone,
                    completedCredentials.name,
                    completedCredentials.code,
                    completedCredentials.password
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition"
                >
                  Enviar / Salvar Acesso no WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    copyWithFeedback(
                      `Krya BJJ - Login: ${completedCredentials.code} | Senha: ${completedCredentials.password}`,
                      'Login e senha copiados!',
                      setCopiedCreds
                    );
                    setTimeout(() => setCopiedCreds(false), 2500);
                  }}
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-2"
                >
                  {copiedCreds ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-amber-400" />}
                  {copiedCreds ? 'Login e Senha Copiados!' : 'Copiar Login e Senha'}
                </button>
                <button
                  onClick={() => {
                    setLoggedStudentId(completedCredentials.studentId);
                    setPromotedPanelMode('student');
                    setStudentTab('meu_perfil');
                    setCompletedCredentials(null);
                    setRole('student');
                    try {
                      if (typeof window !== 'undefined' && window.history?.replaceState) {
                        window.history.replaceState({}, '', window.location.pathname);
                      }
                    } catch {}
                  }}
                  className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition"
                >
                  Entrar no Meu Painel Agora
                </button>
              </div>
            </div>
          ) : isPreRegUsed(pr.used) ? (
            <div className="text-center py-8 space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
              <h2 className="font-bold text-lg">Este link já foi utilizado</h2>
              <p className="text-sm text-slate-400">O cadastro de <strong>{pr.name}</strong> já está ativo.</p>
              <button
                onClick={handleLogout}
                className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
              >
                Ir para a Tela de Login
              </button>
            </div>
          ) : (
            <form onSubmit={handleFinishPreReg} className="space-y-3.5">
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-xs">
                <div className="text-amber-400 font-semibold">Pré-cadastro ({pr.token})</div>
                <p className="text-slate-400 mt-0.5">Preencha todos os campos obrigatórios (incluindo a data de nascimento) e aceite o termo para finalizar.</p>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Nome Completo do Aluno *</label>
                <input
                  type="text"
                  required
                  value={compName}
                  onChange={(e) => setCompName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">WhatsApp do Aluno *</label>
                  <input
                    type="text"
                    required
                    value={compPhone}
                    onChange={(e) => setCompPhone(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">E-mail *</label>
                  <input
                    type="email"
                    required
                    value={compEmail}
                    onChange={(e) => setCompEmail(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Foto do Aluno (Opcional)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    if (e.target.files?.[0]) setCompPhoto(await compressImage(e.target.files[0], 300, 0.75));
                  }}
                  className="text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Data de Nascimento *</label>
                <input
                  type="date"
                  required
                  value={compBirth}
                  onChange={(e) => setCompBirth(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
                />
                {previewAge !== null ? (
                  <>
                    <div className="mt-1.5 flex justify-between text-xs bg-slate-800/70 px-3 py-1.5 rounded-lg">
                      <span className="text-amber-300 font-medium">{previewCat} ({previewAge} anos)</span>
                      <span className="text-emerald-400 font-bold">Mensalidade: R$ {previewFee},00</span>
                    </div>
                    {previewProportional.isProportional && (
                      <div className="mt-1 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-lg">
                        Proporcional estimado ({previewProportional.days} dias até {previewProportional.nextDueDateStr}): <strong>R$ {previewProportional.amount},00</strong>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-[11px] text-amber-300 mt-1">
                    Informe uma data de nascimento válida (mínimo 4 anos, sem data futura) para identificar a categoria.
                  </p>
                )}
              </div>

              {isMinor && (
                <div className="bg-slate-950 border border-amber-500/40 rounded-xl p-3 space-y-2.5">
                  <div className="text-xs font-bold text-amber-400">
                    Dados do Responsável Legal (Menor de 18 Anos) *
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Nome Completo do Responsável *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ex.: Gabriela Campos de Oliveira"
                      value={compGuardianName}
                      onChange={(e) => setCompGuardianName(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">CPF do Responsável *</label>
                      <input
                        type="text"
                        required
                        placeholder="000.000.000-00"
                        value={compGuardianCpf}
                        onChange={(e) => setCompGuardianCpf(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                      />
                      {compGuardianCpf.trim() && !isValidCpfInput(compGuardianCpf) && (
                        <span className="text-[10px] text-red-400">Informe um CPF válido (11 dígitos)</span>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">RG do Responsável *</label>
                      <input
                        type="text"
                        required
                        placeholder="0000000000"
                        value={compGuardianRg}
                        onChange={(e) => setCompGuardianRg(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                      />
                      {compGuardianRg.trim() && !isValidRgInput(compGuardianRg) && (
                        <span className="text-[10px] text-red-400">Informe um RG válido</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">WhatsApp do Responsável *</label>
                    <input
                      type="text"
                      required
                      placeholder="(51) 99999-9999"
                      value={compGuardianPhone}
                      onChange={(e) => setCompGuardianPhone(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">CEP *</label>
                  <input
                    type="text"
                    required
                    maxLength={8}
                    placeholder="90000000"
                    value={compCep}
                    onChange={(e) => handleCepLookup(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs text-slate-400 mb-1">Número / Complemento *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex.: 120 - Apto 302"
                    value={compNumber}
                    onChange={(e) => setCompNumber(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Endereço Completo *</label>
                <input
                  type="text"
                  required
                  placeholder="Rua, Bairro, Cidade/UF"
                  value={compAddress}
                  onChange={(e) => setCompAddress(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Melhor Dia de Vencimento da Mensalidade *</label>
                <div className="grid grid-cols-5 gap-2">
                  {[5, 10, 15, 20, 25].map(d => (
                    <button
                      type="button"
                      key={d}
                      onClick={() => setCompDueDay(d)}
                      className={`py-2 rounded-xl text-sm font-bold border ${
                        compDueDay === d
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-950 text-slate-300 border-slate-800'
                      }`}
                    >
                      Dia {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-bold text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={compWantFamily}
                    onChange={(e) => setCompWantFamily(e.target.checked)}
                    className="rounded accent-amber-500"
                  />
                  Quero solicitar Plano Familiar (2 a 4 pessoas)
                </label>

                {compWantFamily && (
                  <div className="space-y-2 pt-1">
                    <select
                      value={compFamilyPlanId}
                      onChange={(e) => setCompFamilyPlanId(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                    >
                      {FAMILY_PLANS.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} — R$ {p.fee},00
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required={compWantFamily}
                      placeholder="Nome dos familiares que treinam juntos *"
                      value={compFamilyMembers}
                      onChange={(e) => setCompFamilyMembers(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                    />
                    <p className="text-[11px] text-slate-400">
                      O pedido será analisado e aprovado pela administração da Krya BJJ antes de liberar o pagamento.
                    </p>
                  </div>
                )}
              </div>

              <div className="bg-slate-950 border border-amber-500/40 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                  <FileText className="w-4 h-4 shrink-0" />
                  Termo de Responsabilidade e Conduta — Krya BJJ
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] text-slate-400 font-semibold">
                    Condição física / deficiência:
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCompHasSpecialCondition(false);
                        setCompSpecialConditionDesc('');
                        setCompMedicalReportPhoto('');
                      }}
                      className={`py-2.5 px-2.5 rounded-xl text-xs font-bold border text-center transition ${
                        !compHasSpecialCondition
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      Sem Deficiência (Pula Laudo)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompHasSpecialCondition(true)}
                      className={`py-2.5 px-2.5 rounded-xl text-xs font-bold border text-center transition ${
                        compHasSpecialCondition
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-500/40'
                      }`}
                    >
                      Tem Deficiência / Condição Especial
                    </button>
                  </div>

                  {compHasSpecialCondition && (
                    <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3 space-y-2.5 text-xs">
                      <p className="text-[11px] text-amber-200 leading-relaxed">
                        Para deficiência ou condição especial (ex.: TDAH, TEA, Síndrome de Down etc.), você pode finalizar agora para treinar sob cuidado e tem <strong>30 dias para anexar o laudo médico apto ao Jiu-Jitsu</strong>. Após 30 dias sem laudo, o check-in fica bloqueado até o envio.
                      </p>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">Qual deficiência / condição e cuidados necessários? *</label>
                        <input
                          type="text"
                          required={compHasSpecialCondition}
                          placeholder="Ex.: Síndrome de Down / TDAH — cuidados de atenção"
                          value={compSpecialConditionDesc}
                          onChange={(e) => setCompSpecialConditionDesc(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">Foto do Laudo Médico (pode enviar agora ou em até 30 dias)</label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            if (e.target.files?.[0]) {
                              setCompMedicalReportPhoto(await compressImage(e.target.files[0], 700, 0.8));
                            }
                          }}
                          className="text-xs text-slate-300 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-amber-400 w-full"
                        />
                        {compMedicalReportPhoto && (
                          <div className="mt-2 flex items-center justify-between gap-2 bg-slate-900 border border-slate-700 rounded-xl p-2">
                            <img src={compMedicalReportPhoto} alt="Laudo médico" className="w-14 h-14 rounded-lg object-cover shrink-0" />
                            <span className="text-[11px] text-emerald-400 font-semibold flex-1">Laudo anexado ✓</span>
                            <button
                              type="button"
                              onClick={() => setCompMedicalReportPhoto('')}
                              className="text-[11px] text-red-400 hover:text-red-300"
                            >
                              Remover
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="max-h-40 overflow-y-auto pr-1.5 text-[11px] text-slate-300 leading-relaxed space-y-2 border-y border-slate-800 py-2.5">
                  <p>
                    {isMinor
                      ? <>Na qualidade de responsável legal (<strong>{compGuardianName || 'Responsável'}</strong>) pelo(a) aluno(a) <strong>{compName || 'menor'}</strong>, declaro estar ciente e autorizo sua participação nos treinos de Brazilian Jiu-Jitsu na <strong>Krya BJJ</strong>, concordando integralmente com as cláusulas abaixo:</>
                      : <>Eu, <strong>{compName || 'aluno(a)'}</strong>, declaro estar ciente e concordo integralmente com as cláusulas abaixo para a prática de Brazilian Jiu-Jitsu na <strong>Krya BJJ</strong>:</>}
                  </p>
                  <p>
                    <strong>1. Riscos da Prática:</strong> O Jiu-Jitsu é uma arte marcial de contato físico intenso que envolve quedas, projeções, imobilizações, chaves articulares e estrangulamentos. Estou ciente de que, mesmo com toda a orientação técnica e segurança no tatame, existem riscos inerentes à modalidade (como torções, contusões e lesões), assumindo total responsabilidade pela prática e isentando a Krya BJJ e seus professores de responsabilidade por acidentes decorrentes do treino.
                  </p>
                  <p>
                    <strong>2. Aptidão Física e Saúde:</strong> Declaro que {isMinor ? 'o(a) aluno(a) está' : 'estou'} apto(a) fisicamente para atividades de alta intensidade, não possuindo restrições médicas omitidas, comprometendo-me a informar imediatamente qualquer condição de saúde ou lesão prévia.
                  </p>
                  <p>
                    <strong>3. Respeito, Disciplina e Tatame Sagrado:</strong> Reconheço que o Jiu-Jitsu é um esporte fundamentado no respeito, na disciplina e na hierarquia. O tatame é um espaço sagrado para os lutadores, devendo ser tratado com máxima seriedade, zelo e respeito absoluto ao professor/mestre responsável pela aula, bem como aos colegas de treino.
                  </p>
                  <p>
                    <strong>4. Higiene e Conduta:</strong> Comprometo-me a manter kimono limpo, unhas cortadas, não pisar descalço fora do tatame nem calçado sobre ele, e não treinar em caso de ferimentos abertos ou lesões de pele contagiosas.
                  </p>
                  <p>
                    <strong>5. Uso de Imagem:</strong> Autorizo o uso gratuito de fotos e vídeos registrados durante treinos, eventos e graduações para divulgação institucional nas redes sociais e materiais da Krya BJJ.
                  </p>
                </div>

                {isMinor ? (
                  <div className="space-y-2 pt-0.5">
                    <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        required
                        checked={compAcceptedTerms}
                        onChange={(e) => setCompAcceptedTerms(e.target.checked)}
                        className="mt-0.5 rounded accent-emerald-500 shrink-0"
                      />
                      <span>
                        <strong>Responsável Legal:</strong> Li, conferi meus dados{compHasSpecialCondition ? ' e estou ciente do prazo de 30 dias para o laudo específico de Jiu-Jitsu' : ''} e <strong>concordo integralmente</strong> com o Termo de Responsabilidade e Conduta da Krya BJJ.
                      </span>
                    </label>
                    <label className="flex items-start gap-2.5 text-xs text-amber-200 cursor-pointer">
                      <input
                        type="checkbox"
                        required
                        checked={compStudentConductAgreed}
                        onChange={(e) => setCompStudentConductAgreed(e.target.checked)}
                        className="mt-0.5 rounded accent-amber-500 shrink-0"
                      />
                      <span>
                        <strong>Aluno / Adolescente:</strong> Concordo em respeitar o professor, os colegas, as regras do tatame sagrado e a disciplina da Krya BJJ.
                      </span>
                    </label>
                  </div>
                ) : (
                  <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      required
                      checked={compAcceptedTerms}
                      onChange={(e) => setCompAcceptedTerms(e.target.checked)}
                      className="mt-0.5 rounded accent-emerald-500 shrink-0"
                    />
                    <span>
                      Li, estou ciente dos riscos{compHasSpecialCondition ? ' e do prazo de 30 dias para enviar o laudo de Jiu-Jitsu' : ''} e <strong>concordo integralmente</strong> com o Termo de Responsabilidade e Conduta da Krya BJJ.
                    </span>
                  </label>
                )}
              </div>

              <button
                type="submit"
                disabled={submittingPreReg || !allRequiredFilled}
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 font-bold text-sm transition shadow-lg"
              >
                {submittingPreReg
                  ? 'Salvando Ficha...'
                  : !allRequiredFilled
                  ? 'Preencha Todos os Campos e Aceites'
                  : 'Concordo — Finalizar Cadastro'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // TELA INICIAL DE LOGIN
  // =========================================================================
  if (!role) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <img
              src="/logo-krya.jpg"
              alt="Krya BJJ"
              className="w-40 h-auto mx-auto rounded-2xl border border-amber-500/30 shadow-lg object-contain bg-black p-1"
            />
            <p className="text-xs text-slate-400">Sistema Oficial de Gestão, Graduação & Portal do Aluno</p>
            <span className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full ${
              cloudConnected ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-300'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${cloudConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              {loadingCloud ? 'Sincronizando com Supabase...' : cloudStatusMsg}
            </span>
          </div>

          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Código do Aluno, Professor, Admin, E-mail ou Perfil</label>
              <input
                type="text"
                placeholder="Ex.: HEITOR12, LUCIANO01, RECEPCAO01 ou master"
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm focus:border-amber-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Senha</label>
              <input
                type="password"
                placeholder="Digite sua senha"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm focus:border-amber-500 outline-none"
              />
            </div>
            {loginError && <p className="text-xs text-red-400">{loginError}</p>}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition"
            >
              Entrar no Sistema
            </button>
            <button
              type="button"
              onClick={() => {
                setForgotEmail('');
                setForgotVerifier('');
                setForgotError('');
                setRecoveredStudent(null);
                setShowForgotModal(true);
              }}
              className="w-full py-2 text-xs text-amber-400 hover:text-amber-300 font-semibold transition"
            >
              Esqueci minha senha
            </button>

            {!isAppInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-2 transition"
              >
                <Download className="w-4 h-4 text-amber-400" />
                Instalar App da Krya BJJ no Celular
              </button>
            )}
          </form>
        </div>

        {showForgotModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base text-amber-400 flex items-center gap-2">
                  <Mail className="w-4 h-4" /> Recuperar Senha
                </h3>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!recoveredStudent ? (
                <form onSubmit={handleRecoverPassword} className="space-y-3">
                  <p className="text-xs text-slate-400">
                    Digite o e-mail cadastrado e confirme a data de nascimento (AAAA-MM-DD) ou os 4 últimos dígitos do WhatsApp.
                  </p>
                  <input
                    type="email"
                    required
                    placeholder="seuemail@exemplo.com"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm focus:border-amber-500 outline-none"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Data (AAAA-MM-DD) ou 4 últimos dígitos do WhatsApp"
                    value={forgotVerifier}
                    onChange={(e) => setForgotVerifier(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm focus:border-amber-500 outline-none"
                  />
                  {forgotError && <p className="text-xs text-red-400">{forgotError}</p>}
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowForgotModal(false)}
                      className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={searchingRecovery}
                      className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold"
                    >
                      {searchingRecovery ? 'Buscando...' : 'Recuperar Senha'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-3 text-center">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <p className="text-xs text-slate-300">
                    Cadastro localizado para <strong>{recoveredStudent.name}</strong>:
                  </p>
                  <div className="bg-slate-950 border border-amber-500/40 rounded-xl p-3.5 space-y-1.5 text-left text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Login / Código:</span>
                      <span className="font-mono font-bold text-amber-400 text-sm">{recoveredStudent.code}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Senha:</span>
                      <span className="font-mono font-bold text-emerald-400 text-sm">{recoveredStudent.password}</span>
                    </div>
                  </div>

                  <a
                    href={buildRecoveryMailtoLink(
                      recoveredStudent.email,
                      recoveredStudent.name,
                      recoveredStudent.code,
                      recoveredStudent.password
                    )}
                    className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Mail className="w-4 h-4" /> Enviar para meu E-mail
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      setLoginInput(recoveredStudent.code);
                      setPassInput('');
                      setShowForgotModal(false);
                    }}
                    className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                  >
                    Preencher Login e Voltar
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {renderInstallModal()}
      </div>
    );
  }

  // =========================================================================
  // PAINEL DO ALUNO (E MODO ADMIN DO ALUNO PROMOVIDO)
  // =========================================================================
  if (role === 'student') {
    const st = currentStudent || students[0];
    if (!st) {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 gap-4">
          <p className="text-sm text-slate-400">Cadastro de aluno não encontrado.</p>
          <button onClick={handleLogout} className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">
            Voltar ao Login
          </button>
        </div>
      );
    }

    if (!st.termsAccepted) {
      const stIsMinor = Number(st.age) < 18;
      const canSubmitRetro =
        retroAcceptedTerms &&
        (!stIsMinor || (
          Boolean(retroGuardianName.trim()) &&
          isValidCpfInput(retroGuardianCpf) &&
          isValidRgInput(retroGuardianRg) &&
          Boolean(retroGuardianPhone.trim()) &&
          retroStudentConductAgreed
        )) &&
        (!retroHasSpecialCondition || Boolean(retroSpecialConditionDesc.trim()));

      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 p-4 flex items-center justify-center">
          <div className="w-full max-w-md bg-slate-900 border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
                <h2 className="font-bold text-base text-white">Atualização Obrigatória • Termo Krya BJJ</h2>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="text-xs text-slate-400 hover:text-white"
              >
                Sair
              </button>
            </div>

            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-200 leading-relaxed">
              Olá, <strong>{st.name}</strong>! Identificamos que o seu cadastro é anterior ao novo Termo de Responsabilidade e Conduta da <strong>Krya BJJ</strong>. Leia e confirme abaixo para liberar o seu aplicativo.
            </div>

            {stIsMinor && (
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2 text-xs">
                <div className="font-bold text-amber-400">Dados do Responsável Legal (Menor de 18 Anos) *</div>
                <input
                  type="text"
                  required
                  placeholder="Nome completo do responsável *"
                  value={retroGuardianName}
                  onChange={(e) => setRetroGuardianName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <input
                      type="text"
                      required
                      placeholder="CPF do responsável *"
                      value={retroGuardianCpf}
                      onChange={(e) => setRetroGuardianCpf(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                    />
                    {retroGuardianCpf.trim() && !isValidCpfInput(retroGuardianCpf) && (
                      <span className="text-[10px] text-red-400">CPF inválido (11 dígitos)</span>
                    )}
                  </div>
                  <div>
                    <input
                      type="text"
                      required
                      placeholder="RG do responsável *"
                      value={retroGuardianRg}
                      onChange={(e) => setRetroGuardianRg(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                    />
                    {retroGuardianRg.trim() && !isValidRgInput(retroGuardianRg) && (
                      <span className="text-[10px] text-red-400">RG inválido</span>
                    )}
                  </div>
                </div>
                <input
                  type="text"
                  required
                  placeholder="WhatsApp do responsável *"
                  value={retroGuardianPhone}
                  onChange={(e) => setRetroGuardianPhone(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            )}

            <div className="space-y-2">
              <div className="text-[11px] text-slate-400 font-semibold">Condição física / deficiência:</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRetroHasSpecialCondition(false);
                    setRetroSpecialConditionDesc('');
                    setRetroMedicalReportPhoto('');
                  }}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border text-center transition ${
                    !retroHasSpecialCondition
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-950 text-slate-300 border-slate-700'
                  }`}
                >
                  Sem Deficiência (Pula Laudo)
                </button>
                <button
                  type="button"
                  onClick={() => setRetroHasSpecialCondition(true)}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border text-center transition ${
                    retroHasSpecialCondition
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-950 text-slate-300 border-slate-700'
                  }`}
                >
                  Tem Deficiência / Condição Especial
                </button>
              </div>

              {retroHasSpecialCondition && (
                <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3 space-y-2 text-xs">
                  <input
                    type="text"
                    required
                    placeholder="Qual deficiência / condição e cuidados? *"
                    value={retroSpecialConditionDesc}
                    onChange={(e) => setRetroSpecialConditionDesc(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                  />
                  <div>
                    <label className="block text-[11px] text-slate-300 mb-1">Foto do Laudo Médico (pode enviar agora ou em até 30 dias)</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        if (e.target.files?.[0]) {
                          setRetroMedicalReportPhoto(await compressImage(e.target.files[0], 700, 0.8));
                        }
                      }}
                      className="text-xs text-slate-300 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-amber-400 w-full"
                    />
                    {retroMedicalReportPhoto && (
                      <div className="mt-1.5 flex items-center gap-2">
                        <img src={retroMedicalReportPhoto} alt="Laudo" className="w-12 h-12 rounded-lg object-cover" />
                        <span className="text-[11px] text-emerald-400 font-semibold">Laudo anexado ✓</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="max-h-40 overflow-y-auto pr-1.5 text-[11px] text-slate-300 leading-relaxed space-y-2 border-y border-slate-800 py-2.5">
              <p>
                <strong>1. Riscos da Prática:</strong> O Jiu-Jitsu é uma arte marcial de contato físico intenso que envolve quedas, projeções, imobilizações, chaves articulares e estrangulamentos, havendo riscos inerentes (como torções, contusões e lesões).
              </p>
              <p>
                <strong>2. Aptidão Física e Saúde:</strong> Declaro que o(a) atleta está apto(a) fisicamente e comprometo-me a informar qualquer condição médica ou lesão.
              </p>
              <p>
                <strong>3. Respeito, Disciplina e Tatame Sagrado:</strong> O tatame é um espaço sagrado que exige respeito absoluto ao professor/mestre, aos colegas e à disciplina da Krya BJJ.
              </p>
              <p>
                <strong>4. Higiene e Conduta:</strong> Manter kimono limpo, unhas cortadas, não pisar descalço fora do tatame nem calçado sobre ele, e não treinar com ferimentos abertos ou lesões contagiosas.
              </p>
              <p>
                <strong>5. Uso de Imagem:</strong> Autorizo o uso gratuito de fotos e vídeos de treinos, eventos e graduações para divulgação institucional da Krya BJJ.
              </p>
            </div>

            <div className="space-y-2">
              <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={retroAcceptedTerms}
                  onChange={(e) => setRetroAcceptedTerms(e.target.checked)}
                  className="mt-0.5 rounded accent-emerald-500 shrink-0"
                />
                <span>
                  {stIsMinor
                    ? <><strong>Responsável Legal:</strong> Confirmo os dados e <strong>concordo integralmente</strong> com o Termo da Krya BJJ.</>
                    : <>Li, estou ciente dos riscos e <strong>concordo integralmente</strong> com o Termo de Responsabilidade e Conduta da Krya BJJ.</>}
                </span>
              </label>

              {stIsMinor && (
                <label className="flex items-start gap-2.5 text-xs text-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={retroStudentConductAgreed}
                    onChange={(e) => setRetroStudentConductAgreed(e.target.checked)}
                    className="mt-0.5 rounded accent-amber-500 shrink-0"
                  />
                  <span>
                    <strong>Aluno / Adolescente:</strong> Concordo com as regras de conduta e respeito no tatame da Krya BJJ.
                  </span>
                </label>
              )}
            </div>

            <button
              type="button"
              disabled={!canSubmitRetro || savingRetroTerm}
              onClick={async () => {
                if (!canSubmitRetro || savingRetroTerm) return;
                setSavingRetroTerm(true);
                try {
                  const nowMs = Date.now();
                  const acceptedAt = new Date(nowMs).toLocaleString('pt-BR');
                  const acceptedIso = new Date(nowMs).toISOString();
                  const deadlineMs = retroHasSpecialCondition
                    ? nowMs + MEDICAL_REPORT_GRACE_DAYS * 24 * 60 * 60 * 1000
                    : null;
                  const gName = retroGuardianName.trim();
                  const acceptedBy = stIsMinor
                    ? `${gName} (Responsável) + ${st.name} (Aluno/Juvenil)`
                    : st.name;
                  await saveStudent(
                    {
                      ...st,
                      guardianName: stIsMinor ? gName : (st.guardianName || ''),
                      guardianFullName: stIsMinor ? gName : (st.guardianFullName || ''),
                      guardianCpf: stIsMinor ? retroGuardianCpf.trim() : (st.guardianCpf || ''),
                      guardianRg: stIsMinor ? retroGuardianRg.trim() : (st.guardianRg || ''),
                      guardianPhone: stIsMinor ? retroGuardianPhone.trim() : (st.guardianPhone || ''),
                      studentConductAgreed: stIsMinor ? Boolean(retroStudentConductAgreed) : true,
                      hasSpecialCondition: Boolean(retroHasSpecialCondition),
                      specialConditionDesc: retroHasSpecialCondition ? retroSpecialConditionDesc.trim() : '',
                      medicalReportPhoto: retroHasSpecialCondition ? retroMedicalReportPhoto : '',
                      medicalReportDeadlineMs: deadlineMs,
                      termsAccepted: true,
                      termsAcceptedAt: acceptedAt,
                      termsAcceptedIso: acceptedIso,
                      termsAcceptedBy: acceptedBy
                    },
                    {
                      type: 'TERMO_ASSINADO',
                      description: `assinou o Termo de Responsabilidade e Conduta (${st.name} • ${st.code})${retroHasSpecialCondition ? ' [Condição Especial • Prazo 30d p/ Laudo]' : ''}`
                    }
                  );
                } finally {
                  setSavingRetroTerm(false);
                }
              }}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 font-bold text-sm transition"
            >
              {savingRetroTerm ? 'Salvando...' : 'Confirmar e Assinar Termo'}
            </button>
          </div>
        </div>
      );
    }

    if (st.isPromotedAdmin && promotedPanelMode === 'admin') {
      const promoPerms = getNormalizedAdminPermissions(st);
      const canPromoDeleteStudents = Boolean(promoPerms.deleteStudents);
      const canPromoGraduate = Boolean(promoPerms.graduateStudents);
      const canPromoConfirmCheckins = Boolean(promoPerms.confirmCheckins);
      const canPromoEditFee = Boolean(promoPerms.editFees);
      const canPromoFinance = Boolean(promoPerms.manageFinance);
      const canPromoDeletePreReg = Boolean(promoPerms.deletePreRegs);
      const currentComp = getCurrentCompetence();

      const promoAdultList = [...students.filter(s => s.category === 'Adultos (16+)')].sort(compareByGraduationDesc);
      const promoKidsList = [...students.filter(s => isKidsOrJuvenilCategory(s.category))].sort(compareByGraduationDesc);
      const promoBabyList = [...students.filter(s => s.category === 'Baby Kids (4-6)')].sort(compareByGraduationDesc);

      const promoListMap = {
        adultos: { title: 'Alunos Adultos (16+)', items: promoAdultList },
        kids: { title: 'Kids / Juvenil (7–15)', items: promoKidsList },
        baby_kids: { title: 'Baby Kids (4–6)', items: promoBabyList }
      };
      const currentPromoCategory = promoListMap[adminView] || null;
      const globalMatchingPromoStudents = adminGlobalSearchNorm
        ? [...students]
            .sort(compareByGraduationDesc)
            .filter(item =>
              normalizeSearchText(item.name).includes(adminGlobalSearchNorm) ||
              normalizeSearchText(item.code).includes(adminGlobalSearchNorm)
            )
        : [];

      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
          <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center justify-between sticky top-0 z-20 gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/logo-krya.jpg"
                alt="Krya BJJ"
                className="w-9 h-9 rounded-xl object-contain bg-black border border-amber-500/30 p-0.5 shrink-0"
              />
              <div className="min-w-0">
                <div className="font-black text-sm leading-tight truncate">KRYA BJJ • ADMIN</div>
                <div className="text-[10px] text-amber-400 font-bold truncate">{st.name} ({st.code})</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => { setAdminView('menu'); setAdminGlobalSearch(''); setPromotedPanelMode('student'); }}
                className="flex items-center gap-1 text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-2.5 py-1.5 rounded-lg transition"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Painel do Aluno
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="max-w-lg mx-auto px-4 pt-4 space-y-3">
            {renderFeedbackBanners()}

            {adminView === 'menu' ? (
              <div className="space-y-3">
                {renderCreatedPreRegBanner()}

                <div className="relative">
                  <Search className="w-4 h-4 text-amber-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    placeholder="Busca rápida por nome ou código..."
                    value={adminGlobalSearch}
                    onChange={(e) => setAdminGlobalSearch(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 focus:border-amber-500 rounded-2xl pl-10 pr-9 py-2.5 text-sm outline-none"
                  />
                  {adminGlobalSearch && (
                    <button
                      type="button"
                      onClick={() => setAdminGlobalSearch('')}
                      className="text-slate-400 hover:text-white absolute right-3 top-2.5 p-0.5"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {adminGlobalSearchNorm ? (
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold text-amber-300 px-1">
                      Resultados da busca ({globalMatchingPromoStudents.length})
                    </div>
                    {globalMatchingPromoStudents.length === 0 ? (
                      <div className="text-center py-8 text-xs text-slate-400 bg-slate-900/50 border border-slate-800 rounded-2xl">
                        Nenhum aluno encontrado com "{adminGlobalSearch}".
                      </div>
                    ) : (
                      globalMatchingPromoStudents.map(item => renderAdminStudentCard(item))
                    )}
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowPreRegModal(true)}
                      className="w-full p-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-between shadow-lg transition"
                    >
                      <div className="flex items-center gap-3.5 text-left">
                        <div className="w-11 h-11 rounded-xl bg-slate-950/15 flex items-center justify-center shrink-0">
                          <UserPlus className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="font-black text-base leading-tight">+ Novo Pré-Cadastro</div>
                          <div className="text-xs font-semibold opacity-80">Gerar link de matrícula para novo aluno</div>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => { setAdminView('aguardando'); setSearch(''); }}
                      className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-amber-500/40 flex items-center justify-between text-left transition"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                          <Clock className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="font-black text-sm text-white">Aguardando Finalizar Ficha</div>
                          <div className="text-xs text-slate-400">Enviar link no WhatsApp ou abrir ficha</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-black">
                          {pendingPreRegs.length}
                        </span>
                        <ChevronRight className="w-5 h-5 text-slate-500" />
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => { setAdminView('adultos'); setSearch(''); setAdminOnlyPendingFilter(false); }}
                      className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 hover:border-amber-500/40 flex items-center justify-between text-left transition"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                          <Users className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="font-black text-sm text-white">Alunos Adultos (16+)</div>
                          <div className="text-xs text-slate-400">Toque em um aluno para abrir e editar a ficha</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-amber-400 text-xs font-black">
                          {promoAdultList.length}
                        </span>
                        <ChevronRight className="w-5 h-5 text-slate-500" />
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => { setAdminView('kids'); setSearch(''); setAdminOnlyPendingFilter(false); }}
                      className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 hover:border-blue-500/40 flex items-center justify-between text-left transition"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-blue-500/15 text-blue-400 border border-blue-500/30 flex items-center justify-center shrink-0">
                          <Users className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="font-black text-sm text-white">Kids / Juvenil (7–15)</div>
                          <div className="text-xs text-slate-400">Toque em um aluno para abrir e editar a ficha</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-blue-400 text-xs font-black">
                          {promoKidsList.length}
                        </span>
                        <ChevronRight className="w-5 h-5 text-slate-500" />
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => { setAdminView('baby_kids'); setSearch(''); setAdminOnlyPendingFilter(false); }}
                      className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 hover:border-emerald-500/40 flex items-center justify-between text-left transition"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                          <Users className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="font-black text-sm text-white">Baby Kids (4–6)</div>
                          <div className="text-xs text-slate-400">Toque em um aluno para abrir e editar a ficha</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-emerald-400 text-xs font-black">
                          {promoBabyList.length}
                        </span>
                        <ChevronRight className="w-5 h-5 text-slate-500" />
                      </div>
                    </button>

                    {canPromoConfirmCheckins && (
                      <button
                        type="button"
                        onClick={() => { setAdminView('presencas'); setSearch(''); }}
                        className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 flex items-center justify-between text-left transition"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                            <CheckCircle2 className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="font-black text-sm text-white">Confirmar Presenças</div>
                            <div className="text-xs text-slate-400">Presenças marcadas pelos alunos</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-emerald-400 text-xs font-black">
                            {allPendingCheckinStudents.length}
                          </span>
                          <ChevronRight className="w-5 h-5 text-slate-500" />
                        </div>
                      </button>
                    )}

                    {canPromoFinance && (
                      <button
                        type="button"
                        onClick={() => { setAdminView('financeiro'); setSearch(''); }}
                        className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 flex items-center justify-between text-left transition"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                            <DollarSign className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="font-black text-sm text-white">Financeiro & Baixas</div>
                            <div className="text-xs text-slate-400">Mensalidades e autorizações</div>
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-slate-500" />
                      </button>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl p-3">
                  <button
                    type="button"
                    onClick={() => { setAdminView('menu'); setSearch(''); setAdminOnlyPendingFilter(false); }}
                    className="flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:text-amber-300 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800"
                  >
                    <ArrowLeft className="w-4 h-4" /> Voltar ao Menu
                  </button>
                  <div className="font-black text-sm text-white">
                    {adminView === 'aguardando'
                      ? `Aguardando Ficha (${pendingPreRegs.length})`
                      : adminView === 'presencas'
                      ? `Presenças (${allPendingCheckinStudents.length})`
                      : adminView === 'financeiro'
                      ? 'Financeiro & Baixas'
                      : `${currentPromoCategory?.title} (${currentPromoCategory?.items.length || 0})`}
                  </div>
                </div>

                {adminView === 'aguardando' && (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setShowPreRegModal(true)}
                      className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5"
                    >
                      <UserPlus className="w-4 h-4" /> + Novo Pré-Cadastro
                    </button>

                    {pendingPreRegs.length === 0 ? (
                      <div className="text-center py-8 text-xs text-slate-400 bg-slate-900/50 border border-slate-800 rounded-2xl">
                        Nenhum aluno aguardando finalizar ficha no momento.
                      </div>
                    ) : (
                      pendingPreRegs.map(pr => (
                        <div key={pr.token} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-sm text-white truncate">{pr.name}</div>
                              <div className="text-xs text-slate-400 truncate">{pr.phone || 'Sem telefone'} • {pr.email || 'Sem e-mail'}</div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <a
                                href={buildPreRegWhatsAppLink(pr)}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition"
                              >
                                Enviar WhatsApp
                              </a>
                              {canPromoDeletePreReg && (
                                <button
                                  type="button"
                                  onClick={() => deletePreReg(pr.token)}
                                  className="p-2 rounded-xl bg-slate-800 hover:bg-red-950 text-red-300"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {currentPromoCategory && (
                  <div className="space-y-2.5">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        placeholder="Buscar aluno por nome ou código..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-9 py-2.5 text-sm"
                      />
                      {search && (
                        <button
                          type="button"
                          onClick={() => setSearch('')}
                          className="text-slate-400 hover:text-white absolute right-3 top-2.5 p-0.5"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setAdminOnlyPendingFilter(false)}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold border transition ${
                          !adminOnlyPendingFilter
                            ? 'bg-slate-200 text-slate-950 border-slate-200'
                            : 'bg-slate-900 text-slate-400 border-slate-800'
                        }`}
                      >
                        Todos ({currentPromoCategory.items.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminOnlyPendingFilter(true)}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold border transition ${
                          adminOnlyPendingFilter
                            ? 'bg-red-500 text-white border-red-400'
                            : 'bg-slate-900 text-slate-400 border-slate-800'
                        }`}
                      >
                        Só Inativos / Pendentes
                      </button>
                    </div>

                    {currentPromoCategory.items
                      .filter(item =>
                        normalizeSearchText(item.name).includes(searchNorm) ||
                        normalizeSearchText(item.code).includes(searchNorm)
                      )
                      .filter(item => {
                        if (!adminOnlyPendingFilter) return true;
                        const fin = getEffectiveFinancialState(item, students, config.dueToleranceDays);
                        return fin.isBlocked || fin.paymentStatus !== 'Em dia' || (item.hasSpecialCondition && !fin.hasMedicalReport);
                      })
                      .map(targetStudent => renderAdminStudentCard(targetStudent))}
                  </div>
                )}

                {adminView === 'presencas' && (
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                    {allPendingCheckinStudents.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-4">Nenhuma presença pendente no momento.</p>
                    ) : (
                      allPendingCheckinStudents.map(item => {
                        const isSelfItem = item.id === st.id;
                        return (
                          <div key={item.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2">
                            <div>
                              <div className="font-bold text-sm text-white">{item.name}</div>
                              <div className="text-xs text-slate-400">{item.pendingCheckin?.label} • {item.pendingCheckin?.date}</div>
                            </div>
                            {isSelfItem ? (
                              <span className="text-[11px] text-slate-500 font-semibold">Bloqueado p/ si mesmo</span>
                            ) : (
                              <button
                                type="button"
                                onClick={async () => {
                                  await saveStudent(
                                    {
                                      ...item,
                                      classesInCurrentDegree: item.classesInCurrentDegree + 1,
                                      attendanceHistory: appendAttendanceRecord(item, item.pendingCheckin?.label, actorName),
                                      pendingCheckin: null
                                    },
                                    {
                                      type: 'PRESENCA_AULA',
                                      description: `confirmou presença (${item.pendingCheckin?.label || 'Aula'}) para ${item.name} (${item.code})`
                                    }
                                  );
                                  notifyInfoToast(`Presença confirmada para ${item.name}!`);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                              >
                                Confirmar
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {adminView === 'financeiro' && (
                  <div className="space-y-2.5">
                    {students.map(item => {
                      const finItem = getEffectiveFinancialState(item, students, config.dueToleranceDays);
                      return (
                        <div key={item.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-sm text-white">{item.name}</div>
                            <div className="text-xs text-slate-400">
                              R$ {finItem.chargeAmount},00 • Venc. dia {item.dueDay} • {finItem.paymentStatus}
                            </div>
                          </div>
                          {finItem.paymentStatus !== 'Em dia' ? (
                            <button
                              type="button"
                              onClick={() => saveStudent(
                                {
                                  ...item,
                                  paymentStatus: 'Em dia',
                                  paidCompetence: currentComp,
                                  lastPaidDate: new Date().toISOString().slice(0, 10),
                                  status: 'Ativo',
                                  pendingPaymentMethod: ''
                                },
                                {
                                  type: 'FINANCEIRO',
                                  description: `confirmou pagamento de ${item.name} (${item.code})`
                                }
                              )}
                              className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold"
                            >
                              Autorizar Baixa
                            </button>
                          ) : (
                            <span className="text-xs font-bold text-emerald-400">Em dia ✓</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {showPreRegModal && (
            <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
              <form onSubmit={handleCreatePreReg} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
                <h3 className="font-bold text-base text-white">Novo Pré-Cadastro</h3>
                <input
                  type="text"
                  required
                  placeholder="Nome completo do aluno"
                  value={newPreName}
                  onChange={(e) => setNewPreName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Telefone / WhatsApp"
                  value={newPrePhone}
                  onChange={(e) => setNewPrePhone(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
                />
                <input
                  type="email"
                  required
                  placeholder="E-mail"
                  value={newPreEmail}
                  onChange={(e) => setNewPreEmail(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
                />
                <div className="flex gap-2 pt-1">
                  <button type="button" onClick={() => setShowPreRegModal(false)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold">
                    Cancelar
                  </button>
                  <button type="submit" className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">
                    Gerar Link
                  </button>
                </div>
              </form>
            </div>
          )}

          {editingStudent && (
            <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const nextPaidComp =
                    editingStudent.paymentStatus === 'Em dia'
                      ? (editingStudent.paidCompetence || currentComp)
                      : '';
                  await saveStudent(
                    {
                      ...editingStudent,
                      paidCompetence: nextPaidComp,
                      lastPaidDate: editingStudent.paymentStatus === 'Em dia'
                        ? (editingStudent.lastPaidDate || new Date().toISOString().slice(0, 10))
                        : ''
                    },
                    {
                      type: 'EDICAO_ALUNO',
                      description: `atualizou a ficha de ${editingStudent.name} (${editingStudent.code})`
                    }
                  );
                  setEditingStudent(null);
                  setConfirmDelete(false);
                  notifyInfoToast(`Ficha de ${editingStudent.name} salva!`);
                }}
                className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-md w-full space-y-3 my-auto max-h-[90vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base text-amber-400">Ficha do Aluno</h3>
                  <button
                    type="button"
                    onClick={() => { setEditingStudent(null); setConfirmDelete(false); }}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="text-slate-400 block mb-1">Nome Completo</label>
                    <input
                      type="text"
                      required
                      value={editingStudent.name}
                      onChange={(e) => setEditingStudent({ ...editingStudent, name: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-slate-400 block mb-1">WhatsApp</label>
                      <input
                        type="text"
                        value={editingStudent.phone || ''}
                        onChange={(e) => setEditingStudent({ ...editingStudent, phone: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-1">E-mail</label>
                      <input
                        type="email"
                        value={editingStudent.email || ''}
                        onChange={(e) => setEditingStudent({ ...editingStudent, email: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-slate-400 block mb-1">Categoria</label>
                      <select
                        value={isKidsOrJuvenilCategory(editingStudent.category) ? 'Kids / Juvenil (7-15)' : editingStudent.category}
                        onChange={(e) => setEditingStudent({ ...editingStudent, category: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                      >
                        <option value="Adultos (16+)">Adultos (16+)</option>
                        <option value="Kids / Juvenil (7-15)">Kids / Juvenil (7-15)</option>
                        <option value="Baby Kids (4-6)">Baby Kids (4-6)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-1">Venc. (Dia)</label>
                      <input
                        type="number"
                        min={1}
                        max={31}
                        value={editingStudent.dueDay}
                        onChange={(e) => setEditingStudent({ ...editingStudent, dueDay: Number(e.target.value) })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  {canPromoGraduate && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-slate-400 block mb-1">Graus</label>
                        <input
                          type="number"
                          min={0}
                          max={8}
                          value={editingStudent.degrees}
                          onChange={(e) => setEditingStudent({ ...editingStudent, degrees: Number(e.target.value) })}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-slate-400 block mb-1">Aulas</label>
                        <input
                          type="number"
                          min={0}
                          value={editingStudent.classesInCurrentDegree}
                          onChange={(e) => setEditingStudent({ ...editingStudent, classesInCurrentDegree: Number(e.target.value) })}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    {canPromoEditFee && (
                      <div>
                        <label className="text-slate-400 block mb-1">Mensalidade (R$)</label>
                        <input
                          type="number"
                          min={0}
                          value={editingStudent.fee}
                          onChange={(e) => setEditingStudent({ ...editingStudent, fee: Number(e.target.value) })}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                        />
                      </div>
                    )}
                    <div>
                      <label className="text-slate-400 block mb-1">Pagamento</label>
                      <select
                        disabled={!canPromoFinance}
                        value={editingStudent.paymentStatus}
                        onChange={(e) => setEditingStudent({ ...editingStudent, paymentStatus: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm disabled:opacity-50"
                      >
                        <option value="Em dia">Em dia</option>
                        <option value="Aguardando aprovação">Aguardando aprovação</option>
                        <option value="Pendente">Pendente</option>
                        <option value="Vencido">Vencido</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Endereço</label>
                    <input
                      type="text"
                      value={editingStudent.address || ''}
                      onChange={(e) => setEditingStudent({ ...editingStudent, address: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="pt-2 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={buildCredentialsWhatsAppLink(editingStudent.phone, editingStudent.name, editingStudent.code, editingStudent.password)}
                      target="_blank"
                      rel="noreferrer"
                      className="py-2.5 px-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-xs text-center"
                    >
                      Enviar Acesso WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = editingStudent.id;
                        setEditingStudent(null);
                        setConfirmDelete(false);
                        setLoggedStudentId(targetId);
                        setPromotedPanelMode('student');
                        setStudentTab('meu_perfil');
                        setRole('student');
                      }}
                      className="py-2.5 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5 text-amber-400" /> Ver App do Aluno
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => { setEditingStudent(null); setConfirmDelete(false); }}
                      className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold"
                    >
                      Cancelar
                    </button>
                    <button type="submit" className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">
                      Salvar Alterações
                    </button>
                  </div>
                  {canPromoDeleteStudents && editingStudent.id !== st.id && (
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteStudent(editingStudent.id);
                        setEditingStudent(null);
                      }}
                      className="w-full py-2 rounded-xl bg-red-950/70 text-red-300 text-xs font-bold"
                    >
                      Excluir Aluno
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}
        </div>
      );
    }

    const fin = getEffectiveFinancialState(st, students, config.dueToleranceDays);
    const isAdult = st.category === 'Adultos (16+)';
    const isAdultBelt = isAdult || isAdultBeltId(st.beltId);
    const targetClasses = isAdultBelt
      ? getAdultClassesPerDegree(st.beltId)
      : getKidsClassesPerDegree(st.age, st.beltId);
    const remainingClasses = targetClasses > 0 ? Math.max(0, targetClasses - st.classesInCurrentDegree) : 0;
    const beltName = isAdultBelt
      ? (ADULT_BELTS.find(b => b.id === st.beltId)?.name || 'Branca')
      : (KIDS_BELTS.find(b => b.id === st.beltId)?.name || 'Branca');

    const activeCheckin = st.pendingCheckin || null;
    const selectedSched = schedules.find(sc => sc.id === studentSelectedScheduleId) || schedules[0];
    const recentAttendance = Array.isArray(st.attendanceHistory) ? st.attendanceHistory.slice(0, 3) : [];

    const familyPlan = st.familyRole === 'titular' ? getFamilyPlanById(st.familyPlanId) : null;
    const isAwaitingApproval = fin.paymentStatus === 'Aguardando aprovação';
    const pendingMethod = st.pendingPaymentMethod || 'Dinheiro';

    const pixPayload = generatePixPayload({
      key: config.pixKey,
      name: config.pixBeneficiary,
      city: config.pixCity || 'PORTO ALEGRE',
      amount: fin.chargeAmount,
      txid: st.code
    });

    const filteredTeamMembers = teamMembers.filter(entry =>
      normalizeSearchText(entry.data.name).includes(teamSearchNorm)
    );

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 pb-20">
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center justify-between sticky top-0 z-20 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo-krya.jpg"
              alt="Krya BJJ"
              className="w-9 h-9 rounded-xl object-contain bg-black border border-amber-500/30 p-0.5 shrink-0"
            />
            <span className="font-bold text-sm truncate">KRYA BJJ</span>
            <span className="text-[11px] bg-slate-800 px-2 py-0.5 rounded font-mono text-amber-300 shrink-0">{st.code}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {st.isPromotedAdmin && (
              <button
                type="button"
                onClick={() => { setAdminView('menu'); setAdminGlobalSearch(''); setPromotedPanelMode('admin'); }}
                className="flex items-center gap-1 text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-2.5 py-1.5 rounded-lg transition"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Painel Admin
              </button>
            )}
            <button
              onClick={() => { setNewStudentPass(''); setShowPassModal(true); }}
              className="flex items-center gap-1 text-xs bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 rounded-lg"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-400" /> Senha
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1 text-xs bg-slate-800 hover:bg-red-950 text-slate-300 px-2.5 py-1.5 rounded-lg"
            >
              <LogOut className="w-3.5 h-3.5" /> Sair
            </button>
          </div>
        </div>

        <div className="max-w-md mx-auto p-4 space-y-4">
          {renderFeedbackBanners()}

          <div className="grid grid-cols-2 gap-2 bg-slate-900 p-1.5 rounded-2xl border border-slate-800">
            <button
              type="button"
              onClick={() => setStudentTab('meu_perfil')}
              className={`py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 ${
                studentTab === 'meu_perfil'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" /> Meu Perfil
            </button>
            <button
              type="button"
              onClick={() => setStudentTab('equipe')}
              className={`py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 ${
                studentTab === 'equipe'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-4 h-4" /> Equipe / Colegas ({students.filter(s => s.status !== 'Inativo').length})
            </button>
          </div>

          {studentTab === 'equipe' ? (
            <div className="space-y-3">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-amber-400 uppercase tracking-wider">
                    Evolução da Equipe Krya BJJ
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {filteredTeamMembers.length} no tatame
                  </span>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Buscar colega ou professor..."
                    value={teamSearch}
                    onChange={(e) => setTeamSearch(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs outline-none focus:border-amber-500"
                  />
                  {teamSearch && (
                    <button
                      type="button"
                      onClick={() => setTeamSearch('')}
                      className="text-slate-400 hover:text-white absolute right-2.5 top-2"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {[
                    { id: 'todos', label: 'Todos' },
                    { id: 'professores', label: 'Professores' },
                    { id: 'adultos', label: 'Adultos' },
                    { id: 'kids', label: 'Kids / Juvenil' },
                    { id: 'baby_kids', label: 'Baby Kids' }
                  ].map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setTeamCategoryFilter(cat.id)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition ${
                        teamCategoryFilter === cat.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredTeamMembers.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400 bg-slate-900/50 border border-slate-800 rounded-2xl">
                  Nenhum colega encontrado neste filtro.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredTeamMembers.map(entry => {
                    if (entry.kind === 'prof') {
                      const prof = entry.data;
                      const profBeltName = ADULT_BELTS.find(b => b.id === prof.beltId)?.name || 'Preta';
                      const profAge = calculateExactAgeFromBirthDate(prof.birthDate);
                      return (
                        <div key={prof.id} className="bg-slate-900 border border-purple-500/30 rounded-3xl p-4 space-y-2">
                          <div className="flex items-center gap-3">
                            {prof.photo ? (
                              <img src={prof.photo} alt={prof.name} className="w-12 h-12 rounded-full object-cover border-2 border-purple-400/50 shrink-0" />
                            ) : (
                              <div className="w-12 h-12 rounded-full bg-slate-800 border border-purple-400/40 flex items-center justify-center font-black text-purple-300 shrink-0">
                                {prof.name.replace(/^Prof\.?\s*/i, '')[0] || 'P'}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="font-black text-sm text-white truncate flex items-center gap-1.5">
                                <span className="truncate">{prof.name}</span>
                                <span className="text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/40 px-2 py-0.5 rounded-full font-bold shrink-0">
                                  Professor
                                </span>
                              </div>
                              <div className="text-xs text-slate-400">
                                Faixa {profBeltName} • {prof.degrees || 0}º grau{profAge !== null ? ` • ${profAge} anos` : ''}
                              </div>
                            </div>
                          </div>
                          <BeltVisual category="Adultos (16+)" beltId={prof.beltId || 'preta'} degrees={prof.degrees || 0} />
                        </div>
                      );
                    }

                    const mate = entry.data;
                    const isSelf = mate.id === st.id;
                    const mateIsAdult = mate.category === 'Adultos (16+)' || isAdultBeltId(mate.beltId);
                    const mateTarget = mateIsAdult
                      ? getAdultClassesPerDegree(mate.beltId)
                      : getKidsClassesPerDegree(mate.age, mate.beltId);
                    const mateMaxDeg = getMaxDegreesForBelt(mate.category, mate.beltId);
                    const mateRemaining = mateTarget > 0 ? Math.max(0, mateTarget - mate.classesInCurrentDegree) : 0;
                    const mateProgressPct = mateTarget > 0 ? Math.min(100, Math.round((mate.classesInCurrentDegree / mateTarget) * 100)) : 100;
                    const mateBeltName = mateIsAdult
                      ? (ADULT_BELTS.find(b => b.id === mate.beltId)?.name || 'Branca')
                      : (KIDS_BELTS.find(b => b.id === mate.beltId)?.name || 'Branca');
                    const almostDegree = mateTarget > 0 && mateRemaining <= 5 && mate.degrees < mateMaxDeg;
                    const mateBirthdayToday = isBirthdayToday(mate.birthDate);

                    return (
                      <div
                        key={mate.id}
                        className={`bg-slate-900 border rounded-3xl p-4 space-y-2.5 ${
                          isSelf ? 'border-amber-500/60' : 'border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          {mate.photo ? (
                            <img src={mate.photo} alt={mate.name} className="w-12 h-12 rounded-full object-cover border border-amber-500/30 shrink-0" />
                          ) : (
                            <div className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-black text-amber-400 shrink-0">
                              {mate.name[0]}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-sm text-white truncate flex items-center gap-1.5 flex-wrap">
                              <span className="truncate">{mate.name}</span>
                              {isSelf && (
                                <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-full font-bold shrink-0">
                                  Você
                                </span>
                              )}
                              {mateBirthdayToday && (
                                <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-full font-bold shrink-0">
                                  🎂 Aniversário hoje!
                                </span>
                              )}
                              {almostDegree && (
                                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full font-bold shrink-0">
                                  {mateRemaining === 0 ? 'Pronto p/ grau!' : `Quase lá! (${mateRemaining} aula${mateRemaining > 1 ? 's' : ''})`}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400">
                              {mate.category} • Faixa {mateBeltName} ({mate.degrees}º grau)
                            </div>
                          </div>
                        </div>

                        <BeltVisual category={mate.category} beltId={mate.beltId} degrees={mate.degrees} behavioral={mate.behavioral} />

                        {mateTarget > 0 ? (
                          <div className="space-y-1 pt-0.5">
                            <div className="flex justify-between text-[11px] text-slate-400">
                              <span>Progresso p/ {Math.min(mateMaxDeg, mate.degrees + 1)}º grau</span>
                              <span className="font-bold text-emerald-400">
                                {mate.classesInCurrentDegree}/{mateTarget} aulas ({mateProgressPct}%)
                              </span>
                            </div>
                            <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                              <div
                                className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 rounded-full transition-all"
                                style={{ width: `${mateProgressPct}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="text-[11px] text-amber-300 text-center font-semibold">
                            Faixa Preta • Graduação por tempo IBJJF
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <>
              {!isAppInstalled && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="w-full py-2.5 px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-amber-300 font-bold text-xs flex items-center justify-center gap-2 transition"
                >
                  <Download className="w-4 h-4" />
                  Instalar App na Tela Inicial
                </button>
              )}

              {st.hasSpecialCondition && !fin.hasMedicalReport && (
                <div className={`rounded-2xl p-3.5 border space-y-2.5 ${
                  fin.medicalReportExpired
                    ? 'bg-red-950/80 border-red-600/60 text-red-200'
                    : 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                }`}>
                  <div className="flex items-start gap-2.5 text-xs leading-relaxed">
                    <AlertCircle className={`w-5 h-5 shrink-0 mt-0.5 ${fin.medicalReportExpired ? 'text-red-400' : 'text-amber-400'}`} />
                    <div>
                      <strong className="block">
                        {fin.medicalReportExpired
                          ? 'Prazo de 30 dias para o laudo vencido — Presença bloqueada'
                          : `Prazo de 30 dias para enviar o laudo (${fin.medicalReportDaysRemaining} dia(s))`}
                      </strong>
                      {fin.medicalReportExpired
                        ? 'Envie a foto do laudo médico para voltar a marcar presença.'
                        : `Prazo até ${fin.deadlineStr} para anexar o laudo médico.`}
                    </div>
                  </div>
                  <label className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition">
                    <FileText className="w-4 h-4" />
                    Anexar Laudo Médico
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        if (e.target.files?.[0]) {
                          const compressed = await compressImage(e.target.files[0], 700, 0.8);
                          await saveStudent(
                            { ...st, medicalReportPhoto: compressed },
                            {
                              type: 'LAUDO_MEDICO',
                              description: `anexou a foto do laudo médico para ${st.name} (${st.code})`
                            }
                          );
                        }
                      }}
                    />
                  </label>
                </div>
              )}

              {fin.isBlocked && !fin.medicalReportExpired && (
                <div className="bg-red-950/70 border border-red-600/60 rounded-2xl p-3.5 flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-red-200 leading-relaxed">
                    <strong className="text-red-300 block">
                      {isAwaitingApproval ? 'Aguardando autorização do pagamento' : 'Mensalidade vencida — Presença bloqueada'}
                    </strong>
                    {fin.isDependent
                      ? `Aguardando regularização do titular (${fin.titular.name}).`
                      : isAwaitingApproval
                      ? `Pagamento em ${pendingMethod} registrado. Aguarde o administrador ou master autorizar a baixa para liberar as aulas.`
                      : 'Sua mensalidade venceu. Clique em "Pagar Mensalidade" abaixo para regularizar via Pix ou Dinheiro e liberar o tatame.'}
                  </div>
                </div>
              )}

              <div className="bg-slate-900 border-2 border-amber-500/40 rounded-3xl p-4 space-y-3 shadow-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-black text-white flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-amber-400" /> Marcar Presença
                    </h2>
                    <p className="text-[11px] text-slate-400">Escolha o horário da aula de hoje ({getTodayDatePtBr()})</p>
                  </div>
                  <span className="text-xs font-bold bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-xl text-emerald-400">
                    {st.classesInCurrentDegree} aulas
                  </span>
                </div>

                {activeCheckin ? (
                  <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-2xl p-4 space-y-2.5 text-center">
                    <div className="flex items-center justify-center gap-2 text-emerald-400 font-black text-sm">
                      <CheckCircle2 className="w-5 h-5" /> Presença Enviada!
                    </div>
                    <p className="text-xs text-slate-200">
                      Aula: <strong className="text-amber-300">{activeCheckin.label}</strong>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      O professor confirmará sua presença no tatame.
                    </p>
                    <button
                      type="button"
                      onClick={() => saveStudent({ ...st, pendingCheckin: null })}
                      className="text-xs text-red-300 hover:text-red-200 underline pt-1"
                    >
                      Trocar horário
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      {schedules.map(sc => {
                        const isSelected = selectedSched?.id === sc.id;
                        return (
                          <button
                            type="button"
                            key={sc.id}
                            disabled={fin.isBlocked}
                            onClick={() => setStudentSelectedScheduleId(sc.id)}
                            className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between transition ${
                              fin.isBlocked
                                ? 'bg-slate-950/50 border-slate-800/60 opacity-50 cursor-not-allowed'
                                : isSelected
                                ? 'bg-amber-500/20 border-amber-400 text-white'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <div>
                              <div className="font-bold text-sm flex items-center gap-2">
                                <span className="text-amber-400 font-mono">{sc.time}</span>
                                <span>{sc.title}</span>
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {sc.tatame} • {sc.days}
                              </div>
                            </div>
                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              isSelected ? 'border-amber-400 bg-amber-400' : 'border-slate-600'
                            }`}>
                              {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      disabled={fin.isBlocked || !selectedSched}
                      onClick={() => {
                        if (!selectedSched) return;
                        saveStudent({
                          ...st,
                          pendingCheckin: {
                            scheduleId: selectedSched.id,
                            label: `${selectedSched.time} — ${selectedSched.title} (${selectedSched.tatame})`,
                            date: getTodayDatePtBr()
                          }
                        });
                        notifyInfoToast('Presença marcada! Aguarde confirmação do professor.');
                      }}
                      className={`w-full py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition ${
                        fin.isBlocked
                          ? 'bg-red-950/60 text-red-300 border border-red-800/60 cursor-not-allowed'
                          : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg'
                      }`}
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      {fin.isBlocked
                        ? 'Presença Bloqueada'
                        : `Marcar Presença (${selectedSched?.time || ''})`}
                    </button>
                  </>
                )}

                {recentAttendance.length > 0 && (
                  <div className="pt-2 border-t border-slate-800 space-y-1">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Últimas presenças</div>
                    {recentAttendance.map(att => (
                      <div key={att.id} className="text-[11px] text-slate-300 flex justify-between gap-2">
                        <span className="truncate">{att.label}</span>
                        <span className="text-emerald-400 font-mono shrink-0">{att.date}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 text-center space-y-2.5">
                <div className="flex items-center justify-center gap-3">
                  <div className="relative w-16 h-16 shrink-0">
                    {st.photo ? (
                      <img src={st.photo} alt={st.name} className="w-16 h-16 rounded-full object-cover border-2 border-amber-500/50" />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-black text-lg text-amber-400">
                        {st.name[0]}
                      </div>
                    )}
                    <label className="absolute -bottom-1 -right-1 bg-amber-500 text-slate-950 p-1.5 rounded-full cursor-pointer">
                      <Camera className="w-3 h-3" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          if (e.target.files?.[0]) {
                            const compressed = await compressImage(e.target.files[0], 300, 0.75);
                            saveStudent({ ...st, photo: compressed });
                          }
                        }}
                      />
                    </label>
                  </div>
                  <div className="text-left min-w-0">
                    <h3 className="text-base font-black text-white truncate">{st.name}</h3>
                    <p className="text-xs text-slate-400">{st.category} • {beltName} ({st.degrees}º grau)</p>
                    <p className="text-[11px] text-emerald-400 font-semibold">
                      {targetClasses > 0 ? `Faltam ${remainingClasses} aulas p/ próx. grau` : 'Faixa Preta IBJJF'}
                    </p>
                  </div>
                </div>

                <BeltVisual category={st.category} beltId={st.beltId} degrees={st.degrees} behavioral={st.behavioral} />
              </div>

              <div className={`bg-slate-900 border rounded-3xl p-4 space-y-3 ${
                fin.paymentStatus === 'Vencido' ? 'border-red-500/50' : 'border-slate-800'
              }`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-400">
                      {fin.isDependent
                        ? `Plano Familiar • Titular: ${fin.titular.name}`
                        : familyPlan
                        ? `Plano Familiar • Venc. dia ${st.dueDay}`
                        : `Mensalidade • Venc. dia ${st.dueDay}`}
                    </div>
                    <div className="text-lg font-black text-white">
                      {fin.isDependent
                        ? 'R$ 0,00 (Incluso)'
                        : `R$ ${fin.paymentStatus !== 'Em dia' ? fin.chargeAmount : st.fee},00`}
                    </div>
                    {!fin.isDependent && fin.paymentStatus !== 'Em dia' && fin.discountApplied > 0 && (
                      <div className="text-[11px] text-emerald-400 font-semibold">
                        Crédito abatido: -R$ {fin.discountApplied},00
                      </div>
                    )}
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                    fin.paymentStatus === 'Em dia'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : fin.paymentStatus === 'Vencido'
                      ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                      : isAwaitingApproval
                      ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  }`}>
                    {isAwaitingApproval ? 'Aguardando autorização' : fin.paymentStatus}
                  </span>
                </div>

                {!fin.isDependent && isAwaitingApproval && (
                  <div className="bg-blue-500/10 border border-blue-500/30 rounded-2xl p-3 space-y-2">
                    <p className="text-xs text-blue-200">
                      Pagamento em <strong>{pendingMethod}</strong> aguardando autorização do administrador ou master. Assim que autorizado, as aulas são liberadas na hora.
                    </p>
                  </div>
                )}

                {!fin.isDependent && fin.paymentStatus !== 'Em dia' && st.familyRequest?.status !== 'pending' && (
                  <button
                    onClick={() => {
                      setCopiedPix(false);
                      setEditingPixKeyInModal(false);
                      setPixKeyDraft(config.pixKey || '');
                      setPayModalStep('choose');
                      setShowPixModal(true);
                    }}
                    className={`w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition shadow-lg ${
                      fin.paymentStatus === 'Vencido'
                        ? 'bg-red-500 hover:bg-red-400 text-white'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    }`}
                  >
                    <DollarSign className="w-4 h-4" /> Pagar Mensalidade (R$ {fin.chargeAmount},00)
                  </button>
                )}

                {(!st.familyRole || st.familyRole === 'individual') && st.familyRequest?.status !== 'pending' && (
                  <button
                    onClick={() => {
                      setReqFamilyPlanId('1a_1k');
                      setReqFamilyMembers('');
                      setShowFamilyReqModal(true);
                    }}
                    className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold transition"
                  >
                    Solicitar Plano Familiar
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {showFamilyReqModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveStudent({
                  ...st,
                  familyRequest: {
                    planId: reqFamilyPlanId,
                    membersText: reqFamilyMembers.trim(),
                    status: 'pending'
                  }
                });
                setShowFamilyReqModal(false);
              }}
              className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3"
            >
              <h3 className="font-bold text-base text-amber-400">Solicitar Plano Familiar</h3>
              <select
                value={reqFamilyPlanId}
                onChange={(e) => setReqFamilyPlanId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
              >
                {FAMILY_PLANS.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} — R$ {p.fee},00
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Nomes dos familiares"
                value={reqFamilyMembers}
                onChange={(e) => setReqFamilyMembers(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
              />
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowFamilyReqModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold"
                >
                  Enviar Solicitação
                </button>
              </div>
            </form>
          </div>
        )}

        {showPixModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-4 text-center">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base text-white">
                  {payModalStep === 'choose' ? 'Escolha como pagar' : 'Pagamento Pix • Krya BJJ'}
                </h3>
                <button
                  onClick={() => { setShowPixModal(false); setEditingPixKeyInModal(false); }}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 text-xs space-y-1.5">
                <div className="text-slate-400">
                  Valor a Pagar: <strong className="text-emerald-400 text-sm">R$ {fin.chargeAmount},00</strong>
                </div>
                {payModalStep === 'pix' && (
                  <>
                    <div className="text-slate-400">
                      Favorecido: <strong className="text-slate-200">{config.pixFullName || config.pixBeneficiary}</strong>
                    </div>
                    <div className="text-[11px] font-mono text-amber-300 break-all">
                      Chave PIX: {config.pixKey}
                    </div>
                    <div className="text-[11px] text-emerald-300">
                      A baixa automática ocorre assim que o banco confirmar o pagamento via webhook.
                    </div>
                    {!editingPixKeyInModal ? (
                      <button
                        type="button"
                        onClick={() => { setPixKeyDraft(config.pixKey || ''); setEditingPixKeyInModal(true); }}
                        className="text-[11px] text-amber-400 hover:text-amber-300 underline font-semibold"
                      >
                        Alterar chave PIX agora
                      </button>
                    ) : (
                      <div className="pt-1 space-y-1.5 text-left">
                        <input
                          type="text"
                          value={pixKeyDraft}
                          onChange={(e) => setPixKeyDraft(e.target.value)}
                          placeholder="Digite a nova chave PIX"
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-mono text-white"
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingPixKeyInModal(false)}
                            className="flex-1 py-1.5 rounded-lg bg-slate-800 text-[11px] font-bold"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!pixKeyDraft.trim()) return;
                              await saveConfig({ ...config, pixKey: pixKeyDraft.trim() });
                              setEditingPixKeyInModal(false);
                              setCopiedPix(false);
                              notifyInfoToast('Chave PIX atualizada!');
                            }}
                            className="flex-1 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-black"
                          >
                            Salvar Chave PIX
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {payModalStep === 'choose' ? (
                <div className="space-y-2.5 text-left">
                  <button
                    type="button"
                    onClick={() => {
                      setCopiedPix(false);
                      setPayModalStep('pix');
                    }}
                    className="w-full p-3.5 rounded-2xl bg-slate-950 hover:bg-emerald-500/15 border border-slate-800 hover:border-emerald-500/50 flex items-center justify-between transition"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                        <QrCode className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-bold text-sm text-white">Pix (Baixa Automática pelo Banco)</div>
                        <div className="text-[11px] text-slate-400">QR Code e Copia e Cola • Libera ao confirmar no banco</div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-emerald-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      saveStudent(
                        {
                          ...st,
                          paymentStatus: 'Aguardando aprovação',
                          pendingPaymentMethod: 'Dinheiro'
                        },
                        {
                          type: 'PAGAMENTO_DINHEIRO',
                          description: `informou pagamento em Dinheiro (${st.name} • ${st.code}) — aguardando autorização do Admin/Master`
                        }
                      );
                      setShowPixModal(false);
                      notifyInfoToast('Solicitação em Dinheiro enviada para autorização do Admin/Master.');
                    }}
                    className="w-full p-3.5 rounded-2xl bg-slate-950 hover:bg-amber-500/15 border border-slate-800 hover:border-amber-500/50 flex items-center justify-between transition"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
                        <DollarSign className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-bold text-sm text-white">Dinheiro</div>
                        <div className="text-[11px] text-slate-400">Requer autorização do Administrador ou Master</div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-amber-400" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="bg-white p-3 rounded-2xl w-44 h-44 mx-auto flex items-center justify-center">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(pixPayload)}`}
                      alt="QR Code Pix"
                      className="w-full h-full"
                    />
                  </div>

                  <button
                    onClick={() => {
                      copyWithFeedback(
                        pixPayload,
                        'Código Pix copiado! Assim que o banco confirmar o pagamento, a baixa sai automaticamente.',
                        setCopiedPix
                      );
                    }}
                    className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center justify-center gap-2 transition"
                  >
                    {copiedPix ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copiedPix ? 'Código Pix Copiado!' : 'Copiar Pix Copia e Cola'}
                  </button>

                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Após pagar no banco, a identificação e a liberação das aulas ocorrem automaticamente pela confirmação bancária (webhook).
                  </p>

                  <button
                    type="button"
                    onClick={() => setPayModalStep('choose')}
                    className="w-full py-1.5 text-xs text-slate-400 hover:text-white"
                  >
                    ← Voltar para formas de pagamento
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {showPassModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
              <h3 className="font-bold text-base">Alterar Minha Senha</h3>
              <input
                type="text"
                placeholder="Digite a nova senha"
                value={newStudentPass}
                onChange={(e) => setNewStudentPass(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => setShowPassModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    if (isValidPasswordInput(newStudentPass)) {
                      saveStudent({ ...st, password: newStudentPass.trim() });
                      setShowPassModal(false);
                    } else {
                      notifySyncError('A senha deve ter pelo menos 4 caracteres.');
                    }
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold"
                >
                  Salvar Senha
                </button>
              </div>
            </div>
          </div>
        )}

        {renderInstallModal()}
      </div>
    );
  }

  // =========================================================================
  // CELULAR DO PROFESSOR
  // =========================================================================
  if (role === 'prof') {
    const profLabel = actorName;
    const myBirthAge = calculateExactAgeFromBirthDate(currentProfessor?.birthDate);
    const todayStr = getTodayDatePtBr();
    const myStats = getProfessorMonthlyStats(currentProfessor, config.teacherClassRate ?? 36);

    const todayStudentsForSchedule = students.filter(s => {
      const pc = s.pendingCheckin;
      if (!pc?.scheduleId || pc.scheduleId !== activeStaffSchedule?.id) return false;
      return pc.date === todayStr;
    });

    const hasPendingMyCheckin = Boolean(currentProfessor?.pendingTeacherCheckin?.scheduleId);

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            {currentProfessor?.photo ? (
              <img
                src={currentProfessor.photo}
                alt={profLabel}
                className="w-9 h-9 rounded-xl object-cover border border-emerald-500/30 shrink-0"
              />
            ) : (
              <img
                src="/logo-krya.jpg"
                alt="Krya BJJ"
                className="w-9 h-9 rounded-xl object-contain bg-black border border-emerald-500/30 p-0.5 shrink-0"
              />
            )}
            <span className="font-bold text-sm truncate">
              {currentProfessor ? `Tatame • ${currentProfessor.name}` : 'Tatame • Professor'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {currentProfessor && (
              <button
                type="button"
                onClick={() => {
                  setProfProfileName(currentProfessor.name || '');
                  setProfProfileBirthDate(currentProfessor.birthDate || '');
                  setProfProfilePhoto(currentProfessor.photo || '');
                  setShowProfProfileModal(true);
                }}
                className="flex items-center gap-1 text-xs bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold px-2.5 py-1.5 rounded-lg"
              >
                <Settings className="w-3.5 h-3.5" /> Meu Perfil
              </button>
            )}
            <button
              onClick={handleLogout}
              className="flex items-center gap-1 text-xs bg-slate-800 px-2.5 py-1.5 rounded-lg"
            >
              <LogOut className="w-3.5 h-3.5" /> Sair
            </button>
          </div>
        </div>

        <div className="max-w-lg mx-auto p-4 space-y-4">
          {renderFeedbackBanners()}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setProfTab('chamada')}
              className={`py-2.5 rounded-xl text-xs font-bold border transition ${
                profTab === 'chamada'
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-900 text-slate-300 border-slate-800'
              }`}
            >
              Presenças do Dia ({todayStudentsForSchedule.length})
            </button>
            <button
              type="button"
              onClick={() => setProfTab('repasse')}
              className={`py-2.5 rounded-xl text-xs font-bold border transition ${
                profTab === 'repasse'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-slate-900 text-slate-300 border-slate-800'
              }`}
            >
              Aulas & Repasse (R$ {myStats.currentEarned},00)
            </button>
          </div>

          {!isAppInstalled && (
            <div className="bg-slate-900 border border-amber-500/40 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Instalar App da Krya BJJ</span>
                </div>
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shrink-0 transition"
                >
                  {isIOS ? 'Ver Passo a Passo' : 'Instalar App'}
                </button>
              </div>
              {isIOS && (
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5 text-[11px] text-slate-300 leading-relaxed space-y-1">
                  <div className="font-bold text-amber-300">Como instalar no iPhone (Safari):</div>
                  <div>1. Toque em <strong>Compartilhar</strong> (ícone com seta para cima) na barra do Safari.</div>
                  <div>2. Role e toque em <strong>Adicionar à Tela de Início</strong>.</div>
                  <div>3. Toque em <strong>Adicionar</strong> para fixar o app da Krya BJJ.</div>
                </div>
              )}
            </div>
          )}

          {currentProfessor && !currentProfessor.birthDate && (
            <div className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <div className="text-xs text-amber-200 leading-relaxed">
                <strong>Data de nascimento pendente:</strong> adicione sua data de nascimento no perfil para exibir sua idade ({myBirthAge !== null ? `${myBirthAge} anos` : 'calculada na hora'}) aos alunos.
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfProfileName(currentProfessor.name || '');
                  setProfProfileBirthDate(currentProfessor.birthDate || '');
                  setProfProfilePhoto(currentProfessor.photo || '');
                  setShowProfProfileModal(true);
                }}
                className="px-3 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs shrink-0"
              >
                Preencher
              </button>
            </div>
          )}

          {profTab === 'repasse' ? (
            <div className="space-y-4">
              <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-black text-base text-emerald-400">Aulas Dadas & Repasse do Mês</h2>
                  <span className="text-xs font-mono bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-lg text-amber-300">
                    {myStats.currentComp}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5">
                    <div className="text-[11px] text-slate-400">Aulas Dadas no Mês</div>
                    <div className="text-2xl font-black text-white mt-1">{myStats.currentClasses}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">R$ {myStats.unitRate},00 por aula</div>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5">
                    <div className="text-[11px] text-slate-400">A Receber no Mês</div>
                    <div className="text-2xl font-black text-emerald-400 mt-1">R$ {myStats.currentEarned},00</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Aprovadas pela gestão</div>
                  </div>
                </div>

                <div className={`rounded-2xl p-3.5 border text-xs space-y-1 ${
                  myStats.isMonthEnd
                    ? 'bg-amber-500/15 border-amber-500/50 text-amber-200'
                    : 'bg-slate-950 border-slate-800 text-slate-300'
                }`}>
                  <div className="font-bold">
                    {myStats.isMonthEnd
                      ? `Fechamento de Hoje (Último Dia do Mês • ${todayStr}):`
                      : `Fechamento Mensal (no último dia do mês • ${todayStr}):`}
                  </div>
                  <div>
                    Total acumulado do mês atual ({myStats.currentComp}): <strong>{myStats.currentClasses} aula(s) • R$ {myStats.currentEarned},00</strong>
                  </div>
                  <div className="text-[11px] text-slate-400 pt-1">
                    Mês anterior ({myStats.prevComp}): {myStats.previousClasses} aula(s) • R$ {myStats.previousEarned},00
                  </div>
                </div>

                {myStats.history.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="text-xs font-bold text-slate-400 uppercase">Aulas Confirmadas do Professor</div>
                    {myStats.history.slice(0, 12).map(h => (
                      <div key={h.id} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <span className="truncate text-slate-200">{h.label}</span>
                        <span className="text-emerald-400 font-mono shrink-0">{h.date}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              {renderBirthdayBanner(false)}

              <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/30 border-2 border-amber-500/60 rounded-3xl p-4 space-y-3.5 shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="w-4 h-4" /> Selecione o Horário da Aula ({todayStr})
                  </div>
                  <span className="text-[11px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-0.5 rounded-full font-bold">
                    {todayStudentsForSchedule.length} aluno(s) hoje
                  </span>
                </div>

                <select
                  value={activeStaffSchedule?.id || ''}
                  onChange={(e) => setStaffActiveScheduleId(e.target.value)}
                  className="w-full bg-slate-950 border-2 border-amber-500/50 focus:border-amber-400 rounded-2xl px-4 py-3 text-base font-black text-white outline-none"
                >
                  {schedules.map(sc => {
                    const countToday = students.filter(
                      s => s.pendingCheckin?.scheduleId === sc.id && s.pendingCheckin?.date === todayStr
                    ).length;
                    return (
                      <option key={sc.id} value={sc.id}>
                        {sc.time} — {sc.title} ({sc.tatame}){countToday > 0 ? ` • ${countToday} hoje` : ''}
                      </option>
                    );
                  })}
                </select>

                {currentProfessor && (
                  <div className="pt-1">
                    {hasPendingMyCheckin ? (
                      <div className="bg-blue-500/15 border border-blue-400/40 rounded-2xl p-3 flex items-center justify-between gap-2 text-xs">
                        <span className="text-blue-200 font-semibold">
                          Sua presença em <strong>{currentProfessor.pendingTeacherCheckin.label}</strong> aguarda aprovação do Admin/Master.
                        </span>
                        <button
                          type="button"
                          onClick={() => saveProfessor({ ...currentProfessor, pendingTeacherCheckin: null })}
                          className="text-red-300 hover:text-red-200 underline shrink-0"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!activeStaffSchedule}
                        onClick={async () => {
                          if (!activeStaffSchedule) return;
                          const label = `${activeStaffSchedule.time} — ${activeStaffSchedule.title} (${activeStaffSchedule.tatame})`;
                          await saveProfessor(
                            {
                              ...currentProfessor,
                              pendingTeacherCheckin: {
                                scheduleId: activeStaffSchedule.id,
                                label,
                                date: todayStr
                              }
                            },
                            {
                              type: 'PRESENCA_PROFESSOR_SOLICITADA',
                              description: `solicitou confirmação da própria presença na aula ${label} (${todayStr})`
                            }
                          );
                          notifyInfoToast('Presença do professor enviada para aprovação do Admin/Master.');
                        }}
                        className="w-full py-2.5 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 transition"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Confirmar Minha Presença Neste Horário
                      </button>
                    )}
                  </div>
                )}

                <div className="pt-2 border-t border-slate-800/80 space-y-2">
                  <div className="text-xs font-bold text-slate-200">
                    Alunos do Dia ({todayStr}) • {activeStaffSchedule?.title || ''}
                  </div>

                  {todayStudentsForSchedule.length === 0 ? (
                    <div className="text-center py-4 text-xs text-slate-400 bg-slate-950/70 border border-slate-800 rounded-2xl">
                      Nenhum aluno marcou presença hoje ({todayStr}) neste horário.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {todayStudentsForSchedule.map(st => (
                        <div key={st.id} className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 p-3 rounded-2xl">
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                              <span className="truncate">{st.name}</span>
                              {isBirthdayToday(st.birthDate) && <span title="Aniversariante do dia!">🎂</span>}
                            </div>
                            <div className="text-[11px] text-slate-400">{st.category} • {st.code}</div>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await saveStudent(
                                {
                                  ...st,
                                  classesInCurrentDegree: st.classesInCurrentDegree + 1,
                                  attendanceHistory: appendAttendanceRecord(st, st.pendingCheckin?.label, profLabel),
                                  pendingCheckin: null
                                },
                                {
                                  type: 'PRESENCA_AULA',
                                  description: `confirmou presença (${st.pendingCheckin?.label || 'Aula'}) para ${st.name} (${st.code})`
                                }
                              );
                              notifyInfoToast(`Presença confirmada para ${st.name}!`);
                            }}
                            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shrink-0 shadow transition"
                          >
                            Confirmar Presença
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Buscar aluno para acompanhar faixa ou grau..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-9 py-2.5 text-sm"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Limpar busca"
                    onClick={() => setSearch('')}
                    className="text-slate-400 hover:text-white absolute right-3 top-2.5 p-0.5"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {[...students]
                  .sort(compareByGraduationDesc)
                  .filter(s => normalizeSearchText(s.name).includes(searchNorm))
                  .map(st => {
                    const isAdultBelt = st.category === 'Adultos (16+)' || isAdultBeltId(st.beltId);
                    const target = isAdultBelt ? getAdultClassesPerDegree(st.beltId) : getKidsClassesPerDegree(st.age, st.beltId);
                    const maxDeg = getMaxDegreesForBelt(st.category, st.beltId);
                    const readyForDegree = target > 0 && st.classesInCurrentDegree >= target && st.degrees < maxDeg;
                    const readyForBlue = needsBlueBeltTransition(st);
                    const bdayToday = isBirthdayToday(st.birthDate);
                    const hasTodayCheckin = st.pendingCheckin?.date === todayStr;

                    return (
                      <div key={st.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                        <div className="flex items-center gap-3">
                          {st.photo ? (
                            <img src={st.photo} alt={st.name} className="w-12 h-12 rounded-full object-cover" />
                          ) : (
                            <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center font-bold text-amber-400">
                              {st.name[0]}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="font-bold text-white flex items-center gap-2 flex-wrap">
                              {st.name}
                              {bdayToday && (
                                <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 font-black px-2 py-0.5 rounded-full">
                                  🎂 ANIVERSÁRIO
                                </span>
                              )}
                              {readyForDegree && (
                                <span className="text-[10px] bg-emerald-500 text-slate-950 font-black px-2 py-0.5 rounded-full">
                                  PRONTO P/ GRAU
                                </span>
                              )}
                              {readyForBlue && (
                                <span className="text-[10px] bg-blue-500 text-white font-black px-2 py-0.5 rounded-full">
                                  16 ANOS • FAIXA AZUL
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400">
                              {st.category} • {st.degrees}/{maxDeg}º Grau • {st.classesInCurrentDegree}/{target || 'IBJJF'} aulas
                            </div>
                          </div>
                          {hasTodayCheckin && (
                            <button
                              type="button"
                              onClick={async () => {
                                await saveStudent(
                                  {
                                    ...st,
                                    classesInCurrentDegree: st.classesInCurrentDegree + 1,
                                    attendanceHistory: appendAttendanceRecord(st, st.pendingCheckin?.label, profLabel),
                                    pendingCheckin: null
                                  },
                                  {
                                    type: 'PRESENCA_AULA',
                                    description: `confirmou presença (${st.pendingCheckin?.label || 'Aula'}) para ${st.name} (${st.code})`
                                  }
                                );
                                notifyInfoToast(`Presença confirmada para ${st.name}!`);
                              }}
                              className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shrink-0"
                            >
                              Confirmar Presença
                            </button>
                          )}
                        </div>

                        <BeltVisual category={st.category} beltId={st.beltId} degrees={st.degrees} behavioral={st.behavioral} />

                        {readyForBlue && (
                          <button
                            onClick={() => saveStudent(
                              {
                                ...st,
                                category: 'Adultos (16+)',
                                beltId: 'azul',
                                degrees: 0,
                                classesInCurrentDegree: 0
                              },
                              {
                                type: 'TROCA_FAIXA',
                                description: `promoveu ${st.name} (${st.code}) para Adultos (16+) — Faixa Azul`
                              }
                            )}
                            className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition"
                          >
                            Promover para Adultos (16+) — Faixa Azul
                          </button>
                        )}

                        <div className="flex items-center justify-between pt-1">
                          <button
                            disabled={st.degrees >= maxDeg}
                            onClick={() => {
                              const nextDeg = Math.min(maxDeg, st.degrees + 1);
                              saveStudent(
                                {
                                  ...st,
                                  degrees: nextDeg,
                                  classesInCurrentDegree: 0
                                },
                                {
                                  type: 'GRAU',
                                  description: `concedeu o ${nextDeg}º grau para ${st.name} (${st.code})`
                                }
                              );
                            }}
                            className="text-xs bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed px-3 py-1.5 rounded-lg text-amber-300 font-semibold"
                          >
                            {st.degrees >= maxDeg ? `Limite (${maxDeg}º Grau)` : '+ Conceder Grau'}
                          </button>
                          {!isAdultBelt && (
                            <div className="flex gap-1.5">
                              {[
                                { key: 'rel', color: 'bg-yellow-400', title: 'Relacionamento' },
                                { key: 'comp', color: 'bg-blue-500', title: 'Comportamento' },
                                { key: 'notas', color: 'bg-red-500', title: 'Notas/Org.' },
                                { key: 'hab', color: 'bg-emerald-500', title: 'Bons Hábitos' },
                              ].map(b => (
                                <button
                                  key={b.key}
                                  title={b.title}
                                  onClick={() => saveStudent({
                                    ...st,
                                    behavioral: { ...st.behavioral, [b.key]: !st.behavioral?.[b.key] }
                                  })}
                                  className={`w-6 h-6 rounded-full border border-slate-600 ${
                                    st.behavioral?.[b.key] ? b.color : 'bg-slate-950 opacity-40'
                                  }`}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </>
          )}
        </div>

        {showProfProfileModal && currentProfessor && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!profProfileName.trim()) return;
                const cleanBirth = profProfileBirthDate || '';
                const computedAge = calculateExactAgeFromBirthDate(cleanBirth);
                await saveProfessor(
                  {
                    ...currentProfessor,
                    name: profProfileName.trim(),
                    birthDate: cleanBirth,
                    photo: profProfilePhoto || ''
                  },
                  {
                    type: 'PERFIL_PROFESSOR',
                    description: `atualizou o próprio perfil (${profProfileName.trim()}${computedAge !== null ? ` • ${computedAge} anos` : ''})`
                  }
                );
                setShowProfProfileModal(false);
              }}
              className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base text-amber-400">Meu Perfil de Professor</h3>
                <button
                  type="button"
                  onClick={() => setShowProfProfileModal(false)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl p-3">
                <div className="flex items-center gap-3 min-w-0">
                  {profProfilePhoto ? (
                    <img src={profProfilePhoto} alt={profProfileName} className="w-12 h-12 rounded-full object-cover shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center font-bold text-amber-400 shrink-0">
                      {(profProfileName || 'P')[0]}
                    </div>
                  )}
                  <label className="cursor-pointer min-w-0 text-xs">
                    <span className="text-amber-400 font-bold block">Adicionar / trocar foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        if (e.target.files?.[0]) {
                          setProfProfilePhoto(await compressImage(e.target.files[0], 300, 0.75));
                        }
                      }}
                      className="block text-[11px] text-slate-400 mt-0.5 w-full"
                    />
                  </label>
                </div>
                {profProfilePhoto && (
                  <button
                    type="button"
                    onClick={() => setProfProfilePhoto('')}
                    className="text-xs text-red-400 hover:text-red-300 shrink-0"
                  >
                    Remover
                  </button>
                )}
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="text-slate-400 block mb-1">Nome *</label>
                  <input
                    type="text"
                    required
                    value={profProfileName}
                    onChange={(e) => setProfProfileName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Data de Nascimento (exibida como idade aos alunos)</label>
                  <input
                    type="date"
                    value={profProfileBirthDate}
                    onChange={(e) => setProfProfileBirthDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                  {profProfileBirthDate && calculateExactAgeFromBirthDate(profProfileBirthDate) !== null && (
                    <p className="text-[11px] text-emerald-400 mt-1">
                      Idade calculada: <strong>{calculateExactAgeFromBirthDate(profProfileBirthDate)} anos</strong>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowProfProfileModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                >
                  Salvar Perfil
                </button>
              </div>
            </form>
          </div>
        )}

        {renderInstallModal()}
      </div>
    );
  }

  // =========================================================================
  // PAINEL SIMPLIFICADO DOS ADMINISTRADORES (ADMIN & ADMIN RECEPÇÃO)
  // =========================================================================
  const isMaster = role === 'master';
  const isReceptionAdmin = role === 'reception_admin';
  const isStandardAdmin = role === 'admin';
  const currentAdminPerms = isStandardAdmin ? getNormalizedAdminPermissions(currentProfessor) : null;

  const canManageAll = isMaster || isReceptionAdmin;
  const canDeleteStudentItem = isMaster || isReceptionAdmin || Boolean(currentAdminPerms?.deleteStudents);
  const canGraduateStudentItem = isMaster || isReceptionAdmin || Boolean(currentAdminPerms?.graduateStudents);
  const canConfirmCheckins = isMaster || isReceptionAdmin || Boolean(currentAdminPerms?.confirmCheckins);
  const canManageSchedulesGrid = isMaster || isReceptionAdmin || Boolean(currentAdminPerms?.manageSchedules);
  const canEditFee = isMaster || isReceptionAdmin || Boolean(currentAdminPerms?.editFees);
  const canManageFinanceActions = isMaster || isReceptionAdmin || Boolean(currentAdminPerms?.manageFinance);
  const canDeletePreReg = isMaster || isReceptionAdmin || Boolean(currentAdminPerms?.deletePreRegs);

  const visibleStaff = [...(canManageAll ? professors : onlyProfessors)].sort(compareByGraduationDesc);
  const currentCompetence = getCurrentCompetence();
  const staffActorLabel = actorName;

  const adultStudents = [...students.filter(s => s.category === 'Adultos (16+)')].sort(compareByGraduationDesc);
  const kidsStudents = [...students.filter(s => isKidsOrJuvenilCategory(s.category))].sort(compareByGraduationDesc);
  const babyKidsStudents = [...students.filter(s => s.category === 'Baby Kids (4-6)')].sort(compareByGraduationDesc);
  const orderedRegisteredStudents = [...students].sort(compareByGraduationDesc);

  const totalRevenue = students
    .filter(s => s.familyRole !== 'dependente' && getEffectiveFinancialState(s, students, config.dueToleranceDays).paymentStatus === 'Em dia')
    .reduce((acc, s) => acc + Number(s.fee || 0), 0);
  const pendingRevenue = students
    .filter(s => s.familyRole !== 'dependente' && getEffectiveFinancialState(s, students, config.dueToleranceDays).paymentStatus !== 'Em dia')
    .reduce((acc, s) => {
      const finItem = getEffectiveFinancialState(s, students, config.dueToleranceDays);
      return acc + Number(finItem.chargeAmount ?? s.fee ?? 0);
    }, 0);
  const awaitingApprovalCount = students.filter(
    s => s.familyRole !== 'dependente' && getEffectiveFinancialState(s, students, config.dueToleranceDays).paymentStatus === 'Aguardando aprovação'
  ).length;
  const familyRequests = students.filter(s => s.familyRequest?.status === 'pending');

  const sortedFinancialStudents = [...students]
    .filter(s => {
      const stStatus = getEffectiveFinancialState(s, students, config.dueToleranceDays).paymentStatus;
      if (financeFilter === 'aguardando') return s.familyRole !== 'dependente' && stStatus === 'Aguardando aprovação';
      if (financeFilter === 'pendente') return s.familyRole !== 'dependente' && (stStatus === 'Pendente' || stStatus === 'Vencido');
      if (financeFilter === 'em_dia') return stStatus === 'Em dia';
      return true;
    })
    .sort((a, b) => {
      if (a.familyRole === 'dependente' && b.familyRole !== 'dependente') return 1;
      if (b.familyRole === 'dependente' && a.familyRole !== 'dependente') return -1;
      const statusA = getEffectiveFinancialState(a, students, config.dueToleranceDays).paymentStatus;
      const statusB = getEffectiveFinancialState(b, students, config.dueToleranceDays).paymentStatus;
      const order = { 'Vencido': 0, 'Aguardando aprovação': 1, 'Pendente': 2, 'Em dia': 3 };
      return (order[statusA] ?? 2) - (order[statusB] ?? 2);
    });

  const creditCalcPreview = creditModalStudent
    ? calculateCreditFromPayment(
        creditModalStudent.fee,
        creditModalStudent.dueDay,
        creditPaidDate,
        creditPaidAmount
      )
    : null;

  if (!isMaster) {
    const adminStudentSections = {
      adultos: { title: 'Alunos Adultos (16+)', items: adultStudents, badgeClass: 'text-amber-400' },
      kids: { title: 'Kids / Juvenil (7–15)', items: kidsStudents, badgeClass: 'text-blue-400' },
      baby_kids: { title: 'Baby Kids (4–6)', items: babyKidsStudents, badgeClass: 'text-emerald-400' }
    };
    const activeStudentSection = adminStudentSections[adminView] || null;
    const totalPendingPresenceCount = allPendingCheckinStudents.length + pendingTeacherCheckinProfs.length;
    const financeBadgeCount = awaitingApprovalCount + familyRequests.length;
    const globalMatchingStudents = adminGlobalSearchNorm
      ? orderedRegisteredStudents.filter(s =>
          normalizeSearchText(s.name).includes(adminGlobalSearchNorm) ||
          normalizeSearchText(s.code).includes(adminGlobalSearchNorm)
        )
      : [];

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo-krya.jpg"
              alt="Krya BJJ"
              className="w-10 h-10 rounded-xl object-contain bg-black border border-amber-500/30 p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <div className="font-black text-sm leading-tight truncate">KRYA BJJ</div>
              <div className="text-[10px] text-amber-400 uppercase font-bold truncate">
                {isReceptionAdmin
                  ? `Admin Recepção • ${currentProfessor?.name || 'Recepção'}`
                  : currentProfessor
                  ? `Administrador • ${currentProfessor.name}`
                  : 'Painel Administrativo'}
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <div className="max-w-lg mx-auto px-4 pt-4 space-y-3">
          {renderFeedbackBanners()}

          {renderBirthdayBanner(true)}

          {adminView === 'menu' ? (
            <div className="space-y-3">
              {renderCreatedPreRegBanner()}

              <div className="relative">
                <Search className="w-4 h-4 text-amber-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Busca rápida de aluno por nome ou código..."
                  value={adminGlobalSearch}
                  onChange={(e) => setAdminGlobalSearch(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 focus:border-amber-500 rounded-2xl pl-10 pr-9 py-2.5 text-sm outline-none"
                />
                {adminGlobalSearch && (
                  <button
                    type="button"
                    aria-label="Limpar busca"
                    onClick={() => setAdminGlobalSearch('')}
                    className="text-slate-400 hover:text-white absolute right-3 top-2.5 p-0.5"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {adminGlobalSearchNorm ? (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-amber-300 px-1">
                    Resultados encontrados ({globalMatchingStudents.length})
                  </div>
                  {globalMatchingStudents.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-400 bg-slate-900/50 border border-slate-800 rounded-2xl">
                      Nenhum aluno encontrado com "{adminGlobalSearch}".
                    </div>
                  ) : (
                    globalMatchingStudents.map(st => renderAdminStudentCard(st))
                  )}
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setShowPreRegModal(true)}
                    className="w-full p-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-between shadow-lg transition"
                  >
                    <div className="flex items-center gap-3.5 text-left">
                      <div className="w-12 h-12 rounded-2xl bg-slate-950/15 flex items-center justify-center shrink-0">
                        <UserPlus className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="font-black text-base leading-tight">+ Novo Pré-Cadastro</div>
                        <div className="text-xs font-semibold opacity-80">Criar cadastro inicial e gerar link para o aluno</div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => { setAdminView('aguardando'); setSearch(''); }}
                    className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-amber-500/40 flex items-center justify-between text-left transition"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                        <Clock className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="font-black text-sm text-white">Aguardando Finalizar Ficha</div>
                        <div className="text-xs text-slate-400">Enviar link no WhatsApp ou abrir ficha do aluno</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-black">
                        {pendingPreRegs.length}
                      </span>
                      <ChevronRight className="w-5 h-5 text-slate-500" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setAdminView('adultos'); setSearch(''); setAdminOnlyPendingFilter(false); }}
                    className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 hover:border-amber-500/40 flex items-center justify-between text-left transition"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                        <Users className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="font-black text-sm text-white">Alunos Adultos (16+)</div>
                        <div className="text-xs text-slate-400">Toque em um aluno para abrir e alterar a ficha</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-amber-400 text-xs font-black">
                        {adultStudents.length}
                      </span>
                      <ChevronRight className="w-5 h-5 text-slate-500" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setAdminView('kids'); setSearch(''); setAdminOnlyPendingFilter(false); }}
                    className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 hover:border-blue-500/40 flex items-center justify-between text-left transition"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-blue-500/15 text-blue-400 border border-blue-500/30 flex items-center justify-center shrink-0">
                        <Users className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="font-black text-sm text-white">Kids / Juvenil (7–15)</div>
                        <div className="text-xs text-slate-400">Toque em um aluno para abrir e alterar a ficha</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-blue-400 text-xs font-black">
                        {kidsStudents.length}
                      </span>
                      <ChevronRight className="w-5 h-5 text-slate-500" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setAdminView('baby_kids'); setSearch(''); setAdminOnlyPendingFilter(false); }}
                    className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 hover:border-emerald-500/40 flex items-center justify-between text-left transition"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                        <Users className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="font-black text-sm text-white">Baby Kids (4–6)</div>
                        <div className="text-xs text-slate-400">Toque em um aluno para abrir e alterar a ficha</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-emerald-400 text-xs font-black">
                        {babyKidsStudents.length}
                      </span>
                      <ChevronRight className="w-5 h-5 text-slate-500" />
                    </div>
                  </button>

                  {canConfirmCheckins && (
                    <button
                      type="button"
                      onClick={() => { setAdminView('presencas'); setSearch(''); }}
                      className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 flex items-center justify-between text-left transition"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                          <Calendar className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="font-black text-sm text-white">Confirmar Presenças</div>
                          <div className="text-xs text-slate-400">Presenças marcadas pelos alunos e professores</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-emerald-400 text-xs font-black">
                          {totalPendingPresenceCount}
                        </span>
                        <ChevronRight className="w-5 h-5 text-slate-500" />
                      </div>
                    </button>
                  )}

                  {canManageFinanceActions && (
                    <button
                      type="button"
                      onClick={() => { setAdminView('financeiro'); setSearch(''); }}
                      className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 flex items-center justify-between text-left transition"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                          <DollarSign className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="font-black text-sm text-white">Financeiro & Baixas</div>
                          <div className="text-xs text-slate-400">Mensalidades, autorizações e lembretes</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {financeBadgeCount > 0 && (
                          <span className="px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-black">
                            {financeBadgeCount}
                          </span>
                        )}
                        <ChevronRight className="w-5 h-5 text-slate-500" />
                      </div>
                    </button>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl p-3">
                <button
                  type="button"
                  onClick={() => { setAdminView('menu'); setSearch(''); setAdminOnlyPendingFilter(false); }}
                  className="flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:text-amber-300 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800"
                >
                  <ArrowLeft className="w-4 h-4" /> Voltar ao Menu
                </button>
                <div className="font-black text-sm text-white">
                  {adminView === 'aguardando'
                    ? `Aguardando Ficha (${pendingPreRegs.length})`
                    : adminView === 'presencas'
                    ? `Presenças (${totalPendingPresenceCount})`
                    : adminView === 'financeiro'
                    ? 'Financeiro & Baixas'
                    : `${activeStudentSection?.title} (${activeStudentSection?.items.length || 0})`}
                </div>
              </div>

              {adminView === 'aguardando' && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setShowPreRegModal(true)}
                    className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5"
                  >
                    <UserPlus className="w-4 h-4" /> + Novo Pré-Cadastro
                  </button>

                  {pendingPreRegs.length === 0 ? (
                    <div className="text-center py-10 text-xs text-slate-400 bg-slate-900/50 border border-slate-800 rounded-2xl">
                      Nenhum aluno aguardando finalizar ficha no momento.
                    </div>
                  ) : (
                    pendingPreRegs.map(pr => (
                      <div key={pr.token} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-sm text-white truncate">{pr.name}</div>
                            <div className="text-xs text-slate-400 truncate">
                              {pr.phone || 'Sem WhatsApp'} • {pr.email || 'Sem e-mail'}
                            </div>
                          </div>
                          <a
                            href={buildPreRegWhatsAppLink(pr)}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shrink-0 transition shadow"
                          >
                            Enviar WhatsApp
                          </a>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                          <button
                            type="button"
                            onClick={() => copyWithFeedback(buildPreRegLink(pr), 'Link copiado!')}
                            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1"
                          >
                            <Copy className="w-3.5 h-3.5" /> Copiar Link
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDelete(false);
                                setEditingPreReg({ ...pr });
                              }}
                              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-300 text-xs font-semibold transition"
                            >
                              Editar / Ativar
                            </button>
                            {canDeletePreReg && (
                              <button
                                type="button"
                                title="Excluir pré-cadastro"
                                onClick={() => deletePreReg(pr.token)}
                                className="p-2 rounded-xl bg-slate-800 hover:bg-red-950 text-red-300 transition"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeStudentSection && (
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      placeholder="Buscar aluno por nome ou código..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-9 py-2.5 text-sm"
                    />
                    {search && (
                      <button
                        type="button"
                        aria-label="Limpar busca"
                        onClick={() => setSearch('')}
                        className="text-slate-400 hover:text-white absolute right-3 top-2.5 p-0.5"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAdminOnlyPendingFilter(false)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition ${
                        !adminOnlyPendingFilter
                          ? 'bg-slate-200 text-slate-950 border-slate-200'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      Todos ({activeStudentSection.items.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminOnlyPendingFilter(true)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition ${
                        adminOnlyPendingFilter
                          ? 'bg-red-500 text-white border-red-400'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      Só Inativos / Pendentes
                    </button>
                  </div>

                  {activeStudentSection.items
                    .filter(s =>
                      normalizeSearchText(s.name).includes(searchNorm) ||
                      normalizeSearchText(s.code).includes(searchNorm)
                    )
                    .filter(s => {
                      if (!adminOnlyPendingFilter) return true;
                      const fin = getEffectiveFinancialState(s, students, config.dueToleranceDays);
                      return fin.isBlocked || fin.paymentStatus !== 'Em dia' || (s.hasSpecialCondition && !fin.hasMedicalReport) || !s.termsAccepted;
                    })
                    .map(st => renderAdminStudentCard(st))}

                  {activeStudentSection.items.length === 0 && (
                    <div className="text-center py-8 text-xs text-slate-400 bg-slate-900/50 border border-slate-800 rounded-2xl">
                      Nenhum aluno cadastrado nesta categoria ainda.
                    </div>
                  )}
                </div>
              )}

              {adminView === 'presencas' && (
                <div className="space-y-3">
                  {pendingTeacherCheckinProfs.length > 0 && (
                    <div className="bg-emerald-500/10 border border-emerald-500/40 rounded-2xl p-4 space-y-2.5">
                      <div className="text-xs font-bold text-emerald-400">
                        Professores Aguardando Aprovação ({pendingTeacherCheckinProfs.length})
                      </div>
                      {pendingTeacherCheckinProfs.map(prof => {
                        const pCheck = prof.pendingTeacherCheckin;
                        const unitRate = Math.max(0, Number(prof.ratePerClass ?? config.teacherClassRate ?? 36) || 0);
                        return (
                          <div key={prof.id} className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-sm text-white truncate">{prof.name}</div>
                              <div className="text-xs text-amber-300 truncate">{pCheck.label}</div>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                const prevHist = Array.isArray(prof.taughtHistory) ? prof.taughtHistory : [];
                                const newEntry = {
                                  id: generateUniqueId('prof_att'),
                                  date: pCheck.date || getTodayDatePtBr(),
                                  competence: currentCompetence,
                                  label: pCheck.label,
                                  amount: unitRate
                                };
                                await saveProfessor(
                                  {
                                    ...prof,
                                    taughtHistory: [newEntry, ...prevHist].slice(0, 120),
                                    pendingTeacherCheckin: null
                                  },
                                  {
                                    type: 'APROVACAO_AULA_PROFESSOR',
                                    description: `aprovou a aula de ${prof.name} (${pCheck.label} • R$ ${unitRate},00)`
                                  }
                                );
                                notifyInfoToast(`Aula de ${prof.name} aprovada!`);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-black shrink-0"
                            >
                              Aprovar
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                    <div className="text-xs font-bold text-amber-400">
                      Alunos Aguardando Confirmação ({allPendingCheckinStudents.length})
                    </div>
                    {allPendingCheckinStudents.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-4">Nenhuma presença pendente no momento.</p>
                    ) : (
                      allPendingCheckinStudents.map(st => (
                        <div key={st.id} className="bg-slate-950 border border-slate-800 p-3 rounded-xl flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-white truncate">{st.name}</div>
                            <div className="text-xs text-slate-400 truncate">{st.pendingCheckin?.label} • {st.pendingCheckin?.date}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => saveStudent(
                              {
                                ...st,
                                classesInCurrentDegree: st.classesInCurrentDegree + 1,
                                attendanceHistory: appendAttendanceRecord(st, st.pendingCheckin?.label, staffActorLabel),
                                pendingCheckin: null
                              },
                              {
                                type: 'PRESENCA_AULA',
                                description: `confirmou presença (${st.pendingCheckin?.label || 'Aula'}) para ${st.name} (${st.code})`
                              }
                            )}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold shrink-0"
                          >
                            Confirmar
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {adminView === 'financeiro' && (
                <div className="space-y-2.5">
                  {sortedFinancialStudents.map(st => {
                    const fin = getEffectiveFinancialState(st, students, config.dueToleranceDays);
                    const isWaiting = !fin.isDependent && fin.paymentStatus === 'Aguardando aprovação';
                    const waitMethod = st.pendingPaymentMethod || 'Dinheiro';
                    return (
                      <div key={st.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-white truncate">{st.name}</div>
                          <div className="text-xs text-slate-400">
                            R$ {fin.chargeAmount},00 • Venc. dia {st.dueDay} • {fin.paymentStatus}
                          </div>
                        </div>
                        {fin.isDependent ? (
                          <span className="text-xs font-bold text-slate-400 shrink-0">Dependente</span>
                        ) : fin.paymentStatus === 'Em dia' ? (
                          <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-400 text-xs font-bold shrink-0">
                            Em dia ✓
                          </span>
                        ) : isWaiting ? (
                          <button
                            type="button"
                            onClick={() => {
                              const nextCredit = Math.max(0, Number(st.creditBalance || 0) - fin.discountApplied);
                              saveStudent(
                                {
                                  ...st,
                                  paymentStatus: 'Em dia',
                                  paidCompetence: currentCompetence,
                                  lastPaidDate: new Date().toISOString().slice(0, 10),
                                  creditBalance: nextCredit,
                                  status: 'Ativo',
                                  lastPaymentMethod: waitMethod,
                                  pendingPaymentMethod: ''
                                },
                                {
                                  type: 'FINANCEIRO',
                                  description: `autorizou baixa (${waitMethod}) de ${st.name} (${st.code}) • R$ ${fin.chargeAmount},00`
                                }
                              );
                            }}
                            className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black shrink-0"
                          >
                            Autorizar Baixa
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setManualPayStudent(st)}
                            className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold shrink-0"
                          >
                            Dar Baixa
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modais compartilhados usados pelo Admin */}
        {editingPreReg && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await savePreReg({
                  token: editingPreReg.token,
                  name: editingPreReg.name,
                  phone: editingPreReg.phone,
                  email: editingPreReg.email,
                  createdAt: editingPreReg.createdAt,
                  used: editingPreReg.used,
                  generatedCode: editingPreReg.generatedCode
                });
                await recordAuditLog('PRE_CADASTRO', `${actorName} editou o pré-cadastro de ${editingPreReg.name} (${editingPreReg.token})`);
                setEditingPreReg(null);
                setConfirmDelete(false);
              }}
              className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base text-amber-400 flex items-center gap-2">
                  <Settings className="w-4 h-4" /> Ficha de Pré-Cadastro
                </h3>
                <button
                  type="button"
                  onClick={() => { setEditingPreReg(null); setConfirmDelete(false); }}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="text-slate-400 block mb-1">Nome do Aluno</label>
                  <input
                    type="text"
                    required
                    value={editingPreReg.name || ''}
                    onChange={(e) => setEditingPreReg({ ...editingPreReg, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">WhatsApp</label>
                  <input
                    type="text"
                    value={editingPreReg.phone || ''}
                    onChange={(e) => setEditingPreReg({ ...editingPreReg, phone: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">E-mail</label>
                  <input
                    type="email"
                    value={editingPreReg.email || ''}
                    onChange={(e) => setEditingPreReg({ ...editingPreReg, email: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <a
                  href={buildPreRegWhatsAppLink(editingPreReg)}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs block text-center transition"
                >
                  Enviar Link no WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => activateStudentFromPreReg(editingPreReg)}
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold text-xs transition"
                >
                  Ativar Ficha Direto Aqui
                </button>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
                >
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        )}

        {editingStudent && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!isValidPasswordInput(editingStudent.password)) {
                  notifySyncError('A senha do aluno deve ter pelo menos 4 caracteres.');
                  return;
                }
                const nextPaidComp =
                  editingStudent.paymentStatus === 'Em dia'
                    ? (editingStudent.paidCompetence || currentCompetence)
                    : '';
                const nextLastPaidDate =
                  editingStudent.paymentStatus === 'Em dia'
                    ? (editingStudent.lastPaidDate || new Date().toISOString().slice(0, 10))
                    : '';
                await saveStudent(
                  {
                    ...editingStudent,
                    password: String(editingStudent.password).trim(),
                    age: calculateAge(editingStudent.birthDate) ?? editingStudent.age ?? 18,
                    degrees: Number(editingStudent.degrees) || 0,
                    classesInCurrentDegree: Number(editingStudent.classesInCurrentDegree) || 0,
                    fee: editingStudent.familyRole === 'dependente' ? 0 : (Number(editingStudent.fee) || 0),
                    dueDay: Number(editingStudent.dueDay) || 5,
                    paidCompetence: nextPaidComp,
                    lastPaidDate: nextLastPaidDate
                  },
                  {
                    type: 'EDICAO_ALUNO',
                    description: `atualizou a ficha do aluno ${editingStudent.name} (${editingStudent.code})`
                  }
                );
                setEditingStudent(null);
                setConfirmDelete(false);
                notifyInfoToast(`Ficha de ${editingStudent.name} atualizada!`);
              }}
              className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-md w-full space-y-3 my-auto max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base text-amber-400 flex items-center gap-2">
                  <Settings className="w-4 h-4" /> Ficha Cadastral do Aluno
                </h3>
                <button
                  type="button"
                  onClick={() => { setEditingStudent(null); setConfirmDelete(false); }}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="text-slate-400 block mb-1">Nome Completo</label>
                  <input
                    type="text"
                    required
                    value={editingStudent.name}
                    onChange={(e) => setEditingStudent({ ...editingStudent, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-400 block mb-1">Login / Código</label>
                    <input
                      type="text"
                      required
                      value={editingStudent.code}
                      onChange={(e) => setEditingStudent({ ...editingStudent, code: e.target.value.toUpperCase() })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Senha</label>
                    <input
                      type="text"
                      required
                      value={editingStudent.password}
                      onChange={(e) => setEditingStudent({ ...editingStudent, password: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-400 block mb-1">WhatsApp</label>
                    <input
                      type="text"
                      value={editingStudent.phone || ''}
                      onChange={(e) => setEditingStudent({ ...editingStudent, phone: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">E-mail</label>
                    <input
                      type="email"
                      value={editingStudent.email || ''}
                      onChange={(e) => setEditingStudent({ ...editingStudent, email: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-400 block mb-1">Data de Nascimento</label>
                    <input
                      type="date"
                      value={editingStudent.birthDate || ''}
                      onChange={(e) => {
                        const birthDate = e.target.value;
                        const age = calculateAge(birthDate) ?? editingStudent.age ?? 18;
                        const category = getCategoryFromAge(age, birthDate);
                        setEditingStudent({ ...editingStudent, birthDate, age, category });
                      }}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Turma / Categoria</label>
                    <select
                      value={isKidsOrJuvenilCategory(editingStudent.category) ? 'Kids / Juvenil (7-15)' : editingStudent.category}
                      onChange={(e) => setEditingStudent({ ...editingStudent, category: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                    >
                      <option value="Adultos (16+)">Adultos (16+)</option>
                      <option value="Kids / Juvenil (7-15)">Kids / Juvenil (7-15)</option>
                      <option value="Baby Kids (4-6)">Baby Kids (4-6)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-slate-400 block mb-1">Faixa</label>
                    <select
                      disabled={!canGraduateStudentItem}
                      value={editingStudent.beltId}
                      onChange={(e) => setEditingStudent({ ...editingStudent, beltId: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm disabled:opacity-50"
                    >
                      {getAvailableBelts(editingStudent.category, editingStudent.birthDate, editingStudent.age).map(b => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Graus</label>
                    <input
                      type="number"
                      disabled={!canGraduateStudentItem}
                      min={0}
                      max={8}
                      value={editingStudent.degrees}
                      onChange={(e) => setEditingStudent({ ...editingStudent, degrees: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Aulas</label>
                    <input
                      type="number"
                      disabled={!canGraduateStudentItem}
                      min={0}
                      value={editingStudent.classesInCurrentDegree}
                      onChange={(e) => setEditingStudent({ ...editingStudent, classesInCurrentDegree: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm disabled:opacity-50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-400 block mb-1">Mensalidade (R$)</label>
                    <input
                      type="number"
                      disabled={editingStudent.familyRole === 'dependente' || !canEditFee}
                      value={editingStudent.familyRole === 'dependente' ? 0 : editingStudent.fee}
                      onChange={(e) => setEditingStudent({ ...editingStudent, fee: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Venc. (Dia)</label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={editingStudent.dueDay}
                      onChange={(e) => setEditingStudent({ ...editingStudent, dueDay: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-400 block mb-1">Pagamento</label>
                    <select
                      disabled={!canManageFinanceActions}
                      value={editingStudent.paymentStatus}
                      onChange={(e) => setEditingStudent({ ...editingStudent, paymentStatus: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm disabled:opacity-50"
                    >
                      <option value="Em dia">Em dia</option>
                      <option value="Aguardando aprovação">Aguardando aprovação</option>
                      <option value="Pendente">Pendente</option>
                      <option value="Vencido">Vencido</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Status</label>
                    <select
                      value={editingStudent.status || 'Ativo'}
                      onChange={(e) => setEditingStudent({ ...editingStudent, status: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm"
                    >
                      <option value="Ativo">Ativo</option>
                      <option value="Inativo">Inativo</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Responsável (se menor)</label>
                  <input
                    type="text"
                    value={editingStudent.guardianFullName || editingStudent.guardianName || ''}
                    onChange={(e) => setEditingStudent({
                      ...editingStudent,
                      guardianName: e.target.value,
                      guardianFullName: e.target.value
                    })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Endereço</label>
                  <input
                    type="text"
                    value={editingStudent.address || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, address: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={buildCredentialsWhatsAppLink(editingStudent.phone, editingStudent.name, editingStudent.code, editingStudent.password)}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-xs text-center"
                  >
                    Enviar Login e Senha
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = editingStudent.id;
                      setEditingStudent(null);
                      setConfirmDelete(false);
                      setLoggedStudentId(targetId);
                      setPromotedPanelMode('student');
                      setStudentTab('meu_perfil');
                      setRole('student');
                    }}
                    className="py-2.5 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5 text-amber-400" /> Ver App do Aluno
                  </button>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
                >
                  Salvar Alterações
                </button>

                {canDeleteStudentItem && (!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="w-full py-2.5 rounded-xl bg-red-950/60 hover:bg-red-900/80 border border-red-800/60 text-red-300 font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Excluir Aluno
                  </button>
                ) : (
                  <div className="bg-red-950/70 border border-red-700 rounded-xl p-3 space-y-2 text-center">
                    <p className="text-xs text-red-200 font-semibold">
                      Tem certeza que deseja excluir <strong>{editingStudent.name}</strong>?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="flex-1 py-2 rounded-lg bg-slate-800 text-xs font-bold"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteStudent(editingStudent.id);
                          setEditingStudent(null);
                          setConfirmDelete(false);
                        }}
                        className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
                      >
                        Sim, Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </form>
          </div>
        )}

        {showPreRegModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <form onSubmit={handleCreatePreReg} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
              <h3 className="font-bold text-base text-white">Novo Pré-Cadastro (Gerar Link)</h3>
              <p className="text-xs text-slate-400">O aluno receberá o link para preencher a ficha cadastral e ganhará login e senha automáticos.</p>
              <input
                type="text"
                required
                placeholder="Nome completo do aluno"
                value={newPreName}
                onChange={(e) => setNewPreName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Telefone / WhatsApp"
                value={newPrePhone}
                onChange={(e) => setNewPrePhone(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
              />
              <input
                type="email"
                required
                placeholder="E-mail"
                value={newPreEmail}
                onChange={(e) => setNewPreEmail(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
              />
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setShowPreRegModal(false)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold">
                  Cancelar
                </button>
                <button type="submit" className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">
                  Gerar Link
                </button>
              </div>
            </form>
          </div>
        )}

        {manualPayStudent && (() => {
          const payState = getEffectiveFinancialState(manualPayStudent, students, config.dueToleranceDays);
          const payAmount = payState.chargeAmount ?? manualPayStudent.fee;
          const nextCredit = Math.max(0, Number(manualPayStudent.creditBalance || 0) - (payState.discountApplied || 0));
          return (
            <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
              <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
                <h3 className="font-bold text-base">Autorizar Baixa Manual</h3>
                <p className="text-xs text-slate-400">
                  Aluno: <strong>{manualPayStudent.name}</strong> • Valor: <strong>R$ {payAmount},00</strong>
                </p>
                <div className="space-y-2">
                  {['Dinheiro', 'Cartão de Crédito (Maquininha)', 'Cartão de Débito (Maquininha)', 'Pix (Conferido no Banco)'].map(method => (
                    <button
                      key={method}
                      onClick={() => {
                        saveStudent(
                          {
                            ...manualPayStudent,
                            paymentStatus: 'Em dia',
                            paidCompetence: currentCompetence,
                            lastPaidDate: new Date().toISOString().slice(0, 10),
                            creditBalance: nextCredit,
                            status: 'Ativo',
                            lastPaymentMethod: method,
                            pendingPaymentMethod: ''
                          },
                          {
                            type: 'BAIXA_FINANCEIRA',
                            description: `autorizou baixa (${method}) em ${manualPayStudent.name} (${manualPayStudent.code}) • R$ ${payAmount},00`
                          }
                        );
                        setManualPayStudent(null);
                      }}
                      className="w-full py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-emerald-500/20 border border-slate-800 hover:border-emerald-500/50 text-left text-xs font-bold flex items-center justify-between"
                    >
                      <span>{method}</span>
                      <ChevronRight className="w-4 h-4 text-emerald-400" />
                    </button>
                  ))}
                </div>
                <button onClick={() => setManualPayStudent(null)} className="w-full py-2 text-xs text-slate-400">
                  Cancelar
                </button>
              </div>
            </div>
          );
        })()}
      </div>
    );
  }

  // =========================================================================
  // PAINEL MASTER (COMPLETO)
  // =========================================================================
  const stockProfitTotal = (masterFinance.stockItems || []).reduce((acc, item) => {
    const unitProfit = (Number(item.sellPrice) || 0) - (Number(item.costPrice) || 0);
    return acc + unitProfit * (Number(item.soldQty) || 0);
  }, 0);
  const stockRevenueTotal = (masterFinance.stockItems || []).reduce((acc, item) => {
    return acc + (Number(item.sellPrice) || 0) * (Number(item.soldQty) || 0);
  }, 0);
  const stockInventoryValue = (masterFinance.stockItems || []).reduce((acc, item) => {
    return acc + (Number(item.costPrice) || 0) * (Number(item.stockQty) || 0);
  }, 0);
  const totalUtilityBills =
    (Number(masterFinance.waterBill) || 0) +
    (Number(masterFinance.electricityBill) || 0) +
    (Number(masterFinance.otherExpenses) || 0);
  const masterNetProfit = totalRevenue + stockProfitTotal - totalUtilityBills;

  const folderDefinitions = [
    {
      id: 'adultos',
      title: 'Alunos Adultos',
      subtitle: 'Categoria 16+ anos',
      count: adultStudents.length,
      accentClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      items: adultStudents
    },
    {
      id: 'kids',
      title: 'Kids / Juvenil',
      subtitle: 'Categoria 7 a 15 anos',
      count: kidsStudents.length,
      accentClass: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
      items: kidsStudents
    },
    {
      id: 'baby_kids',
      title: 'Baby Kids',
      subtitle: 'Categoria 4 a 6 anos',
      count: babyKidsStudents.length,
      accentClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      items: babyKidsStudents
    },
    {
      id: 'professores',
      title: canManageAll ? 'Professores & Admins' : 'Professores',
      subtitle: canManageAll ? 'Equipe técnica e administração Krya BJJ' : 'Equipe técnica Krya BJJ',
      count: visibleStaff.length,
      accentClass: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
      items: visibleStaff
    }
  ];

  const currentFolderObj = folderDefinitions.find(f => f.id === selectedFolder);
  const totalPendingPresenceCount = allPendingCheckinStudents.length + pendingTeacherCheckinProfs.length;
  const financeBadgeCount = awaitingApprovalCount + familyRequests.length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2.5">
          <img
            src="/logo-krya.jpg"
            alt="Krya BJJ"
            className="w-10 h-10 rounded-xl object-contain bg-black border border-amber-500/30 p-0.5 shrink-0"
          />
          <div>
            <div className="font-black text-sm leading-tight">KRYA BJJ</div>
            <div className="text-[10px] text-amber-400 uppercase font-bold">
              Controle Total • Dono Master
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPreRegModal(true)}
            className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-3 py-2 rounded-xl"
          >
            <UserPlus className="w-4 h-4" /> Pré-Cadastro
          </button>
          <button
            onClick={handleLogout}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 pt-4 space-y-3">
        {renderFeedbackBanners()}

        {renderBirthdayBanner(true)}

        <div className="flex gap-2 overflow-x-auto pb-2">
          {[
            { id: 'alunos', label: `Turmas & Equipe (${students.length + visibleStaff.length})`, icon: Users },
            {
              id: 'horarios',
              label: totalPendingPresenceCount > 0
                ? `Horários & Presenças (${totalPendingPresenceCount})`
                : 'Horários & Presenças',
              icon: Calendar
            },
            { id: 'precadastro', label: `Alunos Pré-Cadastrados (${pendingPreRegs.length})`, icon: UserPlus },
            { id: 'cadastrados', label: `Alunos Cadastrados (${students.length})`, icon: CheckCircle2 },
            {
              id: 'financeiro',
              label: financeBadgeCount > 0 ? `Financeiro (${financeBadgeCount} p/ aprovar)` : 'Financeiro & Baixas',
              icon: DollarSign
            },
            { id: 'controle_master', label: 'Finanças & Estoque', icon: Package },
            { id: 'historico', label: `Histórico Geral (${auditLogs.length})`, icon: History },
            { id: 'config', label: 'Configurações & Senhas', icon: KeyRound }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => handleSelectTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                activeTab === tab.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'controle_master' && (
          <div className="mt-2 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5">
                <div className="text-[11px] text-slate-400">Receita Alunos ({currentCompetence})</div>
                <div className="text-lg font-black text-emerald-400 mt-1">R$ {totalRevenue},00</div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5">
                <div className="text-[11px] text-slate-400">Lucro Vendas Estoque</div>
                <div className="text-lg font-black text-amber-400 mt-1">R$ {stockProfitTotal},00</div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5">
                <div className="text-[11px] text-slate-400">Água + Luz + Outros</div>
                <div className="text-lg font-black text-red-400 mt-1">-R$ {totalUtilityBills},00</div>
              </div>
              <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl p-3.5">
                <div className="text-[11px] text-slate-400">Resultado Líquido</div>
                <div className={`text-lg font-black mt-1 ${masterNetProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  R$ {masterNetProfit},00
                </div>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h3 className="font-bold text-sm text-amber-400">Contas do Mês (Água, Luz & Despesas)</h3>
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="text-slate-400 block mb-1">Conta de Água (R$)</label>
                  <input
                    type="number"
                    min={0}
                    value={masterFinance.waterBill}
                    onChange={(e) => saveMasterFinance({ ...masterFinance, waterBill: Number(e.target.value) || 0 })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-bold text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Conta de Luz (R$)</label>
                  <input
                    type="number"
                    min={0}
                    value={masterFinance.electricityBill}
                    onChange={(e) => saveMasterFinance({ ...masterFinance, electricityBill: Number(e.target.value) || 0 })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-bold text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Outras Despesas (R$)</label>
                  <input
                    type="number"
                    min={0}
                    value={masterFinance.otherExpenses}
                    onChange={(e) => saveMasterFinance({ ...masterFinance, otherExpenses: Number(e.target.value) || 0 })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-bold text-white"
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-amber-400 flex items-center gap-1.5">
                  <Package className="w-4 h-4" /> Controle de Estoque & Lucro por Item
                </h3>
                <div className="text-[11px] text-slate-400">
                  Vendido: <strong className="text-white">R$ {stockRevenueTotal},00</strong> • Custo em estoque: <strong className="text-amber-300">R$ {stockInventoryValue},00</strong>
                </div>
              </div>

              <div className="space-y-2.5">
                {(masterFinance.stockItems || []).map(item => {
                  const unitProfit = (Number(item.sellPrice) || 0) - (Number(item.costPrice) || 0);
                  const totalItemProfit = unitProfit * (Number(item.soldQty) || 0);
                  return (
                    <div key={item.id} className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm text-white">{item.name}</div>
                          <div className="text-xs text-slate-400">
                            Em estoque: <strong className={item.stockQty <= 3 ? 'text-red-400' : 'text-amber-300'}>{item.stockQty} un.</strong> • Vendidos: <strong className="text-white">{item.soldQty} un.</strong>
                          </div>
                          <div className="text-xs text-emerald-400 font-semibold">
                            Lucro unitário: R$ {unitProfit},00 • Lucro total no item: R$ {totalItemProfit},00
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={item.stockQty <= 0}
                          onClick={async () => {
                            if (item.stockQty <= 0) return;
                            const nextItems = masterFinance.stockItems.map(x =>
                              x.id === item.id
                                ? { ...x, stockQty: Math.max(0, x.stockQty - 1), soldQty: (Number(x.soldQty) || 0) + 1 }
                                : x
                            );
                            await saveMasterFinance(
                              { ...masterFinance, stockItems: nextItems },
                              `registrou venda de 1x ${item.name} (lucro un.: R$ ${unitProfit},00)`
                            );
                            notifyInfoToast(`Venda de 1x ${item.name} registrada!`);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black text-xs shrink-0"
                        >
                          Vender 1 un.
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1 border-t border-slate-900">
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">Estoque (un.)</label>
                          <input
                            type="number"
                            min={0}
                            value={item.stockQty}
                            onChange={(e) => {
                              const v = Math.max(0, Number(e.target.value) || 0);
                              saveMasterFinance({
                                ...masterFinance,
                                stockItems: masterFinance.stockItems.map(x => x.id === item.id ? { ...x, stockQty: v } : x)
                              });
                            }}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">Vendidos (un.)</label>
                          <input
                            type="number"
                            min={0}
                            value={item.soldQty}
                            onChange={(e) => {
                              const v = Math.max(0, Number(e.target.value) || 0);
                              saveMasterFinance({
                                ...masterFinance,
                                stockItems: masterFinance.stockItems.map(x => x.id === item.id ? { ...x, soldQty: v } : x)
                              });
                            }}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">Pagou / Custo (R$)</label>
                          <input
                            type="number"
                            min={0}
                            value={item.costPrice}
                            onChange={(e) => {
                              const v = Math.max(0, Number(e.target.value) || 0);
                              saveMasterFinance({
                                ...masterFinance,
                                stockItems: masterFinance.stockItems.map(x => x.id === item.id ? { ...x, costPrice: v } : x)
                              });
                            }}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">Vendeu / Preço (R$)</label>
                          <input
                            type="number"
                            min={0}
                            value={item.sellPrice}
                            onChange={(e) => {
                              const v = Math.max(0, Number(e.target.value) || 0);
                              saveMasterFinance({
                                ...masterFinance,
                                stockItems: masterFinance.stockItems.map(x => x.id === item.id ? { ...x, sellPrice: v } : x)
                              });
                            }}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newStockName.trim()) return;
                  const createdItem = {
                    id: generateUniqueId('stk'),
                    name: newStockName.trim(),
                    stockQty: Math.max(0, Number(newStockQty) || 0),
                    soldQty: 0,
                    costPrice: Math.max(0, Number(newStockCost) || 0),
                    sellPrice: Math.max(0, Number(newStockPrice) || 0)
                  };
                  await saveMasterFinance(
                    {
                      ...masterFinance,
                      stockItems: [...(masterFinance.stockItems || []), createdItem]
                    },
                    `adicionou o item "${createdItem.name}" ao estoque`
                  );
                  setNewStockName('');
                  setNewStockQty('10');
                  setNewStockCost('0');
                  setNewStockPrice('0');
                }}
                className="pt-3 border-t border-slate-800 space-y-2 text-xs"
              >
                <div className="font-bold text-amber-400 flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" /> Adicionar Item ao Estoque
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Nome (Ex.: Camiseta)"
                    value={newStockName}
                    onChange={(e) => setNewStockName(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Qtd. estoque"
                    value={newStockQty}
                    onChange={(e) => setNewStockQty(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Custo (R$)"
                    value={newStockCost}
                    onChange={(e) => setNewStockCost(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Venda (R$)"
                    value={newStockPrice}
                    onChange={(e) => setNewStockPrice(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                >
                  + Salvar Novo Item no Estoque
                </button>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'historico' && (
          <div className="mt-2 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-amber-400 flex items-center gap-1.5">
                <History className="w-4 h-4" /> Histórico Geral de Movimentações (Exclusivo Master)
              </h2>
              <span className="text-[11px] text-slate-400">{auditLogs.length} registros</span>
            </div>

            {auditLogs.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400 bg-slate-900/50 border border-slate-800 rounded-2xl">
                Nenhuma movimentação registrada ainda. Cadastros, exclusões, aulas, graus, baixas e alterações de grade aparecerão aqui automaticamente.
              </div>
            ) : (
              <div className="space-y-2">
                {auditLogs.map(log => (
                  <div
                    key={log.id}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                  >
                    <div className="text-xs text-slate-200 leading-relaxed">
                      <span className="font-bold text-amber-400 mr-1.5">[{log.actionType}]</span>
                      <span>{log.description}</span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">{log.timestamp}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'horarios' && (
          <div className="mt-2 space-y-4">
            {pendingTeacherCheckinProfs.length > 0 && (
              <div className="bg-emerald-500/10 border border-emerald-500/40 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-sm text-emerald-400">
                    Presenças de Professores Aguardando Aprovação ({pendingTeacherCheckinProfs.length})
                  </h2>
                </div>
                <div className="space-y-2">
                  {pendingTeacherCheckinProfs.map(prof => {
                    const pCheck = prof.pendingTeacherCheckin;
                    const unitRate = Math.max(0, Number(prof.ratePerClass ?? config.teacherClassRate ?? 36) || 0);
                    return (
                      <div key={prof.id} className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-white truncate">{prof.name}</div>
                          <div className="text-xs text-amber-300 truncate">{pCheck.label}</div>
                          <div className="text-[11px] text-slate-400">
                            Data: {pCheck.date} • Valor aula: R$ {unitRate},00
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              const prevHist = Array.isArray(prof.taughtHistory) ? prof.taughtHistory : [];
                              const newEntry = {
                                id: generateUniqueId('prof_att'),
                                date: pCheck.date || getTodayDatePtBr(),
                                competence: currentCompetence,
                                label: pCheck.label,
                                amount: unitRate
                              };
                              await saveProfessor(
                                {
                                  ...prof,
                                  taughtHistory: [newEntry, ...prevHist].slice(0, 120),
                                  pendingTeacherCheckin: null
                                },
                                {
                                  type: 'APROVACAO_AULA_PROFESSOR',
                                  description: `aprovou a aula de ${prof.name} (${pCheck.label} • R$ ${unitRate},00)`
                                }
                              );
                              notifyInfoToast(`Aula de ${prof.name} aprovada e contabilizada!`);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black"
                          >
                            Aprovar Aula
                          </button>
                          <button
                            type="button"
                            title="Recusar solicitação"
                            onClick={() => saveProfessor({ ...prof, pendingTeacherCheckin: null })}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-950 text-slate-400 hover:text-red-300"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm text-amber-400 flex items-center gap-1.5">
                  <Clock className="w-4 h-4" /> Selecionar Horário da Aula para Confirmar Presenças de Alunos
                </h2>
                <span className="text-[11px] bg-amber-500/15 text-amber-300 px-2.5 py-0.5 rounded-full font-bold">
                  {checkinsForActiveSchedule.length} neste horário
                </span>
              </div>

              <select
                value={activeStaffSchedule?.id || ''}
                onChange={(e) => setStaffActiveScheduleId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm font-semibold text-white"
              >
                {schedules.map(sc => {
                  const count = allPendingCheckinStudents.filter(s => s.pendingCheckin?.scheduleId === sc.id).length;
                  return (
                    <option key={sc.id} value={sc.id}>
                      {sc.time} — {sc.title} ({sc.tatame}){count > 0 ? ` [${count} pendente${count > 1 ? 's' : ''}]` : ''}
                    </option>
                  );
                })}
              </select>

              {checkinsForActiveSchedule.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-400 bg-slate-950/60 border border-slate-800 rounded-xl">
                  Nenhum aluno aguardando confirmação de presença neste horário.
                </div>
              ) : (
                <div className="space-y-2">
                  {checkinsForActiveSchedule.map(st => (
                    <div key={st.id} className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 p-3 rounded-xl">
                      <div>
                        <div className="font-bold text-sm text-white flex items-center gap-1.5">
                          <span>{st.name}</span>
                          {isBirthdayToday(st.birthDate) && <span title="Aniversariante do dia!">🎂</span>}
                        </div>
                        <div className="text-xs text-slate-400">{st.category} • {st.code}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => saveStudent(
                            {
                              ...st,
                              classesInCurrentDegree: st.classesInCurrentDegree + 1,
                              attendanceHistory: appendAttendanceRecord(st, st.pendingCheckin?.label, staffActorLabel),
                              pendingCheckin: null
                            },
                            {
                              type: 'PRESENCA_AULA',
                              description: `confirmou presença (${st.pendingCheckin?.label || 'Aula'}) para ${st.name} (${st.code})`
                            }
                          )}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                        >
                          Confirmar Presença
                        </button>
                        <button
                          title="Remover check-in"
                          onClick={() => saveStudent({ ...st, pendingCheckin: null })}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-950 text-slate-400 hover:text-red-300"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h3 className="font-bold text-sm text-slate-200">Grade de Horários Krya BJJ</h3>
              <div className="space-y-2">
                {schedules.map(sc => (
                  <div key={sc.id} className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 p-3 rounded-xl">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-white truncate">
                        <span className="text-amber-400 font-mono mr-2">{sc.time}</span>
                        {sc.title}
                      </div>
                      <div className="text-xs text-slate-400">{sc.tatame} • {sc.days}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        title="Editar horário"
                        onClick={() => setEditingSchedule({ ...sc })}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-amber-500 text-slate-300 hover:text-slate-950 transition"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        title="Excluir horário"
                        onClick={() => saveSchedules(
                          schedules.filter(x => x.id !== sc.id),
                          `excluiu o horário ${sc.time} — ${sc.title} (${sc.tatame})`
                        )}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-red-950 text-slate-400 hover:text-red-300 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newSchedTime.trim() || !newSchedTitle.trim()) return;
                  const created = {
                    id: generateUniqueId('h'),
                    time: newSchedTime.trim(),
                    title: newSchedTitle.trim(),
                    tatame: newSchedTatame,
                    days: newSchedDays.trim() || 'Seg a Sex'
                  };
                  await saveSchedules(
                    [...schedules, created],
                    `adicionou o horário ${created.time} — ${created.title} (${created.tatame})`
                  );
                  setNewSchedTitle('');
                }}
                className="pt-3 border-t border-slate-800 space-y-2.5"
              >
                <div className="text-xs font-bold text-amber-400">Adicionar Novo Horário</div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="time"
                    required
                    value={newSchedTime}
                    onChange={(e) => setNewSchedTime(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Turma (Ex.: Adulto No-Gi)"
                    value={newSchedTitle}
                    onChange={(e) => setNewSchedTitle(e.target.value)}
                    className="col-span-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newSchedTatame}
                    onChange={(e) => setNewSchedTatame(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="Tatame 1">Tatame 1</option>
                    <option value="Tatame 2">Tatame 2</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Dias (Ex.: Seg / Qua / Sex)"
                    value={newSchedDays}
                    onChange={(e) => setNewSchedDays(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                >
                  + Adicionar Horário na Grade
                </button>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'alunos' && (
          <div className="mt-2 space-y-4">
            {!selectedFolder ? (
              <>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Selecione uma pasta para visualizar
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {folderDefinitions.map(folder => (
                    <button
                      key={folder.id}
                      onClick={() => handleOpenFolder(folder.id)}
                      className="bg-slate-900 hover:bg-slate-800/90 border border-slate-800 hover:border-amber-500/40 rounded-2xl p-4 flex items-center justify-between text-left transition group shadow-lg"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${folder.accentClass}`}>
                          <Folder className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="font-black text-base text-white group-hover:text-amber-400 transition">
                            {folder.title}
                          </div>
                          <div className="text-xs text-slate-400">{folder.subtitle}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-xs font-black text-amber-400">
                          {folder.count}
                        </span>
                        <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-amber-400 transition" />
                      </div>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl p-3">
                  <button
                    onClick={handleBackToFolders}
                    className="flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:text-amber-300 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800"
                  >
                    <ArrowLeft className="w-4 h-4" /> Voltar às Pastas
                  </button>
                  <div className="text-right">
                    <div className="font-black text-sm text-white">{currentFolderObj?.title}</div>
                    <div className="text-[11px] text-slate-400">{currentFolderObj?.count} cadastrados</div>
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    placeholder={
                      selectedFolder === 'professores'
                        ? 'Buscar professor ou administrador...'
                        : 'Buscar aluno por nome ou código...'
                    }
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-9 py-2.5 text-sm"
                  />
                  {search && (
                    <button
                      type="button"
                      aria-label="Limpar busca"
                      onClick={() => setSearch('')}
                      className="text-slate-400 hover:text-white absolute right-3 top-2.5 p-0.5"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {selectedFolder === 'professores' ? (
                  <div className="space-y-4">
                    {lastCreatedProf && (
                      <div className="bg-emerald-500/10 border border-emerald-500/40 rounded-2xl p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-emerald-400">
                            {lastCreatedProf.role === 'reception_admin'
                              ? 'Admin Recepção cadastrado com acesso gerado!'
                              : lastCreatedProf.role === 'admin'
                              ? 'Administrador cadastrado com acesso gerado!'
                              : 'Professor cadastrado com acesso gerado!'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setLastCreatedProf(null)}
                            className="text-slate-400 hover:text-white"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="text-xs text-slate-200 font-mono">
                          {lastCreatedProf.name} • Login: <strong className="text-amber-400">{lastCreatedProf.login}</strong> • Senha: <strong className="text-emerald-400">{lastCreatedProf.password}</strong>
                        </div>
                      </div>
                    )}

                    <div className="grid sm:grid-cols-2 gap-3">
                      {visibleStaff
                        .filter(p => normalizeSearchText(p.name).includes(searchNorm))
                        .map(prof => {
                          const isStaffAdmin = prof.role === 'admin' || prof.role === 'reception_admin';
                          const roleBadge = getStaffRoleLabel(prof.role);
                          const pStats = !isStaffAdmin
                            ? getProfessorMonthlyStats(prof, config.teacherClassRate ?? 36)
                            : null;
                          return (
                            <div
                              key={prof.id}
                              onClick={() => {
                                setEditingProf({
                                  ...prof,
                                  role: prof.role || 'prof',
                                  birthDate: prof.birthDate || '',
                                  ratePerClass: prof.ratePerClass ?? config.teacherClassRate ?? 36,
                                  adminPermissions: getNormalizedAdminPermissions(prof),
                                  photo: prof.photo || ''
                                });
                                setConfirmDelete(false);
                              }}
                              className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5 cursor-pointer hover:border-amber-500/40 transition"
                            >
                              <div className="flex items-center gap-3">
                                <div className="relative" onClick={(e) => e.stopPropagation()}>
                                  {prof.photo ? (
                                    <img src={prof.photo} alt={prof.name} className="w-14 h-14 rounded-full object-cover" />
                                  ) : (
                                    <div className="w-14 h-14 rounded-full bg-slate-800 flex items-center justify-center font-bold text-amber-400">
                                      {prof.name.replace(/^(Prof\.?|Admin\.?)\s*/i, '')[0] || 'K'}
                                    </div>
                                  )}
                                  <label
                                    title="Adicionar ou alterar foto"
                                    className="absolute -bottom-1 -right-1 bg-amber-500 text-slate-950 p-1.5 rounded-full cursor-pointer"
                                  >
                                    <Camera className="w-3 h-3" />
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={async (e) => {
                                        if (e.target.files?.[0]) {
                                          const compressed = await compressImage(e.target.files[0], 300, 0.75);
                                          await saveProfessor(
                                            { ...prof, photo: compressed },
                                            { type: 'FOTO_EQUIPE', description: `atualizou a foto de ${prof.name}` }
                                          );
                                        }
                                      }}
                                    />
                                  </label>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="font-bold text-sm truncate flex items-center gap-1.5">
                                    <span className="truncate">{prof.name}</span>
                                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                                      prof.role === 'reception_admin'
                                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                        : isStaffAdmin
                                        ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                                        : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                    }`}>
                                      {roleBadge}
                                    </span>
                                  </div>
                                  <div className="text-xs text-slate-400 truncate">
                                    {prof.classes || (isStaffAdmin ? 'Administração & Recepção' : 'Adultos & Kids')}
                                  </div>
                                  <div className="text-[11px] text-amber-400 mt-0.5 uppercase">
                                    {prof.role === 'reception_admin'
                                      ? 'Recepção • Acesso Operacional Total'
                                      : isStaffAdmin
                                      ? 'Painel Administrativo'
                                      : `Faixa ${prof.beltId} • ${prof.degrees}º Grau`}
                                  </div>
                                  {pStats && (
                                    <div className="text-[11px] text-emerald-300 font-semibold mt-0.5">
                                      Mês: {pStats.currentClasses} aulas • R$ {pStats.currentEarned},00 (R$ {pStats.unitRate}/aula)
                                    </div>
                                  )}
                                  {prof.login && (
                                    <div className="text-[11px] font-mono text-slate-300 mt-1">
                                      Login: <span className="text-amber-300">{prof.login}</span> • Senha: <span className="text-emerald-400">{prof.password}</span>
                                    </div>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  title="Editar ou excluir"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingProf({
                                      ...prof,
                                      role: prof.role || 'prof',
                                      birthDate: prof.birthDate || '',
                                      ratePerClass: prof.ratePerClass ?? config.teacherClassRate ?? 36,
                                      adminPermissions: getNormalizedAdminPermissions(prof),
                                      photo: prof.photo || ''
                                    });
                                    setConfirmDelete(false);
                                  }}
                                  className="p-2 rounded-xl bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-300 transition shrink-0"
                                >
                                  <Settings className="w-4 h-4" />
                                </button>
                              </div>

                              {prof.login && (
                                <div
                                  className="flex gap-2 pt-2 border-t border-slate-800"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <a
                                    href={buildCredentialsWhatsAppLink('', prof.name, prof.login, prof.password)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex-1 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold text-center"
                                  >
                                    Enviar WhatsApp
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => copyWithFeedback(
                                      `Krya BJJ (${roleBadge}) - Login: ${prof.login} | Senha: ${prof.password}`,
                                      'Acesso copiado!'
                                    )}
                                    className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1"
                                  >
                                    <Copy className="w-3.5 h-3.5" /> Copiar Acesso
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!newProfName.trim()) return;
                        const { login, password } = generateStaffCredentials(newProfName.trim(), newProfRole);
                        const isAnyAdmin = newProfRole === 'admin' || newProfRole === 'reception_admin';
                        const created = {
                          id: generateUniqueId(newProfRole === 'reception_admin' ? 'recep' : newProfRole === 'admin' ? 'admin' : 'prof'),
                          name: newProfName.trim(),
                          role: newProfRole,
                          login,
                          password,
                          birthDate: '',
                          ratePerClass: Number(config.teacherClassRate ?? 36),
                          taughtHistory: [],
                          pendingTeacherCheckin: null,
                          beltId: isAnyAdmin ? 'preta' : newProfBelt,
                          degrees: isAnyAdmin ? 0 : Number(newProfDegrees),
                          classes:
                            newProfRole === 'reception_admin'
                              ? 'Recepção • Acesso Operacional Total'
                              : newProfRole === 'admin'
                              ? 'Administração & Recepção'
                              : 'Adultos & Kids',
                          adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
                          photo: newProfPhoto || ''
                        };
                        await saveProfessor(created, {
                          type: 'CADASTRO_EQUIPE',
                          description: `cadastrou ${created.name} como ${getStaffRoleLabel(created.role)}`
                        });
                        setLastCreatedProf(created);
                        setNewProfName('');
                        setNewProfPhoto('');
                      }}
                      className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3"
                    >
                      <h3 className="font-bold text-sm">Cadastrar Professor ou Administrador (Gera Login e Senha)</h3>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setNewProfRole('prof')}
                          className={`py-2 rounded-xl text-xs font-bold border transition ${
                            newProfRole === 'prof'
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-950 text-slate-300 border-slate-800'
                          }`}
                        >
                          Professor
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewProfRole('admin')}
                          className={`py-2 rounded-xl text-xs font-bold border transition ${
                            newProfRole === 'admin'
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-950 text-slate-300 border-slate-800'
                          }`}
                        >
                          Administrador
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewProfRole('reception_admin')}
                          className={`py-2 rounded-xl text-xs font-bold border transition ${
                            newProfRole === 'reception_admin'
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-950 text-slate-300 border-slate-800'
                          }`}
                        >
                          Admin Recepção
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder={
                          newProfRole === 'reception_admin'
                            ? 'Nome (Ex.: Recepção Krya)'
                            : newProfRole === 'admin'
                            ? 'Nome do Admin (Ex.: Cris / Gabriela)'
                            : 'Nome (Ex.: Prof. Matheus)'
                        }
                        value={newProfName}
                        onChange={(e) => setNewProfName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                      />
                      {newProfRole !== 'admin' && newProfRole !== 'reception_admin' && (
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={newProfBelt}
                            onChange={(e) => setNewProfBelt(e.target.value)}
                            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                          >
                            {ADULT_BELTS.map(b => <option key={b.id} value={b.id}>Faixa {b.name}</option>)}
                          </select>
                          <input
                            type="number"
                            min={0}
                            max={6}
                            placeholder="Graus"
                            value={newProfDegrees}
                            onChange={(e) => setNewProfDegrees(e.target.value)}
                            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                          />
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {newProfPhoto ? (
                            <img src={newProfPhoto} alt="Preview" className="w-10 h-10 rounded-full object-cover shrink-0" />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-amber-400 shrink-0">
                              <Camera className="w-4 h-4" />
                            </div>
                          )}
                          <label className="text-xs text-slate-300 cursor-pointer">
                            <span className="text-amber-400 font-semibold">Escolher foto (opcional)</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={async (e) => {
                                if (e.target.files?.[0]) {
                                  setNewProfPhoto(await compressImage(e.target.files[0], 300, 0.75));
                                }
                              }}
                              className="block text-[11px] text-slate-400 mt-0.5"
                            />
                          </label>
                        </div>
                        {newProfPhoto && (
                          <button
                            type="button"
                            onClick={() => setNewProfPhoto('')}
                            className="text-xs text-red-400 hover:text-red-300 shrink-0"
                          >
                            Remover
                          </button>
                        )}
                      </div>
                      <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">
                        Adicionar {getStaffRoleLabel(newProfRole)} e Gerar Acesso
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {(currentFolderObj?.items || [])
                      .filter(s =>
                        normalizeSearchText(s.name).includes(searchNorm) ||
                        normalizeSearchText(s.code).includes(searchNorm)
                      )
                      .map(st => {
                        const isAdultBelt = st.category === 'Adultos (16+)' || isAdultBeltId(st.beltId);
                        const target = isAdultBelt ? getAdultClassesPerDegree(st.beltId) : getKidsClassesPerDegree(st.age, st.beltId);
                        const fin = getEffectiveFinancialState(st, students, config.dueToleranceDays);
                        const readyForBlue = needsBlueBeltTransition(st);
                        const bdayToday = isBirthdayToday(st.birthDate);
                        const hasPendingCheckin = Boolean(st.pendingCheckin?.scheduleId);
                        return (
                          <div
                            key={st.id}
                            onClick={() => openAdminStudentFicha(st)}
                            className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5 cursor-pointer hover:border-amber-500/40 transition"
                          >
                            <div className="flex items-center gap-3">
                              {st.photo ? (
                                <img src={st.photo} alt={st.name} className="w-12 h-12 rounded-full object-cover" />
                              ) : (
                                <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center font-bold text-amber-400">
                                  {st.name[0]}
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <div className="font-bold text-sm text-white truncate flex items-center gap-1.5 flex-wrap">
                                  <span className="truncate">{st.name}</span>
                                  {st.isPromotedAdmin && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                                      Admin
                                    </span>
                                  )}
                                  {bdayToday && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 shrink-0">
                                      🎂 Hoje
                                    </span>
                                  )}
                                  {fin.isBlocked && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 shrink-0">
                                      {fin.isOverdue ? 'Vencido' : 'Inativo'}
                                    </span>
                                  )}
                                  {readyForBlue && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 shrink-0">
                                      16 Anos • Azul
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 font-mono">
                                  Login: {st.code} • Senha: {st.password}
                                </div>
                                <div className="text-[11px] text-amber-300">
                                  {st.familyRole === 'titular'
                                    ? 'Plano Familiar (Titular)'
                                    : st.familyRole === 'dependente'
                                    ? `Dependente de ${fin.titular.name}`
                                    : `${st.category} • Venc. dia ${st.dueDay}`}
                                </div>
                              </div>
                              <button
                                type="button"
                                title="Editar ou excluir aluno"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openAdminStudentFicha(st);
                                }}
                                className="p-2 rounded-xl bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-300 transition shrink-0"
                              >
                                <Settings className="w-4 h-4" />
                              </button>
                            </div>

                            <BeltVisual category={st.category} beltId={st.beltId} degrees={st.degrees} behavioral={st.behavioral} />

                            {readyForBlue && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  saveStudent(
                                    {
                                      ...st,
                                      category: 'Adultos (16+)',
                                      beltId: 'azul',
                                      degrees: 0,
                                      classesInCurrentDegree: 0
                                    },
                                    {
                                      type: 'TROCA_FAIXA',
                                      description: `promoveu ${st.name} (${st.code}) para Adultos (16+) — Faixa Azul`
                                    }
                                  );
                                }}
                                className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition"
                              >
                                Promover para Adultos (16+) — Faixa Azul
                              </button>
                            )}

                            <div
                              className="flex items-center justify-between text-xs pt-1 border-t border-slate-800 gap-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span className="text-slate-400">
                                {st.degrees}º Grau • {st.classesInCurrentDegree}/{target || 'IBJJF'} aulas
                              </span>
                              <div className="flex gap-1.5 flex-wrap justify-end">
                                <a
                                  href={buildCredentialsWhatsAppLink(st.phone, st.name, st.code, st.password)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 font-bold"
                                >
                                  WhatsApp
                                </a>
                                {hasPendingCheckin && (
                                  <button
                                    onClick={() => saveStudent(
                                      {
                                        ...st,
                                        classesInCurrentDegree: st.classesInCurrentDegree + 1,
                                        attendanceHistory: appendAttendanceRecord(st, st.pendingCheckin?.label, staffActorLabel),
                                        pendingCheckin: null
                                      },
                                      {
                                        type: 'PRESENCA_AULA',
                                        description: `confirmou presença para ${st.name} (${st.code})`
                                      }
                                    )}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold"
                                  >
                                    Confirmar Presença
                                  </button>
                                )}
                                <button
                                  onClick={() => { setLoggedStudentId(st.id); setPromotedPanelMode('student'); setStudentTab('meu_perfil'); setRole('student'); }}
                                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                                >
                                  Ver App
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    {(currentFolderObj?.items || []).length === 0 && (
                      <div className="col-span-full text-center py-8 text-xs text-slate-400 bg-slate-900/50 border border-slate-800 rounded-2xl">
                        Nenhum cadastro encontrado nesta pasta ainda.
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'precadastro' && (
          <div className="mt-2 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-slate-300">Alunos Pré-Cadastrados (Aguardando Ficha)</h2>
              <button
                onClick={() => setShowPreRegModal(true)}
                className="text-xs bg-amber-500 text-slate-950 font-bold px-3 py-1.5 rounded-lg"
              >
                + Novo Pré-Cadastro
              </button>
            </div>

            {pendingPreRegs.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400 bg-slate-900/50 border border-slate-800 rounded-2xl">
                Nenhum aluno pré-cadastrado aguardando preenchimento no momento.
              </div>
            ) : (
              pendingPreRegs.map(pr => {
                const link = buildPreRegLink(pr);

                return (
                  <div
                    key={pr.token}
                    onClick={() => {
                      setConfirmDelete(false);
                      setEditingPreReg({ ...pr });
                    }}
                    className="bg-slate-900 border border-slate-800 hover:border-amber-500/40 rounded-2xl p-4 space-y-2.5 cursor-pointer transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-white truncate">{pr.name}</div>
                        <div className="text-xs text-slate-400 truncate">{pr.phone} • {pr.email}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300">
                          Aguardando Aluno
                        </span>
                        <button
                          type="button"
                          title="Editar ou ativar pré-cadastro"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDelete(false);
                            setEditingPreReg({ ...pr });
                          }}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-300 transition"
                        >
                          <Settings className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => {
                          setActivePreRegToken(pr.token);
                          setUrlPreRegFallback(pr);
                          setCompName(pr.name || '');
                          setCompPhone(pr.phone || '');
                          setCompEmail(pr.email || '');
                          setCompBirth('');
                          setCompGuardianName('');
                          setCompGuardianCpf('');
                          setCompGuardianRg('');
                          setCompGuardianPhone('');
                          setCompStudentConductAgreed(false);
                          setCompHasSpecialCondition(false);
                          setCompSpecialConditionDesc('');
                          setCompMedicalReportPhoto('');
                          setCompAcceptedTerms(false);
                          setRole('complete_prereg');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
                      >
                        Abrir Ficha do Aluno
                      </button>
                      <button
                        onClick={() => copyWithFeedback(link, 'Link de pré-cadastro copiado!')}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copiar Link
                      </button>
                      <a
                        href={buildPreRegWhatsAppLink(pr)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
                      >
                        Enviar WhatsApp
                      </a>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'cadastrados' && (
          <div className="mt-2 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-slate-300">Alunos Cadastrados ({orderedRegisteredStudents.length})</h2>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Buscar aluno cadastrado por nome ou código..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-9 py-2.5 text-sm"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Limpar busca"
                  onClick={() => setSearch('')}
                  className="text-slate-400 hover:text-white absolute right-3 top-2.5 p-0.5"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {orderedRegisteredStudents
              .filter(s =>
                normalizeSearchText(s.name).includes(searchNorm) ||
                normalizeSearchText(s.code).includes(searchNorm)
              )
              .map(st => {
                const fin = getEffectiveFinancialState(st, students, config.dueToleranceDays);
                const isMinorStudent = Number(st.age) < 18;
                return (
                  <div
                    key={st.id}
                    onClick={() => openAdminStudentFicha(st)}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5 cursor-pointer hover:border-amber-500/40 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {st.photo ? (
                          <img src={st.photo} alt={st.name} className="w-11 h-11 rounded-full object-cover border border-amber-500/30 shrink-0" />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-amber-400 shrink-0">
                            {(st.name || 'A')[0]}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-white truncate flex items-center gap-2">
                            <span className="truncate">{st.name}</span>
                            {st.isPromotedAdmin && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold shrink-0">
                                Admin
                              </span>
                            )}
                            {isBirthdayToday(st.birthDate) && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold shrink-0">
                                🎂 Hoje
                              </span>
                            )}
                            {st.hasSpecialCondition && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 font-bold shrink-0">
                                Condição Especial
                              </span>
                            )}
                            {fin.isBlocked && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 font-bold shrink-0">
                                {fin.isOverdue ? 'Vencido' : 'Inativo'}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {st.phone} • {st.email}
                          </div>
                          <div className="text-[11px] font-mono text-amber-300 mt-1">
                            Login: {st.code} • Senha: {st.password}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400">
                          Ativo ({st.code})
                        </span>
                        <button
                          type="button"
                          title="Editar ou excluir aluno"
                          onClick={(e) => {
                            e.stopPropagation();
                            openAdminStudentFicha(st);
                          }}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-300 transition"
                        >
                          <Settings className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => openAdminStudentFicha(st)}
                        className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
                      >
                        Abrir Ficha do Aluno
                      </button>
                      {isMinorStudent ? (
                        <>
                          <a
                            href={buildTermWhatsAppLink(st.guardianPhone || st.phone, st, 'Responsável Legal')}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 font-bold text-xs"
                          >
                            Termo (Responsável)
                          </a>
                          <a
                            href={buildTermWhatsAppLink(st.phone, st, 'Aluno / Juvenil')}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-blue-500/20 border border-blue-500/40 text-blue-200 font-bold text-xs"
                          >
                            Termo (Aluno)
                          </a>
                        </>
                      ) : (
                        <a
                          href={buildTermWhatsAppLink(st.phone, st, 'Aluno')}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 font-bold text-xs"
                        >
                          Enviar Termo WhatsApp
                        </a>
                      )}
                      <a
                        href={buildCredentialsWhatsAppLink(st.phone, st.name, st.code, st.password)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
                      >
                        Enviar Login e Senha no WhatsApp
                      </a>
                      <button
                        onClick={() => copyWithFeedback(
                          `Krya BJJ - Login: ${st.code} | Senha: ${st.password}`,
                          'Login e senha copiados!'
                        )}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copiar Acesso
                      </button>
                      <button
                        onClick={() => { setLoggedStudentId(st.id); setPromotedPanelMode('student'); setStudentTab('meu_perfil'); setRole('student'); }}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                      >
                        Ver App
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        {activeTab === 'financeiro' && (
          <div className="mt-2 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="text-xs text-slate-400">Recebido ({currentCompetence})</div>
                <div className="text-xl font-black text-emerald-400 mt-1">R$ {totalRevenue},00</div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="text-xs text-slate-400">A Receber / Em Análise</div>
                <div className="text-xl font-black text-amber-400 mt-1">R$ {pendingRevenue},00</div>
              </div>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {[
                { id: 'todos', label: 'Todos' },
                { id: 'aguardando', label: 'Aguardando autorização' },
                { id: 'pendente', label: 'Pendentes / Vencidos' },
                { id: 'em_dia', label: 'Em dia' }
              ].map(f => (
                <button
                  type="button"
                  key={f.id}
                  onClick={() => setFinanceFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                    financeFilter === f.id
                      ? 'bg-slate-200 text-slate-950'
                      : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {familyRequests.length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-4 space-y-3">
                <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                  Solicitações de Plano Familiar ({familyRequests.length})
                </div>
                {familyRequests.map(st => {
                  const reqPlan = getFamilyPlanById(st.familyRequest?.planId);
                  const membersNote = st.familyRequest?.membersText || '';
                  return (
                    <div key={st.id} className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2">
                      <div>
                        <div className="font-bold text-sm text-white">{st.name}</div>
                        <div className="text-xs text-amber-300">
                          Combo: {reqPlan?.name} — R$ {reqPlan?.fee},00
                        </div>
                        {membersNote && (
                          <div className="text-xs text-slate-400">
                            Familiares informados: {membersNote}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => saveStudent(
                            {
                              ...st,
                              familyRole: 'titular',
                              familyPlanId: reqPlan?.id || '1a_1k',
                              familyTitularId: '',
                              familyMembersNote: membersNote,
                              fee: reqPlan?.fee || st.fee,
                              paidCompetence: st.paymentStatus === 'Em dia' ? (st.paidCompetence || currentCompetence) : st.paidCompetence,
                              familyRequest: null
                            },
                            {
                              type: 'PLANO_FAMILIAR',
                              description: `aprovou ${st.name} como Titular do ${reqPlan?.name || 'Plano Familiar'}`
                            }
                          )}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold"
                        >
                          Aprovar como Titular (R$ {reqPlan?.fee})
                        </button>
                        <button
                          onClick={() => {
                            setEditingStudent({
                              ...st,
                              familyRole: 'dependente',
                              familyMembersNote: membersNote,
                              fee: 0,
                              familyRequest: null
                            });
                            setConfirmDelete(false);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 text-amber-300 text-xs font-bold"
                        >
                          Vincular como Dependente
                        </button>
                        <button
                          onClick={() => saveStudent(
                            { ...st, familyRequest: null },
                            {
                              type: 'PLANO_FAMILIAR',
                              description: `recusou a solicitação de Plano Familiar de ${st.name}`
                            }
                          )}
                          className="px-3 py-1.5 rounded-lg bg-red-950/60 text-red-300 text-xs font-bold"
                        >
                          Recusar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-2.5">
              {sortedFinancialStudents.map(st => {
                const fin = getEffectiveFinancialState(st, students, config.dueToleranceDays);
                const isWaiting = !fin.isDependent && fin.paymentStatus === 'Aguardando aprovação';
                const waitMethod = st.pendingPaymentMethod || 'Dinheiro';
                const plan = st.familyRole === 'titular' ? getFamilyPlanById(st.familyPlanId) : null;

                return (
                  <div
                    key={st.id}
                    className={`rounded-2xl p-3.5 flex items-center justify-between gap-2 border ${
                      isWaiting
                        ? 'bg-blue-950/30 border-blue-500/40'
                        : fin.paymentStatus === 'Vencido'
                        ? 'bg-red-950/20 border-red-500/40'
                        : 'bg-slate-900 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {st.photo ? (
                        <img src={st.photo} alt={st.name} className="w-10 h-10 rounded-full object-cover border border-amber-500/30 shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-amber-400 shrink-0">
                          {(st.name || 'A')[0]}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm text-white flex items-center gap-2 flex-wrap">
                          <span className="truncate">{st.name}</span>
                          {st.familyRole === 'titular' && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">
                              Titular Família
                            </span>
                          )}
                          {fin.isDependent && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-bold">
                              Dependente de {fin.titular.name}
                            </span>
                          )}
                          {!fin.isDependent && fin.creditBalance > 0 && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                              Crédito R$ {fin.creditBalance},00
                            </span>
                          )}
                          {isWaiting && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 font-bold">
                              Aguardando autorização • {waitMethod}
                            </span>
                          )}
                          {fin.paymentStatus === 'Vencido' && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/40 font-bold">
                              Vencido
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          {fin.isDependent
                            ? `R$ 0,00 • Espelha o status de ${fin.titular.name}`
                            : fin.isProportional && fin.paymentStatus !== 'Em dia'
                            ? `Cobrança R$ ${fin.chargeAmount},00 (Prop. ${fin.chargeDays}d até ${fin.nextDueDateStr} • cheio R$ ${st.fee},00${fin.discountApplied > 0 ? ` • -R$ ${fin.discountApplied} crédito` : ''}) ${plan ? `• ${plan.name}` : ''}`
                            : `R$ ${st.fee},00 ${plan ? `(${plan.name})` : ''} • Venc. dia ${st.dueDay}${fin.lastPaidDate ? ` • Pago em ${parseIsoDateLocal(fin.lastPaidDate)?.toLocaleDateString('pt-BR') || fin.lastPaidDate}` : ''}${st.lastPaymentMethod ? ` • ${st.lastPaymentMethod}` : ''}`}
                        </div>
                        {st.familyRole === 'titular' && st.familyMembersNote && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            Familiares: {st.familyMembersNote}
                          </div>
                        )}
                      </div>
                    </div>

                    {fin.isDependent ? (
                      <span className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 ${
                        fin.paymentStatus === 'Em dia'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}>
                        {fin.paymentStatus === 'Em dia' ? 'Liberado ✓' : fin.paymentStatus}
                      </span>
                    ) : fin.paymentStatus === 'Em dia' ? (
                      <div className="flex flex-col gap-1.5 shrink-0">
                        <button
                          onClick={() => saveStudent(
                            {
                              ...st,
                              paymentStatus: 'Pendente',
                              paidCompetence: '',
                              lastPaidDate: '',
                              pendingPaymentMethod: '',
                              lastPaymentMethod: ''
                            },
                            {
                              type: 'FINANCEIRO',
                              description: `marcou mensalidade de ${st.name} (${st.code}) como Pendente`
                            }
                          )}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold"
                        >
                          Em dia ✓
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFeeEditStudent(st);
                            setFeeEditValue(String(st.fee ?? 0));
                          }}
                          className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-bold"
                        >
                          Alterar Valor
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCreditModalStudent(st);
                            setCreditPaidDate(st.lastPaidDate || '');
                            setCreditPaidAmount(String(st.lastPaidAmount ?? st.fee ?? 0));
                            setCreditBalanceInput(String(st.creditBalance ?? 0));
                          }}
                          className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 text-[11px] font-bold"
                        >
                          Data / Crédito
                        </button>
                      </div>
                    ) : isWaiting ? (
                      <div className="flex flex-col gap-1.5 shrink-0">
                        <button
                          onClick={() => {
                            const nextCredit = Math.max(0, Number(st.creditBalance || 0) - fin.discountApplied);
                            saveStudent(
                              {
                                ...st,
                                paymentStatus: 'Em dia',
                                paidCompetence: currentCompetence,
                                lastPaidDate: new Date().toISOString().slice(0, 10),
                                creditBalance: nextCredit,
                                status: 'Ativo',
                                lastPaymentMethod: waitMethod,
                                pendingPaymentMethod: ''
                              },
                              {
                                type: 'FINANCEIRO',
                                description: `autorizou baixa (${waitMethod}) de ${st.name} (${st.code}) • R$ ${fin.chargeAmount},00${fin.discountApplied > 0 ? ` (abatido R$ ${fin.discountApplied},00 de crédito)` : ''}`
                              }
                            );
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black"
                        >
                          Autorizar Baixa
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFeeEditStudent(st);
                            setFeeEditValue(String(st.fee ?? 0));
                          }}
                          className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-bold"
                        >
                          Alterar Valor
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCreditModalStudent(st);
                            setCreditPaidDate(st.lastPaidDate || '');
                            setCreditPaidAmount(String(st.lastPaidAmount ?? st.fee ?? 0));
                            setCreditBalanceInput(String(st.creditBalance ?? 0));
                          }}
                          className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 text-[11px] font-bold"
                        >
                          Data / Crédito
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5 shrink-0">
                        <button
                          onClick={() => setManualPayStudent(st)}
                          className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                        >
                          Dar Baixa Manual
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFeeEditStudent(st);
                            setFeeEditValue(String(st.fee ?? 0));
                          }}
                          className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-bold"
                        >
                          Alterar Valor
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCreditModalStudent(st);
                            setCreditPaidDate(st.lastPaidDate || '');
                            setCreditPaidAmount(String(st.lastPaidAmount ?? st.fee ?? 0));
                            setCreditBalanceInput(String(st.creditBalance ?? 0));
                          }}
                          className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 text-[11px] font-bold"
                        >
                          Data / Crédito
                        </button>
                        <a
                          href={buildRenewalWhatsAppLink(st, fin)}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold text-center transition"
                        >
                          Lembrete WhatsApp
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
              {sortedFinancialStudents.length === 0 && (
                <div className="text-center py-8 text-xs text-slate-400 bg-slate-900/50 border border-slate-800 rounded-2xl">
                  Nenhum registro encontrado neste filtro.
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'config' && (
          <div className="mt-2 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <h3 className="font-bold text-sm text-amber-400">Senhas de Acesso, Pix, Repasse, WhatsApp & Tolerância</h3>
            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Senha Master (Dono)</label>
                <input
                  type="text"
                  value={config.masterPass}
                  onChange={(e) => saveConfig({ ...config, masterPass: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Senha Administrador (Reserva)</label>
                <input
                  type="text"
                  value={config.adminPass}
                  onChange={(e) => saveConfig({ ...config, adminPass: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Senha Professor (Reserva)</label>
                <input
                  type="text"
                  value={config.profPass}
                  onChange={(e) => saveConfig({ ...config, profPass: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3 text-xs pt-2">
              <div>
                <label className="text-slate-400 block mb-1">Chave Pix da Academia (Alterável a qualquer momento)</label>
                <input
                  type="text"
                  value={config.pixKey}
                  onChange={(e) => saveConfig({ ...config, pixKey: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Beneficiário Pix</label>
                <input
                  type="text"
                  value={config.pixBeneficiary}
                  onChange={(e) => saveConfig({ ...config, pixBeneficiary: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Valor Padrão por Aula do Professor (R$)</label>
                <input
                  type="number"
                  min={0}
                  value={config.teacherClassRate ?? 36}
                  onChange={(e) => saveConfig({ ...config, teacherClassRate: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Tolerância após vencimento (dias p/ inativar)</label>
                <input
                  type="number"
                  min={0}
                  max={15}
                  value={config.dueToleranceDays ?? 3}
                  onChange={(e) => saveConfig({ ...config, dueToleranceDays: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">WhatsApp da Krya BJJ</label>
                <input
                  type="text"
                  value={config.whatsappNumber || ''}
                  onChange={(e) => saveConfig({ ...config, whatsappNumber: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {creditModalStudent && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const nextCredit = Math.max(0, Number(creditBalanceInput) || 0);
              const parsedPaidAmount = creditPaidAmount === '' ? '' : Math.max(0, Number(creditPaidAmount) || 0);
              await saveStudent(
                {
                  ...creditModalStudent,
                  lastPaidDate: creditPaidDate || '',
                  lastPaidAmount: parsedPaidAmount,
                  creditBalance: nextCredit
                },
                {
                  type: 'CREDITO_MENSALIDADE',
                  description: `registrou pagamento em ${creditPaidDate || 'sem data'}${parsedPaidAmount !== '' ? ` (valor pago: R$ ${parsedPaidAmount},00)` : ''} e definiu crédito de R$ ${nextCredit},00 para ${creditModalStudent.name} (${creditModalStudent.code})`
                }
              );
              setCreditModalStudent(null);
            }}
            className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-emerald-400">Data de Pagamento & Crédito</h3>
              <button
                type="button"
                onClick={() => setCreditModalStudent(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Aluno: <strong>{creditModalStudent.name}</strong> • Mensalidade: <strong>R$ {Number(creditModalStudent.fee || 0)},00</strong> • Vencimento escolhido: <strong>Dia {creditModalStudent.dueDay || 5}</strong>
            </p>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Data em que Pagou</label>
                <input
                  type="date"
                  value={creditPaidDate}
                  onChange={(e) => setCreditPaidDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Quanto o Aluno Pagou na Data (R$)</label>
                <input
                  type="number"
                  min={0}
                  placeholder={`Ex.: ${Number(creditModalStudent.fee || 0)}`}
                  value={creditPaidAmount}
                  onChange={(e) => setCreditPaidAmount(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>

              {creditCalcPreview?.valid && (
                <div className="bg-slate-950 border border-amber-500/30 rounded-xl p-3 space-y-1.5">
                  <div className="text-slate-300">
                    Próx. vencimento: <strong className="text-amber-300">{creditCalcPreview.nextDueDateStr}</strong> ({creditCalcPreview.days} dias)
                  </div>
                  <div className="text-slate-300">
                    Proporcional até o vencimento: <strong className="text-white">R$ {creditCalcPreview.proportionalAmount},00</strong>
                  </div>
                  <div className="text-emerald-400 font-bold">
                    Excedente calculado (pago R$ {creditCalcPreview.paidAmount},00): R$ {creditCalcPreview.creditAmount},00
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const currentSaldo = Math.max(0, Number(creditBalanceInput) || 0);
                      setCreditBalanceInput(String(currentSaldo + creditCalcPreview.creditAmount));
                    }}
                    className="w-full mt-1 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold text-[11px]"
                  >
                    Somar Excedente (+R$ {creditCalcPreview.creditAmount}) ao Crédito
                  </button>
                </div>
              )}

              <div>
                <label className="text-slate-400 block mb-1">Crédito Total p/ Abater Próxima Mensalidade (R$)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={creditBalanceInput}
                  onChange={(e) => setCreditBalanceInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-bold text-emerald-400"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCreditModalStudent(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
              >
                Salvar Data & Crédito
              </button>
            </div>
          </form>
        </div>
      )}

      {feeEditStudent && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const nextFee = Math.max(0, Number(feeEditValue) || 0);
              const oldFee = Number(feeEditStudent.fee || 0);
              await saveStudent(
                { ...feeEditStudent, fee: nextFee },
                {
                  type: 'VALOR_MENSALIDADE',
                  description: `alterou a mensalidade de ${feeEditStudent.name} (${feeEditStudent.code}) de R$ ${oldFee},00 para R$ ${nextFee},00`
                }
              );
              setFeeEditStudent(null);
              setFeeEditValue('');
            }}
            className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3"
          >
            <h3 className="font-bold text-base text-amber-400">Alterar Valor da Mensalidade</h3>
            <p className="text-xs text-slate-400">
              Aluno: <strong>{feeEditStudent.name}</strong> • Atual: <strong>R$ {Number(feeEditStudent.fee || 0)},00</strong>
            </p>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Novo Valor (R$)</label>
              <input
                type="number"
                min={0}
                required
                value={feeEditValue}
                onChange={(e) => setFeeEditValue(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm font-bold text-white"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => { setFeeEditStudent(null); setFeeEditValue(''); }}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                Salvar Valor
              </button>
            </div>
          </form>
        </div>
      )}

      {editingSchedule && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editingSchedule.time.trim() || !editingSchedule.title.trim()) return;
              const updated = schedules.map(sc =>
                sc.id === editingSchedule.id
                  ? {
                      ...editingSchedule,
                      time: editingSchedule.time.trim(),
                      title: editingSchedule.title.trim(),
                      days: editingSchedule.days.trim() || 'Seg a Sex'
                    }
                  : sc
              );
              await saveSchedules(
                updated,
                `alterou o horário para ${editingSchedule.time.trim()} — ${editingSchedule.title.trim()} (${editingSchedule.tatame})`
              );
              setEditingSchedule(null);
            }}
            className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-amber-400 flex items-center gap-2">
                <Settings className="w-4 h-4" /> Editar Horário
              </h3>
              <button
                type="button"
                onClick={() => setEditingSchedule(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">Horário</label>
                  <input
                    type="time"
                    required
                    value={editingSchedule.time}
                    onChange={(e) => setEditingSchedule({ ...editingSchedule, time: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-slate-400 block mb-1">Turma</label>
                  <input
                    type="text"
                    required
                    value={editingSchedule.title}
                    onChange={(e) => setEditingSchedule({ ...editingSchedule, title: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">Tatame</label>
                  <select
                    value={editingSchedule.tatame}
                    onChange={(e) => setEditingSchedule({ ...editingSchedule, tatame: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="Tatame 1">Tatame 1</option>
                    <option value="Tatame 2">Tatame 2</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Dias</label>
                  <input
                    type="text"
                    required
                    value={editingSchedule.days}
                    onChange={(e) => setEditingSchedule({ ...editingSchedule, days: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingSchedule(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
              >
                Salvar Horário
              </button>
            </div>
          </form>
        </div>
      )}

      {editingPreReg && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await savePreReg({
                token: editingPreReg.token,
                name: editingPreReg.name,
                phone: editingPreReg.phone,
                email: editingPreReg.email,
                createdAt: editingPreReg.createdAt,
                used: editingPreReg.used,
                generatedCode: editingPreReg.generatedCode
              });
              await recordAuditLog('PRE_CADASTRO', `${actorName} editou o pré-cadastro de ${editingPreReg.name} (${editingPreReg.token})`);
              setEditingPreReg(null);
              setConfirmDelete(false);
            }}
            className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-amber-400 flex items-center gap-2">
                <Settings className="w-4 h-4" /> Ficha de Pré-Cadastro
              </h3>
              <button
                type="button"
                onClick={() => { setEditingPreReg(null); setConfirmDelete(false); }}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="text-[11px] text-slate-400 font-mono">
                Token: {editingPreReg.token} • Status: {isPreRegUsed(editingPreReg.used) ? 'Concluído' : 'Aguardando'}
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Nome do Aluno</label>
                <input
                  type="text"
                  required
                  value={editingPreReg.name || ''}
                  onChange={(e) => setEditingPreReg({ ...editingPreReg, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">WhatsApp</label>
                <input
                  type="text"
                  value={editingPreReg.phone || ''}
                  onChange={(e) => setEditingPreReg({ ...editingPreReg, phone: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">E-mail</label>
                <input
                  type="email"
                  value={editingPreReg.email || ''}
                  onChange={(e) => setEditingPreReg({ ...editingPreReg, email: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={() => activateStudentFromPreReg(editingPreReg)}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
              >
                Gerar / Ativar Ficha do Aluno Agora
              </button>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
              >
                Salvar Dados do Pré-Cadastro
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full py-2.5 rounded-xl bg-red-950/60 hover:bg-red-900/80 border border-red-800/60 text-red-300 font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Excluir Pré-Cadastro
                </button>
              ) : (
                <div className="bg-red-950/70 border border-red-700 rounded-xl p-3 space-y-2 text-center">
                  <p className="text-xs text-red-200 font-semibold">
                    Confirmar exclusão do pré-cadastro de <strong>{editingPreReg.name}</strong>?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="flex-1 py-2 rounded-lg bg-slate-800 text-xs font-bold"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deletePreReg(editingPreReg.token);
                        setEditingPreReg(null);
                        setConfirmDelete(false);
                      }}
                      className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
                    >
                      Sim, Excluir
                    </button>
                  </div>
                </div>
              )}
            </div>
          </form>
        </div>
      )}

      {editingStudent && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!isValidPasswordInput(editingStudent.password)) {
                notifySyncError('A senha do aluno deve ter pelo menos 4 caracteres.');
                return;
              }
              const validTitular =
                editingStudent.familyRole === 'dependente' && editingStudent.familyTitularId
                  ? studentsRef.current.find(s => s.id === editingStudent.familyTitularId && s.id !== editingStudent.id)
                  : null;

              if (editingStudent.familyRole === 'dependente' && !validTitular) {
                notifySyncError('Selecione um titular válido para o dependente antes de salvar.');
                return;
              }

              const nextPaidComp =
                editingStudent.paymentStatus === 'Em dia'
                  ? (editingStudent.paidCompetence || currentCompetence)
                  : '';
              const nextLastPaidDate =
                editingStudent.paymentStatus === 'Em dia'
                  ? (editingStudent.lastPaidDate || new Date().toISOString().slice(0, 10))
                  : '';
              const previousStudent = studentsRef.current.find(s => s.id === editingStudent.id);
              const beltChanged = previousStudent && previousStudent.beltId !== editingStudent.beltId;
              const logDesc = beltChanged
                ? `alterou a faixa de ${editingStudent.name} (${editingStudent.code}) para ${editingStudent.beltId} (graus e aulas zerados)`
                : `atualizou a ficha do aluno ${editingStudent.name} (${editingStudent.code})`;

              await saveStudent(
                {
                  ...editingStudent,
                  password: String(editingStudent.password).trim(),
                  age: calculateAge(editingStudent.birthDate) ?? editingStudent.age ?? 18,
                  degrees: Number(editingStudent.degrees) || 0,
                  classesInCurrentDegree: Number(editingStudent.classesInCurrentDegree) || 0,
                  monthsInBelt: Number(editingStudent.monthsInBelt) || 0,
                  fee: editingStudent.familyRole === 'dependente' ? 0 : (Number(editingStudent.fee) || 0),
                  creditBalance: editingStudent.familyRole === 'dependente' ? 0 : Math.max(0, Number(editingStudent.creditBalance) || 0),
                  lastPaidDate: nextLastPaidDate,
                  lastPaidAmount: editingStudent.lastPaidAmount === '' || editingStudent.lastPaidAmount === undefined
                    ? ''
                    : Math.max(0, Number(editingStudent.lastPaidAmount) || 0),
                  dueDay: Number(editingStudent.dueDay) || 5,
                  paidCompetence: nextPaidComp,
                  isPromotedAdmin: Boolean(editingStudent.isPromotedAdmin),
                  adminPermissions: getNormalizedAdminPermissions(editingStudent)
                },
                {
                  type: beltChanged ? 'TROCA_FAIXA' : 'EDICAO_ALUNO',
                  description: logDesc
                }
              );
              setEditingStudent(null);
              setConfirmDelete(false);
            }}
            className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-md w-full space-y-3 my-auto max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-amber-400 flex items-center gap-2">
                <Settings className="w-4 h-4" /> Editar Aluno
              </h3>
              <button
                type="button"
                onClick={() => { setEditingStudent(null); setConfirmDelete(false); }}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-950 border border-amber-500/40 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    {editingStudent.isPromotedAdmin ? 'Perfil Promovido a Admin' : 'Acesso Administrativo do Aluno'}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Permite alternar entre Painel do Aluno e Painel de Admin (sem marcar aula para si mesmo).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const nextPromoted = !editingStudent.isPromotedAdmin;
                  const updatedSt = {
                    ...editingStudent,
                    isPromotedAdmin: nextPromoted,
                    adminPermissions: getNormalizedAdminPermissions(editingStudent)
                  };
                  setEditingStudent(updatedSt);
                  await saveStudent(updatedSt, {
                    type: 'PROMOCAO_ADMIN',
                    description: nextPromoted
                      ? `promoveu o aluno ${editingStudent.name} (${editingStudent.code}) para Administrador`
                      : `removeu a promoção de Admin do aluno ${editingStudent.name} (${editingStudent.code})`
                  });
                  notifyInfoToast(
                    nextPromoted
                      ? `${editingStudent.name} promovido a Admin!`
                      : `Promoção de Admin removida de ${editingStudent.name}.`
                  );
                }}
                className={`w-full py-2.5 rounded-xl text-xs font-black transition ${
                  editingStudent.isPromotedAdmin
                    ? 'bg-red-950/70 hover:bg-red-900 text-red-200 border border-red-700/60'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                {editingStudent.isPromotedAdmin ? 'Remover Promoção de Admin' : 'Promover Perfil para Admin'}
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Nome Completo</label>
                <input
                  type="text"
                  required
                  value={editingStudent.name}
                  onChange={(e) => setEditingStudent({ ...editingStudent, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">Login / Código</label>
                  <input
                    type="text"
                    required
                    value={editingStudent.code}
                    onChange={(e) => setEditingStudent({ ...editingStudent, code: e.target.value.toUpperCase() })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Senha (mín. 4)</label>
                  <input
                    type="text"
                    required
                    value={editingStudent.password}
                    onChange={(e) => setEditingStudent({ ...editingStudent, password: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">WhatsApp</label>
                  <input
                    type="text"
                    value={editingStudent.phone || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, phone: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">E-mail</label>
                  <input
                    type="email"
                    value={editingStudent.email || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, email: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">Data de Nascimento</label>
                  <input
                    type="date"
                    value={editingStudent.birthDate || ''}
                    onChange={(e) => {
                      const birthDate = e.target.value;
                      const age = calculateAge(birthDate) ?? editingStudent.age ?? 18;
                      const category = getCategoryFromAge(age, birthDate);
                      const wasKids = editingStudent.category !== 'Adultos (16+)';
                      const validBelts = getAvailableBelts(category, birthDate, age);
                      let beltId = validBelts.some(b => b.id === editingStudent.beltId) ? editingStudent.beltId : 'branca';
                      if (wasKids && category === 'Adultos (16+)') {
                        beltId = 'azul';
                      }
                      const beltChanged = beltId !== editingStudent.beltId;
                      setEditingStudent({
                        ...editingStudent,
                        birthDate,
                        age,
                        category,
                        beltId,
                        degrees: beltChanged ? 0 : editingStudent.degrees,
                        classesInCurrentDegree: beltChanged ? 0 : editingStudent.classesInCurrentDegree
                      });
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Categoria</label>
                  <select
                    value={isKidsOrJuvenilCategory(editingStudent.category) ? 'Kids / Juvenil (7-15)' : editingStudent.category}
                    onChange={(e) => {
                      const category = e.target.value;
                      const wasKids = editingStudent.category !== 'Adultos (16+)';
                      const validBelts = getAvailableBelts(category, editingStudent.birthDate, editingStudent.age);
                      let beltId = validBelts.some(b => b.id === editingStudent.beltId) ? editingStudent.beltId : 'branca';
                      if (wasKids && category === 'Adultos (16+)') {
                        beltId = 'azul';
                      }
                      const beltChanged = beltId !== editingStudent.beltId;
                      setEditingStudent({
                        ...editingStudent,
                        category,
                        beltId,
                        degrees: beltChanged ? 0 : editingStudent.degrees,
                        classesInCurrentDegree: beltChanged ? 0 : editingStudent.classesInCurrentDegree
                      });
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="Adultos (16+)">Adultos (16+)</option>
                    <option value="Kids / Juvenil (7-15)">Kids / Juvenil (7-15)</option>
                    <option value="Baby Kids (4-6)">Baby Kids (4-6)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">Faixa</label>
                  <select
                    value={editingStudent.beltId}
                    onChange={(e) => {
                      const nextBeltId = e.target.value;
                      const beltChanged = nextBeltId !== editingStudent.beltId;
                      setEditingStudent({
                        ...editingStudent,
                        beltId: nextBeltId,
                        degrees: beltChanged ? 0 : editingStudent.degrees,
                        classesInCurrentDegree: beltChanged ? 0 : editingStudent.classesInCurrentDegree
                      });
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm"
                  >
                    {getAvailableBelts(editingStudent.category, editingStudent.birthDate, editingStudent.age).map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Graus</label>
                  <input
                    type="number"
                    min={0}
                    max={8}
                    value={editingStudent.degrees}
                    onChange={(e) => setEditingStudent({ ...editingStudent, degrees: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Aulas</label>
                  <input
                    type="number"
                    min={0}
                    value={editingStudent.classesInCurrentDegree}
                    onChange={(e) => setEditingStudent({ ...editingStudent, classesInCurrentDegree: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">Mensalidade (R$)</label>
                  <input
                    type="number"
                    disabled={editingStudent.familyRole === 'dependente'}
                    value={editingStudent.familyRole === 'dependente' ? 0 : editingStudent.fee}
                    onChange={(e) => setEditingStudent({ ...editingStudent, fee: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Venc. (Dia)</label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={editingStudent.dueDay}
                    onChange={(e) => setEditingStudent({ ...editingStudent, dueDay: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">Pagamento</label>
                  <select
                    value={editingStudent.paymentStatus}
                    onChange={(e) => setEditingStudent({ ...editingStudent, paymentStatus: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm"
                  >
                    <option value="Em dia">Em dia</option>
                    <option value="Aguardando aprovação">Aguardando aprovação</option>
                    <option value="Pendente">Pendente</option>
                    <option value="Vencido">Vencido</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Status da Conta</label>
                  <select
                    value={editingStudent.status || 'Ativo'}
                    onChange={(e) => setEditingStudent({ ...editingStudent, status: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm"
                  >
                    <option value="Ativo">Ativo</option>
                    <option value="Inativo">Inativo (Bloqueado)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Responsável (se menor)</label>
                <input
                  type="text"
                  value={editingStudent.guardianFullName || editingStudent.guardianName || ''}
                  onChange={(e) => setEditingStudent({
                    ...editingStudent,
                    guardianName: e.target.value,
                    guardianFullName: e.target.value
                  })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Endereço</label>
                <input
                  type="text"
                  value={editingStudent.address || ''}
                  onChange={(e) => setEditingStudent({ ...editingStudent, address: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
              >
                Salvar Alterações
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full py-2.5 rounded-xl bg-red-950/60 hover:bg-red-900/80 border border-red-800/60 text-red-300 font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Excluir Aluno
                </button>
              ) : (
                <div className="bg-red-950/70 border border-red-700 rounded-xl p-3 space-y-2 text-center">
                  <p className="text-xs text-red-200 font-semibold">
                    Tem certeza que deseja excluir <strong>{editingStudent.name}</strong>?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="flex-1 py-2 rounded-lg bg-slate-800 text-xs font-bold"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteStudent(editingStudent.id);
                        setEditingStudent(null);
                        setConfirmDelete(false);
                      }}
                      className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
                    >
                      Sim, Excluir
                    </button>
                  </div>
                </div>
              )}
            </div>
          </form>
        </div>
      )}

      {editingProf && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!isValidPasswordInput(editingProf.password)) {
                notifySyncError('A senha do membro da equipe deve ter pelo menos 4 caracteres.');
                return;
              }
              const isAnyAdmin = editingProf.role === 'admin' || editingProf.role === 'reception_admin';
              const nextPerms = getNormalizedAdminPermissions(editingProf);
              await saveProfessor(
                {
                  ...editingProf,
                  role: editingProf.role || 'prof',
                  login: (editingProf.login || '').trim().toUpperCase(),
                  password: (editingProf.password || '').trim(),
                  birthDate: editingProf.birthDate || '',
                  ratePerClass: editingProf.ratePerClass !== undefined ? Math.max(0, Number(editingProf.ratePerClass) || 0) : (config.teacherClassRate ?? 36),
                  degrees: isAnyAdmin ? 0 : (Number(editingProf.degrees) || 0),
                  adminPermissions: nextPerms,
                  photo: editingProf.photo || ''
                },
                {
                  type: 'EDICAO_EQUIPE',
                  description: `atualizou o cadastro e permissões de ${editingProf.name} (${getStaffRoleLabel(editingProf.role)})`
                }
              );
              setEditingProf(null);
              setConfirmDelete(false);
            }}
            className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3 my-auto max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-amber-400 flex items-center gap-2">
                <Settings className="w-4 h-4" /> Editar {getStaffRoleLabel(editingProf.role)}
              </h3>
              <button
                type="button"
                onClick={() => { setEditingProf(null); setConfirmDelete(false); }}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Cargo / Função</label>
                <select
                  value={editingProf.role || 'prof'}
                  onChange={(e) => setEditingProf({ ...editingProf, role: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                >
                  <option value="prof">Professor (Painel do Tatame)</option>
                  <option value="admin">Administrador (Painel Administrativo)</option>
                  <option value="reception_admin">Admin Recepção (Acesso Operacional Total Sem Senhas)</option>
                </select>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Nome</label>
                <input
                  type="text"
                  required
                  value={editingProf.name}
                  onChange={(e) => setEditingProf({ ...editingProf, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Data de Nascimento</label>
                <input
                  type="date"
                  value={editingProf.birthDate || ''}
                  onChange={(e) => setEditingProf({ ...editingProf, birthDate: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                />
              </div>

              {editingProf.role !== 'admin' && editingProf.role !== 'reception_admin' && (
                <div>
                  <label className="text-slate-400 block mb-1">Valor por Aula (R$)</label>
                  <input
                    type="number"
                    min={0}
                    value={editingProf.ratePerClass ?? config.teacherClassRate ?? 36}
                    onChange={(e) => setEditingProf({ ...editingProf, ratePerClass: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div className="bg-slate-950 border border-amber-500/30 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-400">Acesso ao Painel</span>
                  <button
                    type="button"
                    onClick={() => {
                      const creds = generateStaffCredentials(editingProf.name, editingProf.role || 'prof');
                      setEditingProf({ ...editingProf, login: creds.login, password: creds.password });
                    }}
                    className="text-[11px] px-2 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-bold hover:bg-amber-500/30"
                  >
                    Gerar Aleatório
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-400 block mb-1">Login</label>
                    <input
                      type="text"
                      value={editingProf.login || ''}
                      onChange={(e) => setEditingProf({ ...editingProf, login: e.target.value.toUpperCase() })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Senha (mín. 4)</label>
                    <input
                      type="text"
                      value={editingProf.password || ''}
                      onChange={(e) => setEditingProf({ ...editingProf, password: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>
              </div>

              {editingProf.role === 'admin' && (() => {
                const perms = getNormalizedAdminPermissions(editingProf);
                return (
                  <div className="bg-slate-950 border border-amber-500/40 rounded-xl p-3 space-y-2.5">
                    <div className="font-bold text-amber-400">Permissões do Administrador (Sim / Não)</div>
                    {ADMIN_PERMISSION_OPTIONS.map(opt => {
                      const enabled = Boolean(perms[opt.key]);
                      return (
                        <div
                          key={opt.key}
                          className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2"
                        >
                          <span className="text-[11px] font-semibold text-slate-200 leading-tight">
                            {opt.label}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditingProf({
                                ...editingProf,
                                adminPermissions: { ...perms, [opt.key]: true }
                              })}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                                enabled
                                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                  : 'bg-slate-950 text-slate-400 border-slate-700 hover:text-white'
                              }`}
                            >
                              Sim
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingProf({
                                ...editingProf,
                                adminPermissions: { ...perms, [opt.key]: false }
                              })}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                                !enabled
                                  ? 'bg-red-500 text-white border-red-400'
                                  : 'bg-slate-950 text-slate-400 border-slate-700 hover:text-white'
                              }`}
                            >
                              Não
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
              >
                Salvar Alterações
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full py-2.5 rounded-xl bg-red-950/60 hover:bg-red-900/80 border border-red-800/60 text-red-300 font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Excluir {getStaffRoleLabel(editingProf.role)}
                </button>
              ) : (
                <div className="bg-red-950/70 border border-red-700 rounded-xl p-3 space-y-2 text-center">
                  <p className="text-xs text-red-200 font-semibold">
                    Confirmar exclusão de <strong>{editingProf.name}</strong>?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="flex-1 py-2 rounded-lg bg-slate-800 text-xs font-bold"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteProfessor(editingProf.id);
                        setEditingProf(null);
                        setConfirmDelete(false);
                      }}
                      className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
                    >
                      Sim, Excluir
                    </button>
                  </div>
                </div>
              )}
            </div>
          </form>
        </div>
      )}

      {showPreRegModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleCreatePreReg} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
            <h3 className="font-bold text-base text-white">Novo Pré-Cadastro (Gerar Link)</h3>
            <p className="text-xs text-slate-400">O aluno receberá o link para preencher a ficha cadastral e ganhará login e senha automáticos.</p>
            <input
              type="text"
              required
              placeholder="Nome completo do aluno"
              value={newPreName}
              onChange={(e) => setNewPreName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Telefone / WhatsApp"
              value={newPrePhone}
              onChange={(e) => setNewPrePhone(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
            />
            <input
              type="email"
              required
              placeholder="E-mail"
              value={newPreEmail}
              onChange={(e) => setNewPreEmail(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
            />
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setShowPreRegModal(false)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold">
                Cancelar
              </button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">
                Gerar Link
              </button>
            </div>
          </form>
        </div>
      )}

      {manualPayStudent && (() => {
        const payState = getEffectiveFinancialState(manualPayStudent, students, config.dueToleranceDays);
        const payAmount = payState.chargeAmount ?? manualPayStudent.fee;
        const nextCredit = Math.max(0, Number(manualPayStudent.creditBalance || 0) - (payState.discountApplied || 0));
        return (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
              <h3 className="font-bold text-base">Autorizar Baixa Manual</h3>
              <p className="text-xs text-slate-400">
                Aluno: <strong>{manualPayStudent.name}</strong> • Valor: <strong>R$ {payAmount},00</strong>
                {payState.discountApplied > 0 && (
                  <span className="text-emerald-400"> (-R$ {payState.discountApplied},00 crédito)</span>
                )}
                {payState.isProportional && (
                  <span className="text-amber-300"> ({payState.chargeDays}d • cheio R$ {manualPayStudent.fee},00)</span>
                )}
              </p>
              <div className="space-y-2">
                {['Dinheiro', 'Cartão de Crédito (Maquininha)', 'Cartão de Débito (Maquininha)', 'Pix (Conferido no Banco)'].map(method => (
                  <button
                    key={method}
                    onClick={() => {
                      saveStudent(
                        {
                          ...manualPayStudent,
                          paymentStatus: 'Em dia',
                          paidCompetence: currentCompetence,
                          lastPaidDate: new Date().toISOString().slice(0, 10),
                          creditBalance: nextCredit,
                          status: 'Ativo',
                          lastPaymentMethod: method,
                          pendingPaymentMethod: ''
                        },
                        {
                          type: 'BAIXA_FINANCEIRA',
                          description: `autorizou baixa (${method}) em ${manualPayStudent.name} (${manualPayStudent.code}) • R$ ${payAmount},00${payState.discountApplied > 0 ? ` (abatido R$ ${payState.discountApplied},00 de crédito)` : ''}`
                        }
                      );
                      setManualPayStudent(null);
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-emerald-500/20 border border-slate-800 hover:border-emerald-500/50 text-left text-xs font-bold flex items-center justify-between"
                  >
                    <span>{method}</span>
                    <ChevronRight className="w-4 h-4 text-emerald-400" />
                  </button>
                ))}
              </div>
              <button onClick={() => setManualPayStudent(null)} className="w-full py-2 text-xs text-slate-400">
                Cancelar
              </button>
            </div>
          </div>
        );
      })()}

      {renderInstallModal()}
    </div>
  );
}
