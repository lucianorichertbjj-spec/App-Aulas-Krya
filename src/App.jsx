import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Users, DollarSign, CheckCircle2, Clock, Search,
  LogOut, UserPlus, Camera, KeyRound, Copy, Check,
  QrCode, ChevronRight, AlertCircle, Folder, ArrowLeft, Settings, Trash2, X, Mail, Calendar, Download, FileText, History, ShieldCheck, RefreshCw, Package, Plus, Eye, Bell, Gift
} from 'lucide-react';

// =========================================================================
// CONEXÃO COM O SUPABASE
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
    return SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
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
const REFERRAL_DISCOUNT_PERCENT = 5;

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

const INITIAL_MASTER_FINANCE = { waterBill: 0, electricityBill: 0, otherExpenses: 0, stockItems: INITIAL_STOCK_ITEMS };

const INITIAL_SCHEDULES = [
  { id: 'h_0715_adul', time: '07:15', title: 'Adulto', tatame: 'Tatame 1', days: 'Seg / Qua / Sex' },
  { id: 'h_1030_open_sab', time: '10:30', title: 'Open Mat', tatame: 'Tatame 1', days: 'Sábado' },
  { id: 'h_1030_open_dom', time: '10:30', title: 'Open Mat', tatame: 'Tatame 1', days: 'Domingo' },
  { id: 'h_1830_baby', time: '18:30', title: 'Baby Kids (4-6)', tatame: 'Tatame 2', days: 'Seg / Ter' },
  { id: 'h_1830_kids', time: '18:30', title: 'Kids / Juvenil (7-16)', tatame: 'Tatame 1', days: 'Seg / Qua / Sex' },
  { id: 'h_1930_inic', time: '19:30', title: 'Adultos Iniciantes', tatame: 'Tatame 1', days: 'Ter e Qui' },
  { id: 'h_1930_adul', time: '19:30', title: 'Adultos Intermediário e avançado', tatame: 'Tatame 1', days: 'Seg / Qua / Sex' },
  { id: 'h_2030_spar', time: '20:30', title: 'Adultos / Sparring', tatame: 'Tatame 1', days: 'Seg a Sex' },
];

const INITIAL_PROFESSORS = [
  { id: 'prof-luciano', name: 'Prof. Luciano Richert', role: 'prof', login: 'LUCIANO01', password: '123456', birthDate: '1991-06-07', beltId: 'preta', degrees: 2, classes: 'Adultos, Kids & Baby Kids', ratePerClass: 36, taughtHistory: [], pendingTeacherCheckin: null, photo: '' },
  { id: 'prof-cris', name: 'Prof. Cris', role: 'prof', login: 'CRIS02', password: '123456', birthDate: '', beltId: 'marrom', degrees: 2, classes: 'Adultos & Kids Juvenil', ratePerClass: 36, taughtHistory: [], pendingTeacherCheckin: null, photo: '' },
  { id: 'admin-krya', name: 'Admin Krya', role: 'admin', login: 'ADMIN01', password: '123456', birthDate: '', beltId: 'preta', degrees: 0, classes: 'Administração & Recepção', adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS }, photo: '' },
  { id: 'recep-krya', name: 'Admin Recepção', role: 'reception_admin', login: 'RECEPCAO01', password: '123456', birthDate: '', beltId: 'preta', degrees: 0, classes: 'Recepção • Acesso Operacional Total', photo: '' }
];

const INITIAL_CONFIG = {
  masterPass: 'krya',
  adminPass: 'admin',
  profPass: 'prof',
  kidsFee: 185,
  adultFee: 200,
  teacherClassRate: 36,
  dueToleranceDays: 0,
  pixKey: '5a8175ab-ae1e-4866-918e-6842e331bbc0',
  pixBeneficiary: 'CRISTIANE M G NASCIMENT',
  pixFullName: 'Cristiane Maizonetti Guimarães Nascimento',
  pixCity: 'PORTO ALEGRE',
  whatsappNumber: '51995667443'
};

const FAMILY_PLANS = [
  { id: '2k', name: '2 Kids / Irmãos (2 pessoas • desc. R$ 30)', fee: 340 },
  { id: '1a_1k', name: '1 Adulto + 1 Kids (2 pessoas)', fee: 350 },
  { id: '2a', name: '2 Adultos (2 pessoas)', fee: 360 },
  { id: '3p', name: 'Plano Familiar (3 pessoas)', fee: 500 },
  { id: '2a_2k', name: '2 Adultos + 2 Kids (4 pessoas)', fee: 650 },
];

const ADULT_BELTS = [
  { id: 'branca', name: 'Branca', bgClass: 'bg-slate-100', borderClass: 'border-slate-300', barClass: 'bg-zinc-950', hex: '#f1f5f9', barHex: '#09090b', classesPerDegree: 30, maxDegrees: 4 },
  { id: 'azul', name: 'Azul', bgClass: 'bg-blue-600', borderClass: 'border-blue-400', barClass: 'bg-zinc-950', hex: '#2563eb', barHex: '#09090b', classesPerDegree: 65, maxDegrees: 4 },
  { id: 'roxa', name: 'Roxa', bgClass: 'bg-purple-600', borderClass: 'border-purple-400', barClass: 'bg-zinc-950', hex: '#9333ea', barHex: '#09090b', classesPerDegree: 75, maxDegrees: 4 },
  { id: 'marrom', name: 'Marrom', bgClass: 'bg-amber-900', borderClass: 'border-amber-700', barClass: 'bg-zinc-950', hex: '#78350f', barHex: '#09090b', classesPerDegree: 85, maxDegrees: 4 },
  { id: 'preta', name: 'Preta', bgClass: 'bg-zinc-950', borderClass: 'border-slate-100', barClass: 'bg-red-600', hex: '#09090b', barHex: '#dc2626', classesPerDegree: 0, maxDegrees: 6, ibjjf: true },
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

// =========================================================================
// CÁLCULO AUTOMÁTICO DE PLANO FAMILIAR (MÍN. 2 PESSOAS + REGRAS POR PERFIL)
// =========================================================================
function calculateFamilyPlanPricing({ adults = 0, kids = 0, adultFee = 200, kidsFee = 185, planId = '' }) {
  const a = Math.max(0, Number(adults) || 0);
  const k = Math.max(0, Number(kids) || 0);
  const totalPeople = a + k;
  const uAdult = Math.max(0, Number(adultFee) || 200);
  const uKids = Math.max(0, Number(kidsFee) || 185);
  const standaloneTotal = a * uAdult + k * uKids;

  if (totalPeople < 2) {
    return {
      adults: a, kids: k, totalPeople, planId: 'individual',
      standaloneTotal, finalFee: standaloneTotal, discountAmount: 0,
      isValidFamily: false, label: 'Selecione ao menos 2 pessoas para Plano Familiar'
    };
  }

  const isDefaultTable = uAdult === 200 && uKids === 185;
  let matchedPlanId = planId || '';
  let finalFee = null;

  if (isDefaultTable) {
    if (a === 0 && k === 2) { matchedPlanId = '2k'; finalFee = 340; }
    else if (a === 1 && k === 1) { matchedPlanId = '1a_1k'; finalFee = 350; }
    else if (a === 2 && k === 0) { matchedPlanId = '2a'; finalFee = 360; }
    else if (a === 0 && k === 3) { matchedPlanId = '3k'; finalFee = 490; }
    else if (a === 1 && k === 2) { matchedPlanId = '3p'; finalFee = 500; }
    else if (a === 2 && k === 1) { matchedPlanId = '2a_1k'; finalFee = 515; }
    else if (a === 3 && k === 0) { matchedPlanId = '3a'; finalFee = 530; }
    else if (a === 2 && k === 2) { matchedPlanId = '2a_2k'; finalFee = 650; }
  }

  if (finalFee === null) {
    const pct = totalPeople === 2 ? 0.10 : totalPeople === 3 ? 0.12 : 0.15;
    const roundedTo5 = Math.round((standaloneTotal * (1 - pct)) / 5) * 5;
    finalFee = Math.min(Math.max(5, standaloneTotal - 5), Math.max(5, roundedTo5));
  }

  const parts = [];
  if (a > 0) parts.push(`${a} ${a === 1 ? 'Adulto' : 'Adultos'}`);
  if (k > 0) parts.push(`${k} ${k === 1 ? 'Kid' : 'Kids'}`);

  return {
    adults: a, kids: k, totalPeople,
    planId: matchedPlanId || `custom_${a}a_${k}k`,
    standaloneTotal, finalFee,
    discountAmount: Math.max(0, standaloneTotal - finalFee),
    isValidFamily: true,
    label: `Plano Familiar (${parts.join(' + ')} • ${totalPeople} pessoas)`
  };
}

function deriveCountsFromPlanId(planId = '', fallbackCategory = 'Adultos (16+)') {
  if (planId === '2k') return { adults: 0, kids: 2 };
  if (planId === '1a_1k') return { adults: 1, kids: 1 };
  if (planId === '2a') return { adults: 2, kids: 0 };
  if (planId === '3k') return { adults: 0, kids: 3 };
  if (planId === '3p') return { adults: 1, kids: 2 };
  if (planId === '2a_1k') return { adults: 2, kids: 1 };
  if (planId === '3a') return { adults: 3, kids: 0 };
  if (planId === '2a_2k') return { adults: 2, kids: 2 };
  const m = String(planId).match(/^custom_(\d+)a_(\d+)k$/);
  if (m) return { adults: Number(m[1]) || 0, kids: Number(m[2]) || 0 };
  return fallbackCategory === 'Adultos (16+)' ? { adults: 1, kids: 1 } : { adults: 0, kids: 2 };
}

// =========================================================================
// UTILITÁRIOS, ORDENAÇÃO DE HORÁRIOS E DATAS DE TREINO
// =========================================================================
function parseTimeToMinutes(timeStr = '00:00') {
  const m = String(timeStr || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return 24 * 60;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (Number.isNaN(h) || Number.isNaN(min)) return 24 * 60;
  return h * 60 + min;
}

function sortSchedulesChronologically(list = []) {
  return [...list].sort((a, b) => {
    const diff = parseTimeToMinutes(a?.time) - parseTimeToMinutes(b?.time);
    if (diff !== 0) return diff;
    return String(a?.title || '').localeCompare(String(b?.title || ''), 'pt-BR');
  });
}

function extractTargetWeekdays(schedule, baseDate = new Date()) {
  const titleNorm = String(schedule?.title || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const daysNorm = String(schedule?.days || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (titleNorm.includes('open mat')) {
    const weekendDays = [];
    if (daysNorm.includes('sex')) weekendDays.push(5);
    if (daysNorm.includes('sab')) weekendDays.push(6);
    if (daysNorm.includes('dom')) weekendDays.push(0);
    return weekendDays.length > 0 ? weekendDays : [5, 6, 0];
  }
  const found = [];
  if (daysNorm.includes('dom')) found.push(0);
  if (daysNorm.includes('seg')) found.push(1);
  if (daysNorm.includes('ter')) found.push(2);
  if (daysNorm.includes('qua')) found.push(3);
  if (daysNorm.includes('qui')) found.push(4);
  if (daysNorm.includes('sex')) found.push(5);
  if (daysNorm.includes('sab')) found.push(6);
  if (daysNorm.includes('seg a sex')) return [1, 2, 3, 4, 5];
  return found.length > 0 ? found : [baseDate.getDay()];
}

function getScheduleOccurrenceDateLabel(schedule, baseDate = new Date()) {
  const allowedWeekdays = extractTargetWeekdays(schedule, baseDate);
  const start = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  for (let offset = 0; offset <= 7; offset++) {
    const candidate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);
    if (allowedWeekdays.includes(candidate.getDay())) return candidate.toLocaleDateString('pt-BR');
  }
  return start.toLocaleDateString('pt-BR');
}

function normalizeMasterFinance(raw) {
  if (!raw || typeof raw !== 'object') return { ...INITIAL_MASTER_FINANCE, stockItems: INITIAL_STOCK_ITEMS.map(x => ({ ...x })) };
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

function normalizeConfig(parsed) {
  if (!parsed || typeof parsed !== 'object') return { ...INITIAL_CONFIG };
  return {
    ...INITIAL_CONFIG,
    ...parsed,
    dueToleranceDays: parsed.dueToleranceDays !== undefined ? Math.max(0, Number(parsed.dueToleranceDays) || 0) : 0,
    pixKey: parsed.pixKey !== undefined ? String(parsed.pixKey) : INITIAL_CONFIG.pixKey,
    pixBeneficiary: parsed.pixBeneficiary || INITIAL_CONFIG.pixBeneficiary,
    pixFullName: parsed.pixFullName || INITIAL_CONFIG.pixFullName,
    pixCity: parsed.pixCity || INITIAL_CONFIG.pixCity,
    whatsappNumber: parsed.whatsappNumber || INITIAL_CONFIG.whatsappNumber
  };
}

function safeReadStorage(key, fallback) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) ?? fallback) : fallback;
  } catch { return fallback; }
}

function safeWriteStorage(key, value) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function normalizeSearchText(str = '') {
  return String(str).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function matchesSearchQuery(person, queryNorm) {
  if (!queryNorm) return true;
  return (
    normalizeSearchText(person?.name).includes(queryNorm) ||
    normalizeSearchText(person?.code).includes(queryNorm) ||
    normalizeSearchText(person?.phone).includes(queryNorm) ||
    normalizeSearchText(person?.beltId).includes(queryNorm)
  );
}

function generateUniqueId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function getStaffRoleLabel(memberRole) {
  if (memberRole === 'promoted_student') return 'Aluno/Admin';
  if (memberRole === 'reception_admin') return 'Admin Recepção';
  if (memberRole === 'admin') return 'Admin';
  return 'Prof';
}

const isValidCpfInput = (cpf = '') => { const d = String(cpf).replace(/\D/g, ''); return d.length === 11 && !/^(\d)\1{10}$/.test(d); };
const isValidRgInput = (rg = '') => String(rg).replace(/[^a-zA-Z0-9]/g, '').length >= 5;
const isValidPasswordInput = (pass = '') => String(pass).trim().length >= 4;
const getTodayDatePtBr = (date = new Date()) => date.toLocaleDateString('pt-BR');
const isPreRegUsed = (val) => val === true || val === 'true' || val === 1 || val === '1';
const getFamilyPlanById = (planId) => FAMILY_PLANS.find(p => p.id === planId) || null;
const extractRecord = (row) => (!row ? null : (row.data && typeof row.data === 'object' ? row.data : row));
const getCurrentCompetence = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

function getDueCycleKey(dueDay, date = new Date()) {
  const safeDay = Math.min(28, Math.max(1, Number(dueDay) || 5));
  return `${getCurrentCompetence(date)}-${String(safeDay).padStart(2, '0')}`;
}

function calculateOneTimeReferralDiscount(fee) {
  const base = Math.max(0, Number(fee) || 0);
  return Math.round((base * REFERRAL_DISCOUNT_PERCENT) / 100);
}

function buildReferralInviteLink(studentCode) {
  if (typeof window === 'undefined') return '';
  const ref = encodeURIComponent((studentCode || '').trim().toUpperCase());
  const inviteToken = `IND-${Math.floor(1000 + Math.random() * 9000)}`;
  return `${window.location.origin}${window.location.pathname}?token=${inviteToken}&ref=${ref}`;
}

function buildReferralWhatsAppLink(studentName, studentCode, inviteLink) {
  const msg = `Fala! Treino na *Krya BJJ* e quero te indicar para fazer parte da equipe! 🥋🔥\n\nFaça seu cadastro pelo meu link de indicação:\n${inviteLink}\n\nCódigo de indicação: *${studentCode}* (${studentName}). Oss!`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

function calculateExactAgeFromBirthDate(birthDateStr) {
  if (!birthDateStr || !String(birthDateStr).includes('-')) return null;
  const parts = String(birthDateStr).split('-').map(Number);
  if (parts.length < 3 || parts.some(Number.isNaN)) return null;
  const birth = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age >= 0 ? age : null;
}

function getProfessorMonthlyStats(prof, ratePerClass = 36, now = new Date()) {
  const currentComp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevComp = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
  const history = Array.isArray(prof?.taughtHistory) ? prof.taughtHistory : [];
  const currentClasses = history.filter(item => item.competence === currentComp).length;
  const previousClasses = history.filter(item => item.competence === prevComp).length;
  const unitRate = Math.max(0, Number(prof?.ratePerClass ?? ratePerClass ?? 36) || 0);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return {
    currentComp, prevComp, currentClasses, previousClasses, unitRate,
    currentEarned: currentClasses * unitRate,
    previousEarned: previousClasses * unitRate,
    isMonthEnd: now.getDate() === lastDay,
    history
  };
}

function parseAcceptedDateMs(student) {
  if (student?.termsAcceptedIso) {
    const isoMs = new Date(student.termsAcceptedIso).getTime();
    if (!Number.isNaN(isoMs)) return isoMs;
  }
  if (student?.termsAcceptedAt) {
    const m = String(student.termsAcceptedAt).match(/^(\d{2})\/(\d{2})\/(\d{4})(?:,\s*(\d{2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) {
      const dt = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0)).getTime();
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
  return parseAcceptedDateMs(student) + MEDICAL_REPORT_GRACE_DAYS * 24 * 60 * 60 * 1000;
}

function getMedicalReportState(student, nowMs = Date.now()) {
  if (!student?.hasSpecialCondition) return { requiresReport: false, hasReport: true, isExpired: false, daysRemaining: null, deadlineStr: '' };
  const hasReport = Boolean(student.medicalReportPhoto);
  const deadlineMs = getMedicalReportDeadlineMs(student);
  const deadlineStr = deadlineMs ? new Date(deadlineMs).toLocaleDateString('pt-BR') : '';
  const diffDays = deadlineMs ? Math.ceil((deadlineMs - nowMs) / (1000 * 60 * 60 * 24)) : MEDICAL_REPORT_GRACE_DAYS;
  return {
    requiresReport: true, hasReport,
    isExpired: !hasReport && deadlineMs !== null && nowMs > deadlineMs,
    daysRemaining: Math.max(0, diffDays), deadlineStr
  };
}

function buildMergedStudent(existing, st) {
  const preservedDeadlineMs = st.hasSpecialCondition
    ? (st.medicalReportDeadlineMs || existing?.medicalReportDeadlineMs || (parseAcceptedDateMs(st) + MEDICAL_REPORT_GRACE_DAYS * 24 * 60 * 60 * 1000))
    : null;
  if (existing) {
    return {
      ...existing, ...st,
      isPromotedAdmin: st.isPromotedAdmin !== undefined ? Boolean(st.isPromotedAdmin) : Boolean(existing.isPromotedAdmin),
      adminPermissions: st.adminPermissions !== undefined ? getNormalizedAdminPermissions(st) : getNormalizedAdminPermissions(existing),
      photo: st.photo !== undefined ? st.photo : (existing.photo || ''),
      medicalReportPhoto: st.medicalReportPhoto !== undefined ? st.medicalReportPhoto : (existing.medicalReportPhoto || ''),
      medicalReportDeadlineMs: preservedDeadlineMs,
      pendingCheckin: st.pendingCheckin !== undefined ? st.pendingCheckin : existing.pendingCheckin,
      attendanceHistory: Array.isArray(st.attendanceHistory) && st.attendanceHistory.length >= (existing.attendanceHistory?.length || 0)
        ? st.attendanceHistory : (existing.attendanceHistory || []),
      referralsSent: Array.isArray(st.referralsSent) ? st.referralsSent : (existing.referralsSent || []),
      referralDiscountPending: st.referralDiscountPending !== undefined ? Boolean(st.referralDiscountPending) : Boolean(existing.referralDiscountPending),
      referralDiscountUsed: st.referralDiscountUsed !== undefined ? Boolean(st.referralDiscountUsed) : Boolean(existing.referralDiscountUsed),
      lastUnblockedCycleKey: st.lastUnblockedCycleKey !== undefined ? st.lastUnblockedCycleKey : (existing.lastUnblockedCycleKey || '')
    };
  }
  return {
    ...st,
    isPromotedAdmin: Boolean(st.isPromotedAdmin),
    adminPermissions: getNormalizedAdminPermissions(st),
    medicalReportDeadlineMs: preservedDeadlineMs,
    referralsSent: Array.isArray(st.referralsSent) ? st.referralsSent : [],
    referralDiscountPending: Boolean(st.referralDiscountPending),
    referralDiscountUsed: Boolean(st.referralDiscountUsed),
    lastUnblockedCycleKey: st.lastUnblockedCycleKey || ''
  };
}

function calculateProportionalFee(monthlyFee, dueDay, fromDate = new Date()) {
  const baseFee = Number(monthlyFee || 0);
  if (baseFee <= 0) return { amount: 0, days: 0, isProportional: false, nextDueDateStr: '' };
  const targetDue = Math.min(28, Math.max(1, Number(dueDay || 5)));
  const start = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  let targetYear = start.getFullYear();
  let targetMonth = start.getMonth();
  let nextDue = new Date(targetYear, targetMonth, Math.min(targetDue, new Date(targetYear, targetMonth + 1, 0).getDate()));
  if (nextDue <= start) {
    targetMonth += 1;
    if (targetMonth > 11) { targetMonth = 0; targetYear += 1; }
    nextDue = new Date(targetYear, targetMonth, Math.min(targetDue, new Date(targetYear, targetMonth + 1, 0).getDate()));
  }
  const diffDays = Math.max(1, Math.round((nextDue.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  return { amount: Math.max(1, Math.round((baseFee * diffDays) / 30)), days: diffDays, isProportional: true, nextDueDateStr: nextDue.toLocaleDateString('pt-BR') };
}

function getDaysUntilBirthday(birthDateStr) {
  if (!birthDateStr || !birthDateStr.includes('-')) return null;
  const parts = birthDateStr.split('-');
  if (parts.length < 3) return null;
  const month = Number(parts[1]) - 1, day = Number(parts[2]);
  if (Number.isNaN(month) || Number.isNaN(day)) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let nextBday = new Date(now.getFullYear(), month, day);
  if (nextBday < today) nextBday = new Date(now.getFullYear() + 1, month, day);
  return Math.round((nextBday.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

const isBirthdayToday = (birthDateStr) => getDaysUntilBirthday(birthDateStr) === 0;
const getTurningAge = (birthDateStr, fallbackAge = 0) => (!birthDateStr || !birthDateStr.includes('-')) ? fallbackAge : Math.max(1, new Date().getFullYear() - Number(birthDateStr.split('-')[0]) || fallbackAge);
const formatBirthDayMonth = (birthDateStr) => (!birthDateStr || !birthDateStr.includes('-')) ? '' : `${birthDateStr.split('-')[2]}/${birthDateStr.split('-')[1]}`;

function buildBirthdayWhatsAppLink(student) {
  const firstName = (student.name || 'Atleta').split(' ')[0];
  const greeting = student.age < 18 && student.guardianName
    ? `Olá ${student.guardianName}! Hoje é um dia muito especial: aniversário do(a) ${firstName}! 🎉🥋`
    : `Parabéns, ${firstName}! 🎉🥋`;
  const msg = `${greeting}\n\nA família Krya BJJ deseja muita saúde, disciplina, alegrias e grandes conquistas dentro e fora do tatame! Feliz aniversário! Oss! 🖤💛`;
  const digits = (student.phone || '').replace(/\D/g, '');
  return `${digits ? `https://wa.me/55${digits}?text=` : 'https://wa.me/?text='}${encodeURIComponent(msg)}`;
}

function generateStaffCredentials(name, memberRole = 'prof') {
  const fallback = memberRole === 'reception_admin' ? 'RECEPCAO' : memberRole === 'admin' ? 'ADMIN' : 'PROF';
  const cleanFirst = (name || fallback).replace(/^(prof\.?|admin\.?|adm\.?|recep[cç][aã]o\.?)\s*/i, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '') || fallback;
  return { login: `${cleanFirst}${String(Math.floor(10 + Math.random() * 89))}`, password: String(Math.floor(100000 + Math.random() * 900000)) };
}

function generateUniqueStudentCode(fullName, age, existingStudents = [], preferredCode = '') {
  const existingSet = new Set((existingStudents || []).map(s => (s?.code || '').trim().toUpperCase()).filter(Boolean));
  if (preferredCode && !existingSet.has(preferredCode.trim().toUpperCase())) return preferredCode.trim().toUpperCase();
  const firstName = (fullName || 'ALUNO').normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '') || 'ALUNO';
  const baseCode = `${firstName}${String(age).padStart(2, '0')}`;
  if (!existingSet.has(baseCode)) return baseCode;
  for (let i = 2; i <= 99; i++) {
    if (!existingSet.has(`${baseCode}_${i}`)) return `${baseCode}_${i}`;
  }
  return `${baseCode}_${Math.floor(100 + Math.random() * 900)}`;
}

// =========================================================================
// REGRA RÍGIDA DE VENCIMENTO E BLOQUEIO POR CICLO (dueDay)
// =========================================================================
function getEffectiveFinancialState(student, allStudents, toleranceDays = 0) {
  const isDependent = student.familyRole === 'dependente' && Boolean(student.familyTitularId);
  const titular = isDependent ? allStudents.find(s => s.id === student.familyTitularId) : student;
  const ref = titular || student;

  const now = new Date();
  const currentComp = getCurrentCompetence(now);
  const dueDay = Number(ref.dueDay || 5);
  const currentCycleKey = getDueCycleKey(dueDay, now);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dueLimit = Math.min(daysInMonth, dueDay + Math.max(0, Number(toleranceDays || 0)));
  const reachedDueDate = now.getDate() >= dueLimit;

  // Se o titular foi reativado manualmente antes do ciclo atual, o bloqueio do ciclo ainda dispara ao chegar dueDay
  const wasUnblockedForCurrentCycle = ref.lastUnblockedCycleKey === currentCycleKey;
  const paidThisMonthByDate = typeof ref.lastPaidDate === 'string' && ref.lastPaidDate.startsWith(currentComp);
  const isPaidForCycle = ref.paymentStatus === 'Em dia' && (ref.paidCompetence === currentComp || paidThisMonthByDate) && (!reachedDueDate || wasUnblockedForCurrentCycle);

  const isOverdue = !isPaidForCycle && ref.paymentStatus !== 'Aguardando aprovação' && (ref.paymentStatus === 'Vencido' || reachedDueDate);
  const effectiveStatus = isPaidForCycle ? 'Em dia' : ref.paymentStatus === 'Aguardando aprovação' ? 'Aguardando aprovação' : isOverdue ? 'Vencido' : 'Pendente';

  const reportState = getMedicalReportState(student, now.getTime());
  const isBlocked = student.status === 'Inativo' || ref.status === 'Inativo' || isOverdue || reportState.isExpired;

  const creditBalance = isDependent ? 0 : Math.max(0, Number(ref.creditBalance || 0));
  const rawChargeInfo = isDependent ? { amount: 0, days: 0, isProportional: false, nextDueDateStr: '' } : calculateProportionalFee(ref.fee, dueDay, now);
  const discountApplied = isDependent ? 0 : Math.min(rawChargeInfo.amount, creditBalance);
  const finalChargeAmount = isDependent ? 0 : Math.max(0, rawChargeInfo.amount - discountApplied);

  return {
    isDependent, titular: ref, paymentStatus: effectiveStatus, pendingPaymentMethod: ref.pendingPaymentMethod || '',
    dueDay, currentCycleKey, fee: isDependent ? 0 : ref.fee, creditBalance, discountApplied, chargeAmount: finalChargeAmount,
    rawChargeAmount: rawChargeInfo.amount, chargeDays: rawChargeInfo.days, isProportional: rawChargeInfo.isProportional,
    nextDueDateStr: rawChargeInfo.nextDueDateStr, lastPaidDate: ref.lastPaidDate || '', lastPaidAmount: ref.lastPaidAmount ?? '',
    isBlocked, isOverdue, medicalReportExpired: reportState.isExpired, medicalReportDaysRemaining: reportState.daysRemaining,
    medicalReportDeadlineStr: reportState.deadlineStr, hasMedicalReport: reportState.hasReport,
    hasOneTimeReferralDiscount: Boolean(ref.referralDiscountPending && !ref.referralDiscountUsed && creditBalance > 0)
  };
}

function dedupePreRegs(list) {
  const byToken = new Map();
  for (const item of list || []) {
    if (!item?.token) continue;
    const normalized = { ...item, used: isPreRegUsed(item.used) };
    const prev = byToken.get(normalized.token);
    if (!prev || (normalized.used && !prev.used)) byToken.set(normalized.token, normalized);
  }
  return Array.from(byToken.values());
}

function buildPreRegLink(pr) {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams({ token: pr.token });
  if (pr.name) params.set('n', pr.name);
  if (pr.phone) params.set('p', pr.phone);
  if (pr.email) params.set('e', pr.email);
  if (pr.referredByCode) params.set('ref', pr.referredByCode);
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
}

function buildPreRegWhatsAppLink(pr) {
  const msg = `Olá ${(pr.name || 'Atleta').trim()}! Complete sua ficha de matrícula na Krya BJJ pelo link exclusivo: ${buildPreRegLink(pr)}`;
  const digits = (pr.phone || '').replace(/\D/g, '');
  return `${digits ? `https://wa.me/55${digits}?text=` : 'https://wa.me/?text='}${encodeURIComponent(msg)}`;
}

function getInitialUrlPreReg() {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');
  const ref = (params.get('ref') || '').trim().toUpperCase();
  return token ? { token: token.trim().toUpperCase(), name: params.get('n') || '', phone: params.get('p') || '', email: params.get('e') || '', referredByCode: ref, used: false } : null;
}

function crc16CCITT(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const formatEMV = (id, value) => `${id}${String(value.length).padStart(2, '0')}${value}`;

function generatePixPayload({ key, name, city, amount, txid = '***' }) {
  const cleanKey = String(key || '').trim() || '5a8175ab-ae1e-4866-918e-6842e331bbc0';
  const cleanName = (name || 'CRISTIANE M G NASCIMENT').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9 ]/g, '').toUpperCase().slice(0, 25);
  const cleanCity = (city || 'PORTO ALEGRE').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9 ]/g, '').toUpperCase().slice(0, 15);
  const cleanTxid = (txid || '***').replace(/[^a-zA-Z0-9]/g, '').slice(0, 25) || '***';
  const payload = formatEMV('00', '01') +
    formatEMV('26', formatEMV('00', 'br.gov.bcb.pix') + formatEMV('01', cleanKey)) +
    formatEMV('52', '0000') + formatEMV('53', '986') +
    (amount ? formatEMV('54', Number(amount).toFixed(2)) : '') +
    formatEMV('58', 'BR') + formatEMV('59', cleanName) + formatEMV('60', cleanCity) +
    formatEMV('62', formatEMV('05', cleanTxid)) + '6304';
  return payload + crc16CCITT(payload);
}

const isAdultBeltId = (beltId) => ['azul', 'roxa', 'marrom', 'preta'].includes(beltId);

function getGraduationRankValue(person) {
  const beltId = person?.beltId || 'branca';
  const isAdult = person?.category === 'Adultos (16+)' || isAdultBeltId(beltId);
  const idx = isAdult ? ADULT_BELTS.findIndex(b => b.id === beltId) : KIDS_BELTS.findIndex(b => b.id === beltId);
  const beltTier = isAdult ? 100 + (idx >= 0 ? idx + 1 : 1) * 10 : (idx >= 0 ? idx + 1 : 1) * 5;
  return beltTier * 100000 + (Number(person?.degrees) || 0) * 1000 + (Number(person?.classesInCurrentDegree) || 0);
}

function compareByGraduationDesc(a, b) {
  const diff = getGraduationRankValue(b) - getGraduationRankValue(a);
  return diff !== 0 ? diff : String(a?.name || '').localeCompare(String(b?.name || ''), 'pt-BR');
}

function getMaxDegreesForBelt(category, beltId) {
  if (category === 'Adultos (16+)' || isAdultBeltId(beltId)) return ADULT_BELTS.find(x => x.id === beltId)?.maxDegrees || 4;
  return 8;
}

function getKidsClassesPerDegree(age, beltId) {
  const isBrancaCinza = beltId.startsWith('branca') || beltId.startsWith('cinza');
  const isAmarelaLaranja = beltId.startsWith('amarela') || beltId.startsWith('laranja');
  if (age <= 6) return 12;
  if (age <= 12) return isBrancaCinza ? 15 : isAmarelaLaranja ? 20 : 22;
  return isBrancaCinza ? 20 : isAmarelaLaranja ? 22 : 25;
}

const getAdultClassesPerDegree = (beltId) => ADULT_BELTS.find(x => x.id === beltId)?.classesPerDegree ?? 30;

function calculateAge(birthDateStr) {
  if (!birthDateStr || !String(birthDateStr).includes('-')) return null;
  const parts = String(birthDateStr).split('-').map(Number);
  if (parts.length < 3 || parts.some(Number.isNaN)) return null;
  const birth = new Date(parts[0], parts[1] - 1, parts[2]);
  const today = new Date();
  if (Number.isNaN(birth.getTime()) || birth > new Date(today.getFullYear(), today.getMonth(), today.getDate())) return null;
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age >= 4 ? age : null;
}

function getGraduationYearAge(birthDateStr, fallbackAge = 18) {
  if (!birthDateStr) return fallbackAge;
  const birthYear = new Date(birthDateStr + 'T12:00:00').getFullYear();
  return Number.isNaN(birthYear) ? fallbackAge : new Date().getFullYear() - birthYear;
}

function getCategoryFromAge(age, birthDateStr = null) {
  if (getGraduationYearAge(birthDateStr, age ?? 18) >= 16) return 'Adultos (16+)';
  return (age ?? 18) <= 6 ? 'Baby Kids (4-6)' : 'Kids / Juvenil (7-15)';
}

const isKidsOrJuvenilCategory = (category) => category === 'Kids / Juvenil (7-15)' || category === 'Kids / Juvenil (7-16)';

function getAvailableBelts(category, birthDateStr, age) {
  if (category === 'Adultos (16+)') return ADULT_BELTS;
  if (getGraduationYearAge(birthDateStr, age ?? 12) >= 15) {
    const blueBelt = ADULT_BELTS.find(b => b.id === 'azul');
    return [...KIDS_BELTS, { ...blueBelt, name: 'Azul (Juvenil / Adulto)' }];
  }
  return KIDS_BELTS;
}

function appendAttendanceRecord(student, label, confirmedBy = 'Tatame/Admin', dateStr = '') {
  const prevHistory = Array.isArray(student.attendanceHistory) ? student.attendanceHistory : [];
  const finalDate = dateStr || student.pendingCheckin?.date || getTodayDatePtBr();
  return [{ id: generateUniqueId('att'), date: finalDate, label: label || student.pendingCheckin?.label || 'Aula Confirmada', confirmedBy }, ...prevHistory].slice(0, 60);
}

function compressImage(file, maxDimension = 300, quality = 0.75) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width, h = img.height;
        if (w > h && w > maxDimension) { h *= maxDimension / w; w = maxDimension; }
        else if (h >= w && h > maxDimension) { w *= maxDimension / h; h = maxDimension; }
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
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
  return `${digits ? `https://wa.me/55${digits}?text=` : 'https://wa.me/?text='}${encodeURIComponent(msg)}`;
}

function buildRecoveryMailtoLink(email, name, code, password) {
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Recuperação de Senha - Krya BJJ')}&body=${encodeURIComponent(`Olá ${name},\n\nLink: ${appUrl}\nLogin: ${code}\nSenha: ${password}\n\nOss!`)}`;
}

function BeltVisual({ category, beltId, degrees = 0, behavioral = {} }) {
  if (category === 'Adultos (16+)' || isAdultBeltId(beltId)) {
    const b = ADULT_BELTS.find(x => x.id === beltId) || ADULT_BELTS[0];
    const isBlackBelt = b.id === 'preta';
    const tipBg = isBlackBelt ? '#dc2626' : '#09090b';
    const stripeBg = isBlackBelt ? '#ffffff' : '#f8fafc';
    return (
      <div className="w-full max-w-xs mx-auto my-2">
        <div className={`h-8 rounded-md flex items-center justify-end overflow-hidden border-2 ${isBlackBelt ? 'border-slate-100 bg-zinc-950' : `${b.bgClass} ${b.borderClass}`}`} style={{ backgroundColor: b.hex }}>
          <div className="h-full w-24 flex items-center justify-evenly px-1.5 border-x border-slate-300/40" style={{ backgroundColor: tipBg }}>
            {Array.from({ length: b.maxDegrees }).map((_, i) => (
              <div key={i} className={`h-full w-1.5 transition-all ${i < degrees ? 'opacity-100' : 'opacity-20'}`} style={{ backgroundColor: stripeBg }} />
            ))}
          </div>
          <div className="w-4 h-full" style={{ backgroundColor: b.hex }} />
        </div>
      </div>
    );
  }
  const kb = KIDS_BELTS.find(x => x.id === beltId) || KIDS_BELTS[0];
  const baseDegrees = Math.min(4, degrees);
  const overlapDegrees = Math.max(0, Math.min(4, degrees - 4));
  return (
    <div className="w-full max-w-xs mx-auto my-2">
      <div className="h-8 rounded-md relative flex items-center justify-end overflow-hidden border-2 border-slate-500/80" style={{ backgroundColor: kb.mainHex }}>
        {kb.stripeHex && <div className="absolute inset-x-0 h-2.5" style={{ backgroundColor: kb.stripeHex }} />}
        <div className="relative z-10 h-full w-24 border-x border-slate-700/80 flex items-center justify-evenly px-1.5" style={{ backgroundColor: '#09090b' }}>
          {[0, 1, 2, 3].map(idx => (
            <div key={idx} className={`h-full w-2 transition-all ${idx < overlapDegrees || idx < baseDegrees ? 'opacity-100' : 'opacity-20'}`} style={{ backgroundColor: idx < overlapDegrees ? '#ef4444' : '#ffffff' }} />
          ))}
        </div>
        <div className="relative z-10 w-4 h-full" style={{ backgroundColor: kb.mainHex }} />
      </div>
      <div className="flex justify-center gap-2 mt-1.5">
        {[
          { key: 'rel', label: 'Relacionamento', color: 'bg-yellow-400' },
          { key: 'comp', label: 'Comportamento', color: 'bg-blue-500' },
          { key: 'notas', label: 'Notas/Org.', color: 'bg-red-500' },
          { key: 'hab', label: 'Bons Hábitos', color: 'bg-emerald-500' },
        ].map(tag => (
          <span key={tag.key} title={tag.label} className={`w-3 h-3 rounded-full border border-slate-600 ${behavioral?.[tag.key] ? tag.color : 'bg-slate-800 opacity-40'}`} />
        ))}
      </div>
    </div>
  );
}

function FamilyCalculatorBox({ adults, kids, onChangeAdults, onChangeKids, adultFee, kidsFee }) {
  const calc = calculateFamilyPlanPricing({ adults, kids, adultFee, kidsFee });
  return (
    <div className="bg-slate-950 border border-amber-500/30 rounded-2xl p-3 space-y-2.5 text-xs">
      <div className="font-bold text-amber-300">Calcular Plano Familiar por Quantidade (mín. 2 pessoas)</div>
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-2 flex items-center justify-between">
          <div><div className="font-bold text-white">Adultos</div><div className="text-[10px] text-slate-400">R$ {adultFee},00</div></div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => onChangeAdults(Math.max(0, adults - 1))} className="w-6 h-6 rounded-lg bg-slate-800 font-black text-amber-300">-</button>
            <span className="font-mono font-bold text-sm w-4 text-center">{adults}</span>
            <button type="button" onClick={() => onChangeAdults(Math.min(10, adults + 1))} className="w-6 h-6 rounded-lg bg-slate-800 font-black text-emerald-400">+</button>
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-2 flex items-center justify-between">
          <div><div className="font-bold text-white">Kids</div><div className="text-[10px] text-slate-400">R$ {kidsFee},00</div></div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => onChangeKids(Math.max(0, kids - 1))} className="w-6 h-6 rounded-lg bg-slate-800 font-black text-amber-300">-</button>
            <span className="font-mono font-bold text-sm w-4 text-center">{kids}</span>
            <button type="button" onClick={() => onChangeKids(Math.min(10, kids + 1))} className="w-6 h-6 rounded-lg bg-slate-800 font-black text-emerald-400">+</button>
          </div>
        </div>
      </div>
      {calc.isValidFamily ? (
        <div className="bg-slate-900/90 border border-emerald-500/30 rounded-xl p-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-bold text-white truncate">{calc.label}</div>
            <div className="text-[11px] text-slate-400">Avulso: <span className="line-through">R$ {calc.standaloneTotal},00</span> • Economia: <strong className="text-emerald-400">R$ {calc.discountAmount},00</strong></div>
          </div>
          <div className="text-right shrink-0"><div className="text-[10px] text-slate-400">Total Mensal</div><div className="text-base font-black text-emerald-400">R$ {calc.finalFee},00</div></div>
        </div>
      ) : (
        <div className="text-[11px] text-amber-300">{calc.label}</div>
      )}
    </div>
  );
}

// =========================================================================
// APLICAÇÃO PRINCIPAL
// =========================================================================
export default function App() {
  const initialUrlPreReg = useMemo(() => getInitialUrlPreReg(), []);
  const isIOS = useMemo(() => typeof window !== 'undefined' && /iphone|ipad|ipod/i.test(window.navigator.userAgent), []);

  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);
  const [isAppInstalled, setIsAppInstalled] = useState(() => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator?.standalone === true));
  const [showInstallModal, setShowInstallModal] = useState(false);

  const [cloudConnected, setCloudConnected] = useState(false);
  const [cloudStatusMsg, setCloudStatusMsg] = useState('Sincronizando com Supabase...');
  const [loadingCloud, setLoadingCloud] = useState(true);
  const [syncAlert, setSyncAlert] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  const [students, setStudents] = useState(() => safeReadStorage('krya_students_v1', []));
  const [professors, setProfessors] = useState(() => safeReadStorage('krya_profs_v1', INITIAL_PROFESSORS));
  const [preRegs, setPreRegs] = useState(() => dedupePreRegs(safeReadStorage('krya_preregs_v1', [])));
  const [schedules, setSchedules] = useState(() => sortSchedulesChronologically(safeReadStorage('krya_schedules_v1', INITIAL_SCHEDULES)));
  const [config, setConfig] = useState(() => normalizeConfig(safeReadStorage('krya_config_v1', INITIAL_CONFIG)));
  const [masterFinance, setMasterFinance] = useState(() => normalizeMasterFinance(safeReadStorage('krya_finances_stock_v1', INITIAL_MASTER_FINANCE)));
  const [auditLogs, setAuditLogs] = useState(() => {
    const saved = safeReadStorage('krya_audit_logs_v1', []);
    return Array.isArray(saved) ? saved : [];
  });

  const orderedSchedules = useMemo(() => sortSchedulesChronologically(schedules), [schedules]);
  const studentsRef = useRef(students); studentsRef.current = students;
  const professorsRef = useRef(professors); professorsRef.current = professors;
  const auditLogsRef = useRef(auditLogs); auditLogsRef.current = auditLogs;
  const auditQueueRef = useRef(Promise.resolve());
  const studentSaveQueueRef = useRef(Promise.resolve());

  const [role, setRole] = useState(() => {
    if (initialUrlPreReg) return 'complete_prereg';
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem('krya_role_v1') : null;
      return saved && saved !== 'complete_prereg' ? saved : null;
    } catch { return null; }
  });
  const [loggedStudentId, setLoggedStudentId] = useState(() => { try { return typeof window !== 'undefined' ? window.localStorage.getItem('krya_student_id_v1') : null; } catch { return null; } });
  const [loggedProfId, setLoggedProfId] = useState(() => { try { return typeof window !== 'undefined' ? window.localStorage.getItem('krya_prof_id_v1') : null; } catch { return null; } });

  const [loginInput, setLoginInput] = useState('');
  const [passInput, setPassInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [activeTab, setActiveTab] = useState('alunos');
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [search, setSearch] = useState('');
  const [financeFilter, setFinanceFilter] = useState('todos');

  const [studentSelectedScheduleId, setStudentSelectedScheduleId] = useState(() => sortSchedulesChronologically(INITIAL_SCHEDULES)[0]?.id || '');
  const [studentTab, setStudentTab] = useState('inicio');
  const [teamCategoryFilter, setTeamCategoryFilter] = useState('todos');
  const [teamSearch, setTeamSearch] = useState('');
  const [viewingMateHistoryId, setViewingMateHistoryId] = useState(null);

  const [showReferralModal, setShowReferralModal] = useState(false);
  const [referralFriendName, setReferralFriendName] = useState('');
  const [referralFriendContact, setReferralFriendContact] = useState('');
  const [referralInviteLink, setReferralInviteLink] = useState('');
  const [copiedReferralLink, setCopiedReferralLink] = useState(false);

  const [staffActiveScheduleId, setStaffActiveScheduleId] = useState(() => sortSchedulesChronologically(INITIAL_SCHEDULES)[0]?.id || '');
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

  const [newStockName, setNewStockName] = useState('');
  const [newStockQty, setNewStockQty] = useState('10');
  const [newStockCost, setNewStockCost] = useState('0');
  const [newStockPrice, setNewStockPrice] = useState('0');

  const [showProfProfileModal, setShowProfProfileModal] = useState(false);
  const [profProfileName, setProfProfileName] = useState('');
  const [profProfileBirthDate, setProfProfileBirthDate] = useState('');
  const [profProfilePhoto, setProfProfilePhoto] = useState('');
  const [viewingProfId, setViewingProfId] = useState(null);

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
  const [submittingPreReg, setSubmittingPreReg] = useState(false);

  const [compName, setCompName] = useState(() => initialUrlPreReg?.name || '');
  const [compPhone, setCompPhone] = useState(() => initialUrlPreReg?.phone || '');
  const [compEmail, setCompEmail] = useState(() => initialUrlPreReg?.email || '');
  const [compReferredByCode, setCompReferredByCode] = useState(() => initialUrlPreReg?.referredByCode || '');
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
  const [compFamilyAdults, setCompFamilyAdults] = useState(1);
  const [compFamilyKids, setCompFamilyKids] = useState(2);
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
  const [reqFamilyAdults, setReqFamilyAdults] = useState(1);
  const [reqFamilyKids, setReqFamilyKids] = useState(2);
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

  const notifySyncError = (msg) => { setSyncAlert(msg); setTimeout(() => setSyncAlert(prev => prev === msg ? '' : prev), 5000); };
  const notifyInfoToast = (msg) => { setToastMessage(msg); setTimeout(() => setToastMessage(prev => prev === msg ? '' : prev), 3500); };

  const pushNavState = (navPayload) => {
    try { if (typeof window !== 'undefined' && window.history?.pushState) window.history.pushState({ kryaNav: true, ...navPayload }, ''); } catch {}
  };

  const copyWithFeedback = async (text, successMsg, onSuccessState) => {
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        if (onSuccessState) onSuccessState(true);
        if (successMsg) notifyInfoToast(successMsg);
        return;
      }
      throw new Error();
    } catch {
      if (onSuccessState) onSuccessState(false);
      notifySyncError('Não foi possível copiar automaticamente.');
    }
  };

  useEffect(() => {
    if (orderedSchedules.length > 0 && !orderedSchedules.some(sc => sc.id === studentSelectedScheduleId)) setStudentSelectedScheduleId(orderedSchedules[0].id);
    if (orderedSchedules.length > 0 && !orderedSchedules.some(sc => sc.id === staffActiveScheduleId)) setStaffActiveScheduleId(orderedSchedules[0].id);
  }, [orderedSchedules, studentSelectedScheduleId, staffActiveScheduleId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPrompt = (e) => { e.preventDefault(); setDeferredInstallPrompt(e); };
    const onInstalled = () => { setIsAppInstalled(true); setDeferredInstallPrompt(null); setShowInstallModal(false); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  useEffect(() => { safeWriteStorage('krya_students_v1', students); }, [students]);
  useEffect(() => { safeWriteStorage('krya_profs_v1', professors); }, [professors]);
  useEffect(() => { safeWriteStorage('krya_preregs_v1', preRegs); }, [preRegs]);
  useEffect(() => { safeWriteStorage('krya_schedules_v1', orderedSchedules); }, [orderedSchedules]);
  useEffect(() => { safeWriteStorage('krya_config_v1', config); }, [config]);
  useEffect(() => { safeWriteStorage('krya_finances_stock_v1', masterFinance); }, [masterFinance]);
  useEffect(() => { safeWriteStorage('krya_audit_logs_v1', auditLogs); }, [auditLogs]);

  useEffect(() => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      if (role && role !== 'complete_prereg') window.localStorage.setItem('krya_role_v1', role);
      else if (!role) window.localStorage.removeItem('krya_role_v1');
    } catch {}
  }, [role]);

  useEffect(() => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      if (loggedStudentId) window.localStorage.setItem('krya_student_id_v1', loggedStudentId);
      else window.localStorage.removeItem('krya_student_id_v1');
    } catch {}
  }, [loggedStudentId]);

  useEffect(() => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      if (loggedProfId) window.localStorage.setItem('krya_prof_id_v1', loggedProfId);
      else window.localStorage.removeItem('krya_prof_id_v1');
    } catch {}
  }, [loggedProfId]);

  const currentStudent = useMemo(() => students.find(s => s.id === loggedStudentId) || null, [students, loggedStudentId]);
  const currentProfessor = useMemo(() => professors.find(p => p.id === loggedProfId) || null, [professors, loggedProfId]);
  const viewingProfessor = useMemo(() => professors.find(p => p.id === viewingProfId) || null, [professors, viewingProfId]);
  const viewingMateStudent = useMemo(() => students.find(s => s.id === viewingMateHistoryId) || null, [students, viewingMateHistoryId]);
  const isPromotedStudentAdmin = Boolean(role === 'student' && currentStudent?.isPromotedAdmin);
  const isAnyAdminSession = role === 'master' || role === 'admin' || role === 'reception_admin' || isPromotedStudentAdmin;

  const actorName = useMemo(() => {
    if (isPromotedStudentAdmin && currentStudent?.name) return `${currentStudent.name} (Aluno/Admin)`;
    if (currentProfessor?.name) return currentProfessor.name;
    if (role === 'master') return 'Master';
    if (role === 'reception_admin') return 'Admin Recepção';
    if (role === 'admin') return 'Admin';
    if (role === 'prof') return 'Professor';
    return 'Sistema';
  }, [currentProfessor, currentStudent, isPromotedStudentAdmin, role]);

  const onlyProfessors = useMemo(() => professors.filter(p => p.role !== 'admin' && p.role !== 'reception_admin'), [professors]);
  const promotedAdminStudents = useMemo(() => students.filter(s => Boolean(s.isPromotedAdmin)), [students]);
  const pendingPreRegs = useMemo(() => dedupePreRegs(preRegs).filter(p => !isPreRegUsed(p.used)), [preRegs]);
  const todayBirthdays = useMemo(() => students.filter(s => isBirthdayToday(s.birthDate)), [students]);
  const upcomingBirthdays = useMemo(() => students.map(s => ({ student: s, days: getDaysUntilBirthday(s.birthDate) })).filter(x => x.days !== null && x.days >= 1 && x.days <= 7).sort((a, b) => a.days - b.days), [students]);
  const allPendingCheckinStudents = useMemo(() => students.filter(s => Boolean(s.pendingCheckin?.scheduleId)), [students]);
  const pendingTeacherCheckinProfs = useMemo(() => professors.filter(p => Boolean(p.pendingTeacherCheckin?.scheduleId)), [professors]);
  const activeStaffSchedule = useMemo(() => orderedSchedules.find(sc => sc.id === staffActiveScheduleId) || orderedSchedules[0] || null, [orderedSchedules, staffActiveScheduleId]);

  const teamMembers = useMemo(() => {
    const activeStudents = [...students].filter(s => s.status !== 'Inativo').sort(compareByGraduationDesc);
    const sortedProfs = [...onlyProfessors].sort(compareByGraduationDesc);
    if (teamCategoryFilter === 'professores') return sortedProfs.map(p => ({ kind: 'prof', data: p }));
    if (teamCategoryFilter === 'adultos') return activeStudents.filter(s => s.category === 'Adultos (16+)').map(s => ({ kind: 'student', data: s }));
    if (teamCategoryFilter === 'kids') return activeStudents.filter(s => isKidsOrJuvenilCategory(s.category)).map(s => ({ kind: 'student', data: s }));
    if (teamCategoryFilter === 'baby_kids') return activeStudents.filter(s => s.category === 'Baby Kids (4-6)').map(s => ({ kind: 'student', data: s }));
    return [...sortedProfs.map(p => ({ kind: 'prof', data: p })), ...activeStudents.map(s => ({ kind: 'student', data: s }))];
  }, [students, onlyProfessors, teamCategoryFilter]);

  const syncFromCloud = async (showToast = false) => {
    if (!supabase) return;
    setLoadingCloud(true);
    try {
      const [stRes, prRes, preRes] = await Promise.all([
        supabase.from('krya_students').select('*'),
        supabase.from('krya_professors').select('*'),
        supabase.from(PREREGS_TABLE).select('*')
      ]);
      if (!(stRes.error || prRes.error)) {
        setCloudConnected(true);
        setCloudStatusMsg('Conectado ao Supabase Nuvem');
        if (stRes.data?.length) setStudents(stRes.data.map(extractRecord).filter(Boolean));
        if (prRes.data?.length) {
          const allPr = prRes.data.map(extractRecord).filter(Boolean);
          const schedRecord = allPr.find(x => x.id === SCHEDULES_CLOUD_ID);
          if (schedRecord?.schedules) setSchedules(sortSchedulesChronologically(schedRecord.schedules));
          const cfgRecord = allPr.find(x => x.id === CONFIG_CLOUD_ID);
          if (cfgRecord?.config) setConfig(normalizeConfig(cfgRecord.config));
          const finRecord = allPr.find(x => x.id === FINANCES_STOCK_CLOUD_ID);
          if (finRecord?.masterFinance) setMasterFinance(normalizeMasterFinance(finRecord.masterFinance));
          const logRecord = allPr.find(x => x.id === AUDIT_LOGS_CLOUD_ID);
          if (Array.isArray(logRecord?.logs)) setAuditLogs(logRecord.logs);
          const realProfs = allPr.filter(x => ![SCHEDULES_CLOUD_ID, CONFIG_CLOUD_ID, AUDIT_LOGS_CLOUD_ID, FINANCES_STOCK_CLOUD_ID].includes(x.id) && !x.isSystemConfig);
          if (realProfs.length) setProfessors(realProfs);
        }
        if (!preRes.error && preRes.data?.length) setPreRegs(dedupePreRegs(preRes.data.map(extractRecord)));
        if (showToast) notifyInfoToast('Dados sincronizados com a nuvem!');
      } else setCloudStatusMsg('Modo local (sem conexão com nuvem)');
    } catch { setCloudStatusMsg('Modo local (sem conexão com nuvem)'); }
    finally { setLoadingCloud(false); }
  };

  useEffect(() => {
    if (!supabase) { setLoadingCloud(false); setCloudStatusMsg('Modo local ativo'); return; }
    let channel = null;
    syncFromCloud(false);
    try {
      channel = supabase
        .channel('krya-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'krya_students' }, (payload) => {
          if (payload.eventType === 'DELETE') { if (payload.old?.id) setStudents(prev => prev.filter(x => x.id !== payload.old.id)); return; }
          const rec = extractRecord(payload.new);
          if (rec?.id) setStudents(prev => prev.some(x => x.id === rec.id) ? prev.map(x => x.id === rec.id ? rec : x) : [...prev, rec]);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'krya_professors' }, (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldId = payload.old?.id;
            if (oldId && ![SCHEDULES_CLOUD_ID, CONFIG_CLOUD_ID, AUDIT_LOGS_CLOUD_ID, FINANCES_STOCK_CLOUD_ID].includes(oldId)) setProfessors(prev => prev.filter(x => x.id !== oldId));
            return;
          }
          const rec = extractRecord(payload.new);
          if (rec?.id === SCHEDULES_CLOUD_ID && Array.isArray(rec.schedules)) { setSchedules(sortSchedulesChronologically(rec.schedules)); return; }
          if (rec?.id === CONFIG_CLOUD_ID && rec.config) { setConfig(normalizeConfig(rec.config)); return; }
          if (rec?.id === FINANCES_STOCK_CLOUD_ID && rec.masterFinance) { setMasterFinance(normalizeMasterFinance(rec.masterFinance)); return; }
          if (rec?.id === AUDIT_LOGS_CLOUD_ID && Array.isArray(rec.logs)) { setAuditLogs(rec.logs); return; }
          if (rec?.id && !rec.isSystemConfig) setProfessors(prev => prev.some(x => x.id === rec.id) ? prev.map(x => x.id === rec.id ? rec : x) : [...prev, rec]);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: PREREGS_TABLE }, (payload) => {
          if (payload.eventType === 'DELETE') { if (payload.old?.token) setPreRegs(prev => prev.filter(x => x.token !== payload.old.token)); return; }
          const rec = extractRecord(payload.new);
          if (rec?.token) {
            const normalized = { ...rec, used: isPreRegUsed(rec.used) };
            setPreRegs(prev => dedupePreRegs(prev.some(x => x.token === normalized.token) ? prev.map(x => x.token === normalized.token ? normalized : x) : [normalized, ...prev]));
          }
        })
        .subscribe();
    } catch {}
    return () => { try { if (channel && supabase) supabase.removeChannel(channel); } catch {} };
  }, []);

  const recordAuditLog = (actionType, description) => {
    const entry = { id: generateUniqueId('log'), timestamp: new Date().toLocaleString('pt-BR'), actorName, actorRole: role || 'system', actionType, description };
    const nextLogs = [entry, ...(Array.isArray(auditLogsRef.current) ? auditLogsRef.current : [])].slice(0, 300);
    auditLogsRef.current = nextLogs;
    setAuditLogs(nextLogs);
    safeWriteStorage('krya_audit_logs_v1', nextLogs);
    auditQueueRef.current = auditQueueRef.current.then(async () => {
      if (!supabase) return;
      const payload = { id: AUDIT_LOGS_CLOUD_ID, isSystemConfig: true, logs: nextLogs };
      const { error } = await supabase.from('krya_professors').upsert({ id: AUDIT_LOGS_CLOUD_ID, data: payload });
      if (error) await supabase.from('krya_professors').upsert(payload);
    }).catch(() => {});
    return auditQueueRef.current;
  };

  const saveConfig = async (nextConfig) => {
    const normalized = normalizeConfig(nextConfig);
    setConfig(normalized);
    safeWriteStorage('krya_config_v1', normalized);
    if (supabase) {
      const payload = { id: CONFIG_CLOUD_ID, isSystemConfig: true, config: normalized };
      const { error } = await supabase.from('krya_professors').upsert({ id: CONFIG_CLOUD_ID, data: payload });
      if (error) await supabase.from('krya_professors').upsert(payload);
    }
  };

  const saveSchedules = async (nextSchedules, logDescription = '') => {
    const sorted = sortSchedulesChronologically(nextSchedules);
    setSchedules(sorted);
    safeWriteStorage('krya_schedules_v1', sorted);
    if (supabase) {
      const payload = { id: SCHEDULES_CLOUD_ID, isSystemConfig: true, schedules: sorted };
      const { error } = await supabase.from('krya_professors').upsert({ id: SCHEDULES_CLOUD_ID, data: payload });
      if (error) await supabase.from('krya_professors').upsert(payload);
    }
    if (logDescription) await recordAuditLog('GRADE_HORARIOS', `${actorName} ${logDescription}`);
  };

  const saveMasterFinance = async (nextFin, logDescription = '') => {
    const normalized = normalizeMasterFinance(nextFin);
    setMasterFinance(normalized);
    safeWriteStorage('krya_finances_stock_v1', normalized);
    if (supabase) {
      const payload = { id: FINANCES_STOCK_CLOUD_ID, isSystemConfig: true, masterFinance: normalized };
      const { error } = await supabase.from('krya_professors').upsert({ id: FINANCES_STOCK_CLOUD_ID, data: payload });
      if (error) await supabase.from('krya_professors').upsert(payload);
    }
    if (logDescription) await recordAuditLog('FINANCAS_ESTOQUE', `${actorName} ${logDescription}`);
  };

  const persistRawStudentToCloud = async (studentObj) => {
    if (!supabase) return;
    const { error } = await supabase.from('krya_students').upsert({ id: studentObj.id, data: studentObj });
    if (error) {
      const { error: fbErr } = await supabase.from('krya_students').upsert(studentObj);
      if (fbErr) notifySyncError(`Erro ao sincronizar aluno (${studentObj.name})`);
    }
  };

  const saveStudent = (st, auditMeta = null) => {
    studentSaveQueueRef.current = studentSaveQueueRef.current.then(async () => {
      const existing = studentsRef.current.find(x => x.id === st.id);
      let mergedStudent = buildMergedStudent(existing, st);

      // Admin não pode acrescentar aulas nem confirmar a própria presença
      const isSelfAdminProfile = existing && isAnyAdminSession && currentStudent?.id === existing.id;
      if (isSelfAdminProfile) {
        const prevClasses = Number(existing.classesInCurrentDegree) || 0;
        const nextClasses = Number(mergedStudent.classesInCurrentDegree) || 0;
        const prevHistoryLen = Array.isArray(existing.attendanceHistory) ? existing.attendanceHistory.length : 0;
        const nextHistoryLen = Array.isArray(mergedStudent.attendanceHistory) ? mergedStudent.attendanceHistory.length : 0;
        if (nextClasses > prevClasses || nextHistoryLen > prevHistoryLen || (existing.pendingCheckin && !mergedStudent.pendingCheckin)) {
          mergedStudent = {
            ...mergedStudent,
            classesInCurrentDegree: Math.min(nextClasses, prevClasses),
            attendanceHistory: existing.attendanceHistory || [],
            pendingCheckin: existing.pendingCheckin || null
          };
          notifySyncError('Administradores não podem acrescentar aulas nem confirmar a própria presença no perfil de aluno.');
        }
      }

      // Trava de ciclo de vencimento: se o usuário marcou 'Em dia' após o vencimento do ciclo atual, registra lastUnblockedCycleKey
      const now = new Date();
      const currentCycleKey = getDueCycleKey(mergedStudent.dueDay, now);
      const reachedDueDate = now.getDate() >= Math.min(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), (Number(mergedStudent.dueDay) || 5) + (Number(config.dueToleranceDays) || 0));
      if (mergedStudent.paymentStatus === 'Em dia' && existing?.paymentStatus !== 'Em dia' && reachedDueDate) {
        mergedStudent = { ...mergedStudent, lastUnblockedCycleKey: currentCycleKey, paidCompetence: getCurrentCompetence(now) };
      }

      // Trava dupla: impede check-in se vencido/bloqueado
      if (mergedStudent.pendingCheckin?.scheduleId) {
        const finCheck = getEffectiveFinancialState(mergedStudent, studentsRef.current, config.dueToleranceDays);
        if (finCheck.isOverdue || finCheck.isBlocked) {
          mergedStudent = { ...mergedStudent, pendingCheckin: null };
          notifySyncError('Presença bloqueada: regularize a mensalidade vencida para marcar presença.');
        }
      }

      if (mergedStudent.paymentStatus === 'Em dia' && mergedStudent.referralDiscountPending && !mergedStudent.referralDiscountUsed) {
        mergedStudent = { ...mergedStudent, referralDiscountPending: false, referralDiscountUsed: true };
      }

      let nextList = studentsRef.current.some(x => x.id === mergedStudent.id)
        ? studentsRef.current.map(x => x.id === mergedStudent.id ? mergedStudent : x)
        : [...studentsRef.current, mergedStudent];

      const becamePaidNow = mergedStudent.paymentStatus === 'Em dia' && existing?.paymentStatus !== 'Em dia';
      const refCode = (mergedStudent.referredByCode || '').trim().toUpperCase();
      if (becamePaidNow && refCode && !mergedStudent.referralRewardGranted) {
        const referrerIdx = nextList.findIndex(s => (s.code || '').trim().toUpperCase() === refCode && s.id !== mergedStudent.id);
        if (referrerIdx >= 0) {
          const referrer = nextList[referrerIdx];
          const discount5Pct = calculateOneTimeReferralDiscount(referrer.fee);
          const updatedReferrer = {
            ...referrer,
            creditBalance: (Number(referrer.creditBalance) || 0) + discount5Pct,
            referralDiscountPending: true,
            referralDiscountUsed: false,
            referralsSent: [
              ...(Array.isArray(referrer.referralsSent) ? referrer.referralsSent : []).filter(r => r.friendStudentId !== mergedStudent.id),
              { id: generateUniqueId('ref_ok'), friendName: mergedStudent.name, friendContact: mergedStudent.phone || mergedStudent.email || '', friendStudentId: mergedStudent.id, status: 'pago_desconto_5_proxima', discountAmount: discount5Pct, date: getTodayDatePtBr() }
            ]
          };
          nextList = nextList.map((item, idx) => idx === referrerIdx ? updatedReferrer : item);
          mergedStudent = { ...mergedStudent, referralRewardGranted: true };
          await persistRawStudentToCloud(updatedReferrer);
          await recordAuditLog('INDICACAO_5_OFF', `Amigo ${mergedStudent.name} pagou; ${referrer.name} (${referrer.code}) recebeu 5% (R$ ${discount5Pct},00) apenas na próxima mensalidade`);
        }
      }

      studentsRef.current = nextList;
      setStudents(nextList);
      await persistRawStudentToCloud(mergedStudent);
      if (auditMeta?.description) await recordAuditLog(auditMeta.type || 'ALUNO', `${actorName} ${auditMeta.description}`);
      else if (!existing) await recordAuditLog('CADASTRO_ALUNO', `${actorName} cadastrou o aluno ${mergedStudent.name} (${mergedStudent.code})`);
    }).catch(() => {});
    return studentSaveQueueRef.current;
  };

  const handleRejectStudentCheckin = async (targetStudent) => {
    if (!targetStudent?.pendingCheckin) return;
    if (isAnyAdminSession && currentStudent?.id === targetStudent.id) { notifySyncError('Administradores não podem alterar a própria presença no perfil de aluno.'); return; }
    await saveStudent({ ...targetStudent, pendingCheckin: null }, { type: 'RECUSA_PRESENCA', description: `recusou a presença de ${targetStudent.name} (${targetStudent.code})` });
    notifyInfoToast(`Presença de ${targetStudent.name} recusada.`);
  };

  const deleteStudent = async (studentId) => {
    const targetStudent = studentsRef.current.find(s => s.id === studentId);
    const dependents = studentsRef.current.filter(s => s.familyRole === 'dependente' && s.familyTitularId === studentId);
    setStudents(prev => prev.filter(x => x.id !== studentId).map(s => (s.familyRole === 'dependente' && s.familyTitularId === studentId)
      ? { ...s, familyRole: 'individual', familyTitularId: '', familyPlanId: '', familyAdults: 0, familyKids: 0, familyMembersNote: '', paymentStatus: 'Pendente', paidCompetence: '', pendingPaymentMethod: '', fee: s.category === 'Adultos (16+)' ? config.adultFee : config.kidsFee }
      : s));
    if (supabase) {
      await supabase.from('krya_students').delete().eq('id', studentId);
      for (const dep of dependents) {
        const updatedDep = { ...dep, familyRole: 'individual', familyTitularId: '', familyPlanId: '', familyAdults: 0, familyKids: 0, familyMembersNote: '', paymentStatus: 'Pendente', paidCompetence: '', pendingPaymentMethod: '', fee: dep.category === 'Adultos (16+)' ? config.adultFee : config.kidsFee };
        await supabase.from('krya_students').upsert({ id: updatedDep.id, data: updatedDep });
      }
    }
    if (targetStudent) await recordAuditLog('EXCLUSAO_ALUNO', `${actorName} excluiu o aluno ${targetStudent.name} (${targetStudent.code})`);
  };

  const saveProfessor = async (prof, auditMeta = null) => {
    const existing = professorsRef.current.find(x => x.id === prof.id);
    const mergedProf = existing
      ? { ...existing, ...prof, adminPermissions: getNormalizedAdminPermissions(prof) }
      : { ...prof, adminPermissions: getNormalizedAdminPermissions(prof) };
    const nextProfs = professorsRef.current.some(x => x.id === mergedProf.id) ? professorsRef.current.map(x => x.id === mergedProf.id ? mergedProf : x) : [...professorsRef.current, mergedProf];
    professorsRef.current = nextProfs;
    setProfessors(nextProfs);
    if (supabase) {
      const { error } = await supabase.from('krya_professors').upsert({ id: mergedProf.id, data: mergedProf });
      if (error) await supabase.from('krya_professors').upsert(mergedProf);
    }
    if (auditMeta?.description) await recordAuditLog(auditMeta.type || 'EQUIPE', `${actorName} ${auditMeta.description}`);
  };

  const savePreReg = async (pr) => {
    const normalized = { ...pr, used: isPreRegUsed(pr.used) };
    setPreRegs(prev => dedupePreRegs(prev.some(x => x.token === normalized.token) ? prev.map(x => x.token === normalized.token ? normalized : x) : [normalized, ...prev]));
    if (supabase) {
      const { error } = await supabase.from(PREREGS_TABLE).upsert({ token: normalized.token, name: normalized.name, phone: normalized.phone, email: normalized.email, used: normalized.used });
      if (error) await supabase.from(PREREGS_TABLE).upsert({ token: normalized.token, data: normalized });
    }
  };

  const openAdminStudentFicha = (targetStudent) => {
    const eff = getEffectiveFinancialState(targetStudent, students, config.dueToleranceDays);
    const counts = deriveCountsFromPlanId(targetStudent.familyPlanId, targetStudent.category);
    pushNavState({ modal: 'student', id: targetStudent.id });
    setEditingStudent({ ...targetStudent, paymentStatus: eff.paymentStatus, familyAdults: targetStudent.familyAdults ?? counts.adults, familyKids: targetStudent.familyKids ?? counts.kids });
    setConfirmDelete(false);
  };

  const handleLogout = () => {
    setRole(null); setLoggedStudentId(null); setLoggedProfId(null); setViewingProfId(null); setViewingMateHistoryId(null); setShowReferralModal(false); setSelectedFolder(null);
    setAdminView('menu'); setAdminGlobalSearch(''); setAdminOnlyPendingFilter(false); setCreatedPreRegShare(null);
    setStudentTab('inicio'); setTeamSearch(''); setProfTab('chamada'); setPromotedPanelMode('student');
    setActivePreRegToken(null); setUrlPreRegFallback(null);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem('krya_role_v1');
        window.localStorage.removeItem('krya_student_id_v1');
        window.localStorage.removeItem('krya_prof_id_v1');
      }
    } catch {}
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setLoginError('');
    const user = loginInput.trim(), pass = passInput.trim();
    if (!user || !pass) { setLoginError('Informe seu login/código/e-mail e senha para entrar.'); return; }
    if (user.toLowerCase() === 'master' && pass === config.masterPass) { setLoggedProfId(null); setRole('master'); setActiveTab('alunos'); return; }
    const foundStaff = professors.find(p => p.login && p.login.toLowerCase() === user.toLowerCase() && p.password === pass);
    if (foundStaff) {
      setLoggedProfId(foundStaff.id);
      if (foundStaff.role === 'admin' || foundStaff.role === 'reception_admin') { setRole(foundStaff.role); setAdminView('menu'); return; }
      setProfTab('chamada'); setRole('prof'); return;
    }
    if (user.toLowerCase() === 'admin' && pass === config.adminPass) { setLoggedProfId(null); setRole('admin'); setAdminView('menu'); return; }
    if (user.toLowerCase() === 'prof' && pass === config.profPass) { setLoggedProfId(null); setProfTab('chamada'); setRole('prof'); return; }
    const found = students.find(s => s.code.toLowerCase() === user.toLowerCase() || (s.email && s.email.toLowerCase() === user.toLowerCase()));
    if (found && pass === found.password) { setLoggedStudentId(found.id); setPromotedPanelMode('student'); setStudentTab('inicio'); setRole('student'); return; }
    setLoginError('Login ou senha inválidos.');
  };

  const renderFeedbackBanners = () => (
    <>
      {toastMessage && <div className="bg-emerald-950/80 border border-emerald-500/60 text-emerald-200 rounded-2xl p-3 text-xs font-semibold">{toastMessage}</div>}
      {syncAlert && <div className="bg-red-950/80 border border-red-600/60 text-red-200 rounded-2xl p-3 text-xs">{syncAlert}</div>}
    </>
  );

  // =========================================================================
  // TELA DE LOGIN
  // =========================================================================
  if (!role) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <img src="/logo-krya.jpg" alt="Krya BJJ" className="w-40 h-auto mx-auto rounded-2xl border border-amber-500/30 shadow-lg object-contain bg-black p-1" />
            <p className="text-xs text-slate-400">Sistema Oficial de Gestão, Graduação & Portal do Aluno</p>
            <span className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full ${cloudConnected ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-300'}`}>
              {loadingCloud ? 'Sincronizando com Supabase...' : cloudStatusMsg}
            </span>
          </div>
          <form onSubmit={handleLogin} className="space-y-3">
            <input type="text" placeholder="Código do Aluno, Professor, Admin ou Perfil" value={loginInput} onChange={(e) => setLoginInput(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
            <input type="password" placeholder="Senha" value={passInput} onChange={(e) => setPassInput(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
            {loginError && <p className="text-xs text-red-400">{loginError}</p>}
            <button type="submit" className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm">Entrar no Sistema</button>
          </form>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PAINEL DO ALUNO — BLOQUEIO RÍGIDO POR VENCIMENTO
  // =========================================================================
  if (role === 'student' && !(isPromotedStudentAdmin && promotedPanelMode === 'admin')) {
    const st = currentStudent || students[0];
    if (!st) return null;

    const fin = getEffectiveFinancialState(st, students, config.dueToleranceDays);
    const isAwaitingApproval = fin.paymentStatus === 'Aguardando aprovação';
    const pixPayload = generatePixPayload({ key: config.pixKey, name: config.pixBeneficiary, city: config.pixCity || 'PORTO ALEGRE', amount: fin.chargeAmount, txid: st.code });

    if (fin.isOverdue || (fin.isBlocked && !fin.medicalReportExpired)) {
      return (
        <div className="min-h-screen bg-zinc-950 text-slate-100 p-4 flex items-center justify-center">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-red-600/80 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
            <div className="w-16 h-16 rounded-full bg-red-500/20 border border-red-500/50 flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8 text-red-400" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-black text-white">Acesso Bloqueado</h2>
              <p className="text-xs text-red-300 font-semibold">{isAwaitingApproval ? 'Pagamento informado aguardando autorização do Admin/Master.' : 'Sua mensalidade venceu e o app bloqueou a presença.'}</p>
              <p className="text-xs text-slate-400 pt-1">{fin.isDependent ? `Bloqueado até que o titular (${fin.titular.name}) regularize.` : 'Mesmo com ajustes anteriores no mês, o bloqueio ocorre no dia do vencimento até a quitação.'}</p>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 text-xs space-y-1">
              <div className="text-slate-400">Vencimento: <strong className="text-white">Dia {fin.dueDay}</strong></div>
              {!fin.isDependent && <div className="text-slate-400">Valor para liberar: <strong className="text-emerald-400 text-base">R$ {fin.chargeAmount},00</strong></div>}
            </div>
            {!fin.isDependent && !isAwaitingApproval && (
              <button type="button" onClick={() => { setCopiedPix(false); setPayModalStep('choose'); setShowPixModal(true); }} className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2">
                <DollarSign className="w-4 h-4" /> Pagar Mensalidade Agora
              </button>
            )}
            <button type="button" onClick={handleLogout} className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5">
              <LogOut className="w-3.5 h-3.5" /> Sair da Conta
            </button>
          </div>

          {showPixModal && (
            <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
              <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-4 text-center">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base text-white">{payModalStep === 'choose' ? 'Escolha como pagar' : 'Pagamento Pix • Krya BJJ'}</h3>
                  <button onClick={() => setShowPixModal(false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-400"><X className="w-4 h-4" /></button>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 text-xs space-y-1">
                  <div className="text-slate-400">Valor a Pagar: <strong className="text-emerald-400 text-sm">R$ {fin.chargeAmount},00</strong></div>
                  {payModalStep === 'pix' && <div className="text-[11px] font-mono text-amber-300 break-all">Chave PIX: {config.pixKey}</div>}
                </div>
                {payModalStep === 'choose' ? (
                  <div className="space-y-2.5 text-left">
                    <button type="button" onClick={() => { setCopiedPix(false); setPayModalStep('pix'); }} className="w-full p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                      <span className="font-bold text-sm text-white">Pix (QR Code / Copia e Cola)</span>
                      <ChevronRight className="w-4 h-4 text-emerald-400" />
                    </button>
                    <button type="button" onClick={() => { saveStudent({ ...st, paymentStatus: 'Aguardando aprovação', pendingPaymentMethod: 'Dinheiro' }); setShowPixModal(false); }} className="w-full p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                      <span className="font-bold text-sm text-white">Dinheiro</span>
                      <ChevronRight className="w-4 h-4 text-amber-400" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="bg-white p-3 rounded-2xl w-44 h-44 mx-auto"><img src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(pixPayload)}`} alt="QR Code Pix" className="w-full h-full" /></div>
                    <button onClick={() => copyWithFeedback(pixPayload, 'Código Pix copiado!', setCopiedPix)} className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-black flex items-center justify-center gap-2">
                      {copiedPix ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copiedPix ? 'Código Pix Copiado!' : 'Copiar Pix Copia e Cola'}
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      );
    }

    const isAdultBelt = st.category === 'Adultos (16+)' || isAdultBeltId(st.beltId);
    const targetClasses = isAdultBelt ? getAdultClassesPerDegree(st.beltId) : getKidsClassesPerDegree(st.age, st.beltId);
    const progressPct = targetClasses > 0 ? Math.min(100, Math.round((st.classesInCurrentDegree / targetClasses) * 100)) : 100;
    const beltName = isAdultBelt ? (ADULT_BELTS.find(b => b.id === st.beltId)?.name || 'Branca') : (KIDS_BELTS.find(b => b.id === st.beltId)?.name || 'Branca');
    const selectedSched = orderedSchedules.find(sc => sc.id === studentSelectedScheduleId) || orderedSchedules[0];
    const selectedSchedDateLabel = selectedSched ? getScheduleOccurrenceDateLabel(selectedSched) : getTodayDatePtBr();
    const allAttendance = Array.isArray(st.attendanceHistory) ? st.attendanceHistory : [];
    const filteredTeamMembers = teamMembers.filter(entry => normalizeSearchText(entry.data.name).includes(normalizeSearchText(teamSearch)));
    const oneTimeDiscountPreview = calculateOneTimeReferralDiscount(st.fee || (isAdultBelt ? config.adultFee : config.kidsFee));
    const referralsList = Array.isArray(st.referralsSent) ? st.referralsSent : [];
    const reqModalCalc = calculateFamilyPlanPricing({ adults: reqFamilyAdults, kids: reqFamilyKids, adultFee: config.adultFee, kidsFee: config.kidsFee });

    return (
      <div className="min-h-screen bg-zinc-950 text-slate-100 pb-24">
        <div className="bg-slate-900/95 border-b border-slate-800 px-4 py-3 flex items-center justify-between sticky top-0 z-20 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/logo-krya.jpg" alt="Krya BJJ" className="w-9 h-9 rounded-xl object-contain bg-black border border-amber-500/40 p-0.5 shrink-0" />
            <div className="min-w-0"><div className="font-black text-sm text-white truncate">KRYA BJJ</div><div className="text-[10px] text-amber-400 font-mono truncate">{st.code} • Venc. dia {fin.dueDay}</div></div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button type="button" onClick={() => { setReferralInviteLink(buildReferralInviteLink(st.code)); setCopiedReferralLink(false); setShowReferralModal(true); }} className="flex items-center gap-1 text-[11px] bg-amber-500/15 border border-amber-500/40 text-amber-300 font-bold px-2.5 py-1.5 rounded-xl">
              <QrCode className="w-3.5 h-3.5 text-amber-400" /> Indicar
            </button>
            <button onClick={handleLogout} className="flex items-center gap-1 text-[11px] bg-slate-800 text-slate-300 px-2.5 py-1.5 rounded-xl"><LogOut className="w-3.5 h-3.5" /> Sair</button>
          </div>
        </div>

        <div className="max-w-md mx-auto p-4 space-y-4">
          {renderFeedbackBanners()}

          {studentTab === 'historico' ? (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3">
              <h2 className="text-sm font-black text-amber-400">Meu Histórico de Treinos ({allAttendance.length})</h2>
              {allAttendance.map(att => (
                <div key={att.id} className="bg-slate-950 border border-slate-800 rounded-2xl p-3 flex justify-between text-xs"><span className="truncate">{att.label}</span><span className="text-emerald-400 font-mono">{att.date}</span></div>
              ))}
            </div>
          ) : studentTab === 'colegas' ? (
            <div className="space-y-3">
              <input type="text" placeholder="Buscar colega..." value={teamSearch} onChange={(e) => setTeamSearch(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs" />
              {filteredTeamMembers.map(entry => (
                <div key={entry.data.id} className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-sm text-white truncate">{entry.data.name}</div>
                    {entry.kind === 'student' && (
                      <button type="button" onClick={() => setViewingMateHistoryId(entry.data.id)} className="px-2.5 py-1 rounded-xl bg-slate-800 text-amber-300 text-[11px] font-bold">Histórico ({(entry.data.attendanceHistory || []).length})</button>
                    )}
                  </div>
                  <BeltVisual category={entry.data.category || 'Adultos (16+)'} beltId={entry.data.beltId} degrees={entry.data.degrees} behavioral={entry.data.behavioral} />
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3">
                <div className="flex justify-between items-center"><div><div className="text-xs font-black text-amber-400 uppercase">{beltName} • {st.degrees}º Grau</div><h2 className="text-base font-black text-white">{st.name}</h2></div><span className="text-xs font-black text-emerald-400">{progressPct}%</span></div>
                <BeltVisual category={st.category} beltId={st.beltId} degrees={st.degrees} behavioral={st.behavioral} />
              </div>

              <div className="bg-slate-900 border-2 border-amber-500/40 rounded-3xl p-4 space-y-3">
                <h3 className="text-sm font-black text-white">Presença no Tatame</h3>
                {st.pendingCheckin ? (
                  <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-2xl p-3.5 text-center text-xs">Presença enviada: <strong>{st.pendingCheckin.date} • {st.pendingCheckin.label}</strong></div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      {orderedSchedules.map(sc => (
                        <button type="button" key={sc.id} onClick={() => setStudentSelectedScheduleId(sc.id)} className={`w-full p-2.5 rounded-2xl border text-left text-xs ${selectedSched?.id === sc.id ? 'bg-amber-500/20 border-amber-400 text-white' : 'bg-slate-950 border-slate-800 text-slate-300'}`}>
                          <span className="text-emerald-400 font-mono mr-1.5">{getScheduleOccurrenceDateLabel(sc)}</span>
                          <span className="text-amber-400 font-mono mr-2">{sc.time}</span>{sc.title} • {sc.days}
                        </button>
                      ))}
                    </div>
                    <button type="button" onClick={() => selectedSched && saveStudent({ ...st, pendingCheckin: { scheduleId: selectedSched.id, label: `${selectedSched.time} — ${selectedSched.title} (${selectedSched.tatame})`, date: selectedSchedDateLabel } })} className="w-full py-3.5 rounded-2xl bg-amber-500 text-slate-950 font-black text-sm">
                      Marcar Presença ({selectedSchedDateLabel} • {selectedSched?.time || ''})
                    </button>
                  </>
                )}
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3">
                <div className="flex justify-between items-center"><div><div className="text-xs text-slate-400">Venc. dia {fin.dueDay}</div><div className="text-lg font-black text-white">R$ {fin.chargeAmount},00</div></div><span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400">{fin.paymentStatus}</span></div>
                {(!st.familyRole || st.familyRole === 'individual') && st.familyRequest?.status !== 'pending' && (
                  <button type="button" onClick={() => { setReqFamilyAdults(1); setReqFamilyKids(2); setReqFamilyMembers(''); setShowFamilyReqModal(true); }} className="w-full py-2 rounded-xl bg-slate-800 text-amber-300 text-xs font-bold">Solicitar Plano Familiar</button>
                )}
              </div>
            </>
          )}
        </div>

        <div className="fixed bottom-0 inset-x-0 bg-slate-900/95 border-t border-slate-800 px-2 py-2 z-20">
          <div className="max-w-md mx-auto grid grid-cols-4 gap-1">
            {[{ id: 'inicio', label: 'Início', icon: CheckCircle2 }, { id: 'tatame', label: 'Tatame', icon: Clock }, { id: 'historico', label: 'Histórico', icon: History }, { id: 'colegas', label: 'Colegas', icon: Users }].map(item => {
              const IconNav = item.icon;
              return (
                <button key={item.id} type="button" onClick={() => setStudentTab(item.id)} className={`py-1.5 rounded-xl flex flex-col items-center text-[11px] font-bold ${studentTab === item.id ? 'bg-amber-500/15 text-amber-400' : 'text-slate-400'}`}>
                  <IconNav className="w-4 h-4" /><span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {showFamilyReqModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <form onSubmit={async (e) => {
              e.preventDefault();
              if (!reqModalCalc.isValidFamily) { notifySyncError('Escolha pelo menos 2 pessoas para o Plano Familiar.'); return; }
              await saveStudent({ ...st, familyRequest: { planId: reqModalCalc.planId, adults: reqFamilyAdults, kids: reqFamilyKids, calculatedFee: reqModalCalc.finalFee, membersText: reqFamilyMembers.trim(), status: 'pending' } });
              setShowFamilyReqModal(false);
            }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
              <h3 className="font-bold text-base text-amber-400">Solicitar Plano Familiar</h3>
              <FamilyCalculatorBox adults={reqFamilyAdults} kids={reqFamilyKids} onChangeAdults={setReqFamilyAdults} onChangeKids={setReqFamilyKids} adultFee={config.adultFee} kidsFee={config.kidsFee} />
              <input type="text" required placeholder="Nome dos familiares *" value={reqFamilyMembers} onChange={(e) => setReqFamilyMembers(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" />
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowFamilyReqModal(false)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold">Cancelar</button>
                <button type="submit" disabled={!reqModalCalc.isValidFamily} className="flex-1 py-2.5 rounded-xl bg-amber-500 disabled:opacity-40 text-slate-950 text-xs font-bold">Enviar (R$ {reqModalCalc.finalFee},00)</button>
              </div>
            </form>
          </div>
        )}

        {showReferralModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3 text-center">
              <div className="flex justify-between"><h3 className="font-bold text-sm text-amber-400 flex items-center gap-1.5"><Gift className="w-4 h-4" /> Indicar Amigo • 5% OFF</h3><button type="button" onClick={() => setShowReferralModal(false)}><X className="w-4 h-4" /></button></div>
              <div className="bg-white p-3 rounded-2xl w-36 h-36 mx-auto"><img src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(referralInviteLink || buildReferralInviteLink(st.code))}`} alt="QR Code" className="w-full h-full" /></div>
              <form onSubmit={async (e) => { e.preventDefault(); if (!referralFriendName.trim()) return; await saveStudent({ ...st, referralsSent: [{ id: generateUniqueId('ref'), friendName: referralFriendName.trim(), friendContact: referralFriendContact.trim(), status: 'aguardando_pagamento', discountAmount: oneTimeDiscountPreview, date: getTodayDatePtBr() }, ...referralsList] }); setReferralFriendName(''); setReferralFriendContact(''); notifyInfoToast('Indicação registrada!'); }} className="space-y-2 text-left text-xs">
                <input type="text" required placeholder="Nome do amigo *" value={referralFriendName} onChange={(e) => setReferralFriendName(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
                <input type="text" placeholder="WhatsApp ou e-mail" value={referralFriendContact} onChange={(e) => setReferralFriendContact(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
                <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs">Registrar Indicação</button>
              </form>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => copyWithFeedback(referralInviteLink || buildReferralInviteLink(st.code), 'Link copiado!', setCopiedReferralLink)} className="py-2 rounded-xl bg-slate-800 text-amber-300 font-bold text-xs">{copiedReferralLink ? 'Copiado!' : 'Copiar Link'}</button>
                <a href={buildReferralWhatsAppLink(st.name, st.code, referralInviteLink || buildReferralInviteLink(st.code))} target="_blank" rel="noreferrer" className="py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs">WhatsApp</a>
              </div>
            </div>
          </div>
        )}

        {viewingMateStudent && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
              <div className="flex justify-between"><h3 className="font-bold text-sm text-amber-400">Treinos de {viewingMateStudent.name}</h3><button type="button" onClick={() => setViewingMateHistoryId(null)}><X className="w-4 h-4" /></button></div>
              {(viewingMateStudent.attendanceHistory || []).map(att => <div key={att.id} className="bg-slate-950 border border-slate-800 rounded-xl p-2 flex justify-between text-xs"><span>{att.label}</span><span className="text-emerald-400 font-mono">{att.date}</span></div>)}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // PAINEL ADMIN / MASTER (COM RECUSAR PRESENÇA E BLOQUEIO DE CICLO)
  // =========================================================================
  const isMaster = role === 'master';
  const adultStudents = [...students.filter(s => s.category === 'Adultos (16+)')].sort(compareByGraduationDesc);
  const kidsStudents = [...students.filter(s => isKidsOrJuvenilCategory(s.category))].sort(compareByGraduationDesc);
  const babyKidsStudents = [...students.filter(s => s.category === 'Baby Kids (4-6)')].sort(compareByGraduationDesc);
  const familyRequests = students.filter(s => s.familyRequest?.status === 'pending');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2.5"><img src="/logo-krya.jpg" alt="Krya BJJ" className="w-10 h-10 rounded-xl object-contain bg-black border border-amber-500/30 p-0.5" /><div><div className="font-black text-sm">KRYA BJJ</div><div className="text-[10px] text-amber-400 uppercase font-bold">{actorName}</div></div></div>
        <div className="flex gap-2">
          <button type="button" onClick={() => syncFromCloud(true)} className="p-2 rounded-xl bg-slate-800"><RefreshCw className="w-4 h-4" /></button>
          <button onClick={handleLogout} className="p-2 rounded-xl bg-slate-800"><LogOut className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4 space-y-4">
        {renderFeedbackBanners()}
        {isMaster && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {['alunos', 'horarios', 'financeiro', 'config'].map(t => (
              <button key={t} onClick={() => { setActiveTab(t); setSelectedFolder(null); }} className={`px-3.5 py-2 rounded-xl text-xs font-bold uppercase ${activeTab === t ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 border border-slate-800'}`}>{t}</button>
            ))}
          </div>
        )}

        {(activeTab === 'horarios' || !isMaster) && (
          <div className="space-y-3">
            {pendingTeacherCheckinProfs.map(prof => {
              const pCheck = prof.pendingTeacherCheckin;
              const unitRate = Math.max(0, Number(prof.ratePerClass ?? config.teacherClassRate ?? 36) || 0);
              return (
                <div key={prof.id} className="bg-emerald-500/10 border border-emerald-500/40 rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0"><div className="font-bold text-sm truncate">{prof.name}</div><div className="text-xs text-amber-300 truncate">{pCheck.date || getTodayDatePtBr()} • {pCheck.label}</div></div>
                  <div className="flex gap-1.5 shrink-0">
                    <button type="button" onClick={() => saveProfessor({ ...prof, taughtHistory: [{ id: generateUniqueId('prof_att'), date: pCheck.date || getTodayDatePtBr(), competence: getCurrentCompetence(), label: pCheck.label, amount: unitRate }, ...(prof.taughtHistory || [])], pendingTeacherCheckin: null })} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-black">Aprovar Aula</button>
                    <button type="button" onClick={() => saveProfessor({ ...prof, pendingTeacherCheckin: null })} className="px-3 py-1.5 rounded-lg bg-red-950/80 border border-red-700/60 text-red-200 text-xs font-bold">Recusar</button>
                  </div>
                </div>
              );
            })}

            {allPendingCheckinStudents.map(item => (
              <div key={item.id} className="bg-slate-900 border border-slate-800 p-3 rounded-xl flex items-center justify-between gap-2">
                <div><div className="font-bold text-sm">{item.name}</div><div className="text-xs text-slate-400">{item.pendingCheckin?.date || getTodayDatePtBr()} • {item.pendingCheckin?.label}</div></div>
                {item.id === currentStudent?.id ? <span className="text-[11px] text-slate-500">Bloqueado p/ si mesmo</span> : (
                  <div className="flex gap-1.5 shrink-0">
                    <button type="button" onClick={() => saveStudent({ ...item, classesInCurrentDegree: item.classesInCurrentDegree + 1, attendanceHistory: appendAttendanceRecord(item, item.pendingCheckin?.label, actorName, item.pendingCheckin?.date), pendingCheckin: null })} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold">Confirmar</button>
                    <button type="button" onClick={() => handleRejectStudentCheckin(item)} className="px-3 py-1.5 rounded-lg bg-red-950/80 border border-red-700/60 text-red-200 text-xs font-bold">Recusar</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-3">
          {[...adultStudents, ...kidsStudents, ...babyKidsStudents].filter(s => matchesSearchQuery(s, normalizeSearchText(search))).map(st => {
            const fin = getEffectiveFinancialState(st, students, config.dueToleranceDays);
            return (
              <div key={st.id} onClick={() => openAdminStudentFicha(st)} className="bg-slate-900 border border-slate-800 hover:border-amber-500/40 rounded-2xl p-3.5 flex items-center justify-between cursor-pointer">
                <div><div className="font-bold text-sm text-white">{st.name}</div><div className="text-xs text-slate-400">{st.code} • Venc. dia {st.dueDay} • {fin.paymentStatus}</div></div>
                <Settings className="w-4 h-4 text-amber-400" />
              </div>
            );
          })}
        </div>

        {familyRequests.map(reqSt => {
          const reqCounts = deriveCountsFromPlanId(reqSt.familyRequest?.planId, reqSt.category);
          const reqAdults = reqSt.familyRequest?.adults ?? reqCounts.adults;
          const reqKids = reqSt.familyRequest?.kids ?? reqCounts.kids;
          const reqCalc = calculateFamilyPlanPricing({ adults: reqAdults, kids: reqKids, adultFee: config.adultFee, kidsFee: config.kidsFee, planId: reqSt.familyRequest?.planId });
          return (
            <div key={`fam_${reqSt.id}`} className="bg-blue-950/50 border border-blue-500/40 rounded-2xl p-3.5 flex items-center justify-between gap-2">
              <div className="text-xs"><strong>{reqSt.name}</strong> • {reqCalc.label} — R$ {reqCalc.finalFee},00</div>
              <button type="button" onClick={() => saveStudent({ ...reqSt, familyRole: 'titular', familyPlanId: reqCalc.planId, familyAdults: reqAdults, familyKids: reqKids, fee: reqCalc.finalFee, familyRequest: null })} className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black">Aprovar</button>
            </div>
          );
        })}
      </div>

      {editingStudent && (() => {
        const isEditingOwnAdminProfile = Boolean(isAnyAdminSession && currentStudent?.id === editingStudent.id);
        const editCalcFamily = calculateFamilyPlanPricing({ adults: editingStudent.familyAdults ?? 0, kids: editingStudent.familyKids ?? 0, adultFee: config.adultFee, kidsFee: config.kidsFee, planId: editingStudent.familyPlanId });
        const linkedDependentsCount = students.filter(s => s.familyRole === 'dependente' && s.familyTitularId === editingStudent.id).length;
        const expectedDependentsCount = Math.max(0, (editCalcFamily.totalPeople || 0) - 1);
        return (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto">
            <form onSubmit={async (e) => {
              e.preventDefault();
              const roleFam = editingStudent.familyRole || 'individual';
              if (roleFam === 'titular' && !editCalcFamily.isValidFamily) { notifySyncError('Plano Familiar exige pelo menos 2 pessoas.'); return; }
              const prevSt = studentsRef.current.find(s => s.id === editingStudent.id);
              const lockedClasses = isEditingOwnAdminProfile ? Math.min(Number(editingStudent.classesInCurrentDegree) || 0, Number(prevSt?.classesInCurrentDegree) || 0) : (Number(editingStudent.classesInCurrentDegree) || 0);
              await saveStudent({ ...editingStudent, classesInCurrentDegree: lockedClasses, familyAdults: roleFam === 'titular' ? (Number(editingStudent.familyAdults) || 0) : 0, familyKids: roleFam === 'titular' ? (Number(editingStudent.familyKids) || 0) : 0, familyPlanId: roleFam === 'titular' ? editCalcFamily.planId : '', fee: roleFam === 'dependente' ? 0 : (Number(editingStudent.fee) || 0) });
              setEditingStudent(null);
            }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-md w-full space-y-3 my-auto">
              <div className="flex justify-between"><h3 className="font-bold text-base text-amber-400">Ficha • {editingStudent.name}</h3><button type="button" onClick={() => setEditingStudent(null)}><X className="w-4 h-4" /></button></div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div><label className="text-slate-400 block mb-1">Venc. (Dia)</label><input type="number" min={1} max={31} value={editingStudent.dueDay} onChange={(e) => setEditingStudent({ ...editingStudent, dueDay: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
                <div><label className="text-slate-400 block mb-1">Pagamento</label><select value={editingStudent.paymentStatus} onChange={(e) => setEditingStudent({ ...editingStudent, paymentStatus: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"><option value="Em dia">Em dia</option><option value="Pendente">Pendente</option><option value="Vencido">Vencido</option></select></div>
              </div>
              <div className="text-xs">
                <label className="text-slate-400 block mb-1">Vínculo</label>
                <select value={editingStudent.familyRole || 'individual'} onChange={(e) => setEditingStudent({ ...editingStudent, familyRole: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm">
                  <option value="individual">Individual</option>
                  <option value="titular">Titular do Plano Familiar</option>
                  <option value="dependente">Dependente</option>
                </select>
              </div>
              {(editingStudent.familyRole || 'individual') === 'titular' && (
                <>
                  <FamilyCalculatorBox adults={editingStudent.familyAdults ?? 0} kids={editingStudent.familyKids ?? 0} adultFee={config.adultFee} kidsFee={config.kidsFee} onChangeAdults={(a) => setEditingStudent({ ...editingStudent, familyAdults: a, fee: calculateFamilyPlanPricing({ adults: a, kids: editingStudent.familyKids ?? 0, adultFee: config.adultFee, kidsFee: config.kidsFee }).finalFee })} onChangeKids={(k) => setEditingStudent({ ...editingStudent, familyKids: k, fee: calculateFamilyPlanPricing({ adults: editingStudent.familyAdults ?? 0, kids: k, adultFee: config.adultFee, kidsFee: config.kidsFee }).finalFee })} />
                  <div className="text-[11px] text-slate-300">Dependentes vinculados: <strong>{linkedDependentsCount} de {expectedDependentsCount}</strong></div>
                </>
              )}
              <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Salvar Alterações</button>
            </form>
          </div>
        );
      })()}
    </div>
  );
}
