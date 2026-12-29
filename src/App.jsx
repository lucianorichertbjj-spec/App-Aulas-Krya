import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Users, DollarSign, CheckCircle2, Clock, Search,
  LogOut, UserPlus, Camera, KeyRound, Copy, Check,
  QrCode, ChevronRight, AlertCircle, Folder, ArrowLeft, Settings, Trash2, X, Mail, Calendar, Download, FileText, History, ShieldCheck, RefreshCw, Package, Plus, Eye, Bell, Gift, Volume2, VolumeX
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
const TOTEM_ANTI_REBOTE_MS = 5 * 60 * 1000;

const FACE_ANGLES = [
  { id: 'front', label: '1. Frente (olhar direto)' },
  { id: 'left', label: '2. Leve esquerda' },
  { id: 'right', label: '3. Leve direita' },
  { id: 'neutral', label: '4. Neutro / sem óculos' },
];

let faceApiPromiseCache = null;

async function loadFaceApiRuntime() {
  if (typeof window !== 'undefined' && window.faceapi?.nets) return window.faceapi;
  if (faceApiPromiseCache) return faceApiPromiseCache;

  faceApiPromiseCache = (async () => {
    try {
      const pkgName = 'face-api.js';
      const mod = await import(/* @vite-ignore */ pkgName);
      const api = mod?.nets ? mod : mod?.default;
      if (api?.nets) return api;
    } catch {}

    if (typeof document !== 'undefined') {
      await new Promise((resolve, reject) => {
        const existing = document.querySelector('script[data-krya-faceapi="1"]');
        if (existing) {
          if (window.faceapi?.nets) return resolve();
          existing.addEventListener('load', () => resolve(), { once: true });
          existing.addEventListener('error', () => reject(new Error('faceapi cdn error')), { once: true });
          return;
        }
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/dist/face-api.min.js';
        script.async = true;
        script.dataset.kryaFaceapi = '1';
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('faceapi cdn error'));
        document.head.appendChild(script);
      });
      if (window.faceapi?.nets) return window.faceapi;
    }
    throw new Error('face-api.js indisponível');
  })().catch((err) => {
    faceApiPromiseCache = null;
    throw err;
  });

  return faceApiPromiseCache;
}

function pickBestFemalePtBrVoice() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const ptVoices = voices.filter(v => String(v.lang || '').toLowerCase().startsWith('pt'));
  if (ptVoices.length === 0) return null;

  const femaleHints = ['female', 'mulher', 'luciana', 'francisca', 'camila', 'vitoria', 'vitória', 'helena', 'mariana', 'google português do brasil'];
  const scored = ptVoices
    .map(v => {
      const hay = `${v.name} ${v.voiceURI}`.toLowerCase();
      let score = hay.includes('pt-br') || String(v.lang || '').toLowerCase() === 'pt-br' ? 10 : 0;
      if (femaleHints.some(h => hay.includes(h))) score += 25;
      if (hay.includes('natural') || hay.includes('neural') || hay.includes('online')) score += 8;
      if (hay.includes('daniel') || hay.includes('felipe') || hay.includes('male')) score -= 15;
      return { voice: v, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored[0]?.voice || ptVoices[0];
}

function speakTotemMessage(text, enabled = true) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'pt-BR';
    utter.rate = 1.02;
    utter.pitch = 1.08;
    const voice = pickBestFemalePtBrVoice();
    if (voice) utter.voice = voice;
    window.speechSynthesis.speak(utter);
  } catch {}
}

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
  { id: 'prof-luciano', name: 'Prof. Luciano Richert', role: 'prof', login: 'LUCIANO01', password: '123456', birthDate: '1991-06-07', beltId: 'preta', degrees: 2, classes: 'Adultos, Kids & Baby Kids', ratePerClass: 36, taughtHistory: [], pendingTeacherCheckin: null, pendingTeacherCheckins: [], photo: '', facePhotos: [], faceDescriptors: [] },
  { id: 'prof-cris', name: 'Prof. Cris', role: 'prof', login: 'CRIS02', password: '123456', birthDate: '', beltId: 'marrom', degrees: 2, classes: 'Adultos & Kids Juvenil', ratePerClass: 36, taughtHistory: [], pendingTeacherCheckin: null, pendingTeacherCheckins: [], photo: '', facePhotos: [], faceDescriptors: [] },
  { id: 'admin-krya', name: 'Admin Krya', role: 'admin', login: 'ADMIN01', password: '123456', birthDate: '', beltId: 'preta', degrees: 0, classes: 'Administração & Recepção', adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS }, photo: '' },
  { id: 'recep-krya', name: 'Admin Recepção', role: 'reception_admin', login: 'RECEPCAO01', password: '123456', birthDate: '', beltId: 'preta', degrees: 0, classes: 'Recepção • Acesso Operacional Total', photo: '' }
];

const INITIAL_CONFIG = {
  masterPass: 'krya',
  adminPass: 'admin',
  profPass: 'prof',
  totemLogin: 'totem',
  totemPass: 'totem123',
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
  { id: '3k', name: '3 Kids / Irmãos (3 pessoas)', fee: 490 },
  { id: '3p', name: '1 Adulto + 2 Kids (3 pessoas)', fee: 500 },
  { id: '2a_1k', name: '2 Adultos + 1 Kid (3 pessoas)', fee: 515 },
  { id: '3a', name: '3 Adultos (3 pessoas)', fee: 530 },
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
// CÁLCULO AUTOMÁTICO DE PLANO FAMILIAR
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
// UTILITÁRIOS, FILA ACUMULATIVA DE PRESENÇAS, HORÁRIOS E JANELA DO TOTEM
// =========================================================================
function generateUniqueId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

const getTodayDatePtBr = (date = new Date()) => date.toLocaleDateString('pt-BR');
const getCurrentCompetence = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

function getStudentPendingCheckins(student) {
  const arr = Array.isArray(student?.pendingCheckins) ? student.pendingCheckins : [];
  if (arr.length > 0) return arr;
  if (student?.pendingCheckin?.scheduleId) {
    return [{
      id: student.pendingCheckin.id || generateUniqueId('chk'),
      scheduleId: student.pendingCheckin.scheduleId,
      label: student.pendingCheckin.label || 'Aula',
      date: student.pendingCheckin.date || getTodayDatePtBr()
    }];
  }
  return [];
}

function hasStudentAttendanceOnDate(student, dateStr) {
  if (!dateStr) return false;
  const inHistory = (Array.isArray(student?.attendanceHistory) ? student.attendanceHistory : []).some(a => a.date === dateStr);
  const inPending = getStudentPendingCheckins(student).some(p => p.date === dateStr);
  return inHistory || inPending;
}

function getProfessorPendingCheckins(prof) {
  const arr = Array.isArray(prof?.pendingTeacherCheckins) ? prof.pendingTeacherCheckins : [];
  if (arr.length > 0) return arr;
  if (prof?.pendingTeacherCheckin?.scheduleId) {
    return [{
      id: prof.pendingTeacherCheckin.id || generateUniqueId('pchk'),
      scheduleId: prof.pendingTeacherCheckin.scheduleId,
      label: prof.pendingTeacherCheckin.label || 'Aula',
      date: prof.pendingTeacherCheckin.date || getTodayDatePtBr(),
      status: prof.pendingTeacherCheckin.status || 'pendente',
      source: prof.pendingTeacherCheckin.source || 'App'
    }];
  }
  return [];
}

function hasProfessorAttendanceForScheduleOnDate(prof, scheduleId, dateStr) {
  if (!scheduleId || !dateStr) return false;
  const inHistory = (Array.isArray(prof?.taughtHistory) ? prof.taughtHistory : []).some(a => a.date === dateStr && a.scheduleId === scheduleId);
  const inPending = getProfessorPendingCheckins(prof).some(p => p.date === dateStr && p.scheduleId === scheduleId);
  return inHistory || inPending;
}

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

function findMatchingScheduleForNow(schedules = [], now = new Date()) {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayWeekday = now.getDay();

  const matches = (schedules || [])
    .filter(sc => extractTargetWeekdays(sc, now).includes(todayWeekday))
    .map(sc => ({
      schedule: sc,
      diff: nowMin - parseTimeToMinutes(sc.time)
    }))
    .filter(({ diff }) => diff >= -10 && diff <= 15)
    .sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff));

  return matches[0]?.schedule || null;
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
    totemLogin: parsed.totemLogin || INITIAL_CONFIG.totemLogin,
    totemPass: parsed.totemPass || INITIAL_CONFIG.totemPass,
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

function getStaffRoleLabel(memberRole) {
  if (memberRole === 'promoted_student') return 'Aluno/Admin';
  if (memberRole === 'reception_admin') return 'Admin Recepção';
  if (memberRole === 'admin') return 'Admin';
  return 'Prof';
}

const isValidCpfInput = (cpf = '') => { const d = String(cpf).replace(/\D/g, ''); return d.length === 11 && !/^(\d)\1{10}$/.test(d); };
const isValidRgInput = (rg = '') => String(rg).replace(/[^a-zA-Z0-9]/g, '').length >= 5;
const isValidPasswordInput = (pass = '') => String(pass).trim().length >= 4;
const isPreRegUsed = (val) => val === true || val === 'true' || val === 1 || val === '1';
const getFamilyPlanById = (planId) => FAMILY_PLANS.find(p => p.id === planId) || null;
const extractRecord = (row) => (!row ? null : (row.data && typeof row.data === 'object' ? row.data : row));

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

  const existingQueue = getStudentPendingCheckins(existing);
  const incomingQueue = st.pendingCheckins !== undefined
    ? (Array.isArray(st.pendingCheckins) ? st.pendingCheckins : [])
    : (st.pendingCheckin !== undefined ? getStudentPendingCheckins(st) : existingQueue);

  const facePhotos = st.facePhotos !== undefined ? (Array.isArray(st.facePhotos) ? st.facePhotos : []) : (existing?.facePhotos || []);
  const faceDescriptors = st.faceDescriptors !== undefined ? (Array.isArray(st.faceDescriptors) ? st.faceDescriptors : []) : (existing?.faceDescriptors || []);

  if (existing) {
    return {
      ...existing, ...st,
      isPromotedAdmin: st.isPromotedAdmin !== undefined ? Boolean(st.isPromotedAdmin) : Boolean(existing.isPromotedAdmin),
      adminPermissions: st.adminPermissions !== undefined ? getNormalizedAdminPermissions(st) : getNormalizedAdminPermissions(existing),
      photo: st.photo !== undefined ? st.photo : (existing.photo || ''),
      facePhotos,
      faceDescriptors,
      medicalReportPhoto: st.medicalReportPhoto !== undefined ? st.medicalReportPhoto : (existing.medicalReportPhoto || ''),
      medicalReportDeadlineMs: preservedDeadlineMs,
      pendingCheckins: incomingQueue,
      pendingCheckin: incomingQueue[0] || null,
      attendanceHistory: Array.isArray(st.attendanceHistory) && st.attendanceHistory.length >= (existing.attendanceHistory?.length || 0)
        ? st.attendanceHistory : (existing.attendanceHistory || []),
      referralsSent: Array.isArray(st.referralsSent) ? st.referralsSent : (existing.referralsSent || []),
      referralDiscountPending: st.referralDiscountPending !== undefined ? Boolean(st.referralDiscountPending) : Boolean(existing.referralDiscountPending),
      referralDiscountUsed: st.referralDiscountUsed !== undefined ? Boolean(st.referralDiscountUsed) : Boolean(existing.referralDiscountUsed),
      lastUnblockedCycleKey: st.lastUnblockedCycleKey !== undefined ? st.lastUnblockedCycleKey : (existing.lastUnblockedCycleKey || '')
    };
  }
  const initialQueue = getStudentPendingCheckins(st);
  return {
    ...st,
    isPromotedAdmin: Boolean(st.isPromotedAdmin),
    adminPermissions: getNormalizedAdminPermissions(st),
    facePhotos,
    faceDescriptors,
    medicalReportDeadlineMs: preservedDeadlineMs,
    pendingCheckins: initialQueue,
    pendingCheckin: initialQueue[0] || null,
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

function appendAttendanceRecord(student, label, confirmedBy = 'Tatame/Admin', dateStr = '', scheduleId = '') {
  const prevHistory = Array.isArray(student.attendanceHistory) ? student.attendanceHistory : [];
  const finalDate = dateStr || getTodayDatePtBr();
  const origin = String(confirmedBy || '').toLowerCase().includes('totem') ? 'totem' : 'manual';
  return [{ id: generateUniqueId('att'), date: finalDate, label: label || 'Aula Confirmada', confirmedBy, scheduleId, origin }, ...prevHistory].slice(0, 60);
}

function getAttendanceOriginLabel(att) {
  if (att?.origin === 'totem' || String(att?.confirmedBy || '').toLowerCase().includes('totem')) return 'Totem Facial';
  return 'Manual';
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

// =========================================================================
// COMPONENTE: MODAL DE CAPTURA OBRIGATÓRIA DE 4 ÂNGULOS (COM QUALIDADE)
// =========================================================================
function FaceEnrollmentModal({ student, onSaveFaceData, onLogout }) {
  const videoRef = useRef(null);
  const faceApiRef = useRef(null);
  const [modelsReady, setModelsReady] = useState(false);
  const [activeAngleIdx, setActiveAngleIdx] = useState(0);
  const [captures, setCaptures] = useState(() => Array.isArray(student?.facePhotos) ? student.facePhotos.slice(0, 4) : []);
  const [descriptors, setDescriptors] = useState(() => Array.isArray(student?.faceDescriptors) ? student.faceDescriptors.slice(0, 4) : []);
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let active = true;
    let stream = null;
    const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model';

    async function setup() {
      setErrorMsg('');
      setModelsReady(false);
      try {
        const faceapi = await loadFaceApiRuntime();
        faceApiRef.current = faceapi;
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
        if (!active) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        if (videoRef.current) videoRef.current.srcObject = stream;
        setModelsReady(true);
      } catch {
        if (active) setErrorMsg('Não foi possível abrir a câmera ou carregar o leitor facial.');
      }
    }

    setup();
    return () => {
      active = false;
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, [retryTick]);

  const captureAngle = async () => {
    const faceapi = faceApiRef.current;
    if (!videoRef.current || !modelsReady || busy || !faceapi) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const det = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!det) {
        setErrorMsg('Rosto não detectado. Ajuste a luz e tente novamente.');
        return;
      }

      const box = det.detection?.box;
      const vw = videoRef.current.videoWidth || 640;
      const vh = videoRef.current.videoHeight || 480;
      if (!box || box.width < vw * 0.16 || box.height < vh * 0.16) {
        setErrorMsg('Aproxime mais o rosto da câmera para melhorar a qualidade.');
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = 240;
      canvas.height = 240;
      const ctx = canvas.getContext('2d');
      ctx.translate(240, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(videoRef.current, 0, 0, 240, 240);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.7);

      const angleKey = FACE_ANGLES[activeAngleIdx].id;
      const descriptorArr = Array.from(det.descriptor);

      const nextPhotos = [...captures.filter(c => c.angle !== angleKey), { angle: angleKey, photo: dataUrl }];
      const nextDescriptors = [...descriptors.filter(d => d.angle !== angleKey), { angle: angleKey, descriptor: descriptorArr }];

      setCaptures(nextPhotos);
      setDescriptors(nextDescriptors);

      if (activeAngleIdx < FACE_ANGLES.length - 1) {
        setActiveAngleIdx(activeAngleIdx + 1);
      }
    } catch {
      setErrorMsg('Falha ao processar a captura.');
    } finally {
      setBusy(false);
    }
  };

  const canFinish = captures.length >= 4 && descriptors.length >= 4;

  return (
    <div className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-sm bg-slate-900 border-2 border-amber-500/60 rounded-3xl p-5 space-y-4 my-auto">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-black text-base text-amber-400">Cadastro Facial Obrigatório</h3>
            <p className="text-[11px] text-slate-400">
              {student.age < 18 && student.guardianName ? `Responsável: ${student.guardianName} • ` : ''}
              4 ângulos exclusivos para o Totem
            </p>
          </div>
          <button type="button" onClick={onLogout} className="text-xs text-slate-400 hover:text-white">Sair</button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          {FACE_ANGLES.map((ang, idx) => {
            const done = captures.some(c => c.angle === ang.id);
            return (
              <button
                key={ang.id}
                type="button"
                onClick={() => setActiveAngleIdx(idx)}
                className={`px-2.5 py-1.5 rounded-xl border text-left font-bold truncate ${
                  activeAngleIdx === idx
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : done
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                {done ? '✓ ' : ''}{ang.label}
              </button>
            );
          })}
        </div>

        <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-black aspect-square">
          <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover scale-x-[-1]" />
        </div>

        {errorMsg && (
          <div className="text-xs text-red-300 bg-red-950/60 border border-red-700/60 rounded-xl p-2.5 flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setRetryTick(t => t + 1)} className="px-2.5 py-1 rounded-lg bg-red-800 text-white font-bold shrink-0">Tentar</button>
          </div>
        )}

        <div className="text-[11px] text-slate-400">
          Uso exclusivo para reconhecimento facial na entrada do tatame (não altera sua foto de perfil).
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!modelsReady || busy}
            onClick={captureAngle}
            className="py-3 rounded-xl bg-amber-500 disabled:opacity-50 text-slate-950 font-black text-xs"
          >
            {busy ? 'Lendo...' : `Capturar (${captures.length}/4)`}
          </button>
          <button
            type="button"
            disabled={!canFinish || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onSaveFaceData(captures, descriptors);
              } finally {
                setBusy(false);
              }
            }}
            className="py-3 rounded-xl bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black text-xs"
          >
            Concluir Biometria
          </button>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// COMPONENTE: TOTEM FACIAL (resetTimeoutRef + ensureVideoPlaying + modelsReady)
// =========================================================================
function FacialTotemPanel({
  students,
  professors = [],
  schedules,
  dueToleranceDays = 0,
  onRegisterAttendance,
  onRegisterTeacherPending,
  onLogout
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const faceApiRef = useRef(null);
  const resetTimeoutRef = useRef(null);
  const studentsRef = useRef(students); studentsRef.current = students;
  const professorsRef = useRef(professors); professorsRef.current = professors;
  const schedulesRef = useRef(schedules); schedulesRef.current = schedules;
  const toleranceRef = useRef(dueToleranceDays); toleranceRef.current = dueToleranceDays;
  const onRegisterRef = useRef(onRegisterAttendance); onRegisterRef.current = onRegisterAttendance;
  const onRegisterTeacherPendingRef = useRef(onRegisterTeacherPending); onRegisterTeacherPendingRef.current = onRegisterTeacherPending;
  const lastSeenByIdRef = useRef(new Map());
  const noFaceStreakRef = useRef(0);

  const [modelsReady, setModelsReady] = useState(false);
  const [status, setStatus] = useState('loading');
  const [statusMsg, setStatusMsg] = useState('Carregando câmera e reconhecimento facial...');
  const [matchedName, setMatchedName] = useState('');
  const [matcher, setMatcher] = useState(null);
  const [baseCount, setBaseCount] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const voiceEnabledRef = useRef(voiceEnabled); voiceEnabledRef.current = voiceEnabled;
  const [retryTick, setRetryTick] = useState(0);
  const [reloadTick, setReloadTick] = useState(0);
  const cooldownRef = useRef(false);

  const ensureVideoPlaying = useCallback(() => {
    const stream = streamRef.current;
    const video = videoRef.current;
    if (!stream || !video) return;
    const liveTrack = stream.getVideoTracks().find(t => t.readyState === 'live');
    if (!liveTrack) {
      setRetryTick(t => t + 1);
      return;
    }
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    requestAnimationFrame(() => {
      video.play().catch(() => {});
    });
  }, []);

  const scheduleReturnToReady = useCallback(() => {
    if (resetTimeoutRef.current) clearTimeout(resetTimeoutRef.current);
    resetTimeoutRef.current = setTimeout(() => {
      cooldownRef.current = false;
      setMatchedName('');
      setStatus('ready');
      setStatusMsg('Posicione o rosto em frente à câmera');
      ensureVideoPlaying();
    }, 3500);
  }, [ensureVideoPlaying]);

  useEffect(() => () => {
    if (resetTimeoutRef.current) clearTimeout(resetTimeoutRef.current);
  }, []);

  const biometricsSignature = useMemo(() => {
    const stSig = students.map(s => `${s.id}:${Array.isArray(s.faceDescriptors) ? s.faceDescriptors.length : 0}`).join('|');
    const prSig = professors
      .filter(p => p.role !== 'admin' && p.role !== 'reception_admin')
      .map(p => `prof:${p.id}:${Array.isArray(p.faceDescriptors) ? p.faceDescriptors.length : 0}`)
      .join('|');
    return `${stSig}__${prSig}__${reloadTick}`;
  }, [students, professors, reloadTick]);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const handleVoices = () => { pickBestFemalePtBrVoice(); };
      window.speechSynthesis.addEventListener('voiceschanged', handleVoices);
      return () => window.speechSynthesis.removeEventListener('voiceschanged', handleVoices);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model';

    async function initCameraAndModels() {
      setModelsReady(false);
      setStatus('loading');
      setStatusMsg('Carregando câmera e reconhecimento facial...');
      try {
        const faceapi = await loadFaceApiRuntime();
        faceApiRef.current = faceapi;
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);

        let stream = streamRef.current;
        const hasActiveTrack = stream && stream.getVideoTracks().some(t => t.readyState === 'live');
        if (!hasActiveTrack) {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
          streamRef.current = stream;
        }
        if (!active) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        if (active) {
          setModelsReady(true);
          setStatus('ready');
          setStatusMsg('Posicione o rosto em frente à câmera');
        }
      } catch {
        if (active) {
          setModelsReady(false);
          setStatus('error');
          setStatusMsg('Erro ao acessar a câmera ou carregar o leitor facial.');
        }
      }
    }

    initCameraAndModels();
    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
    };
  }, [retryTick]);

  useEffect(() => {
    if (status === 'ready') ensureVideoPlaying();
  }, [status, ensureVideoPlaying]);

  useEffect(() => {
    let active = true;
    function rebuildMatcher() {
      const faceapi = faceApiRef.current;
      if (!faceapi || !modelsReady) return;
      const labeled = [];

      const pushPersonDescriptors = (person, labelKey) => {
        const savedDesc = Array.isArray(person.faceDescriptors) ? person.faceDescriptors : [];
        const descriptors = savedDesc
          .map(d => Array.isArray(d?.descriptor) ? new Float32Array(d.descriptor) : null)
          .filter(Boolean);
        if (descriptors.length > 0) {
          labeled.push(new faceapi.LabeledFaceDescriptors(labelKey, descriptors));
        }
      };

      for (const st of studentsRef.current) pushPersonDescriptors(st, st.id);
      for (const prof of professorsRef.current) {
        if (prof.role === 'admin' || prof.role === 'reception_admin') continue;
        pushPersonDescriptors(prof, `prof:${prof.id}`);
      }

      if (!active) return;
      setBaseCount(labeled.length);
      setMatcher(labeled.length > 0 ? new faceapi.FaceMatcher(labeled, 0.55) : null);
    }
    rebuildMatcher();
    return () => { active = false; };
  }, [biometricsSignature, modelsReady]);

  useEffect(() => {
    const faceapi = faceApiRef.current;
    if (!matcher || !modelsReady || status !== 'ready' || !faceapi) return;
    const interval = setInterval(async () => {
      if (cooldownRef.current || !videoRef.current || videoRef.current.readyState < 2) return;
      try {
        const det = await faceapi
          .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
          .withFaceLandmarks()
          .withFaceDescriptor();

        if (!det) {
          noFaceStreakRef.current += 1;
          if (noFaceStreakRef.current >= 4) {
            setStatusMsg('Rosto não detectado — aproxime ou melhore a luz');
          }
          return;
        }
        noFaceStreakRef.current = 0;

        const bestMatch = matcher.findBestMatch(det.descriptor);
        if (bestMatch.label === 'unknown') {
          cooldownRef.current = true;
          setMatchedName('Rosto não cadastrado');
          setStatus('unregistered');
          setStatusMsg('Faça o cadastro facial de 4 ângulos no app ou procure a equipe.');
          speakTotemMessage('Rosto não cadastrado. Procure a equipe.', voiceEnabledRef.current);
          scheduleReturnToReady();
          return;
        }

        const nowMs = Date.now();
        const prevSeen = lastSeenByIdRef.current.get(bestMatch.label) || 0;
        if (nowMs - prevSeen < TOTEM_ANTI_REBOTE_MS) return;

        const now = new Date(nowMs);
        const todayStr = getTodayDatePtBr(now);
        const matchedSched = findMatchingScheduleForNow(schedulesRef.current, now);

        if (bestMatch.label.startsWith('prof:')) {
          const profId = bestMatch.label.replace('prof:', '');
          const prof = professorsRef.current.find(p => p.id === profId);
          if (!prof) return;

          cooldownRef.current = true;
          lastSeenByIdRef.current.set(bestMatch.label, nowMs);
          setMatchedName(prof.name);

          if (!matchedSched) {
            setStatus('outside');
            setStatusMsg('Fora do horário de check-in (-10/+15 min).');
            speakTotemMessage('Fora do horário de check-in.', voiceEnabledRef.current);
          } else if (hasProfessorAttendanceForScheduleOnDate(prof, matchedSched.id, todayStr)) {
            setStatus('already');
            setStatusMsg(`Aula de ${matchedSched.time} já registrada/pendente hoje.`);
            speakTotemMessage('Presença já registrada hoje.', voiceEnabledRef.current);
          } else {
            await onRegisterTeacherPendingRef.current?.(prof, matchedSched, todayStr);
            setStatus('pending_teacher');
            setStatusMsg(`Enviado para aprovação do Admin/Master • ${matchedSched.time}`);
            speakTotemMessage('Aula registrada. Aguardando aprovação.', voiceEnabledRef.current);
          }

          scheduleReturnToReady();
          return;
        }

        const currentList = studentsRef.current;
        const student = currentList.find(s => s.id === bestMatch.label);
        if (!student) return;

        cooldownRef.current = true;
        lastSeenByIdRef.current.set(bestMatch.label, nowMs);
        setMatchedName(student.name);

        let latestStudent = student;
        if (supabase) {
          try {
            const { data } = await supabase.from('krya_students').select('*').eq('id', student.id).maybeSingle();
            const cloudStudent = extractRecord(data);
            if (cloudStudent?.id) latestStudent = buildMergedStudent(latestStudent, cloudStudent);
          } catch {}
        }

        const fin = getEffectiveFinancialState(latestStudent, currentList, toleranceRef.current);

        if (fin.isOverdue || fin.isBlocked) {
          setStatus('blocked');
          setStatusMsg('Procure o professor ou administrador.');
          speakTotemMessage('Acesso bloqueado. Procure o professor ou administrador.', voiceEnabledRef.current);
        } else if (hasStudentAttendanceOnDate(latestStudent, todayStr)) {
          setStatus('already');
          setStatusMsg(`Você já fez a presença nesse dia (${todayStr}).`);
          speakTotemMessage('Presença já registrada hoje.', voiceEnabledRef.current);
        } else if (!matchedSched) {
          setStatus('outside');
          setStatusMsg('Fora do horário de check-in (-10/+15 min).');
          speakTotemMessage('Fora do horário de check-in.', voiceEnabledRef.current);
        } else {
          await onRegisterRef.current(latestStudent, todayStr, matchedSched);
          setStatus('ok');
          setStatusMsg(`Presença confirmada • ${matchedSched.time} (${todayStr})`);
          speakTotemMessage('Presença confirmada.', voiceEnabledRef.current);
        }

        scheduleReturnToReady();
      } catch {}
    }, 800);

    return () => clearInterval(interval);
  }, [matcher, modelsReady, status, scheduleReturnToReady]);

  const resultBgClass =
    status === 'ok' ? 'bg-emerald-600' :
    status === 'pending_teacher' ? 'bg-sky-700' :
    status === 'blocked' ? 'bg-red-700' :
    status === 'unregistered' ? 'bg-slate-800' :
    status === 'already' || status === 'outside' ? 'bg-amber-600' :
    '';

  const showResultScreen =
    status === 'ok' ||
    status === 'pending_teacher' ||
    status === 'blocked' ||
    status === 'already' ||
    status === 'outside' ||
    status === 'unregistered';

  return (
    <div
      className="fixed inset-0 h-dvh w-screen bg-zinc-950 text-white flex flex-col justify-between select-none overflow-hidden"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)'
      }}
    >
      <div className="absolute top-0 inset-x-0 z-30 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/75 to-transparent" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 12px)' }}>
        <div className="flex items-center gap-2">
          <img src="/logo-krya.jpg" alt="Krya BJJ" className="w-9 h-9 rounded-xl bg-black p-0.5 border border-white/20" />
          <span className="font-black text-sm tracking-wide">KRYA BJJ • TOTEM</span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/50 border border-white/20">Base: {baseCount}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !voiceEnabled;
              setVoiceEnabled(next);
              if (next) speakTotemMessage('Voz ativada.', true);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-black/40 hover:bg-black/60 text-xs font-bold border border-white/25 flex items-center gap-1"
          >
            {voiceEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-300" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
            {voiceEnabled ? 'Voz' : 'Mudo'}
          </button>
          <button type="button" onClick={() => setReloadTick(t => t + 1)} className="px-2.5 py-1.5 rounded-xl bg-black/40 hover:bg-black/60 text-xs font-bold border border-white/25">
            Recarregar Base
          </button>
          {status === 'error' && (
            <button type="button" onClick={() => setRetryTick(t => t + 1)} className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-black">
              Tentar Novamente
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-1.5 rounded-xl bg-black/40 hover:bg-black/60 text-xs font-bold border border-white/25"
          >
            Sair
          </button>
        </div>
      </div>

      <div className="relative flex-1 w-full bg-black overflow-hidden">
        <style>{`
          @keyframes kryaScanLine {
            0% { top: 8%; opacity: 0.35; }
            50% { top: 90%; opacity: 1; }
            100% { top: 8%; opacity: 0.35; }
          }
        `}</style>
        <video ref={videoRef} autoPlay muted playsInline className="absolute inset-0 w-full h-full object-cover scale-x-[-1]" />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
          <div
            className="relative w-60 h-80 sm:w-64 sm:h-84 rounded-[50%] border-2 border-amber-400/90 overflow-hidden"
            style={{ boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.52)' }}
          >
            {status === 'ready' && (
              <div
                className="absolute inset-x-2 h-0.5 bg-gradient-to-r from-transparent via-amber-300 to-transparent shadow-[0_0_12px_#fcd34d]"
                style={{ animation: 'kryaScanLine 2.4s ease-in-out infinite' }}
              />
            )}
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 z-10 px-4 py-6 bg-gradient-to-t from-black/85 via-black/40 to-transparent text-center" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}>
          <p className="text-lg font-black text-amber-300 drop-shadow">
            {baseCount === 0 && status === 'ready' ? 'Base facial vazia — cadastre os 4 ângulos no app' : statusMsg}
          </p>
        </div>

        {showResultScreen && (
          <div className={`absolute inset-0 z-20 ${resultBgClass} flex flex-col items-center justify-center text-center space-y-3 px-6 transition-colors duration-300`}>
            {status === 'ok' && <CheckCircle2 className="w-28 h-28 mx-auto text-white" />}
            {status === 'pending_teacher' && <Clock className="w-28 h-28 mx-auto text-white" />}
            {status === 'blocked' && <AlertCircle className="w-28 h-28 mx-auto text-white" />}
            {status === 'unregistered' && <Camera className="w-28 h-28 mx-auto text-amber-300" />}
            {(status === 'already' || status === 'outside') && <Clock className="w-28 h-28 mx-auto text-white" />}
            <h1 className="text-4xl font-black tracking-tight">{matchedName}</h1>
            <p className="text-2xl font-black">
              {status === 'blocked'
                ? 'Acesso Bloqueado'
                : status === 'pending_teacher'
                ? 'Aula Registrada (Pendente)'
                : status === 'unregistered'
                ? 'Rosto não cadastrado'
                : status === 'already'
                ? 'Presença já registrada hoje'
                : statusMsg}
            </p>
            {status === 'blocked' && (
              <p className="text-base font-semibold text-white/90">
                Procure o professor ou administrador.
              </p>
            )}
            {(status === 'pending_teacher' || status === 'unregistered' || status === 'already') && (
              <p className="text-base font-semibold text-white/90">
                {statusMsg}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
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
        <div className="w-4 h-full" style={{ backgroundColor: kb.mainHex }} />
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
  const [confirmBulkResetCategory, setConfirmBulkResetCategory] = useState('');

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

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      if (showReferralModal) { setShowReferralModal(false); return; }
      if (viewingMateHistoryId) { setViewingMateHistoryId(null); return; }
      if (viewingProfId) { setViewingProfId(null); return; }
      if (editingStudent) { setEditingStudent(null); setConfirmDelete(false); return; }
      if (editingProf) { setEditingProf(null); setConfirmDelete(false); return; }
      if (editingPreReg) { setEditingPreReg(null); setConfirmDelete(false); return; }
      if (editingSchedule) { setEditingSchedule(null); return; }
      if (showPreRegModal) { setShowPreRegModal(false); return; }
      if (showPixModal) { setShowPixModal(false); return; }
      if (showPassModal) { setShowPassModal(false); return; }
      if (showFamilyReqModal) { setShowFamilyReqModal(false); return; }
      if (showProfProfileModal) { setShowProfProfileModal(false); return; }
      if (showInstallModal) { setShowInstallModal(false); return; }
      if (manualPayStudent) { setManualPayStudent(null); return; }
      if (feeEditStudent) { setFeeEditStudent(null); return; }
      if (creditModalStudent) { setCreditModalStudent(null); return; }

      if (adminView !== 'menu') { setAdminView('menu'); setSearch(''); setAdminOnlyPendingFilter(false); return; }
      if (selectedFolder) { setSelectedFolder(null); setSearch(''); return; }
      if (studentTab !== 'inicio') { setStudentTab('inicio'); return; }
      if (profTab !== 'chamada') { setProfTab('chamada'); return; }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [
    showReferralModal, viewingMateHistoryId, viewingProfId, editingStudent, editingProf, editingPreReg, editingSchedule,
    showPreRegModal, showPixModal, showPassModal, showFamilyReqModal,
    showProfProfileModal, showInstallModal, manualPayStudent, feeEditStudent, creditModalStudent,
    adminView, selectedFolder, studentTab, profTab
  ]);

  const handleInstallClick = async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') setIsAppInstalled(true);
      setDeferredInstallPrompt(null);
    } else {
      pushNavState({ modal: 'install' });
      setShowInstallModal(true);
    }
  };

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

  useEffect(() => {
    if (role === 'complete_prereg' && activePreRegToken) {
      const pr = preRegs.find(p => p.token === activePreRegToken);
      if (pr) {
        setCompName(prev => prev || pr.name || '');
        setCompPhone(prev => prev || pr.phone || '');
        setCompEmail(prev => prev || pr.email || '');
        if (pr.referredByCode) setCompReferredByCode(prev => prev || pr.referredByCode);
      }
    }
  }, [role, activePreRegToken, preRegs]);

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

  const allPendingCheckinEntries = useMemo(() => {
    const entries = [];
    for (const st of students) {
      for (const chk of getStudentPendingCheckins(st)) {
        entries.push({ student: st, checkin: chk });
      }
    }
    return entries;
  }, [students]);

  const pendingTeacherCheckinEntries = useMemo(() => {
    const entries = [];
    for (const prof of professors) {
      for (const chk of getProfessorPendingCheckins(prof)) {
        entries.push({ prof, checkin: chk });
      }
    }
    return entries;
  }, [professors]);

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
        if (stRes.data?.length) setStudents(stRes.data.map(extractRecord).filter(Boolean).map(s => ({ ...s, pendingCheckins: getStudentPendingCheckins(s) })));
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
          if (realProfs.length) setProfessors(realProfs.map(p => ({ ...p, pendingTeacherCheckins: getProfessorPendingCheckins(p) })));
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
          if (rec?.id) {
            setStudents(prev => {
              const existing = prev.find(x => x.id === rec.id);
              const merged = buildMergedStudent(existing, rec);
              return existing ? prev.map(x => x.id === rec.id ? merged : x) : [...prev, merged];
            });
          }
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
          if (rec?.id && !rec.isSystemConfig) {
            const normProf = { ...rec, pendingTeacherCheckins: getProfessorPendingCheckins(rec) };
            setProfessors(prev => prev.some(x => x.id === normProf.id) ? prev.map(x => x.id === normProf.id ? normProf : x) : [...prev, normProf]);
          }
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

  useEffect(() => {
    if (!initialUrlPreReg || !supabase) return;
    supabase.from(PREREGS_TABLE).select('*').eq('token', initialUrlPreReg.token).maybeSingle().then(({ data, error }) => {
      if (!error && data) {
        const normalized = { ...extractRecord(data), used: isPreRegUsed(extractRecord(data).used) };
        setCompName(prev => prev || normalized.name || '');
        setCompPhone(prev => prev || normalized.phone || '');
        setCompEmail(prev => prev || normalized.email || '');
        if (normalized.referredByCode) setCompReferredByCode(prev => prev || normalized.referredByCode);
        setPreRegs(prev => dedupePreRegs(prev.some(p => p.token === normalized.token) ? prev.map(p => p.token === normalized.token ? normalized : p) : [normalized, ...prev]));
      }
    }).catch(() => {});
  }, [initialUrlPreReg]);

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

  const saveStudent = useCallback((st, auditMeta = null) => {
    studentSaveQueueRef.current = studentSaveQueueRef.current.then(async () => {
      const existing = studentsRef.current.find(x => x.id === st.id);
      let mergedStudent = buildMergedStudent(existing, st);

      const isSelfAdminProfile = existing && isAnyAdminSession && currentStudent?.id === existing.id;
      if (isSelfAdminProfile) {
        const prevClasses = Number(existing.classesInCurrentDegree) || 0;
        const nextClasses = Number(mergedStudent.classesInCurrentDegree) || 0;
        const prevHistoryLen = Array.isArray(existing.attendanceHistory) ? existing.attendanceHistory.length : 0;
        const nextHistoryLen = Array.isArray(mergedStudent.attendanceHistory) ? mergedStudent.attendanceHistory.length : 0;
        const prevQueue = getStudentPendingCheckins(existing);
        const nextQueue = getStudentPendingCheckins(mergedStudent);
        if (nextClasses > prevClasses || nextHistoryLen > prevHistoryLen || nextQueue.length < prevQueue.length) {
          mergedStudent = {
            ...mergedStudent,
            classesInCurrentDegree: Math.min(nextClasses, prevClasses),
            attendanceHistory: existing.attendanceHistory || [],
            pendingCheckins: prevQueue,
            pendingCheckin: prevQueue[0] || null
          };
          notifySyncError('Administradores não podem acrescentar aulas nem confirmar/recusar a própria presença.');
        }
      }

      const now = new Date();
      const currentComp = getCurrentCompetence(now);
      const currentCycleKey = getDueCycleKey(mergedStudent.dueDay, now);
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const dueLimit = Math.min(daysInMonth, (Number(mergedStudent.dueDay) || 5) + (Number(config.dueToleranceDays) || 0));
      const reachedDueDate = now.getDate() >= dueLimit;

      if (mergedStudent.paymentStatus === 'Em dia') {
        mergedStudent = {
          ...mergedStudent,
          paidCompetence: currentComp,
          lastPaidDate:
            mergedStudent.lastPaidDate && mergedStudent.lastPaidDate.startsWith(currentComp)
              ? mergedStudent.lastPaidDate
              : now.toISOString().slice(0, 10),
          lastUnblockedCycleKey: reachedDueDate ? currentCycleKey : (mergedStudent.lastUnblockedCycleKey || ''),
          pendingPaymentMethod: ''
        };
      } else if (existing?.paymentStatus === 'Em dia' && mergedStudent.paymentStatus !== 'Em dia') {
        mergedStudent = {
          ...mergedStudent,
          paidCompetence: '',
          lastUnblockedCycleKey: ''
        };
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
  }, [actorName, config.dueToleranceDays, currentStudent?.id, isAnyAdminSession]);

  const handleBulkResetBiometricsByCategory = async (categoryFilter) => {
    const targets = studentsRef.current.filter(s => {
      if (categoryFilter === 'todos') return true;
      if (categoryFilter === 'kids') return isKidsOrJuvenilCategory(s.category);
      return s.category === categoryFilter;
    });
    if (targets.length === 0) {
      notifyInfoToast('Nenhum aluno encontrado para resetar.');
      return;
    }
    const updatedList = studentsRef.current.map(s =>
      targets.some(t => t.id === s.id) ? { ...s, facePhotos: [], faceDescriptors: [] } : s
    );
    studentsRef.current = updatedList;
    setStudents(updatedList);
    for (const t of targets) {
      await persistRawStudentToCloud({ ...t, facePhotos: [], faceDescriptors: [] });
    }
    await recordAuditLog('RESET_BIOMETRIA_MASSA', `${actorName} resetou a biometria facial de ${targets.length} aluno(s) (${categoryFilter})`);
    setConfirmBulkResetCategory('');
    notifyInfoToast(`Biometria resetada para ${targets.length} aluno(s).`);
  };

  const handleApproveAllTeacherCheckins = async () => {
    if (pendingTeacherCheckinEntries.length === 0) return;
    const comp = getCurrentCompetence();
    let count = 0;
    for (const prof of professorsRef.current) {
      const queue = getProfessorPendingCheckins(prof);
      if (queue.length === 0) continue;
      const unitRate = Math.max(0, Number(prof.ratePerClass ?? config.teacherClassRate ?? 36) || 0);
      const newHistory = queue.map(chk => ({
        id: generateUniqueId('prof_att'),
        date: chk.date || getTodayDatePtBr(),
        competence: comp,
        scheduleId: chk.scheduleId || '',
        label: chk.label,
        amount: unitRate
      }));
      count += queue.length;
      await saveProfessor({
        ...prof,
        taughtHistory: [...newHistory, ...(prof.taughtHistory || [])],
        pendingTeacherCheckins: [],
        pendingTeacherCheckin: null
      });
    }
    if (count > 0) {
      await recordAuditLog('APROVA_AULA_LOTE', `${actorName} aprovou ${count} aula(s) pendente(s) de professores em lote`);
      notifyInfoToast(`${count} aula(s) de professores aprovadas!`);
    }
  };

  const handleQueueStudentCheckin = async (studentObj, scheduleObj, occDate) => {
    let latestStudent = studentsRef.current.find(s => s.id === studentObj.id) || studentObj;

    if (supabase) {
      try {
        const { data } = await supabase.from('krya_students').select('*').eq('id', studentObj.id).maybeSingle();
        const cloudStudent = extractRecord(data);
        if (cloudStudent?.id) latestStudent = buildMergedStudent(latestStudent, cloudStudent);
      } catch {}
    }

    const liveFin = getEffectiveFinancialState(latestStudent, studentsRef.current, config.dueToleranceDays);
    if (liveFin.isBlocked || liveFin.isOverdue) {
      notifySyncError('Mensalidade vencida: presença bloqueada.');
      return;
    }
    if (hasStudentAttendanceOnDate(latestStudent, occDate)) {
      notifySyncError(`Você já fez a presença nesse dia (${occDate}).`);
      return;
    }

    const queue = getStudentPendingCheckins(latestStudent);
    const newItem = {
      id: generateUniqueId('chk'),
      scheduleId: scheduleObj.id,
      label: `${scheduleObj.time} — ${scheduleObj.title} (${scheduleObj.tatame})`,
      date: occDate
    };
    const nextQueue = [...queue, newItem];
    await saveStudent({ ...latestStudent, pendingCheckins: nextQueue, pendingCheckin: nextQueue[0] || null });
    notifyInfoToast(`Presença enviada para ${occDate} às ${scheduleObj.time}!`);
  };

  const handleConfirmStudentCheckinItem = async (studentObj, checkinItem) => {
    if (isAnyAdminSession && currentStudent?.id === studentObj.id) {
      notifySyncError('Administradores não podem confirmar a própria presença.');
      return;
    }
    const remaining = getStudentPendingCheckins(studentObj).filter(c => c.id !== checkinItem.id);
    await saveStudent(
      {
        ...studentObj,
        classesInCurrentDegree: (Number(studentObj.classesInCurrentDegree) || 0) + 1,
        attendanceHistory: appendAttendanceRecord(studentObj, checkinItem.label, actorName, checkinItem.date, checkinItem.scheduleId || ''),
        pendingCheckins: remaining,
        pendingCheckin: remaining[0] || null
      },
      { type: 'CONFIRMA_PRESENCA', description: `confirmou presença de ${studentObj.name} (${studentObj.code}) em ${checkinItem.date} • ${checkinItem.label}` }
    );
    notifyInfoToast(`Presença confirmada para ${studentObj.name} (${checkinItem.date})!`);
  };

  const handleRejectStudentCheckinItem = async (studentObj, checkinItem) => {
    if (isAnyAdminSession && currentStudent?.id === studentObj.id) {
      notifySyncError('Administradores não podem recusar a própria presença.');
      return;
    }
    const remaining = getStudentPendingCheckins(studentObj).filter(c => c.id !== checkinItem.id);
    await saveStudent(
      { ...studentObj, pendingCheckins: remaining, pendingCheckin: remaining[0] || null },
      { type: 'RECUSA_PRESENCA', description: `recusou presença de ${studentObj.name} (${studentObj.code}) em ${checkinItem.date} • ${checkinItem.label}` }
    );
    notifyInfoToast(`Presença de ${studentObj.name} (${checkinItem.date}) recusada.`);
  };

  const handleQueueProfessorCheckin = async (profObj, scheduleObj, dateStr) => {
    if (hasProfessorAttendanceForScheduleOnDate(profObj, scheduleObj.id, dateStr)) {
      notifySyncError(`Já existe aula registrada ou pendente para ${scheduleObj.time} em ${dateStr}.`);
      return;
    }
    const queue = getProfessorPendingCheckins(profObj);
    const newItem = {
      id: generateUniqueId('pchk'),
      scheduleId: scheduleObj.id,
      label: `${scheduleObj.time} — ${scheduleObj.title} (${scheduleObj.tatame})`,
      date: dateStr,
      status: 'pendente',
      source: 'App'
    };
    const nextQueue = [...queue, newItem];
    await saveProfessor({ ...profObj, pendingTeacherCheckins: nextQueue, pendingTeacherCheckin: nextQueue[0] || null });
    notifyInfoToast(`Presença de professor acumulada para ${dateStr} (${scheduleObj.time})!`);
  };

  const handleApproveProfessorCheckinItem = async (profObj, checkinItem, unitRate) => {
    const remaining = getProfessorPendingCheckins(profObj).filter(c => c.id !== checkinItem.id);
    await saveProfessor({
      ...profObj,
      taughtHistory: [{
        id: generateUniqueId('prof_att'),
        date: checkinItem.date || getTodayDatePtBr(),
        competence: getCurrentCompetence(),
        scheduleId: checkinItem.scheduleId || '',
        label: checkinItem.label,
        amount: unitRate
      }, ...(profObj.taughtHistory || [])],
      pendingTeacherCheckins: remaining,
      pendingTeacherCheckin: remaining[0] || null
    });
    notifyInfoToast(`Aula de ${profObj.name} (${checkinItem.date}) aprovada!`);
  };

  const handleRejectProfessorCheckinItem = async (profObj, checkinItem) => {
    const remaining = getProfessorPendingCheckins(profObj).filter(c => c.id !== checkinItem.id);
    await saveProfessor(
      { ...profObj, pendingTeacherCheckins: remaining, pendingTeacherCheckin: remaining[0] || null },
      { type: 'RECUSA_AULA_PROF', description: `recusou check-in de aula de ${profObj.name} (${checkinItem.date} • ${checkinItem.label})` }
    );
    notifyInfoToast(`Check-in de ${profObj.name} (${checkinItem.date}) recusado.`);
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
    const queue = getProfessorPendingCheckins(prof);
    const mergedProf = existing
      ? { ...existing, ...prof, pendingTeacherCheckins: queue, pendingTeacherCheckin: queue[0] || null, adminPermissions: getNormalizedAdminPermissions(prof) }
      : { ...prof, pendingTeacherCheckins: queue, pendingTeacherCheckin: queue[0] || null, adminPermissions: getNormalizedAdminPermissions(prof) };
    const nextProfs = professorsRef.current.some(x => x.id === mergedProf.id) ? professorsRef.current.map(x => x.id === mergedProf.id ? mergedProf : x) : [...professorsRef.current, mergedProf];
    professorsRef.current = nextProfs;
    setProfessors(nextProfs);
    if (supabase) {
      const { error } = await supabase.from('krya_professors').upsert({ id: mergedProf.id, data: mergedProf });
      if (error) await supabase.from('krya_professors').upsert(mergedProf);
    }
    if (auditMeta?.description) await recordAuditLog(auditMeta.type || 'EQUIPE', `${actorName} ${auditMeta.description}`);
  };

  const deleteProfessor = async (profId) => {
    const targetProf = professorsRef.current.find(p => p.id === profId);
    const nextProfs = professorsRef.current.filter(x => x.id !== profId);
    professorsRef.current = nextProfs;
    setProfessors(nextProfs);
    if (supabase) await supabase.from('krya_professors').delete().eq('id', profId);
    if (targetProf) await recordAuditLog('EXCLUSAO_EQUIPE', `${actorName} excluiu ${targetProf.name} (${getStaffRoleLabel(targetProf.role)})`);
  };

  const savePreReg = async (pr) => {
    const normalized = { ...pr, used: isPreRegUsed(pr.used) };
    setPreRegs(prev => dedupePreRegs(prev.some(x => x.token === normalized.token) ? prev.map(x => x.token === normalized.token ? normalized : x) : [normalized, ...prev]));
    if (supabase) {
      const { error } = await supabase.from(PREREGS_TABLE).upsert({ token: normalized.token, name: normalized.name, phone: normalized.phone, email: normalized.email, used: normalized.used });
      if (error) await supabase.from(PREREGS_TABLE).upsert({ token: normalized.token, data: normalized });
    }
  };

  const deletePreReg = async (token) => {
    const targetPr = preRegs.find(p => p.token === token);
    setPreRegs(prev => prev.filter(x => x.token !== token));
    if (supabase) await supabase.from(PREREGS_TABLE).delete().eq('token', token);
    if (targetPr) await recordAuditLog('EXCLUSAO_PRE_CADASTRO', `${actorName} excluiu o pré-cadastro de ${targetPr.name} (${targetPr.token})`);
  };

  const openAdminStudentFicha = (targetStudent) => {
    const eff = getEffectiveFinancialState(targetStudent, students, config.dueToleranceDays);
    const counts = deriveCountsFromPlanId(targetStudent.familyPlanId, targetStudent.category);
    pushNavState({ modal: 'student', id: targetStudent.id });
    setEditingStudent({ ...targetStudent, paymentStatus: eff.paymentStatus, familyAdults: targetStudent.familyAdults ?? counts.adults, familyKids: targetStudent.familyKids ?? counts.kids });
    setConfirmDelete(false);
  };

  const activateStudentFromPreReg = async (pr) => {
    const code = generateUniqueStudentCode(pr.name, 26, students, pr.generatedCode);
    const generatedPass = String(Math.floor(100000 + Math.random() * 900000));
    const newStudent = {
      id: generateUniqueId(code), code, password: generatedPass, name: pr.name, email: pr.email || '', phone: pr.phone || '',
      birthDate: '2000-01-01', age: 26, category: 'Adultos (16+)', beltId: 'branca', degrees: 0, classesInCurrentDegree: 0,
      monthsInBelt: 0, behavioral: { rel: false, comp: false, notas: false, hab: false }, guardianName: '', guardianFullName: '',
      guardianCpf: '', guardianRg: '', guardianPhone: '', studentConductAgreed: true, hasSpecialCondition: false, specialConditionDesc: '',
      medicalReportPhoto: '', medicalReportDeadlineMs: null, address: 'Porto Alegre, RS', dueDay: 5, fee: config.adultFee,
      creditBalance: 0, lastPaidDate: '', lastPaidAmount: '', paymentStatus: 'Pendente', paidCompetence: '', pendingPaymentMethod: '',
      lastPaymentMethod: '', status: 'Ativo', familyRole: 'individual', familyPlanId: '', familyAdults: 0, familyKids: 0, familyTitularId: '', familyMembersNote: '',
      familyRequest: null, pendingCheckin: null, pendingCheckins: [], attendanceHistory: [], referredByCode: (pr.referredByCode || '').trim().toUpperCase(),
      isPromotedAdmin: false, adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS }, photo: '', facePhotos: [], faceDescriptors: []
    };
    await saveStudent(newStudent, { type: 'ATIVACAO_ALUNO', description: `ativou a ficha do aluno ${newStudent.name} (${newStudent.code}) via pré-cadastro ${pr.token}` });
    await savePreReg({ ...pr, used: true, generatedCode: code });
    setEditingPreReg(null);
    setConfirmDelete(false);
    openAdminStudentFicha(newStudent);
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
      if (typeof window !== 'undefined' && window.location.search.includes('token=')) window.history.replaceState({}, '', window.location.pathname);
    } catch {}
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setLoginError(''); setPromotedPanelMode('student'); setStudentTab('inicio'); setTeamSearch('');
    setAdminView('menu'); setAdminGlobalSearch(''); setAdminOnlyPendingFilter(false); setCreatedPreRegShare(null);
    const user = loginInput.trim(), pass = passInput.trim();
    if (!user || !pass) { setLoginError('Informe seu login/código/e-mail e senha para entrar.'); return; }
    if (user.toLowerCase() === 'master' && pass === config.masterPass) { setLoggedProfId(null); setRole('master'); setActiveTab('alunos'); setSelectedFolder(null); return; }
    if (user.toLowerCase() === (config.totemLogin || 'totem').toLowerCase() && pass === (config.totemPass || 'totem123')) {
      setLoggedProfId(null); setLoggedStudentId(null); setRole('totem'); return;
    }
    const foundStaff = professors.find(p => p.login && p.login.toLowerCase() === user.toLowerCase() && p.password === pass);
    if (foundStaff) {
      setLoggedProfId(foundStaff.id);
      if (foundStaff.role === 'admin' || foundStaff.role === 'reception_admin') { setRole(foundStaff.role); setAdminView('menu'); setActiveTab('alunos'); setSelectedFolder(null); }
      else { setProfTab('chamada'); setRole('prof'); }
      return;
    }
    if (user.toLowerCase() === 'admin' && pass === config.adminPass) { setLoggedProfId(null); setRole('admin'); setAdminView('menu'); setActiveTab('alunos'); setSelectedFolder(null); return; }
    if (user.toLowerCase() === 'prof' && pass === config.profPass) { setLoggedProfId(null); setProfTab('chamada'); setRole('prof'); return; }
    const found = students.find(s => s.code.toLowerCase() === user.toLowerCase() || (s.email && s.email.toLowerCase() === user.toLowerCase()));
    if (found && pass === found.password) { setLoggedStudentId(found.id); setPromotedPanelMode('student'); setStudentTab('inicio'); setAdminView('menu'); setRole('student'); return; }
    setLoginError('Login ou senha inválidos. Verifique seu código de aluno ou senha da equipe.');
  };

  const handleRecoverPassword = async (e) => {
    e.preventDefault();
    setForgotError(''); setRecoveredStudent(null);
    const emailClean = forgotEmail.trim().toLowerCase(), verifierClean = forgotVerifier.trim();
    if (!emailClean || !verifierClean) return;
    setSearchingRecovery(true);
    try {
      let candidates = students.filter(s => s.email && s.email.trim().toLowerCase() === emailClean);
      if (candidates.length === 0 && supabase) {
        const { data } = await supabase.from('krya_students').select('*');
        if (data?.length) {
          const parsedAll = data.map(extractRecord).filter(Boolean);
          setStudents(parsedAll);
          candidates = parsedAll.filter(s => s.email && s.email.trim().toLowerCase() === emailClean);
        }
      }
      const found = candidates.find(s => {
        const last4 = (s.phone || '').replace(/\D/g, '').slice(-4);
        return (s.birthDate && s.birthDate === verifierClean) || (last4.length === 4 && verifierClean.replace(/\D/g, '') === last4);
      });
      if (found) setRecoveredStudent(found);
      else setForgotError('Dados não conferem. Confira o e-mail e a data de nascimento (AAAA-MM-DD) ou os 4 últimos dígitos do WhatsApp.');
    } finally { setSearchingRecovery(false); }
  };

  const handleCreatePreReg = async (e) => {
    e.preventDefault();
    if (!newPreName.trim()) return;
    const pr = { token: 'KRYA-' + Math.floor(1000 + Math.random() * 9000), name: newPreName.trim(), phone: newPrePhone.trim(), email: newPreEmail.trim(), createdAt: new Date().toLocaleDateString('pt-BR'), used: false };
    await savePreReg(pr);
    await recordAuditLog('PRE_CADASTRO', `${actorName} gerou pré-cadastro para ${pr.name} (${pr.token})`);
    setNewPreName(''); setNewPrePhone(''); setNewPreEmail(''); setShowPreRegModal(false);
    if (role === 'admin' || role === 'reception_admin' || (role === 'student' && promotedPanelMode === 'admin')) { setCreatedPreRegShare(pr); setAdminView('menu'); }
    else { setActiveTab('precadastro'); setSelectedFolder(null); notifyInfoToast(`Pré-cadastro criado para ${pr.name}!`); }
  };

  const handleCepLookup = async (cepVal) => {
    const clean = cepVal.replace(/\D/g, '');
    setCompCep(clean);
    if (clean.length === 8) {
      try {
        const data = await (await fetch(`https://viacep.com.br/ws/${clean}/json/`)).json();
        if (!data.erro) setCompAddress(`${data.logradouro}, ${data.bairro} - ${data.localidade}/${data.uf}`);
      } catch {}
    }
  };

  const handleFinishPreReg = async (e) => {
    e.preventDefault();
    if (!compBirth || !compAcceptedTerms) return;
    const age = calculateAge(compBirth);
    if (age === null) return;
    const isMinor = age < 18;
    if (isMinor && (!compGuardianName.trim() || !isValidCpfInput(compGuardianCpf) || !isValidRgInput(compGuardianRg) || !compGuardianPhone.trim() || !compStudentConductAgreed)) return;
    if (compHasSpecialCondition && !compSpecialConditionDesc.trim()) return;
    const calcFamily = calculateFamilyPlanPricing({ adults: compFamilyAdults, kids: compFamilyKids, adultFee: config.adultFee, kidsFee: config.kidsFee });
    if (compWantFamily && (!calcFamily.isValidFamily || !compFamilyMembers.trim())) return;

    const pr = preRegs.find(p => p.token === activePreRegToken) || urlPreRegFallback || (activePreRegToken ? { token: activePreRegToken, name: compName, phone: compPhone, email: compEmail, referredByCode: compReferredByCode, used: false } : null);
    if (!pr || isPreRegUsed(pr.used) || submittingPreReg) return;

    setSubmittingPreReg(true);
    try {
      const finalName = compName.trim() || pr.name || 'Aluno Krya';
      const finalPhone = compPhone.trim() || pr.phone || '';
      const finalEmail = compEmail.trim() || pr.email || '';
      const cleanRefCode = (compReferredByCode || pr.referredByCode || '').trim().toUpperCase();
      const category = getCategoryFromAge(age, compBirth);
      const fee = category === 'Adultos (16+)' ? config.adultFee : config.kidsFee;
      const code = generateUniqueStudentCode(finalName, age, students);
      const generatedPass = String(Math.floor(100000 + Math.random() * 900000));
      const nowMs = Date.now();
      const deadlineMs = compHasSpecialCondition ? nowMs + MEDICAL_REPORT_GRACE_DAYS * 24 * 60 * 60 * 1000 : null;
      const guardianCleanName = compGuardianName.trim();

      const newStudent = {
        id: generateUniqueId(code), code, password: generatedPass, name: finalName, email: finalEmail, phone: finalPhone,
        birthDate: compBirth, age, category, beltId: 'branca', degrees: 0, classesInCurrentDegree: 0, monthsInBelt: 0,
        behavioral: { rel: false, comp: false, notas: false, hab: false },
        guardianName: isMinor ? guardianCleanName : '', guardianFullName: isMinor ? guardianCleanName : '',
        guardianCpf: isMinor ? compGuardianCpf.trim() : '', guardianRg: isMinor ? compGuardianRg.trim() : '',
        guardianPhone: isMinor ? compGuardianPhone.trim() : '', studentConductAgreed: isMinor ? Boolean(compStudentConductAgreed) : true,
        hasSpecialCondition: Boolean(compHasSpecialCondition), specialConditionDesc: compHasSpecialCondition ? compSpecialConditionDesc.trim() : '',
        medicalReportPhoto: compHasSpecialCondition ? compMedicalReportPhoto : '', medicalReportDeadlineMs: deadlineMs,
        address: `${compAddress}${compNumber ? ', nº ' + compNumber : ''}`, dueDay: Number(compDueDay), fee,
        creditBalance: 0, lastPaidDate: '', lastPaidAmount: '', paymentStatus: 'Pendente', paidCompetence: '',
        pendingPaymentMethod: '', lastPaymentMethod: '', status: 'Ativo', familyRole: 'individual', familyPlanId: '',
        familyAdults: 0, familyKids: 0, familyTitularId: '', familyMembersNote: '',
        familyRequest: compWantFamily ? { planId: calcFamily.planId, adults: compFamilyAdults, kids: compFamilyKids, calculatedFee: calcFamily.finalFee, membersText: compFamilyMembers.trim(), status: 'pending' } : null,
        referredByCode: cleanRefCode,
        pendingCheckin: null, pendingCheckins: [], attendanceHistory: [], isPromotedAdmin: false, adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
        termsAccepted: true, termsAcceptedAt: new Date(nowMs).toLocaleString('pt-BR'), termsAcceptedIso: new Date(nowMs).toISOString(),
        termsAcceptedBy: isMinor ? `${guardianCleanName} (Responsável) + ${finalName} (Aluno/Juvenil)` : finalName, photo: compPhoto,
        facePhotos: [], faceDescriptors: []
      };

      await saveStudent(newStudent, {
        type: 'CADASTRO_ALUNO',
        description: `concluiu o cadastro do aluno ${newStudent.name} (${newStudent.code})${cleanRefCode ? ` [Indicado por ${cleanRefCode}]` : ''}${compWantFamily ? ` [Solicitou ${calcFamily.label} — R$ ${calcFamily.finalFee},00: ${compFamilyMembers.trim()}]` : ''}`
      });
      await savePreReg({ ...pr, name: finalName, phone: finalPhone, email: finalEmail, referredByCode: cleanRefCode, used: true, generatedCode: code });
      setCompletedCredentials({ name: newStudent.name, phone: newStudent.phone, guardianPhone: newStudent.guardianPhone, isMinor, code, password: generatedPass, studentId: newStudent.id });
    } finally { setSubmittingPreReg(false); }
  };

  const searchNorm = normalizeSearchText(search);
  const adminGlobalSearchNorm = normalizeSearchText(adminGlobalSearch);
  const teamSearchNorm = normalizeSearchText(teamSearch);
  const currentCompetence = getCurrentCompetence();

  const isMaster = role === 'master';
  const isReceptionAdmin = role === 'reception_admin';
  const isStandardAdmin = role === 'admin';
  const currentAdminPerms = isStandardAdmin ? getNormalizedAdminPermissions(currentProfessor) : isPromotedStudentAdmin ? getNormalizedAdminPermissions(currentStudent) : null;

  const canManageAll = isMaster || isReceptionAdmin;
  const canDeleteStudentItem = isMaster || isReceptionAdmin || Boolean(currentAdminPerms?.deleteStudents);
  const canGraduateStudentItem = isMaster || isReceptionAdmin || Boolean(currentAdminPerms?.graduateStudents);
  const canConfirmCheckins = isMaster || isReceptionAdmin || Boolean(currentAdminPerms?.confirmCheckins);
  const canEditFee = isMaster || isReceptionAdmin || Boolean(currentAdminPerms?.editFees);
  const canManageFinanceActions = isMaster || isReceptionAdmin || Boolean(currentAdminPerms?.manageFinance);
  const canDeletePreReg = isMaster || isReceptionAdmin || Boolean(currentAdminPerms?.deletePreRegs);

  const renderFeedbackBanners = () => (
    <>
      {toastMessage && <div className="bg-emerald-950/80 border border-emerald-500/60 text-emerald-200 rounded-2xl p-3 text-xs font-semibold">{toastMessage}</div>}
      {syncAlert && <div className="bg-red-950/80 border border-red-600/60 text-red-200 rounded-2xl p-3 text-xs">{syncAlert}</div>}
    </>
  );

  const renderInstallModal = () => showInstallModal && (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base text-amber-400 flex items-center gap-2"><Download className="w-4 h-4" /> Instalar App Krya BJJ</h3>
          <button type="button" onClick={() => setShowInstallModal(false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
        {isIOS ? (
          <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-200">
            <li>Toque em <strong>Compartilhar</strong> na barra inferior do Safari.</li>
            <li>Toque em <strong>Adicionar à Tela de Início</strong>.</li>
            <li>Confirme em <strong>Adicionar</strong>.</li>
          </ol>
        ) : (
          <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-200">
            <li>Toque nos <strong>3 pontinhos (⋮)</strong> no canto superior direito.</li>
            <li>Toque em <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.</li>
          </ol>
        )}
        <button type="button" onClick={() => setShowInstallModal(false)} className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Entendi</button>
      </div>
    </div>
  );

  const renderBirthdayBanner = (showUpcoming = false) => {
    if (todayBirthdays.length === 0 && (!showUpcoming || upcomingBirthdays.length === 0)) return null;
    return (
      <div className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-3.5 space-y-2.5">
        {todayBirthdays.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-black text-amber-300 uppercase tracking-wider">🎂 {todayBirthdays.length === 1 ? 'Aniversariante do Dia!' : `Aniversariantes do Dia (${todayBirthdays.length})!`}</div>
            {todayBirthdays.map(st => (
              <div key={st.id} className="bg-slate-900/90 border border-amber-500/30 rounded-xl p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-sm text-white truncate">{st.name} <span className="text-amber-400">({getTurningAge(st.birthDate, st.age)} anos)</span></div>
                  <div className="text-[11px] text-slate-400 truncate">{st.category}</div>
                </div>
                <a href={buildBirthdayWhatsAppLink(st)} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs shrink-0">Mandar Parabéns</a>
              </div>
            ))}
          </div>
        )}
        {showUpcoming && upcomingBirthdays.length > 0 && (
          <div className={todayBirthdays.length > 0 ? 'pt-2 border-t border-amber-500/20' : ''}>
            <div className="text-[11px] font-bold text-slate-300 mb-1">🎉 Próximos 7 dias:</div>
            <div className="flex flex-wrap gap-1.5">
              {upcomingBirthdays.map(({ student: st, days }) => (
                <span key={st.id} className="text-[11px] bg-slate-900 border border-slate-700 text-slate-200 px-2.5 py-1 rounded-lg">
                  <strong>{st.name.split(' ')[0]}</strong> • {formatBirthDayMonth(st.birthDate)} ({days === 1 ? 'amanhã' : `em ${days}d`})
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderAdminStudentCard = (targetStudent) => {
    const fin = getEffectiveFinancialState(targetStudent, students, config.dueToleranceDays);
    return (
      <div
        key={targetStudent.id}
        onClick={() => openAdminStudentFicha(targetStudent)}
        className={`w-full bg-slate-900 hover:bg-slate-800/90 border rounded-2xl p-3.5 flex items-center justify-between gap-2.5 text-left transition cursor-pointer ${
          fin.isBlocked || fin.paymentStatus !== 'Em dia' ? 'border-amber-500/40' : 'border-slate-800 hover:border-amber-500/50'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {targetStudent.photo ? <img src={targetStudent.photo} alt={targetStudent.name} className="w-12 h-12 rounded-full object-cover border border-amber-500/30 shrink-0" /> : <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center font-bold text-amber-400 shrink-0">{targetStudent.name[0]}</div>}
          <div className="min-w-0 flex-1">
            <div className="font-bold text-sm text-white truncate flex items-center gap-1.5 hover:text-amber-300">
              <span className="truncate underline decoration-amber-500/40 underline-offset-2">{targetStudent.name}</span>
              {targetStudent.isPromotedAdmin && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">Admin</span>}
              {targetStudent.familyRequest?.status === 'pending' && <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/40 shrink-0">Família</span>}
              {isBirthdayToday(targetStudent.birthDate) && <span>🎂</span>}
            </div>
            <div className="text-xs text-slate-400 truncate">{targetStudent.code} • Faixa {targetStudent.beltId} ({targetStudent.degrees}º) • {fin.isDependent ? `Dependente de ${fin.titular.name}` : `Venc. dia ${targetStudent.dueDay}`}</div>
            <div className="flex flex-wrap gap-1 mt-1">
              {fin.isBlocked && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">{fin.isOverdue ? 'Mensalidade Vencida' : 'Bloqueado / Inativo'}</span>}
              {targetStudent.hasSpecialCondition && !fin.hasMedicalReport && <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${fin.medicalReportExpired ? 'bg-red-500/20 text-red-300 border-red-500/30' : 'bg-amber-500/20 text-amber-300 border-amber-500/30'}`}>{fin.medicalReportExpired ? 'Laudo Vencido' : `Laudo (${fin.medicalReportDaysRemaining}d)`}</span>}
              {!targetStudent.termsAccepted && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">Termo Pendente</span>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${fin.paymentStatus === 'Em dia' ? 'bg-emerald-500/15 text-emerald-400' : fin.paymentStatus === 'Vencido' ? 'bg-red-500/20 text-red-300 border border-red-500/40' : fin.paymentStatus === 'Aguardando aprovação' ? 'bg-blue-500/15 text-blue-300' : 'bg-amber-500/15 text-amber-300'}`}>
            {fin.paymentStatus === 'Aguardando aprovação' ? 'Em análise' : fin.paymentStatus}
          </span>
          <button type="button" title="Abrir ficha cadastral do aluno" onClick={(e) => { e.stopPropagation(); openAdminStudentFicha(targetStudent); }} className="p-2.5 rounded-xl bg-slate-800 hover:bg-amber-500 text-amber-400 hover:text-slate-950 border border-slate-700 transition"><Settings className="w-4 h-4" /></button>
        </div>
      </div>
    );
  };

  const renderSharedManagementModals = () => (
    <>
      {showPreRegModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleCreatePreReg} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
            <h3 className="font-bold text-base text-white">Novo Pré-Cadastro (Gerar Link)</h3>
            <input type="text" required placeholder="Nome completo do aluno" value={newPreName} onChange={(e) => setNewPreName(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm" />
            <input type="text" required placeholder="Telefone / WhatsApp" value={newPrePhone} onChange={(e) => setNewPrePhone(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm" />
            <input type="email" required placeholder="E-mail" value={newPreEmail} onChange={(e) => setNewPreEmail(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm" />
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setShowPreRegModal(false)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold">Cancelar</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">Gerar Link</button>
            </div>
          </form>
        </div>
      )}

      {editingPreReg && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <form onSubmit={async (e) => { e.preventDefault(); await savePreReg({ ...editingPreReg }); await recordAuditLog('PRE_CADASTRO', `${actorName} editou o pré-cadastro de ${editingPreReg.name} (${editingPreReg.token})`); setEditingPreReg(null); setConfirmDelete(false); }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
            <div className="flex items-center justify-between"><h3 className="font-bold text-base text-amber-400">Ficha de Pré-Cadastro</h3><button type="button" onClick={() => { setEditingPreReg(null); setConfirmDelete(false); }} className="p-1.5 rounded-lg bg-slate-800 text-slate-400"><X className="w-4 h-4" /></button></div>
            <div className="space-y-2.5 text-xs">
              <input type="text" required value={editingPreReg.name || ''} onChange={(e) => setEditingPreReg({ ...editingPreReg, name: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
              <input type="text" value={editingPreReg.phone || ''} onChange={(e) => setEditingPreReg({ ...editingPreReg, phone: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
              <input type="email" value={editingPreReg.email || ''} onChange={(e) => setEditingPreReg({ ...editingPreReg, email: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
            </div>
            <div className="pt-2 space-y-2">
              <a href={buildPreRegWhatsAppLink(editingPreReg)} target="_blank" rel="noreferrer" className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs block text-center">Enviar Link no WhatsApp</a>
              <button type="button" onClick={() => activateStudentFromPreReg(editingPreReg)} className="w-full py-2.5 rounded-xl bg-slate-800 text-emerald-300 font-bold text-xs">Ativar Ficha Direto Aqui</button>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Salvar Alterações</button>
              {canDeletePreReg && <button type="button" onClick={async () => { await deletePreReg(editingPreReg.token); setEditingPreReg(null); }} className="w-full py-2 rounded-xl bg-red-950/60 text-red-300 font-bold text-xs">Excluir Pré-Cadastro</button>}
            </div>
          </form>
        </div>
      )}

      {editingStudent && (() => {
        const isEditingOwnAdminProfile = Boolean(isAnyAdminSession && currentStudent?.id === editingStudent.id);
        const editCalcFamily = calculateFamilyPlanPricing({ adults: editingStudent.familyAdults ?? 0, kids: editingStudent.familyKids ?? 0, adultFee: config.adultFee, kidsFee: config.kidsFee, planId: editingStudent.familyPlanId });
        const linkedDependentsCount = students.filter(s => s.familyRole === 'dependente' && s.familyTitularId === editingStudent.id).length;
        const expectedDependentsCount = Math.max(0, (editCalcFamily.totalPeople || 0) - 1);

        return (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!isValidPasswordInput(editingStudent.password)) { notifySyncError('A senha do aluno deve ter pelo menos 4 caracteres.'); return; }
                const roleFam = editingStudent.familyRole || 'individual';
                const titularId = roleFam === 'dependente' ? (editingStudent.familyTitularId || '') : '';
                if (roleFam === 'dependente' && !titularId) { notifySyncError('Selecione o irmão/aluno titular responsável pelo pagamento.'); return; }
                if (roleFam === 'titular' && !editCalcFamily.isValidFamily) { notifySyncError('O Plano Familiar exige pelo menos 2 pessoas (Adultos + Kids).'); return; }
                const isPaidNow = editingStudent.paymentStatus === 'Em dia';
                const nowDate = new Date();
                const nextPaidComp = isPaidNow ? currentCompetence : '';
                const nextLastPaidDate = isPaidNow
                  ? (editingStudent.lastPaidDate && editingStudent.lastPaidDate.startsWith(currentCompetence)
                      ? editingStudent.lastPaidDate
                      : nowDate.toISOString().slice(0, 10))
                  : '';
                const nextUnblockedCycleKey = isPaidNow ? getDueCycleKey(editingStudent.dueDay, nowDate) : '';
                const nextPendingMethod = isPaidNow ? '' : (editingStudent.pendingPaymentMethod || '');
                const prevSt = studentsRef.current.find(s => s.id === editingStudent.id);
                const beltChanged = prevSt && prevSt.beltId !== editingStudent.beltId;
                const lockedClasses = isEditingOwnAdminProfile ? Math.min(Number(editingStudent.classesInCurrentDegree) || 0, Number(prevSt?.classesInCurrentDegree) || 0) : (Number(editingStudent.classesInCurrentDegree) || 0);

                await saveStudent(
                  {
                    ...editingStudent,
                    password: String(editingStudent.password).trim(),
                    age: calculateAge(editingStudent.birthDate) ?? editingStudent.age ?? 18,
                    degrees: Number(editingStudent.degrees) || 0,
                    classesInCurrentDegree: lockedClasses,
                    familyRole: roleFam,
                    familyTitularId: titularId,
                    familyAdults: roleFam === 'titular' ? (Number(editingStudent.familyAdults) || 0) : 0,
                    familyKids: roleFam === 'titular' ? (Number(editingStudent.familyKids) || 0) : 0,
                    familyPlanId: roleFam === 'titular' ? editCalcFamily.planId : '',
                    fee: roleFam === 'dependente' ? 0 : (Number(editingStudent.fee) || 0),
                    creditBalance: roleFam === 'dependente' ? 0 : Math.max(0, Number(editingStudent.creditBalance) || 0),
                    dueDay: Number(editingStudent.dueDay) || 5,
                    paidCompetence: nextPaidComp,
                    lastPaidDate: nextLastPaidDate,
                    lastUnblockedCycleKey: nextUnblockedCycleKey,
                    pendingPaymentMethod: nextPendingMethod,
                    isPromotedAdmin: Boolean(editingStudent.isPromotedAdmin),
                    adminPermissions: getNormalizedAdminPermissions(editingStudent)
                  },
                  { type: beltChanged ? 'TROCA_FAIXA' : 'EDICAO_ALUNO', description: `atualizou a ficha do aluno ${editingStudent.name} (${editingStudent.code})` }
                );
                setEditingStudent(null); setConfirmDelete(false);
                notifyInfoToast(`Ficha de ${editingStudent.name} salva!`);
              }}
              className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-md w-full space-y-3 my-auto max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between"><h3 className="font-bold text-base text-amber-400 flex items-center gap-2"><Settings className="w-4 h-4" /> Ficha Cadastral do Aluno</h3><button type="button" onClick={() => { setEditingStudent(null); setConfirmDelete(false); }} className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"><X className="w-4 h-4" /></button></div>
              {isEditingOwnAdminProfile && <div className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-2.5 text-[11px] text-amber-200">Como administrador, você não pode acrescentar aulas nem confirmar/recusar a própria presença.</div>}

              {editingStudent.familyRequest?.status === 'pending' && (() => {
                const reqCounts = deriveCountsFromPlanId(editingStudent.familyRequest.planId, editingStudent.category);
                const reqAdults = editingStudent.familyRequest.adults ?? reqCounts.adults;
                const reqKids = editingStudent.familyRequest.kids ?? reqCounts.kids;
                const reqCalc = calculateFamilyPlanPricing({ adults: reqAdults, kids: reqKids, adultFee: config.adultFee, kidsFee: config.kidsFee, planId: editingStudent.familyRequest.planId });
                return (
                  <div className="bg-blue-950/60 border border-blue-500/40 rounded-2xl p-3 space-y-2 text-xs">
                    <div className="font-bold text-blue-300">Solicitação de Plano Familiar Pendente</div>
                    <div className="text-slate-200">Formação: <strong>{reqCalc.label}</strong> — <strong className="text-emerald-400">R$ {reqCalc.finalFee},00</strong></div>
                    <div className="text-slate-300">Irmão / Familiares: <strong>{editingStudent.familyRequest.membersText}</strong></div>
                    <div className="flex gap-2 pt-1">
                      <button type="button" onClick={async () => { const updated = { ...editingStudent, familyRole: 'titular', familyPlanId: reqCalc.planId, familyAdults: reqAdults, familyKids: reqKids, familyMembersNote: editingStudent.familyRequest.membersText, fee: reqCalc.finalFee, familyRequest: null }; setEditingStudent(updated); await saveStudent(updated, { type: 'PLANO_FAMILIAR', description: `aprovou o ${reqCalc.label} (R$ ${reqCalc.finalFee},00) de ${editingStudent.name} (${editingStudent.code})` }); notifyInfoToast('Plano Familiar aprovado!'); }} className="flex-1 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black">Aprovar Plano (R$ {reqCalc.finalFee},00)</button>
                      <button type="button" onClick={async () => { const updated = { ...editingStudent, familyRequest: null }; setEditingStudent(updated); await saveStudent(updated, { type: 'PLANO_FAMILIAR', description: `recusou o Plano Familiar de ${editingStudent.name} (${editingStudent.code})` }); }} className="px-3 py-2 rounded-xl bg-red-950/70 text-red-300 font-bold">Recusar</button>
                    </div>
                  </div>
                );
              })()}

              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 space-y-2 text-xs">
                <div className="font-bold text-amber-300">Vínculo Familiar & Responsável pelo Pagamento</div>
                <select value={editingStudent.familyRole || 'individual'} onChange={(e) => {
                  const nextRole = e.target.value;
                  if (nextRole === 'titular') {
                    const initAdults = editingStudent.familyAdults ?? 1;
                    const initKids = editingStudent.familyKids ?? 2;
                    const calc = calculateFamilyPlanPricing({ adults: initAdults, kids: initKids, adultFee: config.adultFee, kidsFee: config.kidsFee });
                    setEditingStudent({ ...editingStudent, familyRole: 'titular', familyTitularId: '', familyAdults: initAdults, familyKids: initKids, familyPlanId: calc.planId, fee: calc.isValidFamily ? calc.finalFee : editingStudent.fee });
                  } else if (nextRole === 'dependente') {
                    const firstOther = students.find(s => s.id !== editingStudent.id);
                    setEditingStudent({ ...editingStudent, familyRole: 'dependente', familyTitularId: editingStudent.familyTitularId || firstOther?.id || '', fee: 0 });
                  } else {
                    const defaultFee = editingStudent.category === 'Adultos (16+)' ? config.adultFee : config.kidsFee;
                    setEditingStudent({ ...editingStudent, familyRole: 'individual', familyTitularId: '', familyPlanId: '', familyAdults: 0, familyKids: 0, fee: defaultFee });
                  }
                }} className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm">
                  <option value="individual">Individual (Paga sozinho)</option>
                  <option value="titular">Titular do Plano Familiar (Responsável pelo pagamento)</option>
                  <option value="dependente">Dependente / Irmão (Pagamento fica no titular)</option>
                </select>

                {(editingStudent.familyRole || 'individual') === 'titular' && (
                  <>
                    <FamilyCalculatorBox
                      adults={editingStudent.familyAdults ?? 0} kids={editingStudent.familyKids ?? 0}
                      adultFee={config.adultFee} kidsFee={config.kidsFee}
                      onChangeAdults={(nextA) => { const calc = calculateFamilyPlanPricing({ adults: nextA, kids: editingStudent.familyKids ?? 0, adultFee: config.adultFee, kidsFee: config.kidsFee }); setEditingStudent({ ...editingStudent, familyAdults: nextA, familyPlanId: calc.planId, fee: calc.isValidFamily ? calc.finalFee : editingStudent.fee }); }}
                      onChangeKids={(nextK) => { const calc = calculateFamilyPlanPricing({ adults: editingStudent.familyAdults ?? 0, kids: nextK, adultFee: config.adultFee, kidsFee: config.kidsFee }); setEditingStudent({ ...editingStudent, familyKids: nextK, familyPlanId: calc.planId, fee: calc.isValidFamily ? calc.finalFee : editingStudent.fee }); }}
                    />
                    <div className="text-[11px] text-slate-300 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2">Dependentes vinculados: <strong className={linkedDependentsCount === expectedDependentsCount ? 'text-emerald-400' : 'text-amber-300'}>{linkedDependentsCount} de {expectedDependentsCount}</strong> vaga(s) adicional(is) do plano.</div>
                  </>
                )}

                {(editingStudent.familyRole || 'individual') === 'dependente' && (
                  <select value={editingStudent.familyTitularId || ''} onChange={(e) => setEditingStudent({ ...editingStudent, familyTitularId: e.target.value })} className="w-full bg-slate-900 border border-emerald-500/40 rounded-xl px-3 py-2 text-sm">
                    <option value="">Selecione o irmão titular...</option>
                    {students.filter(s => s.id !== editingStudent.id).map(s => <option key={s.id} value={s.id}>{s.name} ({s.code} • R$ {s.fee},00)</option>)}
                  </select>
                )}
              </div>

              {isMaster && (
                <div className="bg-slate-950 border border-amber-500/40 rounded-2xl p-3 space-y-2.5">
                  <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5"><ShieldCheck className="w-4 h-4" /> {editingStudent.isPromotedAdmin ? 'Perfil Promovido a Admin' : 'Acesso Administrativo do Aluno'}</div>
                  <button type="button" onClick={async () => { const nextPromoted = !editingStudent.isPromotedAdmin; const updatedSt = { ...editingStudent, isPromotedAdmin: nextPromoted, adminPermissions: getNormalizedAdminPermissions(editingStudent) }; setEditingStudent(updatedSt); await saveStudent(updatedSt, { type: 'PROMOCAO_ADMIN', description: `${nextPromoted ? 'promoveu' : 'removeu promoção de Admin de'} ${editingStudent.name} (${editingStudent.code})` }); notifyInfoToast(nextPromoted ? `${editingStudent.name} promovido a Admin!` : 'Promoção removida.'); }} className={`w-full py-2 rounded-xl text-xs font-black ${editingStudent.isPromotedAdmin ? 'bg-red-950/70 text-red-200 border border-red-700/60' : 'bg-amber-500 text-slate-950'}`}>{editingStudent.isPromotedAdmin ? 'Remover Promoção de Admin' : 'Promover Perfil para Admin'}</button>
                  {editingStudent.isPromotedAdmin && (() => {
                    const perms = getNormalizedAdminPermissions(editingStudent);
                    return (
                      <div className="space-y-1.5 pt-1 border-t border-slate-800">
                        <div className="text-[11px] font-bold text-amber-400">Permissões do Painel Admin (Sim / Não)</div>
                        {ADMIN_PERMISSION_OPTIONS.map(opt => (
                          <div key={opt.key} className="flex items-center justify-between bg-slate-900 px-3 py-1.5 rounded-xl text-[11px]">
                            <span>{opt.label}</span>
                            <button type="button" onClick={() => setEditingStudent({ ...editingStudent, adminPermissions: { ...perms, [opt.key]: !perms[opt.key] } })} className={`px-2 py-0.5 rounded font-bold ${perms[opt.key] ? 'bg-emerald-500 text-slate-950' : 'bg-red-500 text-white'}`}>{perms[opt.key] ? 'Sim' : 'Não'}</button>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              )}

              <div className="space-y-2.5 text-xs">
                <div><label className="text-slate-400 block mb-1">Nome Completo</label><input type="text" required value={editingStudent.name} onChange={(e) => setEditingStudent({ ...editingStudent, name: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="text-slate-400 block mb-1">Login / Código</label><input type="text" required value={editingStudent.code} onChange={(e) => setEditingStudent({ ...editingStudent, code: e.target.value.toUpperCase() })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono" /></div>
                  <div><label className="text-slate-400 block mb-1">Senha (mín. 4)</label><input type="text" required value={editingStudent.password} onChange={(e) => setEditingStudent({ ...editingStudent, password: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono" /></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="text-slate-400 block mb-1">WhatsApp</label><input type="text" value={editingStudent.phone || ''} onChange={(e) => setEditingStudent({ ...editingStudent, phone: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
                  <div><label className="text-slate-400 block mb-1">E-mail</label><input type="email" value={editingStudent.email || ''} onChange={(e) => setEditingStudent({ ...editingStudent, email: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="text-slate-400 block mb-1">Data de Nascimento</label><input type="date" value={editingStudent.birthDate || ''} onChange={(e) => { const birthDate = e.target.value; const age = calculateAge(birthDate) ?? editingStudent.age ?? 18; setEditingStudent({ ...editingStudent, birthDate, age, category: getCategoryFromAge(age, birthDate) }); }} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
                  <div><label className="text-slate-400 block mb-1">Categoria</label><select value={isKidsOrJuvenilCategory(editingStudent.category) ? 'Kids / Juvenil (7-15)' : editingStudent.category} onChange={(e) => setEditingStudent({ ...editingStudent, category: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"><option value="Adultos (16+)">Adultos (16+)</option><option value="Kids / Juvenil (7-15)">Kids / Juvenil (7-15)</option><option value="Baby Kids (4-6)">Baby Kids (4-6)</option></select></div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div><label className="text-slate-400 block mb-1">Faixa</label><select disabled={!canGraduateStudentItem} value={editingStudent.beltId} onChange={(e) => setEditingStudent({ ...editingStudent, beltId: e.target.value, degrees: 0, classesInCurrentDegree: 0 })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm disabled:opacity-50">{getAvailableBelts(editingStudent.category, editingStudent.birthDate, editingStudent.age).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
                  <div><label className="text-slate-400 block mb-1">Graus</label><input type="number" disabled={!canGraduateStudentItem} min={0} max={8} value={editingStudent.degrees} onChange={(e) => setEditingStudent({ ...editingStudent, degrees: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm disabled:opacity-50" /></div>
                  <div>
                    <label className="text-slate-400 block mb-1">Aulas</label>
                    <input type="number" disabled={!canGraduateStudentItem || isEditingOwnAdminProfile} min={0} value={editingStudent.classesInCurrentDegree} onChange={(e) => { const val = Number(e.target.value) || 0; const origVal = Number(studentsRef.current.find(s => s.id === editingStudent.id)?.classesInCurrentDegree) || 0; if (isEditingOwnAdminProfile && val > origVal) { notifySyncError('Admin não pode acrescentar aulas no próprio perfil.'); return; } setEditingStudent({ ...editingStudent, classesInCurrentDegree: val }); }} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm disabled:opacity-50" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="text-slate-400 block mb-1">Mensalidade (R$)</label><input type="number" disabled={editingStudent.familyRole === 'dependente' || !canEditFee} value={editingStudent.familyRole === 'dependente' ? 0 : editingStudent.fee} onChange={(e) => setEditingStudent({ ...editingStudent, fee: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm disabled:opacity-50" /></div>
                  <div><label className="text-slate-400 block mb-1">Venc. (Dia)</label><input type="number" min={1} max={31} value={editingStudent.dueDay} onChange={(e) => setEditingStudent({ ...editingStudent, dueDay: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="text-slate-400 block mb-1">Pagamento</label><select disabled={!canManageFinanceActions} value={editingStudent.paymentStatus} onChange={(e) => setEditingStudent({ ...editingStudent, paymentStatus: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm disabled:opacity-50"><option value="Em dia">Em dia</option><option value="Aguardando aprovação">Aguardando aprovação</option><option value="Pendente">Pendente</option><option value="Vencido">Vencido</option></select></div>
                  <div><label className="text-slate-400 block mb-1">Status da Conta</label><select value={editingStudent.status || 'Ativo'} onChange={(e) => setEditingStudent({ ...editingStudent, status: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm"><option value="Ativo">Ativo</option><option value="Inativo">Inativo (Bloqueado)</option></select></div>
                </div>
                <div><label className="text-slate-400 block mb-1">Responsável (se menor)</label><input type="text" value={editingStudent.guardianFullName || editingStudent.guardianName || ''} onChange={(e) => setEditingStudent({ ...editingStudent, guardianName: e.target.value, guardianFullName: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
                <div><label className="text-slate-400 block mb-1">Endereço</label><input type="text" value={editingStudent.address || ''} onChange={(e) => setEditingStudent({ ...editingStudent, address: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>

                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 space-y-1.5">
                  <div className="font-bold text-emerald-400 flex items-center justify-between"><span className="flex items-center gap-1.5"><History className="w-3.5 h-3.5" /> Histórico de Treinos (Dias e Horários)</span><span>{(editingStudent.attendanceHistory || []).length} aula(s)</span></div>
                  {!(editingStudent.attendanceHistory || []).length ? <p className="text-[11px] text-slate-400">Nenhuma presença confirmada registrada ainda.</p> : (
                    <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                      {(editingStudent.attendanceHistory || []).map(att => (
                        <div key={att.id} className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                          <div className="min-w-0 flex items-center gap-1.5">
                            <span className="text-white truncate">{att.label}</span>
                            <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold shrink-0 ${getAttendanceOriginLabel(att) === 'Totem Facial' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-300'}`}>{getAttendanceOriginLabel(att)}</span>
                          </div>
                          <span className="text-emerald-400 font-mono shrink-0">{att.date}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <a href={buildCredentialsWhatsAppLink(editingStudent.phone, editingStudent.name, editingStudent.code, editingStudent.password)} target="_blank" rel="noreferrer" className="py-2.5 px-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-xs text-center">Enviar Login e Senha</a>
                  <button type="button" onClick={() => { const targetId = editingStudent.id; setEditingStudent(null); setConfirmDelete(false); setLoggedStudentId(targetId); setPromotedPanelMode('student'); setStudentTab('inicio'); setRole('student'); }} className="py-2.5 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1"><Eye className="w-3.5 h-3.5 text-amber-400" /> Ver App do Aluno</button>
                </div>
                {isMaster && (
                  <button
                    type="button"
                    disabled={!(editingStudent.faceDescriptors?.length || editingStudent.facePhotos?.length)}
                    onClick={async () => {
                      const resetStudent = { ...editingStudent, facePhotos: [], faceDescriptors: [] };
                      setEditingStudent(resetStudent);
                      await saveStudent(resetStudent, {
                        type: 'RESET_BIOMETRIA',
                        description: `resetou a biometria facial de ${editingStudent.name} (${editingStudent.code})`
                      });
                      notifyInfoToast(`Biometria de ${editingStudent.name} resetada. Será exigida nova captura.`);
                    }}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-amber-500/40 text-amber-300 font-bold text-xs"
                  >
                    Resetar Biometria Facial ({(editingStudent.faceDescriptors || []).length}/4)
                  </button>
                )}
                <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition">Salvar Alterações</button>
                {canDeleteStudentItem && editingStudent.id !== currentStudent?.id && (!confirmDelete ? (
                  <button type="button" onClick={() => setConfirmDelete(true)} className="w-full py-2.5 rounded-xl bg-red-950/60 hover:bg-red-900/80 border border-red-800/60 text-red-300 font-bold text-xs flex items-center justify-center gap-1.5"><Trash2 className="w-3.5 h-3.5" /> Excluir Aluno</button>
                ) : (
                  <div className="bg-red-950/70 border border-red-700 rounded-xl p-3 space-y-2 text-center">
                    <p className="text-xs text-red-200 font-semibold">Confirmar exclusão de <strong>{editingStudent.name}</strong>?</p>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setConfirmDelete(false)} className="flex-1 py-2 rounded-lg bg-slate-800 text-xs font-bold">Cancelar</button>
                      <button type="button" onClick={async () => { await deleteStudent(editingStudent.id); setEditingStudent(null); setConfirmDelete(false); }} className="flex-1 py-2 rounded-lg bg-red-600 text-white text-xs font-bold">Sim, Excluir</button>
                    </div>
                  </div>
                ))}
              </div>
            </form>
          </div>
        );
      })()}

      {manualPayStudent && (() => {
        const payState = getEffectiveFinancialState(manualPayStudent, students, config.dueToleranceDays);
        const payAmount = payState.chargeAmount ?? manualPayStudent.fee;
        const nextCredit = Math.max(0, Number(manualPayStudent.creditBalance || 0) - (payState.discountApplied || 0));
        return (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
              <h3 className="font-bold text-base">Autorizar Baixa Manual</h3>
              <p className="text-xs text-slate-400">Aluno: <strong>{manualPayStudent.name}</strong> • Valor: <strong>R$ {payAmount},00</strong></p>
              <div className="space-y-2">
                {['Dinheiro', 'Cartão de Crédito (Maquininha)', 'Cartão de Débito (Maquininha)', 'Pix (Conferido no Banco)'].map(method => (
                  <button key={method} onClick={() => { saveStudent({ ...manualPayStudent, paymentStatus: 'Em dia', paidCompetence: currentCompetence, lastPaidDate: new Date().toISOString().slice(0, 10), lastUnblockedCycleKey: payState.currentCycleKey, creditBalance: nextCredit, status: 'Ativo', lastPaymentMethod: method, pendingPaymentMethod: '' }, { type: 'BAIXA_FINANCEIRA', description: `autorizou baixa (${method}) em ${manualPayStudent.name} (${manualPayStudent.code}) • R$ ${payAmount},00` }); setManualPayStudent(null); }} className="w-full py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-emerald-500/20 border border-slate-800 hover:border-emerald-500/50 text-left text-xs font-bold flex items-center justify-between"><span>{method}</span><ChevronRight className="w-4 h-4 text-emerald-400" /></button>
                ))}
              </div>
              <button onClick={() => setManualPayStudent(null)} className="w-full py-2 text-xs text-slate-400">Cancelar</button>
            </div>
          </div>
        );
      })()}
    </>
  );

  // =========================================================================
  // TELA DE CONCLUSÃO DE PRÉ-CADASTRO
  // =========================================================================
  if (role === 'complete_prereg') {
    const pr = preRegs.find(p => p.token === activePreRegToken) || urlPreRegFallback || (activePreRegToken ? { token: activePreRegToken, name: compName, phone: compPhone, email: compEmail, referredByCode: compReferredByCode, used: false } : null);
    const previewAge = calculateAge(compBirth);
    const previewCat = previewAge !== null ? getCategoryFromAge(previewAge, compBirth) : 'Preencha a data de nascimento';
    const previewFee = previewCat === 'Adultos (16+)' ? config.adultFee : config.kidsFee;
    const isMinor = previewAge !== null && previewAge < 18;
    const calcFamily = calculateFamilyPlanPricing({ adults: compFamilyAdults, kids: compFamilyKids, adultFee: config.adultFee, kidsFee: config.kidsFee });
    const allRequiredFilled = Boolean(compName.trim() && compPhone.trim() && compEmail.trim() && compBirth && previewAge !== null && compAddress.trim() && compNumber.trim() && compAcceptedTerms && (!isMinor || (compGuardianName.trim() && isValidCpfInput(compGuardianCpf) && isValidRgInput(compGuardianRg) && compGuardianPhone.trim() && compStudentConductAgreed)) && (!compHasSpecialCondition || compSpecialConditionDesc.trim()) && (!compWantFamily || (calcFamily.isValidFamily && compFamilyMembers.trim())));

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 p-4 flex items-center justify-center">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5"><img src="/logo-krya.jpg" alt="Krya BJJ" className="w-10 h-10 rounded-xl object-contain bg-black border border-amber-500/30 p-0.5 shrink-0" /><span className="font-bold tracking-wide text-base">KRYA BJJ — Ficha Cadastral</span></div>
            <button onClick={() => { setCompletedCredentials(null); handleLogout(); }} className="text-xs text-slate-400 hover:text-white">Voltar ao Login</button>
          </div>
          {!pr ? <div className="text-center py-8"><AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3" /><h2 className="font-bold text-lg">Link inválido ou expirado</h2></div>
          : completedCredentials ? (
            <div className="text-center py-4 space-y-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
              <h2 className="text-xl font-bold text-white">Cadastro Salvo com Sucesso!</h2>
              <div className="bg-slate-950 border border-amber-500/40 rounded-xl p-4 space-y-2 text-left text-sm">
                <div className="flex justify-between"><span className="text-slate-400">Login / Código:</span><span className="font-mono font-bold text-amber-400">{completedCredentials.code}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Senha:</span><span className="font-mono font-bold text-emerald-400">{completedCredentials.password}</span></div>
              </div>
              <a href={buildCredentialsWhatsAppLink(completedCredentials.phone, completedCredentials.name, completedCredentials.code, completedCredentials.password)} target="_blank" rel="noreferrer" className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm flex items-center justify-center">Salvar Acesso no WhatsApp</a>
              <button onClick={() => { setLoggedStudentId(completedCredentials.studentId); setPromotedPanelMode('student'); setStudentTab('inicio'); setCompletedCredentials(null); setRole('student'); }} className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm">Entrar no Meu Painel Agora</button>
            </div>
          ) : isPreRegUsed(pr.used) ? <div className="text-center py-8 space-y-3"><CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" /><h2 className="font-bold text-lg">Este link já foi utilizado</h2><button onClick={handleLogout} className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Ir para o Login</button></div>
          : (
            <form onSubmit={handleFinishPreReg} className="space-y-3.5">
              {compReferredByCode && <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-xl px-3 py-2 text-xs text-emerald-300 font-semibold">Indicado pelo código: <strong className="font-mono">{compReferredByCode}</strong></div>}
              <input type="text" required placeholder="Nome Completo *" value={compName} onChange={(e) => setCompName(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input type="text" required placeholder="WhatsApp *" value={compPhone} onChange={(e) => setCompPhone(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" />
                <input type="email" required placeholder="E-mail *" value={compEmail} onChange={(e) => setCompEmail(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Data de Nascimento *</label>
                <input type="date" required value={compBirth} onChange={(e) => setCompBirth(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" />
                {previewAge !== null && <div className="mt-1.5 flex justify-between text-xs bg-slate-800/70 px-3 py-1.5 rounded-lg"><span className="text-amber-300 font-medium">{previewCat} ({previewAge} anos)</span><span className="text-emerald-400 font-bold">Mensalidade: R$ {previewFee},00</span></div>}
              </div>
              {isMinor && (
                <div className="bg-slate-950 border border-amber-500/40 rounded-xl p-3 space-y-2">
                  <div className="text-xs font-bold text-amber-400">Responsável Legal (Menor de 18 Anos) *</div>
                  <input type="text" required placeholder="Nome completo do responsável *" value={compGuardianName} onChange={(e) => setCompGuardianName(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
                  <div className="grid grid-cols-2 gap-2">
                    <input type="text" required placeholder="CPF *" value={compGuardianCpf} onChange={(e) => setCompGuardianCpf(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
                    <input type="text" required placeholder="RG *" value={compGuardianRg} onChange={(e) => setCompGuardianRg(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
                  </div>
                  <input type="text" required placeholder="WhatsApp do responsável *" value={compGuardianPhone} onChange={(e) => setCompGuardianPhone(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
                </div>
              )}
              <div className="grid grid-cols-3 gap-2">
                <input type="text" required maxLength={8} placeholder="CEP *" value={compCep} onChange={(e) => handleCepLookup(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" />
                <input type="text" required placeholder="Número / Comp. *" value={compNumber} onChange={(e) => setCompNumber(e.target.value)} className="col-span-2 w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" />
              </div>
              <input type="text" required placeholder="Endereço Completo *" value={compAddress} onChange={(e) => setCompAddress(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" />
              <div className="grid grid-cols-5 gap-2">{[5, 10, 15, 20, 25].map(d => <button type="button" key={d} onClick={() => setCompDueDay(d)} className={`py-2 rounded-xl text-xs font-bold border ${compDueDay === d ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-950 text-slate-300 border-slate-800'}`}>Dia {d}</button>)}</div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2.5 text-xs">
                <label className="flex items-center gap-2 font-bold text-amber-300 cursor-pointer"><input type="checkbox" checked={compWantFamily} onChange={(e) => setCompWantFamily(e.target.checked)} className="rounded accent-amber-500" />Quero solicitar Plano Familiar (irmãos / família)</label>
                {compWantFamily && (
                  <div className="space-y-2 pt-1">
                    <FamilyCalculatorBox adults={compFamilyAdults} kids={compFamilyKids} onChangeAdults={setCompFamilyAdults} onChangeKids={setCompFamilyKids} adultFee={config.adultFee} kidsFee={config.kidsFee} />
                    <input type="text" required={compWantFamily} placeholder="Nome do irmão / familiares *" value={compFamilyMembers} onChange={(e) => setCompFamilyMembers(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs" />
                  </div>
                )}
              </div>
              <div className="bg-slate-950 border border-amber-500/40 rounded-xl p-3 space-y-2.5 text-xs">
                <div className="font-bold text-amber-400">Termo de Responsabilidade e Conduta — Krya BJJ</div>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => { setCompHasSpecialCondition(false); setCompSpecialConditionDesc(''); setCompMedicalReportPhoto(''); }} className={`py-2 px-2 rounded-xl font-bold border ${!compHasSpecialCondition ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-300 border-slate-700'}`}>Sem Deficiência</button>
                  <button type="button" onClick={() => setCompHasSpecialCondition(true)} className={`py-2 px-2 rounded-xl font-bold border ${compHasSpecialCondition ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 border-slate-700'}`}>Condição Especial</button>
                </div>
                {compHasSpecialCondition && <input type="text" required placeholder="Descreva a condição especial *" value={compSpecialConditionDesc} onChange={(e) => setCompSpecialConditionDesc(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs" />}
                <p className="text-[11px] text-slate-300 leading-relaxed">Declaro ciência dos riscos inerentes à prática do Brazilian Jiu-Jitsu, aptidão física, respeito absoluto ao tatame, professores e colegas, normas de higiene e autorização de uso de imagem institucional da Krya BJJ.</p>
                <label className="flex items-start gap-2 text-slate-200 cursor-pointer"><input type="checkbox" required checked={compAcceptedTerms} onChange={(e) => setCompAcceptedTerms(e.target.checked)} className="mt-0.5 accent-emerald-500" /><span>Li e <strong>concordo integralmente</strong> com o Termo da Krya BJJ.</span></label>
                {isMinor && <label className="flex items-start gap-2 text-amber-200 cursor-pointer"><input type="checkbox" required checked={compStudentConductAgreed} onChange={(e) => setCompStudentConductAgreed(e.target.checked)} className="mt-0.5 accent-amber-500" /><span><strong>Aluno / Adolescente:</strong> Concordo em respeitar o professor, colegas e regras do tatame.</span></label>}
              </div>
              <button type="submit" disabled={submittingPreReg || !allRequiredFilled} className="w-full py-3 rounded-xl bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm">{submittingPreReg ? 'Salvando...' : 'Concordo — Finalizar Cadastro'}</button>
            </form>
          )}
        </div>
      </div>
    );
  }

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
            <span className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full ${cloudConnected ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-300'}`}><span className={`w-1.5 h-1.5 rounded-full ${cloudConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />{loadingCloud ? 'Sincronizando com Supabase...' : cloudStatusMsg}</span>
          </div>
          <form onSubmit={handleLogin} className="space-y-3">
            <input type="text" placeholder="Código do Aluno, Professor, Admin, Totem ou Perfil" value={loginInput} onChange={(e) => setLoginInput(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm focus:border-amber-500 outline-none" />
            <input type="password" placeholder="Senha" value={passInput} onChange={(e) => setPassInput(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm focus:border-amber-500 outline-none" />
            {loginError && <p className="text-xs text-red-400">{loginError}</p>}
            <button type="submit" className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm">Entrar no Sistema</button>
            <button type="button" onClick={() => { setForgotEmail(''); setForgotVerifier(''); setForgotError(''); setRecoveredStudent(null); setShowForgotModal(true); }} className="w-full py-2 text-xs text-amber-400 font-semibold">Esqueci minha senha</button>
            {!isAppInstalled && <button type="button" onClick={handleInstallClick} className="w-full py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-2"><Download className="w-4 h-4 text-amber-400" /> Instalar App no Celular</button>}
          </form>
        </div>

        {showForgotModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-4">
              <div className="flex items-center justify-between"><h3 className="font-bold text-base text-amber-400">Recuperar Senha</h3><button type="button" onClick={() => setShowForgotModal(false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-400"><X className="w-4 h-4" /></button></div>
              {!recoveredStudent ? (
                <form onSubmit={handleRecoverPassword} className="space-y-3">
                  <input type="email" required placeholder="E-mail cadastrado" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm" />
                  <input type="text" required placeholder="Data (AAAA-MM-DD) ou 4 dígitos do WhatsApp" value={forgotVerifier} onChange={(e) => setForgotVerifier(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm" />
                  {forgotError && <p className="text-xs text-red-400">{forgotError}</p>}
                  <button type="submit" disabled={searchingRecovery} className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">{searchingRecovery ? 'Buscando...' : 'Recuperar Senha'}</button>
                </form>
              ) : (
                <div className="space-y-3 text-center text-xs">
                  <div className="bg-slate-950 border border-amber-500/40 rounded-xl p-3.5 space-y-1 text-left"><div>Login: <strong className="text-amber-400 font-mono">{recoveredStudent.code}</strong></div><div>Senha: <strong className="text-emerald-400 font-mono">{recoveredStudent.password}</strong></div></div>
                  <a href={buildRecoveryMailtoLink(recoveredStudent.email, recoveredStudent.name, recoveredStudent.code, recoveredStudent.password)} className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold block">Enviar por E-mail</a>
                  <button type="button" onClick={() => { setLoginInput(recoveredStudent.code); setShowForgotModal(false); }} className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold">Voltar ao Login</button>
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
  // MODO TOTEM FACIAL (LOGIN ISOLADO • EDGE-TO-EDGE • JANELA -10/+15)
  // =========================================================================
  if (role === 'totem') {
    return (
      <FacialTotemPanel
        students={students}
        professors={professors}
        schedules={orderedSchedules}
        dueToleranceDays={config.dueToleranceDays}
        onLogout={handleLogout}
        onRegisterAttendance={async (student, todayStr, matchedSched) => {
          let latestStudent = studentsRef.current.find(s => s.id === student.id) || student;

          if (supabase) {
            try {
              const { data } = await supabase.from('krya_students').select('*').eq('id', student.id).maybeSingle();
              const cloudStudent = extractRecord(data);
              if (cloudStudent?.id) latestStudent = buildMergedStudent(latestStudent, cloudStudent);
            } catch {}
          }

          if (hasStudentAttendanceOnDate(latestStudent, todayStr)) return;

          const label = matchedSched ? `${matchedSched.time} — ${matchedSched.title} (${matchedSched.tatame})` : 'Check-in Facial (Totem)';
          await saveStudent(
            {
              ...latestStudent,
              classesInCurrentDegree: (Number(latestStudent.classesInCurrentDegree) || 0) + 1,
              attendanceHistory: appendAttendanceRecord(latestStudent, label, 'Totem Facial', todayStr, matchedSched?.id || '')
            },
            { type: 'CHECKIN_FACIAL', description: `registrou presença automática via Totem Facial para ${latestStudent.name} (${latestStudent.code}) em ${todayStr} • ${label}` }
          );
        }}
        onRegisterTeacherPending={async (prof, matchedSched, todayStr) => {
          const queue = getProfessorPendingCheckins(prof);
          const label = `${matchedSched.time} — ${matchedSched.title} (${matchedSched.tatame})`;
          const newItem = {
            id: generateUniqueId('pchk'),
            scheduleId: matchedSched.id,
            label,
            date: todayStr,
            status: 'pendente',
            source: 'Totem Facial'
          };
          await saveProfessor(
            { ...prof, pendingTeacherCheckins: [...queue, newItem], pendingTeacherCheckin: queue[0] || newItem },
            { type: 'CHECKIN_PROF_TOTEM', description: `registrou aula pendente via Totem Facial para ${prof.name} em ${todayStr} • ${label}` }
          );
        }}
      />
    );
  }

  // =========================================================================
  // PAINEL DO ALUNO (TERMO + BIOMETRIA 4 ÂNGULOS + BLOQUEIO + FILA)
  // =========================================================================
  if (role === 'student' && !(isPromotedStudentAdmin && promotedPanelMode === 'admin')) {
    const st = currentStudent || students[0];
    if (!st) {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 gap-4">
          <p className="text-sm text-slate-400">Cadastro de aluno não encontrado.</p>
          <button onClick={handleLogout} className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Voltar ao Login</button>
        </div>
      );
    }

    if (!st.termsAccepted) {
      const stIsMinor = Number(st.age) < 18;
      const canSubmitRetro = retroAcceptedTerms && (!stIsMinor || (retroGuardianName.trim() && isValidCpfInput(retroGuardianCpf) && isValidRgInput(retroGuardianRg) && retroGuardianPhone.trim() && retroStudentConductAgreed)) && (!retroHasSpecialCondition || retroSpecialConditionDesc.trim());
      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 p-4 flex items-center justify-center">
          <div className="w-full max-w-md bg-slate-900 border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between"><h2 className="font-bold text-base text-white">Termo de Responsabilidade • Krya BJJ</h2><button type="button" onClick={handleLogout} className="text-xs text-slate-400">Sair</button></div>
            {stIsMinor && (
              <div className="space-y-2 text-xs">
                <input type="text" placeholder="Nome completo do responsável *" value={retroGuardianName} onChange={(e) => setRetroGuardianName(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" placeholder="CPF *" value={retroGuardianCpf} onChange={(e) => setRetroGuardianCpf(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
                  <input type="text" placeholder="RG *" value={retroGuardianRg} onChange={(e) => setRetroGuardianRg(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
                </div>
                <input type="text" placeholder="WhatsApp do responsável *" value={retroGuardianPhone} onChange={(e) => setRetroGuardianPhone(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button type="button" onClick={() => { setRetroHasSpecialCondition(false); setRetroSpecialConditionDesc(''); }} className={`py-2 rounded-xl font-bold border ${!retroHasSpecialCondition ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-300 border-slate-700'}`}>Sem Deficiência</button>
              <button type="button" onClick={() => setRetroHasSpecialCondition(true)} className={`py-2 rounded-xl font-bold border ${retroHasSpecialCondition ? 'bg-amber-500 text-slate-950' : 'bg-slate-950 text-slate-300 border-slate-700'}`}>Condição Especial</button>
            </div>
            {retroHasSpecialCondition && <input type="text" placeholder="Descreva a condição especial *" value={retroSpecialConditionDesc} onChange={(e) => setRetroSpecialConditionDesc(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs" />}
            <p className="text-[11px] text-slate-300 leading-relaxed border-y border-slate-800 py-2">Declaro ciência dos riscos inerentes à prática do Brazilian Jiu-Jitsu, aptidão física, respeito absoluto ao tatame, professores e colegas, normas de higiene e autorização de uso de imagem institucional da Krya BJJ.</p>
            <label className="flex items-start gap-2 text-xs text-slate-200 cursor-pointer"><input type="checkbox" checked={retroAcceptedTerms} onChange={(e) => setRetroAcceptedTerms(e.target.checked)} className="mt-0.5 accent-emerald-500" /><span>Li e <strong>concordo integralmente</strong> com o Termo da Krya BJJ.</span></label>
            {stIsMinor && <label className="flex items-start gap-2 text-xs text-amber-200 cursor-pointer"><input type="checkbox" checked={retroStudentConductAgreed} onChange={(e) => setRetroStudentConductAgreed(e.target.checked)} className="mt-0.5 accent-amber-500" /><span><strong>Aluno / Adolescente:</strong> Concordo com as regras de conduta do tatame.</span></label>}
            <button type="button" disabled={!canSubmitRetro || savingRetroTerm} onClick={async () => { setSavingRetroTerm(true); try { const nowMs = Date.now(); await saveStudent({ ...st, guardianName: stIsMinor ? retroGuardianName.trim() : (st.guardianName || ''), guardianFullName: stIsMinor ? retroGuardianName.trim() : (st.guardianFullName || ''), guardianCpf: stIsMinor ? retroGuardianCpf.trim() : (st.guardianCpf || ''), guardianRg: stIsMinor ? retroGuardianRg.trim() : (st.guardianRg || ''), guardianPhone: stIsMinor ? retroGuardianPhone.trim() : (st.guardianPhone || ''), studentConductAgreed: stIsMinor ? Boolean(retroStudentConductAgreed) : true, hasSpecialCondition: Boolean(retroHasSpecialCondition), specialConditionDesc: retroHasSpecialCondition ? retroSpecialConditionDesc.trim() : '', medicalReportPhoto: retroHasSpecialCondition ? retroMedicalReportPhoto : '', medicalReportDeadlineMs: retroHasSpecialCondition ? nowMs + MEDICAL_REPORT_GRACE_DAYS * 24 * 60 * 60 * 1000 : null, termsAccepted: true, termsAcceptedAt: new Date(nowMs).toLocaleString('pt-BR'), termsAcceptedIso: new Date(nowMs).toISOString() }); } finally { setSavingRetroTerm(false); } }} className="w-full py-3 rounded-xl bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm">{savingRetroTerm ? 'Salvando...' : 'Confirmar e Assinar Termo'}</button>
          </div>
        </div>
      );
    }

    const fin = getEffectiveFinancialState(st, students, config.dueToleranceDays);
    const isAwaitingApproval = fin.paymentStatus === 'Aguardando aprovação';
    const pixPayload = generatePixPayload({ key: config.pixKey, name: config.pixBeneficiary, city: config.pixCity || 'PORTO ALEGRE', amount: fin.chargeAmount, txid: st.code });

    if (fin.isOverdue || (fin.isBlocked && !fin.medicalReportExpired)) {
      return (
        <div className="min-h-screen bg-zinc-950 text-slate-100 p-4 flex items-center justify-center">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-red-600/80 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
            <div className="w-16 h-16 rounded-full bg-red-500/20 border border-red-500/50 flex items-center justify-center mx-auto"><AlertCircle className="w-8 h-8 text-red-400" /></div>
            <div className="space-y-1">
              <h2 className="text-xl font-black text-white">Acesso Bloqueado</h2>
              <p className="text-xs text-red-300 font-semibold">{isAwaitingApproval ? 'Pagamento informado aguardando autorização do Admin/Master.' : 'Sua mensalidade está vencida.'}</p>
              <p className="text-xs text-slate-400 pt-1">{fin.isDependent ? `A marcação de presença está bloqueada até que o titular (${fin.titular.name}) regularize o pagamento.` : 'A marcação de presença nas aulas está suspensa até a confirmação do pagamento.'}</p>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 text-xs space-y-1">
              <div className="text-slate-400">Vencimento: <strong className="text-white">Dia {fin.dueDay}</strong></div>
              {!fin.isDependent && <div className="text-slate-400">Valor para liberar: <strong className="text-emerald-400 text-base">R$ {fin.chargeAmount},00</strong></div>}
            </div>
            {!fin.isDependent && !isAwaitingApproval && (
              <button type="button" onClick={() => { pushNavState({ modal: 'pix' }); setCopiedPix(false); setPayModalStep('choose'); setShowPixModal(true); }} className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2"><DollarSign className="w-4 h-4" /> Pagar Mensalidade Agora</button>
            )}
            <button type="button" onClick={handleLogout} className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5"><LogOut className="w-3.5 h-3.5" /> Sair da Conta</button>
          </div>
          {showPixModal && (
            <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
              <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-4 text-center">
                <div className="flex items-center justify-between"><h3 className="font-bold text-base text-white">{payModalStep === 'choose' ? 'Escolha como pagar' : 'Pagamento Pix • Krya BJJ'}</h3><button onClick={() => setShowPixModal(false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-400"><X className="w-4 h-4" /></button></div>
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 text-xs space-y-1">
                  <div className="text-slate-400">Valor a Pagar: <strong className="text-emerald-400 text-sm">R$ {fin.chargeAmount},00</strong></div>
                  {payModalStep === 'pix' && (<><div className="text-slate-400">Favorecido: <strong className="text-slate-200">{config.pixFullName || config.pixBeneficiary}</strong></div><div className="text-[11px] font-mono text-amber-300 break-all">Chave PIX: {config.pixKey}</div></>)}
                </div>
                {payModalStep === 'choose' ? (
                  <div className="space-y-2.5 text-left">
                    <button type="button" onClick={() => { setCopiedPix(false); setPayModalStep('pix'); }} className="w-full p-3.5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-emerald-500/50 flex items-center justify-between"><div className="flex items-center gap-3"><QrCode className="w-5 h-5 text-emerald-400" /><div><div className="font-bold text-sm text-white">Pix (QR Code / Copia e Cola)</div><div className="text-[11px] text-slate-400">Libera após confirmação</div></div></div><ChevronRight className="w-4 h-4 text-emerald-400" /></button>
                    <button type="button" onClick={() => { saveStudent({ ...st, paymentStatus: 'Aguardando aprovação', pendingPaymentMethod: 'Dinheiro' }, { type: 'PAGAMENTO_DINHEIRO', description: `informou pagamento em Dinheiro (${st.name} • ${st.code})` }); setShowPixModal(false); notifyInfoToast('Solicitação em Dinheiro enviada para autorização.'); }} className="w-full p-3.5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-amber-500/50 flex items-center justify-between"><div className="flex items-center gap-3"><DollarSign className="w-5 h-5 text-amber-400" /><div><div className="font-bold text-sm text-white">Dinheiro</div><div className="text-[11px] text-slate-400">Requer autorização do Admin/Master</div></div></div><ChevronRight className="w-4 h-4 text-amber-400" /></button>
                  </div>
                ) : (
                  <>
                    <div className="bg-white p-3 rounded-2xl w-44 h-44 mx-auto"><img src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(pixPayload)}`} alt="QR Code Pix" className="w-full h-full" /></div>
                    <button onClick={() => copyWithFeedback(pixPayload, 'Código Pix copiado!', setCopiedPix)} className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-black flex items-center justify-center gap-2">{copiedPix ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copiedPix ? 'Código Pix Copiado!' : 'Copiar Pix Copia e Cola'}</button>
                    <button type="button" onClick={() => setPayModalStep('choose')} className="w-full py-1.5 text-xs text-slate-400">← Voltar</button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      );
    }

    const needsFaceEnrollment = !Array.isArray(st.faceDescriptors) || st.faceDescriptors.length < 4;
    if (needsFaceEnrollment) {
      return (
        <FaceEnrollmentModal
          student={st}
          onLogout={handleLogout}
          onSaveFaceData={async (facePhotos, faceDescriptors) => {
            await saveStudent(
              { ...st, facePhotos, faceDescriptors },
              { type: 'BIOMETRIA_FACIAL', description: `cadastrou 4 ângulos faciais para ${st.name} (${st.code})` }
            );
            notifyInfoToast('Biometria facial salva com sucesso!');
          }}
        />
      );
    }

    const isAdultBelt = st.category === 'Adultos (16+)' || isAdultBeltId(st.beltId);
    const targetClasses = isAdultBelt ? getAdultClassesPerDegree(st.beltId) : getKidsClassesPerDegree(st.age, st.beltId);
    const remainingClasses = targetClasses > 0 ? Math.max(0, targetClasses - st.classesInCurrentDegree) : 0;
    const progressPct = targetClasses > 0 ? Math.min(100, Math.round((st.classesInCurrentDegree / targetClasses) * 100)) : 100;
    const beltName = isAdultBelt ? (ADULT_BELTS.find(b => b.id === st.beltId)?.name || 'Branca') : (KIDS_BELTS.find(b => b.id === st.beltId)?.name || 'Branca');
    const selectedSched = orderedSchedules.find(sc => sc.id === studentSelectedScheduleId) || orderedSchedules[0];
    const selectedSchedDateLabel = selectedSched ? getScheduleOccurrenceDateLabel(selectedSched) : getTodayDatePtBr();
    const alreadyMarkedSelectedDate = hasStudentAttendanceOnDate(st, selectedSchedDateLabel);
    const pendingQueue = getStudentPendingCheckins(st);
    const allAttendance = Array.isArray(st.attendanceHistory) ? st.attendanceHistory : [];
    const recentAttendance = allAttendance.slice(0, 3);
    const familyPlan = st.familyRole === 'titular' ? getFamilyPlanById(st.familyPlanId) : null;
    const filteredTeamMembers = teamMembers.filter(entry => normalizeSearchText(entry.data.name).includes(teamSearchNorm));
    const oneTimeDiscountPreview = calculateOneTimeReferralDiscount(st.fee || (isAdultBelt ? config.adultFee : config.kidsFee));
    const referralsList = Array.isArray(st.referralsSent) ? st.referralsSent : [];
    const reqModalCalc = calculateFamilyPlanPricing({ adults: reqFamilyAdults, kids: reqFamilyKids, adultFee: config.adultFee, kidsFee: config.kidsFee });

    const renderStudentScheduleSelector = () => (
      <div className="bg-slate-900 border-2 border-amber-500/40 rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-white flex items-center gap-1.5"><Clock className="w-4 h-4 text-amber-400" /> Presença no Tatame</h3>
            <p className="text-[11px] text-slate-400">1 presença por dia • Pendentes acumulam até confirmação</p>
          </div>
          <button type="button" onClick={() => { pushNavState({ studentTab: 'historico' }); setStudentTab('historico'); }} className="text-xs font-bold bg-slate-950 border border-slate-800 hover:border-amber-500/50 px-2.5 py-1.5 rounded-xl text-emerald-400 flex items-center gap-1"><History className="w-3.5 h-3.5" /> Histórico ({allAttendance.length})</button>
        </div>

        {pendingQueue.length > 0 && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3 space-y-1.5">
            <div className="text-[11px] font-black text-amber-300 uppercase">Aguardando confirmação ({pendingQueue.length})</div>
            {pendingQueue.map(chk => (
              <div key={chk.id} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0"><strong className="text-emerald-400 font-mono mr-1.5">{chk.date}</strong><span className="text-white truncate">{chk.label}</span></div>
                <button type="button" onClick={async () => { const rem = pendingQueue.filter(x => x.id !== chk.id); await saveStudent({ ...st, pendingCheckins: rem, pendingCheckin: rem[0] || null }); }} className="text-[11px] text-red-300 underline shrink-0">Cancelar</button>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-1.5">
          {orderedSchedules.map(sc => {
            const occDateLabel = getScheduleOccurrenceDateLabel(sc);
            const hasDayMark = hasStudentAttendanceOnDate(st, occDateLabel);
            return (
              <button
                type="button" key={sc.id} disabled={fin.isBlocked} onClick={() => setStudentSelectedScheduleId(sc.id)}
                className={`w-full p-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 ${fin.isBlocked ? 'bg-slate-950/50 border-slate-800/60 opacity-50' : selectedSched?.id === sc.id ? 'bg-amber-500/20 border-amber-400 text-white' : 'bg-slate-950 border-slate-800 text-slate-300'}`}
              >
                <div className="min-w-0">
                  <div className="font-bold text-xs sm:text-sm truncate"><span className="text-emerald-400 font-mono mr-1.5">{occDateLabel}</span><span className="text-amber-400 font-mono mr-2">{sc.time}</span>{sc.title}</div>
                  <div className="text-[11px] text-slate-400 truncate">{sc.tatame} • {sc.days}</div>
                </div>
                {hasDayMark && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 shrink-0">Marcado</span>}
              </button>
            );
          })}
        </div>

        <button
          disabled={fin.isBlocked || !selectedSched || alreadyMarkedSelectedDate}
          onClick={() => selectedSched && handleQueueStudentCheckin(st, selectedSched, selectedSchedDateLabel)}
          className={`w-full py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 ${fin.isBlocked ? 'bg-red-950/60 text-red-300 border border-red-800/60' : alreadyMarkedSelectedDate ? 'bg-slate-800 text-emerald-300 border border-emerald-500/40' : 'bg-amber-500 text-slate-950'}`}
        >
          <CheckCircle2 className="w-5 h-5" />
          {fin.isBlocked ? 'Presença Bloqueada' : alreadyMarkedSelectedDate ? `Já Marcado em ${selectedSchedDateLabel}` : `Marcar Presença (${selectedSchedDateLabel} • ${selectedSched?.time || ''})`}
        </button>

        {recentAttendance.length > 0 && (
          <div className="pt-2 border-t border-slate-800 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase"><span>Últimos treinos (data e horário)</span><button type="button" onClick={() => { pushNavState({ studentTab: 'historico' }); setStudentTab('historico'); }} className="text-amber-400 underline">Ver histórico completo</button></div>
            {recentAttendance.map(att => (
              <div key={att.id} className="text-[11px] text-slate-300 flex justify-between gap-2">
                <span className="truncate">{att.label} <span className="text-[9px] text-emerald-400">[{getAttendanceOriginLabel(att)}]</span></span>
                <span className="text-emerald-400 font-mono shrink-0">{att.date}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );

    return (
      <div className="min-h-screen bg-zinc-950 text-slate-100 pb-24">
        <div className="bg-slate-900/95 border-b border-slate-800 px-4 py-3 flex items-center justify-between sticky top-0 z-20 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/logo-krya.jpg" alt="Krya BJJ" className="w-9 h-9 rounded-xl object-contain bg-black border border-amber-500/40 p-0.5 shrink-0" />
            <div className="min-w-0"><div className="font-black text-sm text-white truncate">KRYA BJJ</div><div className="text-[10px] text-amber-400 font-mono truncate">{st.code} • {getTodayDatePtBr()}</div></div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button type="button" title="Indicar amigo via QR Code" onClick={() => { pushNavState({ modal: 'referral' }); setReferralInviteLink(buildReferralInviteLink(st.code)); setCopiedReferralLink(false); setShowReferralModal(true); }} className="flex items-center gap-1 text-[11px] bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-bold px-2.5 py-1.5 rounded-xl"><QrCode className="w-3.5 h-3.5 text-amber-400" /> Indicar</button>
            <button type="button" title="Notificações" onClick={() => notifyInfoToast(fin.hasOneTimeReferralDiscount ? `Você tem R$ ${fin.creditBalance},00 de desconto (5%) na próxima mensalidade!` : `Mensalidade: ${fin.paymentStatus}`)} className="relative p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-amber-400"><Bell className="w-3.5 h-3.5" />{(fin.hasOneTimeReferralDiscount || fin.isOverdue) && <span className={`w-2 h-2 rounded-full absolute top-1.5 right-1.5 ${fin.isOverdue ? 'bg-red-400' : 'bg-emerald-400'}`} />}</button>
            {st.isPromotedAdmin && <button type="button" onClick={() => { pushNavState({ adminView: 'menu' }); setAdminView('menu'); setAdminGlobalSearch(''); setPromotedPanelMode('admin'); }} className="flex items-center gap-1 text-[11px] bg-amber-500 text-slate-950 font-black px-2.5 py-1.5 rounded-xl"><RefreshCw className="w-3.5 h-3.5" /> Admin</button>}
            <button onClick={() => syncFromCloud(true)} title="Sincronizar" className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-amber-400"><RefreshCw className="w-3.5 h-3.5" /></button>
            <button onClick={() => { pushNavState({ modal: 'pass' }); setNewStudentPass(''); setShowPassModal(true); }} className="flex items-center gap-1 text-[11px] bg-slate-800 px-2.5 py-1.5 rounded-xl"><KeyRound className="w-3.5 h-3.5 text-amber-400" /> Senha</button>
            <button onClick={handleLogout} className="flex items-center gap-1 text-[11px] bg-slate-800 text-slate-300 px-2.5 py-1.5 rounded-xl"><LogOut className="w-3.5 h-3.5" /> Sair</button>
          </div>
        </div>

        <div className="max-w-md mx-auto p-4 space-y-4">
          {renderFeedbackBanners()}
          {fin.hasOneTimeReferralDiscount && <div className="bg-emerald-950/70 border border-emerald-500/50 rounded-2xl p-3.5 text-xs text-emerald-200 flex items-center gap-2"><Gift className="w-4 h-4 text-emerald-400 shrink-0" /><span><strong>Desconto de 5% (R$ {fin.creditBalance},00)</strong> ativo <strong>apenas na próxima mensalidade</strong> por indicação!</span></div>}
          {!isAppInstalled && <button type="button" onClick={handleInstallClick} className="w-full py-2.5 px-4 rounded-2xl bg-slate-900 border border-amber-500/40 text-amber-300 font-bold text-xs flex items-center justify-center gap-2"><Download className="w-4 h-4" /> Instalar App na Tela Inicial</button>}

          {studentTab === 'historico' && (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between"><h2 className="text-sm font-black text-amber-400 flex items-center gap-1.5"><History className="w-4 h-4" /> Meu Histórico de Treinos</h2><span className="text-xs font-mono text-emerald-400">{allAttendance.length} aula(s)</span></div>
              {allAttendance.length === 0 ? <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 text-center text-xs text-slate-400">Você ainda não possui presenças confirmadas no histórico.</div> : (
                <div className="space-y-2">{allAttendance.map(att => (
                  <div key={att.id} className="bg-slate-950 border border-slate-800 rounded-2xl p-3 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate flex items-center gap-1.5">
                        <span className="truncate">{att.label}</span>
                        <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold shrink-0 ${getAttendanceOriginLabel(att) === 'Totem Facial' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-300'}`}>{getAttendanceOriginLabel(att)}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">Confirmado por: {att.confirmedBy || 'Tatame'}</div>
                    </div>
                    <span className="text-emerald-400 font-mono font-bold shrink-0">{att.date}</span>
                  </div>
                ))}</div>
              )}
            </div>
          )}

          {studentTab === 'colegas' && (
            <div className="space-y-3">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between"><span className="text-xs font-black text-amber-400 uppercase">Evolução da Equipe Krya BJJ</span><span className="text-[11px] text-slate-400">{filteredTeamMembers.length} no tatame</span></div>
                <div className="relative"><Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" /><input type="text" placeholder="Buscar colega ou professor..." value={teamSearch} onChange={(e) => setTeamSearch(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs outline-none" />{teamSearch && <button type="button" onClick={() => setTeamSearch('')} className="text-slate-400 absolute right-2.5 top-2"><X className="w-3.5 h-3.5" /></button>}</div>
                <div className="flex gap-1.5 overflow-x-auto pb-1">{[{ id: 'todos', label: 'Todos' }, { id: 'professores', label: 'Professores' }, { id: 'adultos', label: 'Adultos' }, { id: 'kids', label: 'Kids / Juvenil' }, { id: 'baby_kids', label: 'Baby Kids' }].map(cat => <button key={cat.id} type="button" onClick={() => setTeamCategoryFilter(cat.id)} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap ${teamCategoryFilter === cat.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-950 text-slate-400 border border-slate-800'}`}>{cat.label}</button>)}</div>
              </div>
              {filteredTeamMembers.map(entry => {
                if (entry.kind === 'prof') {
                  const prof = entry.data;
                  const profBeltName = ADULT_BELTS.find(b => b.id === prof.beltId)?.name || 'Preta';
                  const profAge = calculateExactAgeFromBirthDate(prof.birthDate);
                  return (
                    <div key={prof.id} className="bg-slate-900 border border-purple-500/30 rounded-3xl p-4 space-y-2">
                      <div className="flex items-center gap-3">
                        {prof.photo ? <img src={prof.photo} alt={prof.name} className="w-12 h-12 rounded-full object-cover border-2 border-purple-400/50" /> : <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center font-black text-purple-300">{prof.name.replace(/^Prof\.?\s*/i, '')[0] || 'P'}</div>}
                        <div className="min-w-0 flex-1"><div className="font-black text-sm text-white truncate flex items-center gap-1.5"><span className="truncate">{prof.name}</span><span className="text-[10px] bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full font-bold">Professor</span></div><div className="text-xs text-slate-400">Faixa {profBeltName} • {prof.degrees || 0}º grau{profAge !== null ? ` • ${profAge} anos` : ''}</div></div>
                      </div>
                      <BeltVisual category="Adultos (16+)" beltId={prof.beltId || 'preta'} degrees={prof.degrees || 0} />
                    </div>
                  );
                }
                const mate = entry.data;
                const mateIsAdult = mate.category === 'Adultos (16+)' || isAdultBeltId(mate.beltId);
                const mateTarget = mateIsAdult ? getAdultClassesPerDegree(mate.beltId) : getKidsClassesPerDegree(mate.age, mate.beltId);
                const mateMaxDeg = getMaxDegreesForBelt(mate.category, mate.beltId);
                const mateRemaining = mateTarget > 0 ? Math.max(0, mateTarget - mate.classesInCurrentDegree) : 0;
                const mateProgressPct = mateTarget > 0 ? Math.min(100, Math.round((mate.classesInCurrentDegree / mateTarget) * 100)) : 100;
                const mateBeltName = mateIsAdult ? (ADULT_BELTS.find(b => b.id === mate.beltId)?.name || 'Branca') : (KIDS_BELTS.find(b => b.id === mate.beltId)?.name || 'Branca');
                const almostDegree = mateTarget > 0 && mateRemaining <= 5 && mate.degrees < mateMaxDeg;
                const mateHistoryCount = Array.isArray(mate.attendanceHistory) ? mate.attendanceHistory.length : 0;
                return (
                  <div key={mate.id} className={`bg-slate-900 border rounded-3xl p-4 space-y-2.5 ${mate.id === st.id ? 'border-amber-500/60' : 'border-slate-800'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        {mate.photo ? <img src={mate.photo} alt={mate.name} className="w-12 h-12 rounded-full object-cover shrink-0" /> : <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center font-black text-amber-400 shrink-0">{mate.name[0]}</div>}
                        <div className="min-w-0 flex-1"><div className="font-bold text-sm text-white truncate flex items-center gap-1.5 flex-wrap"><span className="truncate">{mate.name}</span>{mate.id === st.id && <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-bold">Você</span>}{isBirthdayToday(mate.birthDate) && <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-bold">🎂 Hoje!</span>}{almostDegree && <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-bold">{mateRemaining === 0 ? 'Pronto p/ grau!' : `Quase lá! (${mateRemaining} aula${mateRemaining > 1 ? 's' : ''})`}</span>}</div><div className="text-xs text-slate-400">{mate.category} • Faixa {mateBeltName} ({mate.degrees}º grau)</div></div>
                      </div>
                      <button type="button" onClick={() => { pushNavState({ modal: 'mateHistory', id: mate.id }); setViewingMateHistoryId(mate.id); }} className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-bold shrink-0">Histórico ({mateHistoryCount})</button>
                    </div>
                    <BeltVisual category={mate.category} beltId={mate.beltId} degrees={mate.degrees} behavioral={mate.behavioral} />
                    {mateTarget > 0 ? <div className="space-y-1"><div className="flex justify-between text-[11px] text-slate-400"><span>Progresso p/ {Math.min(mateMaxDeg, mate.degrees + 1)}º grau</span><span className="font-bold text-emerald-400">{mate.classesInCurrentDegree}/{mateTarget} aulas ({mateProgressPct}%)</span></div><div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800"><div className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 rounded-full" style={{ width: `${mateProgressPct}%` }} /></div></div> : <div className="text-[11px] text-amber-300 text-center font-semibold">Faixa Preta • Graduação por tempo IBJJF</div>}
                  </div>
                );
              })}
            </div>
          )}

          {studentTab === 'tatame' && renderStudentScheduleSelector()}

          {studentTab === 'inicio' && (
            <>
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-12 h-12 shrink-0">
                      {st.photo ? <img src={st.photo} alt={st.name} className="w-12 h-12 rounded-full object-cover border border-amber-500/40" /> : <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center font-black text-amber-400">{st.name[0]}</div>}
                      <label className="absolute -bottom-1 -right-1 bg-amber-500 text-slate-950 p-1 rounded-full cursor-pointer"><Camera className="w-2.5 h-2.5" /><input type="file" accept="image/*" className="hidden" onChange={async (e) => { if (e.target.files?.[0]) saveStudent({ ...st, photo: await compressImage(e.target.files[0], 300, 0.75) }); }} /></label>
                    </div>
                    <div className="min-w-0"><div className="text-xs font-black text-amber-400 uppercase truncate">{beltName} • {st.degrees}º Grau</div><h2 className="text-base font-black text-white truncate">{st.name}</h2><div className="text-[11px] text-slate-400 truncate">{st.category}</div></div>
                  </div>
                  <span className="text-xs font-black px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-800 text-emerald-400 shrink-0">{progressPct}%</span>
                </div>
                <BeltVisual category={st.category} beltId={st.beltId} degrees={st.degrees} behavioral={st.behavioral} />
                <div className="space-y-1"><div className="flex justify-between text-[11px] text-slate-400"><span>{targetClasses > 0 ? `${st.classesInCurrentDegree} / ${targetClasses} aulas para o próximo grau` : 'Faixa Preta IBJJF'}</span><span className="font-bold text-amber-300">{targetClasses > 0 ? `Faltam ${remainingClasses} aula(s)` : 'Graduação IBJJF'}</span></div><div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800"><div className="h-full bg-amber-500 rounded-full" style={{ width: `${progressPct}%` }} /></div></div>
              </div>

              {renderStudentScheduleSelector()}

              <div className={`bg-slate-900 border rounded-3xl p-4 space-y-3 ${fin.paymentStatus === 'Vencido' ? 'border-red-500/50' : 'border-slate-800'}`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-400">{fin.isDependent ? `Plano Familiar • Titular: ${fin.titular.name}` : familyPlan ? `Plano Familiar • Venc. dia ${st.dueDay}` : `Mensalidade • Venc. dia ${st.dueDay}`}</div>
                    <div className="text-lg font-black text-white">{fin.isDependent ? 'R$ 0,00 (Incluso)' : `R$ ${fin.paymentStatus !== 'Em dia' ? fin.chargeAmount : st.fee},00`}</div>
                    {!fin.isDependent && fin.discountApplied > 0 && <div className="text-[11px] text-emerald-400 font-semibold">Desconto de 5% aplicado (-R$ {fin.discountApplied},00) apenas nesta mensalidade</div>}
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${fin.paymentStatus === 'Em dia' ? 'bg-emerald-500/15 text-emerald-400' : fin.paymentStatus === 'Vencido' ? 'bg-red-500/20 text-red-300 border border-red-500/40' : isAwaitingApproval ? 'bg-blue-500/15 text-blue-300' : 'bg-amber-500/15 text-amber-300'}`}>{isAwaitingApproval ? 'Aguardando autorização' : fin.paymentStatus}</span>
                </div>
                {!fin.isDependent && fin.paymentStatus === 'Em dia' && <p className="text-[11px] text-slate-400">Próxima cobrança libera automaticamente no próximo ciclo (dia {fin.dueDay}){fin.hasOneTimeReferralDiscount ? ` com 5% de desconto de R$ ${fin.creditBalance},00` : ''}.</p>}
                {!fin.isDependent && fin.paymentStatus !== 'Em dia' && st.familyRequest?.status !== 'pending' && <button onClick={() => { pushNavState({ modal: 'pix' }); setCopiedPix(false); setPayModalStep('choose'); setShowPixModal(true); }} className={`w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 ${fin.paymentStatus === 'Vencido' ? 'bg-red-500 hover:bg-red-400 text-white' : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'}`}><DollarSign className="w-4 h-4" /> Pagar Mensalidade (R$ {fin.chargeAmount},00)</button>}
                {st.familyRequest?.status === 'pending' && <div className="text-[11px] text-blue-300 bg-blue-500/10 border border-blue-500/30 rounded-xl p-2.5">Solicitação de Plano Familiar enviada ({st.familyRequest.membersText}) — aguardando aprovação.</div>}
                {(!st.familyRole || st.familyRole === 'individual') && st.familyRequest?.status !== 'pending' && <button onClick={() => { pushNavState({ modal: 'family' }); setReqFamilyAdults(1); setReqFamilyKids(2); setReqFamilyMembers(''); setShowFamilyReqModal(true); }} className="w-full py-2 rounded-xl bg-slate-800 text-amber-300 text-xs font-bold">Solicitar Plano Familiar</button>}
              </div>
            </>
          )}
        </div>

        <div className="fixed bottom-0 inset-x-0 bg-slate-900/95 border-t border-slate-800 px-2 py-2 z-20">
          <div className="max-w-md mx-auto grid grid-cols-4 gap-1">
            {[{ id: 'inicio', label: 'Início', icon: CheckCircle2 }, { id: 'tatame', label: 'Tatame', icon: Clock }, { id: 'historico', label: 'Histórico', icon: History }, { id: 'colegas', label: 'Colegas', icon: Users }].map(item => {
              const IconNav = item.icon;
              const active = studentTab === item.id;
              return <button key={item.id} type="button" onClick={() => { pushNavState({ studentTab: item.id }); setStudentTab(item.id); }} className={`py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition ${active ? 'bg-amber-500/15 text-amber-400' : 'text-slate-400 hover:text-slate-200'}`}><IconNav className="w-4 h-4" /><span className="truncate">{item.label}</span></button>;
            })}
          </div>
        </div>

        {showReferralModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-4 text-center my-auto max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between"><h3 className="font-bold text-base text-amber-400 flex items-center gap-2"><Gift className="w-4 h-4" /> Indicar Amigo • 5% OFF</h3><button type="button" onClick={() => setShowReferralModal(false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-400"><X className="w-4 h-4" /></button></div>
              <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-2xl p-3 text-xs text-emerald-200 text-left space-y-1"><div>Quando seu amigo fizer a inscrição e o pagamento for aprovado, você ganha <strong>5% de desconto (R$ {oneTimeDiscountPreview},00) apenas na próxima mensalidade</strong>.</div><div className="text-[11px] text-slate-300">Na cobrança seguinte, o valor volta ao normal (R$ {st.fee || (isAdultBelt ? config.adultFee : config.kidsFee)},00).</div></div>
              <div className="bg-white p-3 rounded-2xl w-40 h-40 mx-auto"><img src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(referralInviteLink || buildReferralInviteLink(st.code))}`} alt="QR Code de Indicação" className="w-full h-full" /></div>
              <div className="text-xs text-slate-400">Seu código: <strong className="text-amber-400 font-mono">{st.code}</strong></div>
              <form onSubmit={async (e) => { e.preventDefault(); if (!referralFriendName.trim()) return; const link = buildReferralInviteLink(st.code); setReferralInviteLink(link); await saveStudent({ ...st, referralsSent: [{ id: generateUniqueId('ref'), friendName: referralFriendName.trim(), friendContact: referralFriendContact.trim(), status: 'aguardando_pagamento', discountAmount: oneTimeDiscountPreview, date: getTodayDatePtBr() }, ...referralsList] }); setReferralFriendName(''); setReferralFriendContact(''); notifyInfoToast('Indicação registrada! Link pronto para compartilhar.'); }} className="space-y-2 text-left text-xs">
                <input type="text" required placeholder="Nome do seu amigo *" value={referralFriendName} onChange={(e) => setReferralFriendName(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
                <input type="text" placeholder="WhatsApp ou e-mail do amigo" value={referralFriendContact} onChange={(e) => setReferralFriendContact(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
                <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs">Registrar Indicação e Gerar Link</button>
              </form>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => copyWithFeedback(referralInviteLink || buildReferralInviteLink(st.code), 'Link de indicação copiado!', setCopiedReferralLink)} className="py-2.5 rounded-xl bg-slate-800 text-amber-300 font-bold text-xs flex items-center justify-center gap-1.5">{copiedReferralLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copiedReferralLink ? 'Copiado!' : 'Copiar Link'}</button>
                <a href={buildReferralWhatsAppLink(st.name, st.code, referralInviteLink || buildReferralInviteLink(st.code))} target="_blank" rel="noreferrer" className="py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center justify-center">Enviar WhatsApp</a>
              </div>
              {referralsList.length > 0 && (
                <div className="text-left space-y-1.5 pt-2 border-t border-slate-800 text-xs">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Suas indicações ({referralsList.length})</div>
                  {referralsList.slice(0, 5).map(r => <div key={r.id} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex items-center justify-between gap-2"><div className="min-w-0"><div className="font-bold text-white truncate">{r.friendName}</div><div className="text-[10px] text-slate-400">{r.date}</div></div><span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${r.status === 'pago_desconto_5_proxima' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>{r.status === 'pago_desconto_5_proxima' ? `5% OFF (R$ ${r.discountAmount},00)` : 'Aguardando pgto'}</span></div>)}
                </div>
              )}
            </div>
          </div>
        )}

        {viewingMateStudent && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3 my-auto max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between"><div><h3 className="font-bold text-base text-amber-400">Treinos de {viewingMateStudent.name}</h3><p className="text-[11px] text-slate-400">Dias e horários confirmados</p></div><button type="button" onClick={() => setViewingMateHistoryId(null)} className="p-1.5 rounded-lg bg-slate-800 text-slate-400"><X className="w-4 h-4" /></button></div>
              {!(viewingMateStudent.attendanceHistory || []).length ? <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 text-center text-xs text-slate-400">Nenhuma presença confirmada registrada ainda.</div> : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">{(viewingMateStudent.attendanceHistory || []).map(att => (
                  <div key={att.id} className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="text-white truncate">{att.label} <span className="text-[9px] text-emerald-400">[{getAttendanceOriginLabel(att)}]</span></span>
                    <span className="text-emerald-400 font-mono shrink-0">{att.date}</span>
                  </div>
                ))}</div>
              )}
              <button type="button" onClick={() => setViewingMateHistoryId(null)} className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Fechar</button>
            </div>
          </div>
        )}

        {showFamilyReqModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto">
            <form onSubmit={async (e) => { e.preventDefault(); if (!reqModalCalc.isValidFamily) { notifySyncError('Escolha pelo menos 2 pessoas para o Plano Familiar.'); return; } await saveStudent({ ...st, familyRequest: { planId: reqModalCalc.planId, adults: reqFamilyAdults, kids: reqFamilyKids, calculatedFee: reqModalCalc.finalFee, membersText: reqFamilyMembers.trim(), status: 'pending' } }, { type: 'PLANO_FAMILIAR', description: `solicitou ${reqModalCalc.label} (R$ ${reqModalCalc.finalFee},00) para: ${reqFamilyMembers.trim()}` }); setShowFamilyReqModal(false); notifyInfoToast('Solicitação de Plano Familiar enviada!'); }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3 my-auto max-h-[90vh] overflow-y-auto">
              <h3 className="font-bold text-base text-amber-400">Solicitar Plano Familiar</h3>
              <FamilyCalculatorBox adults={reqFamilyAdults} kids={reqFamilyKids} onChangeAdults={setReqFamilyAdults} onChangeKids={setReqFamilyKids} adultFee={config.adultFee} kidsFee={config.kidsFee} />
              <input type="text" required placeholder="Nome do cônjuge / irmãos / familiares *" value={reqFamilyMembers} onChange={(e) => setReqFamilyMembers(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" />
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowFamilyReqModal(false)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold">Cancelar</button>
                <button type="submit" disabled={!reqModalCalc.isValidFamily} className="flex-1 py-2.5 rounded-xl bg-amber-500 disabled:opacity-40 text-slate-950 text-xs font-bold">Enviar (R$ {reqModalCalc.finalFee},00)</button>
              </div>
            </form>
          </div>
        )}

        {showPixModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-4 text-center">
              <div className="flex items-center justify-between"><h3 className="font-bold text-base text-white">{payModalStep === 'choose' ? 'Escolha como pagar' : 'Pagamento Pix • Krya BJJ'}</h3><button onClick={() => setShowPixModal(false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-400"><X className="w-4 h-4" /></button></div>
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 text-xs space-y-1">
                <div className="text-slate-400">Valor a Pagar: <strong className="text-emerald-400 text-sm">R$ {fin.chargeAmount},00</strong></div>
                {payModalStep === 'pix' && (<><div className="text-slate-400">Favorecido: <strong className="text-slate-200">{config.pixFullName || config.pixBeneficiary}</strong></div><div className="text-[11px] font-mono text-amber-300 break-all">Chave PIX: {config.pixKey}</div></>)}
              </div>
              {payModalStep === 'choose' ? (
                <div className="space-y-2.5 text-left">
                  <button type="button" onClick={() => { setCopiedPix(false); setPayModalStep('pix'); }} className="w-full p-3.5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-emerald-500/50 flex items-center justify-between"><div className="flex items-center gap-3"><QrCode className="w-5 h-5 text-emerald-400" /><div><div className="font-bold text-sm text-white">Pix (QR Code / Copia e Cola)</div><div className="text-[11px] text-slate-400">Baixa automática pelo banco</div></div></div><ChevronRight className="w-4 h-4 text-emerald-400" /></button>
                  <button type="button" onClick={() => { saveStudent({ ...st, paymentStatus: 'Aguardando aprovação', pendingPaymentMethod: 'Dinheiro' }, { type: 'PAGAMENTO_DINHEIRO', description: `informou pagamento em Dinheiro (${st.name} • ${st.code})` }); setShowPixModal(false); notifyInfoToast('Solicitação em Dinheiro enviada para autorização.'); }} className="w-full p-3.5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-amber-500/50 flex items-center justify-between"><div className="flex items-center gap-3"><DollarSign className="w-5 h-5 text-amber-400" /><div><div className="font-bold text-sm text-white">Dinheiro</div><div className="text-[11px] text-slate-400">Requer autorização do Admin/Master</div></div></div><ChevronRight className="w-4 h-4 text-amber-400" /></button>
                </div>
              ) : (
                <>
                  <div className="bg-white p-3 rounded-2xl w-44 h-44 mx-auto"><img src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(pixPayload)}`} alt="QR Code Pix" className="w-full h-full" /></div>
                  <button onClick={() => copyWithFeedback(pixPayload, 'Código Pix copiado!', setCopiedPix)} className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-black flex items-center justify-center gap-2">{copiedPix ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copiedPix ? 'Código Pix Copiado!' : 'Copiar Pix Copia e Cola'}</button>
                  <button type="button" onClick={() => setPayModalStep('choose')} className="w-full py-1.5 text-xs text-slate-400">← Voltar</button>
                </>
              )}
            </div>
          </div>
        )}

        {showPassModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
              <h3 className="font-bold text-base">Alterar Minha Senha</h3>
              <input type="text" placeholder="Nova senha (mín. 4)" value={newStudentPass} onChange={(e) => setNewStudentPass(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" />
              <div className="flex gap-2">
                <button onClick={() => setShowPassModal(false)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold">Cancelar</button>
                <button onClick={() => { if (isValidPasswordInput(newStudentPass)) { saveStudent({ ...st, password: newStudentPass.trim() }); setShowPassModal(false); } else notifySyncError('Mínimo 4 caracteres.'); }} className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">Salvar</button>
              </div>
            </div>
          </div>
        )}

        {renderInstallModal()}
      </div>
    );
  }

  // =========================================================================
  // PAINEL DO PROFESSOR (FILA ACUMULATIVA DE ALUNOS E MÚLTIPLOS HORÁRIOS)
  // =========================================================================
  if (role === 'prof') {
    const todayStr = getTodayDatePtBr();
    const myStats = getProfessorMonthlyStats(currentProfessor, config.teacherClassRate ?? 36);
    const pendingEntriesForSchedule = allPendingCheckinEntries.filter(entry => entry.checkin.scheduleId === activeStaffSchedule?.id);
    const myPendingQueue = getProfessorPendingCheckins(currentProfessor);
    const alreadyMarkedSelectedScheduleToday = currentProfessor && activeStaffSchedule
      ? hasProfessorAttendanceForScheduleOnDate(currentProfessor, activeStaffSchedule.id, todayStr)
      : false;

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src={currentProfessor?.photo || '/logo-krya.jpg'} alt="Krya BJJ" className="w-9 h-9 rounded-xl object-cover bg-black border border-emerald-500/30 shrink-0" />
            <span className="font-bold text-sm truncate">{currentProfessor ? `Tatame • ${currentProfessor.name}` : 'Tatame • Professor'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => syncFromCloud(true)} title="Sincronizar" className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-amber-400"><RefreshCw className="w-3.5 h-3.5" /></button>
            {currentProfessor && <button type="button" onClick={() => { pushNavState({ modal: 'profProfile' }); setProfProfileName(currentProfessor.name || ''); setProfProfileBirthDate(currentProfessor.birthDate || ''); setProfProfilePhoto(currentProfessor.photo || ''); setShowProfProfileModal(true); }} className="flex items-center gap-1 text-xs bg-slate-800 text-amber-300 font-bold px-2.5 py-1.5 rounded-lg"><Settings className="w-3.5 h-3.5" /> Meu Perfil</button>}
            <button onClick={handleLogout} className="flex items-center gap-1 text-xs bg-slate-800 px-2.5 py-1.5 rounded-lg"><LogOut className="w-3.5 h-3.5" /> Sair</button>
          </div>
        </div>

        <div className="max-w-lg mx-auto p-4 space-y-4">
          {renderFeedbackBanners()}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setProfTab('chamada')} className={`py-2.5 rounded-xl text-xs font-bold border ${profTab === 'chamada' ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-900 text-slate-300 border-slate-800'}`}>Presenças ({pendingEntriesForSchedule.length})</button>
            <button type="button" onClick={() => { pushNavState({ profTab: 'repasse' }); setProfTab('repasse'); }} className={`py-2.5 rounded-xl text-xs font-bold border ${profTab === 'repasse' ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-900 text-slate-300 border-slate-800'}`}>Aulas & Repasse (R$ {myStats.currentEarned},00)</button>
          </div>

          {profTab === 'repasse' ? (
            <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between"><h2 className="font-black text-base text-emerald-400">Repasse do Mês</h2><span className="text-xs font-mono bg-slate-950 px-2.5 py-1 rounded-lg text-amber-300">{myStats.currentComp}</span></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5"><div className="text-[11px] text-slate-400">Aulas Dadas</div><div className="text-2xl font-black text-white mt-1">{myStats.currentClasses}</div></div>
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5"><div className="text-[11px] text-slate-400">A Receber</div><div className="text-2xl font-black text-emerald-400 mt-1">R$ {myStats.currentEarned},00</div></div>
              </div>
              {myPendingQueue.length > 0 && (
                <div className="space-y-1.5 text-xs">
                  <div className="text-[10px] font-bold text-amber-300 uppercase">Aulas acumuladas aguardando aprovação ({myPendingQueue.length})</div>
                  {myPendingQueue.map(p => <div key={p.id} className="bg-slate-950 border border-amber-500/30 rounded-xl px-3 py-2 flex justify-between"><span className="truncate">{p.label}</span><span className="text-amber-300 font-mono">{p.date}</span></div>)}
                </div>
              )}
              {myStats.history.slice(0, 12).map(h => <div key={h.id} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between text-xs"><span className="truncate">{h.label}</span><span className="text-emerald-400 font-mono">{h.date}</span></div>)}
            </div>
          ) : (
            <>
              {renderBirthdayBanner(false)}
              <div className="bg-slate-900 border-2 border-amber-500/60 rounded-3xl p-4 space-y-3">
                <select value={activeStaffSchedule?.id || ''} onChange={(e) => setStaffActiveScheduleId(e.target.value)} className="w-full bg-slate-950 border-2 border-amber-500/50 rounded-2xl px-4 py-3 text-sm font-black text-white">
                  {orderedSchedules.map(sc => <option key={sc.id} value={sc.id}>{sc.time} — {sc.title} ({sc.tatame})</option>)}
                </select>
                {currentProfessor && (
                  <button type="button" disabled={alreadyMarkedSelectedScheduleToday || !activeStaffSchedule} onClick={() => activeStaffSchedule && handleQueueProfessorCheckin(currentProfessor, activeStaffSchedule, todayStr)} className="w-full py-2.5 rounded-2xl bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-black text-xs">
                    {alreadyMarkedSelectedScheduleToday ? `Aula de ${activeStaffSchedule?.time || ''} Já Marcada Hoje` : `Enviar Aula (${activeStaffSchedule?.time || ''}) p/ Aprovação`}
                  </button>
                )}
                {pendingEntriesForSchedule.map(({ student: st, checkin }) => {
                  const stFin = getEffectiveFinancialState(st, students, config.dueToleranceDays);
                  const isSelfAdmin = isAnyAdminSession && currentStudent?.id === st.id;
                  return (
                    <div key={checkin.id} className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 p-3 rounded-2xl">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate flex items-center gap-1.5"><span className="truncate">{st.name}</span>{stFin.isOverdue && <span className="text-[10px] bg-red-500/20 text-red-300 px-1.5 py-0.5 rounded font-bold shrink-0">Vencido</span>}</div>
                        <div className="text-[11px] text-slate-400">{st.category} • <strong className="text-emerald-400 font-mono">{checkin.date}</strong> • {checkin.label}</div>
                      </div>
                      {isSelfAdmin ? <span className="text-[11px] text-slate-500 shrink-0">Bloqueado</span> : (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button type="button" onClick={() => handleConfirmStudentCheckinItem(st, checkin)} className="px-3 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-black">Confirmar</button>
                          <button type="button" onClick={() => handleRejectStudentCheckinItem(st, checkin)} className="px-3 py-2 rounded-xl bg-red-950/80 hover:bg-red-900 border border-red-700/60 text-red-200 text-xs font-bold">Recusar</button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="relative"><Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" /><input type="text" placeholder="Buscar aluno..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-9 py-2.5 text-sm" /></div>
              <div className="space-y-3">
                {[...students].sort(compareByGraduationDesc).filter(s => matchesSearchQuery(s, searchNorm)).map(st => {
                  const isAdultBelt = st.category === 'Adultos (16+)' || isAdultBeltId(st.beltId);
                  const target = isAdultBelt ? getAdultClassesPerDegree(st.beltId) : getKidsClassesPerDegree(st.age, st.beltId);
                  const maxDeg = getMaxDegreesForBelt(st.category, st.beltId);
                  const isSelfAdmin = isAnyAdminSession && currentStudent?.id === st.id;
                  return (
                    <div key={st.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div><div className="font-bold text-white">{st.name}</div><div className="text-xs text-slate-400">{st.category} • {st.degrees}/{maxDeg}º Grau • {st.classesInCurrentDegree}/{target || 'IBJJF'} aulas</div></div>
                        <button disabled={st.degrees >= maxDeg || isSelfAdmin} onClick={() => saveStudent({ ...st, degrees: Math.min(maxDeg, st.degrees + 1), classesInCurrentDegree: 0 })} className="text-xs bg-slate-800 px-3 py-1.5 rounded-lg text-amber-300 font-semibold disabled:opacity-40">+ Grau</button>
                      </div>
                      <BeltVisual category={st.category} beltId={st.beltId} degrees={st.degrees} behavioral={st.behavioral} />
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {showProfProfileModal && currentProfessor && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <form onSubmit={async (e) => { e.preventDefault(); await saveProfessor({ ...currentProfessor, name: profProfileName.trim(), birthDate: profProfileBirthDate, photo: profProfilePhoto }); setShowProfProfileModal(false); }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
              <h3 className="font-bold text-base text-amber-400">Meu Perfil</h3>
              <input type="text" required value={profProfileName} onChange={(e) => setProfProfileName(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
              <input type="date" value={profProfileBirthDate} onChange={(e) => setProfProfileBirthDate(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
              <input type="file" accept="image/*" onChange={async (e) => { if (e.target.files?.[0]) setProfProfilePhoto(await compressImage(e.target.files[0], 300, 0.75)); }} className="text-xs text-slate-300" />
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowProfProfileModal(false)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold">Cancelar</button>
                <button type="submit" className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">Salvar</button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // DADOS COMPARTILHADOS ENTRE ADMIN E MASTER
  // =========================================================================
  const visibleStaff = [...(canManageAll ? professors : onlyProfessors)].sort(compareByGraduationDesc);
  const adultStudents = [...students.filter(s => s.category === 'Adultos (16+)')].sort(compareByGraduationDesc);
  const kidsStudents = [...students.filter(s => isKidsOrJuvenilCategory(s.category))].sort(compareByGraduationDesc);
  const babyKidsStudents = [...students.filter(s => s.category === 'Baby Kids (4-6)')].sort(compareByGraduationDesc);
  const orderedRegisteredStudents = [...students].sort(compareByGraduationDesc);

  const totalRevenue = students.filter(s => s.familyRole !== 'dependente' && getEffectiveFinancialState(s, students, config.dueToleranceDays).paymentStatus === 'Em dia').reduce((acc, s) => acc + Number(s.fee || 0), 0);
  const pendingRevenue = students.filter(s => s.familyRole !== 'dependente' && getEffectiveFinancialState(s, students, config.dueToleranceDays).paymentStatus !== 'Em dia').reduce((acc, s) => acc + Number(getEffectiveFinancialState(s, students, config.dueToleranceDays).chargeAmount ?? s.fee ?? 0), 0);
  const awaitingApprovalCount = students.filter(s => s.familyRole !== 'dependente' && getEffectiveFinancialState(s, students, config.dueToleranceDays).paymentStatus === 'Aguardando aprovação').length;
  const overdueCount = students.filter(s => s.familyRole !== 'dependente' && getEffectiveFinancialState(s, students, config.dueToleranceDays).paymentStatus === 'Vencido').length;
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
      const order = { 'Vencido': 0, 'Aguardando aprovação': 1, 'Pendente': 2, 'Em dia': 3 };
      return (order[getEffectiveFinancialState(a, students, config.dueToleranceDays).paymentStatus] ?? 2) - (order[getEffectiveFinancialState(b, students, config.dueToleranceDays).paymentStatus] ?? 2);
    });

  // =========================================================================
  // PAINEL UNIFICADO DOS ADMINISTRADORES (ADMIN, ADMIN RECEPÇÃO E ALUNO ADMIN)
  // =========================================================================
  if (!isMaster) {
    const adminStudentSections = {
      adultos: { title: 'Alunos Adultos (16+)', items: adultStudents },
      kids: { title: 'Kids / Juvenil (7–15)', items: kidsStudents },
      baby_kids: { title: 'Baby Kids (4–6)', items: babyKidsStudents }
    };
    const activeStudentSection = adminStudentSections[adminView] || null;
    const globalMatchingStudents = adminGlobalSearchNorm ? orderedRegisteredStudents.filter(s => matchesSearchQuery(s, adminGlobalSearchNorm)) : [];

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center justify-between sticky top-0 z-20 gap-2">
          <div className="flex items-center gap-2.5 min-w-0"><img src="/logo-krya.jpg" alt="Krya BJJ" className="w-10 h-10 rounded-xl object-contain bg-black border border-amber-500/30 p-0.5 shrink-0" /><div className="min-w-0"><div className="font-black text-sm leading-tight truncate">KRYA BJJ</div><div className="text-[10px] text-amber-400 uppercase font-bold truncate">{actorName}</div></div></div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button type="button" onClick={() => syncFromCloud(true)} title="Sincronizar" className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-amber-400"><RefreshCw className="w-3.5 h-3.5" /></button>
            {isPromotedStudentAdmin && <button type="button" onClick={() => { setAdminView('menu'); setAdminGlobalSearch(''); setPromotedPanelMode('student'); }} className="flex items-center gap-1 text-xs bg-amber-500 text-slate-950 font-black px-2.5 py-1.5 rounded-lg"><RefreshCw className="w-3.5 h-3.5" /> Painel do Aluno</button>}
            <button onClick={handleLogout} className="p-2 rounded-xl bg-slate-800 text-slate-300"><LogOut className="w-4 h-4" /></button>
          </div>
        </div>

        <div className="max-w-lg mx-auto px-4 pt-4 space-y-3">
          {renderFeedbackBanners()}
          {renderBirthdayBanner(true)}

          {adminView === 'menu' ? (
            <div className="space-y-3">
              {createdPreRegShare && (
                <div className="bg-emerald-950/90 border-2 border-emerald-500 rounded-3xl p-4 space-y-3">
                  <div className="flex justify-between font-black text-sm text-emerald-300"><span>Pré-cadastro de {createdPreRegShare.name} pronto!</span><button type="button" onClick={() => setCreatedPreRegShare(null)}><X className="w-4 h-4" /></button></div>
                  <div className="grid grid-cols-2 gap-2">
                    <a href={buildPreRegWhatsAppLink(createdPreRegShare)} target="_blank" rel="noreferrer" className="py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs text-center">Enviar WhatsApp</a>
                    <button type="button" onClick={() => copyWithFeedback(buildPreRegLink(createdPreRegShare), 'Link copiado!')} className="py-2.5 rounded-xl bg-slate-900 border border-emerald-500/40 text-emerald-200 font-bold text-xs">Copiar Link</button>
                  </div>
                </div>
              )}

              <div className="relative"><Search className="w-4 h-4 text-amber-400 absolute left-3.5 top-3" /><input type="text" placeholder="Busca rápida por nome, código, telefone ou faixa..." value={adminGlobalSearch} onChange={(e) => setAdminGlobalSearch(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-2xl pl-10 pr-9 py-2.5 text-sm outline-none" />{adminGlobalSearch && <button type="button" onClick={() => setAdminGlobalSearch('')} className="text-slate-400 absolute right-3 top-2.5"><X className="w-4 h-4" /></button>}</div>

              {adminGlobalSearchNorm ? (
                <div className="space-y-2.5">{globalMatchingStudents.length === 0 ? <div className="text-center py-8 text-xs text-slate-400 bg-slate-900/50 rounded-2xl">Nenhum aluno encontrado.</div> : globalMatchingStudents.map(renderAdminStudentCard)}</div>
              ) : (
                <>
                  <button type="button" onClick={() => { pushNavState({ modal: 'preReg' }); setShowPreRegModal(true); }} className="w-full p-4 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-between shadow-lg"><div className="flex items-center gap-3.5 text-left"><UserPlus className="w-6 h-6" /><div><div className="font-black text-base">+ Novo Pré-Cadastro</div><div className="text-xs font-semibold opacity-80">Gerar link de matrícula</div></div></div><ChevronRight className="w-5 h-5" /></button>
                  {[
                    { id: 'aguardando', title: 'Aguardando Finalizar Ficha', desc: 'Enviar link ou ativar ficha', count: pendingPreRegs.length, icon: Clock },
                    { id: 'adultos', title: 'Alunos Adultos (16+)', desc: 'Toque no nome ou engrenagem para editar ficha', count: adultStudents.length, icon: Users },
                    { id: 'kids', title: 'Kids / Juvenil (7–15)', desc: 'Toque no nome ou engrenagem para editar ficha', count: kidsStudents.length, icon: Users },
                    { id: 'baby_kids', title: 'Baby Kids (4–6)', desc: 'Toque no nome ou engrenagem para editar ficha', count: babyKidsStudents.length, icon: Users },
                    ...(canConfirmCheckins ? [{ id: 'presencas', title: 'Confirmar Presenças', desc: 'Check-ins pendentes (alunos e profs)', count: allPendingCheckinEntries.length + pendingTeacherCheckinEntries.length, icon: Calendar }] : []),
                    ...(canManageFinanceActions ? [{ id: 'financeiro', title: 'Financeiro & Baixas', desc: `${overdueCount} vencido(s) • ${awaitingApprovalCount} em análise`, count: awaitingApprovalCount + familyRequests.length, icon: DollarSign }] : [])
                  ].map(card => {
                    const IconComp = card.icon;
                    return (
                      <button key={card.id} type="button" onClick={() => { pushNavState({ adminView: card.id }); setAdminView(card.id); setSearch(''); setAdminOnlyPendingFilter(false); }} className="w-full p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-amber-500/40 flex items-center justify-between text-left">
                        <div className="flex items-center gap-3.5"><IconComp className="w-6 h-6 text-amber-400" /><div><div className="font-black text-sm text-white">{card.title}</div><div className="text-xs text-slate-400">{card.desc}</div></div></div>
                        <div className="flex items-center gap-2"><span className="px-2.5 py-1 rounded-full bg-slate-950 text-amber-400 text-xs font-black">{card.count}</span><ChevronRight className="w-5 h-5 text-slate-500" /></div>
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl p-3">
                <button type="button" onClick={() => { setAdminView('menu'); setSearch(''); setAdminOnlyPendingFilter(false); }} className="flex items-center gap-1.5 text-xs font-bold text-amber-400 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800"><ArrowLeft className="w-4 h-4" /> Voltar ao Menu</button>
                <div className="font-black text-sm text-white">{activeStudentSection ? activeStudentSection.title : adminView.toUpperCase()}</div>
              </div>

              {adminView === 'aguardando' && pendingPreRegs.map(pr => (
                <div key={pr.token} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2"><div className="min-w-0"><div className="font-bold text-sm text-white truncate">{pr.name}</div><div className="text-xs text-slate-400 truncate">{pr.phone} • {pr.email}</div></div><a href={buildPreRegWhatsAppLink(pr)} target="_blank" rel="noreferrer" className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs shrink-0">WhatsApp</a></div>
                  <div className="flex justify-between pt-2 border-t border-slate-800"><button type="button" onClick={() => copyWithFeedback(buildPreRegLink(pr), 'Link copiado!')} className="px-3 py-1.5 rounded-xl bg-slate-800 text-xs font-semibold">Copiar Link</button><button type="button" onClick={() => { pushNavState({ modal: 'editPreReg', token: pr.token }); setConfirmDelete(false); setEditingPreReg({ ...pr }); }} className="px-3 py-1.5 rounded-xl bg-slate-800 text-amber-300 text-xs font-semibold">Editar / Ativar</button></div>
                </div>
              ))}

              {activeStudentSection && (
                <div className="space-y-2.5">
                  <input type="text" placeholder="Buscar por nome, código, telefone ou faixa..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm" />
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setAdminOnlyPendingFilter(false)} className={`flex-1 py-2 rounded-xl text-xs font-bold border ${!adminOnlyPendingFilter ? 'bg-slate-200 text-slate-950' : 'bg-slate-900 text-slate-400 border-slate-800'}`}>Todos ({activeStudentSection.items.length})</button>
                    <button type="button" onClick={() => setAdminOnlyPendingFilter(true)} className={`flex-1 py-2 rounded-xl text-xs font-bold border ${adminOnlyPendingFilter ? 'bg-red-500 text-white' : 'bg-slate-900 text-slate-400 border-slate-800'}`}>Só Inativos / Vencidos</button>
                  </div>
                  {activeStudentSection.items.filter(s => matchesSearchQuery(s, searchNorm)).filter(s => !adminOnlyPendingFilter || getEffectiveFinancialState(s, students, config.dueToleranceDays).isBlocked || getEffectiveFinancialState(s, students, config.dueToleranceDays).paymentStatus !== 'Em dia').map(renderAdminStudentCard)}
                </div>
              )}

              {adminView === 'presencas' && (
                <div className="space-y-2.5">
                  {pendingTeacherCheckinEntries.length > 0 && (
                    <button type="button" onClick={handleApproveAllTeacherCheckins} className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs">
                      Aprovar Todas as Aulas Pendentes de Professores ({pendingTeacherCheckinEntries.length})
                    </button>
                  )}
                  {pendingTeacherCheckinEntries.map(({ prof, checkin }) => {
                    const unitRate = Math.max(0, Number(prof.ratePerClass ?? config.teacherClassRate ?? 36) || 0);
                    return (
                      <div key={checkin.id} className="bg-emerald-500/10 border border-emerald-500/40 p-3 rounded-xl flex items-center justify-between gap-2">
                        <div className="min-w-0"><div className="font-bold text-sm text-white truncate">{prof.name} <span className="text-[10px] text-emerald-300">(Prof)</span></div><div className="text-xs text-amber-300 truncate"><strong className="font-mono">{checkin.date}</strong> • {checkin.label} • {checkin.source || 'App'}</div></div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button type="button" onClick={() => handleApproveProfessorCheckinItem(prof, checkin, unitRate)} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold">Aprovar</button>
                          <button type="button" onClick={() => handleRejectProfessorCheckinItem(prof, checkin)} className="px-3 py-1.5 rounded-lg bg-red-950/80 border border-red-700/60 text-red-200 text-xs font-bold">Recusar</button>
                        </div>
                      </div>
                    );
                  })}
                  {allPendingCheckinEntries.map(({ student: item, checkin }) => (
                    <div key={checkin.id} className="bg-slate-900 border border-slate-800 p-3 rounded-xl flex items-center justify-between gap-2">
                      <div><div className="font-bold text-sm text-white">{item.name}</div><div className="text-xs text-slate-400"><strong className="text-emerald-400 font-mono">{checkin.date}</strong> • {checkin.label}</div></div>
                      {item.id === currentStudent?.id ? <span className="text-[11px] text-slate-500">Bloqueado p/ si mesmo</span> : (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button type="button" onClick={() => handleConfirmStudentCheckinItem(item, checkin)} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold">Confirmar</button>
                          <button type="button" onClick={() => handleRejectStudentCheckinItem(item, checkin)} className="px-3 py-1.5 rounded-lg bg-red-950/80 border border-red-700/60 text-red-200 text-xs font-bold">Recusar</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {adminView === 'financeiro' && (
                <div className="space-y-2.5">
                  {familyRequests.map(reqSt => {
                    const reqCounts = deriveCountsFromPlanId(reqSt.familyRequest?.planId, reqSt.category);
                    const reqAdults = reqSt.familyRequest?.adults ?? reqCounts.adults;
                    const reqKids = reqSt.familyRequest?.kids ?? reqCounts.kids;
                    const reqCalc = calculateFamilyPlanPricing({ adults: reqAdults, kids: reqKids, adultFee: config.adultFee, kidsFee: config.kidsFee, planId: reqSt.familyRequest?.planId });
                    return (
                      <div key={`fam_${reqSt.id}`} className="bg-blue-950/50 border border-blue-500/40 rounded-2xl p-3.5 space-y-2">
                        <div className="font-bold text-sm text-blue-200">Plano Familiar • {reqSt.name}</div>
                        <div className="text-xs text-slate-300">Formação: <strong>{reqCalc.label}</strong> — <strong className="text-emerald-400">R$ {reqCalc.finalFee},00</strong></div>
                        <div className="text-xs text-amber-300">Irmão / Familiares: {reqSt.familyRequest?.membersText}</div>
                        <div className="flex gap-2 pt-1">
                          <button type="button" onClick={() => saveStudent({ ...reqSt, familyRole: 'titular', familyPlanId: reqCalc.planId, familyAdults: reqAdults, familyKids: reqKids, familyMembersNote: reqSt.familyRequest?.membersText, fee: reqCalc.finalFee, familyRequest: null }, { type: 'PLANO_FAMILIAR', description: `aprovou ${reqCalc.label} (R$ ${reqCalc.finalFee},00) de ${reqSt.name} (${reqSt.code})` })} className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black">Aprovar Plano (R$ {reqCalc.finalFee},00)</button>
                          <button type="button" onClick={() => saveStudent({ ...reqSt, familyRequest: null })} className="px-3 py-1.5 rounded-xl bg-red-950/70 text-red-300 text-xs font-bold">Recusar</button>
                        </div>
                      </div>
                    );
                  })}
                  {sortedFinancialStudents.map(st => {
                    const fin = getEffectiveFinancialState(st, students, config.dueToleranceDays);
                    return (
                      <div key={st.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex items-center justify-between gap-2">
                        <div><div className="font-bold text-sm text-white">{st.name}</div><div className="text-xs text-slate-400">R$ {fin.chargeAmount},00 • Venc. dia {st.dueDay} • {fin.paymentStatus}</div></div>
                        {fin.paymentStatus === 'Em dia' ? <span className="text-xs font-bold text-emerald-400">Em dia ✓</span> : <button type="button" onClick={() => { pushNavState({ modal: 'manualPay', id: st.id }); setManualPayStudent(st); }} className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">Dar Baixa</button>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {renderSharedManagementModals()}
        {renderInstallModal()}
      </div>
    );
  }

  // =========================================================================
  // PAINEL MASTER COMPLETO (TODAS AS 8 ABAS E MODAIS RESTAURADOS)
  // =========================================================================
  const stockProfitTotal = (masterFinance.stockItems || []).reduce((acc, item) => acc + ((Number(item.sellPrice) || 0) - (Number(item.costPrice) || 0)) * (Number(item.soldQty) || 0), 0);
  const teacherPayoutTotal = onlyProfessors.reduce((acc, p) => acc + getProfessorMonthlyStats(p, config.teacherClassRate ?? 36).currentEarned, 0);
  const totalUtilityBills = (Number(masterFinance.waterBill) || 0) + (Number(masterFinance.electricityBill) || 0) + (Number(masterFinance.otherExpenses) || 0);
  const masterNetProfit = totalRevenue + stockProfitTotal - totalUtilityBills - teacherPayoutTotal;

  const folderDefinitions = [
    { id: 'adultos', title: 'Alunos Adultos', subtitle: '16+ anos', count: adultStudents.length, items: adultStudents },
    { id: 'kids', title: 'Kids / Juvenil', subtitle: '7 a 15 anos', count: kidsStudents.length, items: kidsStudents },
    { id: 'baby_kids', title: 'Baby Kids', subtitle: '4 a 6 anos', count: babyKidsStudents.length, items: babyKidsStudents },
    { id: 'professores', title: 'Professores & Admins', subtitle: 'Equipe e alunos promovidos', count: visibleStaff.length + promotedAdminStudents.length, items: visibleStaff }
  ];
  const currentFolderObj = folderDefinitions.find(f => f.id === selectedFolder);
  const viewingProfStats = viewingProfessor ? getProfessorMonthlyStats(viewingProfessor, config.teacherClassRate ?? 36) : null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2.5"><img src="/logo-krya.jpg" alt="Krya BJJ" className="w-10 h-10 rounded-xl object-contain bg-black border border-amber-500/30 p-0.5 shrink-0" /><div><div className="font-black text-sm">KRYA BJJ</div><div className="text-[10px] text-amber-400 uppercase font-bold">Controle Total • Dono Master</div></div></div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => syncFromCloud(true)} title="Sincronizar" className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-amber-400"><RefreshCw className="w-4 h-4" /></button>
          <button onClick={() => { pushNavState({ modal: 'preReg' }); setShowPreRegModal(true); }} className="flex items-center gap-1.5 bg-amber-500 text-slate-950 font-bold text-xs px-3 py-2 rounded-xl"><UserPlus className="w-4 h-4" /> Pré-Cadastro</button>
          <button onClick={handleLogout} className="p-2 rounded-xl bg-slate-800 text-slate-300"><LogOut className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 pt-4 space-y-3">
        {renderFeedbackBanners()}
        {renderBirthdayBanner(true)}

        <div className="flex gap-2 overflow-x-auto pb-2">
          {[
            { id: 'alunos', label: `Turmas & Equipe (${students.length + visibleStaff.length + promotedAdminStudents.length})` },
            { id: 'horarios', label: `Horários & Presenças (${allPendingCheckinEntries.length + pendingTeacherCheckinEntries.length})` },
            { id: 'precadastro', label: `Pré-Cadastrados (${pendingPreRegs.length})` },
            { id: 'cadastrados', label: `Cadastrados (${students.length})` },
            { id: 'financeiro', label: `Financeiro (${overdueCount} venc. • ${familyRequests.length + awaitingApprovalCount} pend.)` },
            { id: 'controle_master', label: 'Finanças & Estoque' },
            { id: 'historico', label: `Histórico (${auditLogs.length})` },
            { id: 'config', label: 'Configurações' }
          ].map(tab => <button key={tab.id} onClick={() => { setActiveTab(tab.id); setSelectedFolder(null); setSearch(''); }} className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${activeTab === tab.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 border border-slate-800'}`}>{tab.label}</button>)}
        </div>

        {activeTab === 'alunos' && (
          <div className="space-y-4">
            {!selectedFolder ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {folderDefinitions.map(folder => (
                  <button key={folder.id} onClick={() => { pushNavState({ folder: folder.id }); setSelectedFolder(folder.id); setSearch(''); }} className="bg-slate-900 border border-slate-800 hover:border-amber-500/40 rounded-2xl p-4 flex items-center justify-between text-left">
                    <div className="flex items-center gap-3.5"><Folder className="w-6 h-6 text-amber-400" /><div><div className="font-black text-base text-white">{folder.title}</div><div className="text-xs text-slate-400">{folder.subtitle}</div></div></div>
                    <span className="px-2.5 py-1 rounded-full bg-slate-950 text-xs font-black text-amber-400">{folder.count}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl p-3">
                  <button onClick={() => setSelectedFolder(null)} className="flex items-center gap-1.5 text-xs font-bold text-amber-400 px-2.5 py-1.5 rounded-xl bg-slate-950"><ArrowLeft className="w-4 h-4" /> Pastas</button>
                  <div className="font-black text-sm text-white">{currentFolderObj?.title}</div>
                </div>
                <input type="text" placeholder="Buscar por nome, código, telefone ou faixa..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm" />

                {selectedFolder === 'professores' ? (
                  <div className="space-y-4">
                    <div className="grid sm:grid-cols-2 gap-3">
                      {visibleStaff.filter(p => matchesSearchQuery(p, searchNorm)).map(prof => {
                        const pStats = getProfessorMonthlyStats(prof, config.teacherClassRate ?? 36);
                        const pendingProfCount = getProfessorPendingCheckins(prof).length;
                        return (
                          <div key={prof.id} onClick={() => { pushNavState({ modal: 'profDetail', id: prof.id }); setViewingProfId(prof.id); }} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-2 cursor-pointer hover:border-amber-500/40">
                            <div className="min-w-0">
                              <div className="font-bold text-sm truncate">{prof.name} <span className="text-[10px] text-amber-400">({getStaffRoleLabel(prof.role)})</span>{pendingProfCount > 0 && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">{pendingProfCount} pend.</span>}</div>
                              <div className="text-xs text-slate-400 truncate">Faixa {prof.beltId || 'preta'} ({prof.degrees || 0}º) • {pStats.currentClasses} aula(s) no mês</div>
                              <div className="text-[11px] text-emerald-400 mt-0.5">Toque para ver aulas, datas e horários</div>
                            </div>
                            <button type="button" title="Editar acesso e permissões" onClick={(e) => { e.stopPropagation(); pushNavState({ modal: 'prof', id: prof.id }); setEditingProf({ ...prof, adminPermissions: getNormalizedAdminPermissions(prof) }); setConfirmDelete(false); }} className="p-2 rounded-xl bg-slate-800 text-amber-400 hover:bg-amber-500 hover:text-slate-950 shrink-0"><Settings className="w-4 h-4" /></button>
                          </div>
                        );
                      })}
                      {promotedAdminStudents.filter(st => matchesSearchQuery(st, searchNorm)).map(st => (
                        <div key={`promo_${st.id}`} onClick={() => openAdminStudentFicha(st)} className="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 flex items-center justify-between cursor-pointer hover:border-amber-400">
                          <div><div className="font-bold text-sm">{st.name} <span className="text-[10px] text-amber-300 font-bold">(Aluno/Admin)</span></div><div className="text-xs text-slate-400">Faixa {st.beltId} ({st.degrees || 0}º) • Login: <span className="font-mono">{st.code}</span></div><div className="text-[11px] text-amber-400 mt-0.5">Toque para configurar permissões do painel Admin</div></div>
                          <Settings className="w-4 h-4 text-amber-400" />
                        </div>
                      ))}
                    </div>
                    <form onSubmit={async (e) => { e.preventDefault(); if (!newProfName.trim()) return; const { login, password } = generateStaffCredentials(newProfName.trim(), newProfRole); const created = { id: generateUniqueId('staff'), name: newProfName.trim(), role: newProfRole, login, password, birthDate: '', ratePerClass: Number(config.teacherClassRate ?? 36), taughtHistory: [], pendingTeacherCheckin: null, pendingTeacherCheckins: [], beltId: newProfRole === 'prof' ? newProfBelt : 'preta', degrees: newProfRole === 'prof' ? Number(newProfDegrees) : 0, adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS }, photo: newProfPhoto || '', facePhotos: [], faceDescriptors: [] }; await saveProfessor(created); setLastCreatedProf(created); setNewProfName(''); setNewProfPhoto(''); }} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                      <h3 className="font-bold text-sm">Cadastrar Professor ou Administrador</h3>
                      <div className="grid grid-cols-3 gap-2">{[{ id: 'prof', l: 'Professor' }, { id: 'admin', l: 'Admin' }, { id: 'reception_admin', l: 'Admin Recepção' }].map(r => <button type="button" key={r.id} onClick={() => setNewProfRole(r.id)} className={`py-2 rounded-xl text-xs font-bold border ${newProfRole === r.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-950 text-slate-300 border-slate-800'}`}>{r.l}</button>)}</div>
                      <input type="text" placeholder="Nome" value={newProfName} onChange={(e) => setNewProfName(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
                      {newProfRole === 'prof' && (
                        <div className="grid grid-cols-2 gap-2">
                          <select value={newProfBelt} onChange={(e) => setNewProfBelt(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm">{ADULT_BELTS.map(b => <option key={b.id} value={b.id}>Faixa {b.name}</option>)}</select>
                          <input type="number" min={0} max={6} placeholder="Graus" value={newProfDegrees} onChange={(e) => setNewProfDegrees(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
                        </div>
                      )}
                      <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Adicionar e Gerar Acesso</button>
                      {lastCreatedProf && <div className="text-xs text-emerald-400 font-mono">Criado: {lastCreatedProf.login} / {lastCreatedProf.password}</div>}
                    </form>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">{(currentFolderObj?.items || []).filter(s => matchesSearchQuery(s, searchNorm)).map(renderAdminStudentCard)}</div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'horarios' && (
          <div className="space-y-4">
            {pendingTeacherCheckinEntries.length > 0 && (
              <button type="button" onClick={handleApproveAllTeacherCheckins} className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs">
                Aprovar Todas as Aulas Pendentes de Professores ({pendingTeacherCheckinEntries.length})
              </button>
            )}
            {pendingTeacherCheckinEntries.map(({ prof, checkin }) => {
              const unitRate = Math.max(0, Number(prof.ratePerClass ?? config.teacherClassRate ?? 36) || 0);
              return (
                <div key={checkin.id} className="bg-emerald-500/10 border border-emerald-500/40 rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0"><div className="font-bold text-sm truncate">{prof.name} <span className="text-[10px] text-emerald-300">({checkin.source || 'App'})</span></div><div className="text-xs text-amber-300 truncate"><strong className="font-mono">{checkin.date}</strong> • {checkin.label}</div></div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button type="button" onClick={() => handleApproveProfessorCheckinItem(prof, checkin, unitRate)} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-black">Aprovar Aula</button>
                    <button type="button" onClick={() => handleRejectProfessorCheckinItem(prof, checkin)} className="px-3 py-1.5 rounded-lg bg-red-950/80 border border-red-700/60 text-red-200 text-xs font-bold">Recusar</button>
                  </div>
                </div>
              );
            })}

            {allPendingCheckinEntries.map(({ student: st, checkin }) => (
              <div key={checkin.id} className="bg-slate-900 border border-slate-800 p-3 rounded-xl flex items-center justify-between gap-2">
                <div className="min-w-0"><div className="font-bold text-sm truncate">{st.name}</div><div className="text-xs text-slate-400 truncate"><strong className="text-emerald-400 font-mono">{checkin.date}</strong> • {checkin.label}</div></div>
                {st.id === currentStudent?.id ? <span className="text-[11px] text-slate-500 shrink-0">Bloqueado p/ si mesmo</span> : (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button onClick={() => handleConfirmStudentCheckinItem(st, checkin)} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold">Confirmar</button>
                    <button type="button" onClick={() => handleRejectStudentCheckinItem(st, checkin)} className="px-3 py-1.5 rounded-lg bg-red-950/80 border border-red-700/60 text-red-200 text-xs font-bold">Recusar</button>
                  </div>
                )}
              </div>
            ))}

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
              {orderedSchedules.map(sc => (
                <div key={sc.id} className="flex items-center justify-between bg-slate-950 border border-slate-800 p-3 rounded-xl">
                  <div><div className="font-bold text-sm"><span className="text-amber-400 font-mono mr-2">{sc.time}</span>{sc.title}</div><div className="text-xs text-slate-400">{sc.tatame} • {sc.days}</div></div>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => { pushNavState({ modal: 'sched', id: sc.id }); setEditingSchedule({ ...sc }); }} className="p-2 rounded-lg bg-slate-800"><Settings className="w-4 h-4" /></button>
                    <button type="button" onClick={() => saveSchedules(schedules.filter(x => x.id !== sc.id))} className="p-2 rounded-lg bg-slate-800 text-red-400"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              ))}
              <form onSubmit={async (e) => { e.preventDefault(); if (!newSchedTitle.trim()) return; await saveSchedules([...schedules, { id: generateUniqueId('h'), time: newSchedTime, title: newSchedTitle.trim(), tatame: newSchedTatame, days: newSchedDays }]); setNewSchedTitle(''); }} className="pt-2 space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  <input type="time" value={newSchedTime} onChange={(e) => setNewSchedTime(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
                  <input type="text" placeholder="Turma" value={newSchedTitle} onChange={(e) => setNewSchedTitle(e.target.value)} className="col-span-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" placeholder="Tatame" value={newSchedTatame} onChange={(e) => setNewSchedTatame(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs" />
                  <input type="text" placeholder="Dias (ex: Seg / Qua / Sex)" value={newSchedDays} onChange={(e) => setNewSchedDays(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs" />
                </div>
                <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">+ Adicionar Horário</button>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'precadastro' && pendingPreRegs.map(pr => (
          <div key={pr.token} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
            <div><div className="font-bold text-white">{pr.name}</div><div className="text-xs text-slate-400">{pr.phone} • {pr.email}</div></div>
            <div className="flex gap-2">
              <a href={buildPreRegWhatsAppLink(pr)} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold">WhatsApp</a>
              <button onClick={() => { pushNavState({ modal: 'editPreReg', token: pr.token }); setEditingPreReg({ ...pr }); }} className="p-2 rounded-xl bg-slate-800"><Settings className="w-4 h-4" /></button>
            </div>
          </div>
        ))}

        {activeTab === 'cadastrados' && (
          <div className="space-y-2.5">
            <input type="text" placeholder="Buscar por nome, código, telefone ou faixa..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm" />
            {orderedRegisteredStudents.filter(s => matchesSearchQuery(s, searchNorm)).map(renderAdminStudentCard)}
          </div>
        )}

        {activeTab === 'financeiro' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4"><div className="text-xs text-slate-400">Recebido ({currentCompetence})</div><div className="text-xl font-black text-emerald-400">R$ {totalRevenue},00</div></div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4"><div className="text-xs text-slate-400">A Receber / Vencidos</div><div className="text-xl font-black text-amber-400">R$ {pendingRevenue},00</div></div>
            </div>

            {familyRequests.length > 0 && (
              <div className="bg-blue-950/50 border border-blue-500/40 rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-black text-blue-300 uppercase">Solicitações de Plano Familiar ({familyRequests.length})</div>
                {familyRequests.map(reqSt => {
                  const reqCounts = deriveCountsFromPlanId(reqSt.familyRequest?.planId, reqSt.category);
                  const reqAdults = reqSt.familyRequest?.adults ?? reqCounts.adults;
                  const reqKids = reqSt.familyRequest?.kids ?? reqCounts.kids;
                  const reqCalc = calculateFamilyPlanPricing({ adults: reqAdults, kids: reqKids, adultFee: config.adultFee, kidsFee: config.kidsFee, planId: reqSt.familyRequest?.planId });
                  return (
                    <div key={`fam_${reqSt.id}`} className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2">
                      <div><div className="font-bold text-sm text-white">{reqSt.name} <span className="text-xs text-slate-400">({reqSt.category})</span></div><div className="text-xs text-emerald-400 font-semibold">Formação: {reqCalc.label} — R$ {reqCalc.finalFee},00</div><div className="text-xs text-amber-300">Irmão / Familiares: {reqSt.familyRequest?.membersText}</div></div>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => saveStudent({ ...reqSt, familyRole: 'titular', familyPlanId: reqCalc.planId, familyAdults: reqAdults, familyKids: reqKids, familyMembersNote: reqSt.familyRequest?.membersText, fee: reqCalc.finalFee, familyRequest: null }, { type: 'PLANO_FAMILIAR', description: `aprovou ${reqCalc.label} (R$ ${reqCalc.finalFee},00) de ${reqSt.name} (${reqSt.code})` })} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-black">Aprovar Plano (R$ {reqCalc.finalFee},00)</button>
                        <button type="button" onClick={() => openAdminStudentFicha({ ...reqSt, familyRole: 'titular', familyPlanId: reqCalc.planId, familyAdults: reqAdults, familyKids: reqKids, familyMembersNote: reqSt.familyRequest?.membersText, fee: reqCalc.finalFee, familyRequest: null })} className="px-3 py-1.5 rounded-lg bg-slate-800 text-amber-300 text-xs font-bold">Editar Ficha</button>
                        <button type="button" onClick={() => saveStudent({ ...reqSt, familyRequest: null }, { type: 'PLANO_FAMILIAR', description: `recusou Plano Familiar de ${reqSt.name} (${reqSt.code})` })} className="px-3 py-1.5 rounded-lg bg-red-950/70 text-red-300 text-xs font-bold">Recusar</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex gap-2 overflow-x-auto pb-1">
              {[{ id: 'todos', label: 'Todos' }, { id: 'pendente', label: `Pendentes / Vencidos (${overdueCount})` }, { id: 'aguardando', label: `Aguardando (${awaitingApprovalCount})` }, { id: 'em_dia', label: 'Em dia' }].map(f => <button type="button" key={f.id} onClick={() => setFinanceFilter(f.id)} className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${financeFilter === f.id ? 'bg-slate-200 text-slate-950' : 'bg-slate-900 text-slate-400 border border-slate-800'}`}>{f.label}</button>)}
            </div>
            {sortedFinancialStudents.map(st => {
              const fin = getEffectiveFinancialState(st, students, config.dueToleranceDays);
              return (
                <div key={st.id} className={`bg-slate-900 border rounded-2xl p-3.5 flex items-center justify-between gap-2 ${fin.paymentStatus === 'Vencido' ? 'border-red-500/40' : 'border-slate-800'}`}>
                  <div>
                    <div className="font-bold text-sm text-white">{st.name} {fin.isDependent && <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full ml-1">Dependente de {fin.titular.name}</span>} {fin.paymentStatus === 'Vencido' && <span className="text-[10px] bg-red-500/20 text-red-300 px-2 py-0.5 rounded-full ml-1">Vencido</span>}</div>
                    <div className="text-xs text-slate-400">{fin.isDependent ? `R$ 0,00 (Responsável: ${fin.titular.name}) • ${fin.paymentStatus}` : `R$ ${fin.chargeAmount},00 • Venc. dia ${st.dueDay} • ${fin.paymentStatus}`}</div>
                  </div>
                  <div className="flex gap-1.5">
                    {fin.isDependent ? <button type="button" onClick={() => openAdminStudentFicha(st)} className="px-2.5 py-1.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold">Vínculo</button>
                      : fin.paymentStatus === 'Em dia' ? <button onClick={() => saveStudent({ ...st, paymentStatus: 'Pendente', paidCompetence: '', lastPaidDate: '', lastUnblockedCycleKey: '' })} className="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-400 text-xs font-bold">Em dia ✓</button>
                      : <button onClick={() => { pushNavState({ modal: 'manualPay', id: st.id }); setManualPayStudent(st); }} className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">Dar Baixa</button>}
                    {!fin.isDependent && (
                      <>
                        <button type="button" onClick={() => { pushNavState({ modal: 'fee', id: st.id }); setFeeEditStudent(st); setFeeEditValue(String(st.fee ?? 0)); }} className="px-2.5 py-1.5 rounded-xl bg-slate-800 text-amber-300 text-xs font-bold">Valor</button>
                        <button type="button" onClick={() => { pushNavState({ modal: 'credit', id: st.id }); setCreditModalStudent(st); setCreditPaidDate(st.lastPaidDate || ''); setCreditPaidAmount(String(st.lastPaidAmount ?? st.fee ?? 0)); setCreditBalanceInput(String(st.creditBalance ?? 0)); }} className="px-2.5 py-1.5 rounded-xl bg-slate-800 text-emerald-300 text-xs font-bold">Crédito</button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'controle_master' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5"><div className="text-[11px] text-slate-400">Receita Alunos</div><div className="text-lg font-black text-emerald-400">R$ {totalRevenue},00</div></div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5"><div className="text-[11px] text-slate-400">Lucro Estoque</div><div className="text-lg font-black text-amber-400">R$ {stockProfitTotal},00</div></div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5"><div className="text-[11px] text-slate-400">Repasse Profs</div><div className="text-lg font-black text-purple-300">-R$ {teacherPayoutTotal},00</div></div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5"><div className="text-[11px] text-slate-400">Contas</div><div className="text-lg font-black text-red-400">-R$ {totalUtilityBills},00</div></div>
              <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl p-3.5 col-span-2 sm:col-span-1"><div className="text-[11px] text-slate-400">Líquido</div><div className={`text-lg font-black ${masterNetProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>R$ {masterNetProfit},00</div></div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 grid sm:grid-cols-3 gap-3 text-xs">
              <div><label className="text-slate-400 block mb-1">Água (R$)</label><input type="number" value={masterFinance.waterBill} onChange={(e) => saveMasterFinance({ ...masterFinance, waterBill: Number(e.target.value) || 0 })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
              <div><label className="text-slate-400 block mb-1">Luz (R$)</label><input type="number" value={masterFinance.electricityBill} onChange={(e) => saveMasterFinance({ ...masterFinance, electricityBill: Number(e.target.value) || 0 })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
              <div><label className="text-slate-400 block mb-1">Outros (R$)</label><input type="number" value={masterFinance.otherExpenses} onChange={(e) => saveMasterFinance({ ...masterFinance, otherExpenses: Number(e.target.value) || 0 })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
              {(masterFinance.stockItems || []).map(item => (
                <div key={item.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between">
                  <div><div className="font-bold text-sm">{item.name}</div><div className="text-xs text-slate-400">Estoque: {item.stockQty} • Vendidos: {item.soldQty} • Lucro un.: R$ {(Number(item.sellPrice) || 0) - (Number(item.costPrice) || 0)},00</div></div>
                  <button type="button" disabled={item.stockQty <= 0} onClick={() => saveMasterFinance({ ...masterFinance, stockItems: masterFinance.stockItems.map(x => x.id === item.id ? { ...x, stockQty: x.stockQty - 1, soldQty: x.soldQty + 1 } : x) })} className="px-3 py-1.5 rounded-xl bg-emerald-500 disabled:opacity-40 text-slate-950 font-black text-xs">Vender 1</button>
                </div>
              ))}
              <form onSubmit={async (e) => { e.preventDefault(); if (!newStockName.trim()) return; await saveMasterFinance({ ...masterFinance, stockItems: [...(masterFinance.stockItems || []), { id: generateUniqueId('stk'), name: newStockName.trim(), stockQty: Number(newStockQty) || 0, soldQty: 0, costPrice: Number(newStockCost) || 0, sellPrice: Number(newStockPrice) || 0 }] }); setNewStockName(''); }} className="grid grid-cols-5 gap-2 pt-2">
                <input type="text" required placeholder="Item" value={newStockName} onChange={(e) => setNewStockName(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs" />
                <input type="number" placeholder="Qtd" value={newStockQty} onChange={(e) => setNewStockQty(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs" />
                <input type="number" placeholder="Custo" value={newStockCost} onChange={(e) => setNewStockCost(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs" />
                <input type="number" placeholder="Venda" value={newStockPrice} onChange={(e) => setNewStockPrice(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs" />
                <button type="submit" className="rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">+ Item</button>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'historico' && (
          <div className="space-y-2">
            {auditLogs.map(log => <div key={log.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex justify-between gap-2 text-xs"><span><strong className="text-amber-400">[{log.actionType}]</strong> {log.description}</span><span className="text-slate-400 font-mono shrink-0">{log.timestamp}</span></div>)}
          </div>
        )}

        {activeTab === 'config' && (
          <div className="space-y-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 grid sm:grid-cols-2 gap-3 text-xs">
              <div><label className="text-slate-400 block mb-1">Senha Master</label><input type="text" value={config.masterPass} onChange={(e) => saveConfig({ ...config, masterPass: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
              <div><label className="text-slate-400 block mb-1">Chave Pix</label><input type="text" value={config.pixKey} onChange={(e) => saveConfig({ ...config, pixKey: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono" /></div>
              <div><label className="text-slate-400 block mb-1">Login Totem Facial</label><input type="text" value={config.totemLogin || 'totem'} onChange={(e) => saveConfig({ ...config, totemLogin: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono" /></div>
              <div><label className="text-slate-400 block mb-1">Senha Totem Facial</label><input type="text" value={config.totemPass || 'totem123'} onChange={(e) => saveConfig({ ...config, totemPass: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono" /></div>
              <div><label className="text-slate-400 block mb-1">Mensalidade Adulto (R$)</label><input type="number" value={config.adultFee} onChange={(e) => saveConfig({ ...config, adultFee: Number(e.target.value) || 0 })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
              <div><label className="text-slate-400 block mb-1">Mensalidade Kids (R$)</label><input type="number" value={config.kidsFee} onChange={(e) => saveConfig({ ...config, kidsFee: Number(e.target.value) || 0 })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
              <div><label className="text-slate-400 block mb-1">Valor Aula Professor (R$)</label><input type="number" value={config.teacherClassRate ?? 36} onChange={(e) => saveConfig({ ...config, teacherClassRate: Number(e.target.value) || 0 })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
              <div><label className="text-slate-400 block mb-1">Tolerância Vencimento (dias, 0 = rígido)</label><input type="number" min={0} value={config.dueToleranceDays ?? 0} onChange={(e) => saveConfig({ ...config, dueToleranceDays: Math.max(0, Number(e.target.value) || 0) })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div>
            </div>

            <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="font-bold text-amber-300">Resetar Biometria Facial em Massa (por turma)</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'Adultos (16+)', label: 'Adultos' },
                  { id: 'kids', label: 'Kids / Juvenil' },
                  { id: 'Baby Kids (4-6)', label: 'Baby Kids' },
                  { id: 'todos', label: 'Todos Alunos' }
                ].map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setConfirmBulkResetCategory(item.id)}
                    className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-red-950/60 border border-slate-800 hover:border-red-700/60 text-amber-200 font-bold"
                  >
                    Resetar {item.label}
                  </button>
                ))}
              </div>
              {confirmBulkResetCategory && (
                <div className="bg-red-950/70 border border-red-700 rounded-xl p-3 flex items-center justify-between gap-2">
                  <span className="text-red-200 font-semibold">Confirmar reset em massa ({confirmBulkResetCategory})?</span>
                  <div className="flex gap-2 shrink-0">
                    <button type="button" onClick={() => setConfirmBulkResetCategory('')} className="px-3 py-1.5 rounded-lg bg-slate-800 font-bold">Cancelar</button>
                    <button type="button" onClick={() => handleBulkResetBiometricsByCategory(confirmBulkResetCategory)} className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold">Confirmar</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {viewingProfessor && viewingProfStats && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-md w-full space-y-4 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                {viewingProfessor.photo ? <img src={viewingProfessor.photo} alt={viewingProfessor.name} className="w-12 h-12 rounded-full object-cover border border-amber-500/40 shrink-0" /> : <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center font-black text-amber-400 shrink-0">{viewingProfessor.name[0]}</div>}
                <div className="min-w-0"><h3 className="font-bold text-base text-white truncate">{viewingProfessor.name}</h3><p className="text-xs text-slate-400 truncate">Faixa {viewingProfessor.beltId || 'preta'} ({viewingProfessor.degrees || 0}º) • Login: <span className="font-mono">{viewingProfessor.login}</span></p></div>
              </div>
              <button type="button" onClick={() => setViewingProfId(null)} className="p-1.5 rounded-lg bg-slate-800 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3"><div className="text-[11px] text-slate-400">Aulas Dadas ({viewingProfStats.currentComp})</div><div className="text-xl font-black text-amber-400 mt-0.5">{viewingProfStats.currentClasses}</div></div>
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3"><div className="text-[11px] text-slate-400">Repasse do Mês</div><div className="text-xl font-black text-emerald-400 mt-0.5">R$ {viewingProfStats.currentEarned},00</div></div>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-300 uppercase">Datas e Horários das Aulas Dadas ({viewingProfStats.history.length})</div>
              {viewingProfStats.history.length === 0 ? <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 text-center text-xs text-slate-400">Nenhuma aula registrada/aprovada para este professor ainda.</div> : (
                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">{viewingProfStats.history.map(item => <div key={item.id} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-xs"><div className="min-w-0"><div className="font-bold text-white truncate">{item.label || 'Aula Confirmada'}</div><div className="text-[11px] text-slate-400 font-mono">Data: {item.date} • Comp.: {item.competence || viewingProfStats.currentComp}</div></div><span className="text-emerald-400 font-bold shrink-0">R$ {Number(item.amount ?? viewingProfStats.unitRate) || 0},00</span></div>)}</div>
              )}
            </div>
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => { const targetProf = viewingProfessor; setViewingProfId(null); pushNavState({ modal: 'prof', id: targetProf.id }); setEditingProf({ ...targetProf, adminPermissions: getNormalizedAdminPermissions(targetProf) }); setConfirmDelete(false); }} className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Editar Cadastro / Permissões</button>
              <button type="button" onClick={() => setViewingProfId(null)} className="px-4 py-2.5 rounded-xl bg-slate-800 text-xs font-bold">Fechar</button>
            </div>
          </div>
        </div>
      )}

      {editingProf && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <form onSubmit={async (e) => { e.preventDefault(); if (!isValidPasswordInput(editingProf.password)) { notifySyncError('A senha da equipe deve ter pelo menos 4 caracteres.'); return; } await saveProfessor({ ...editingProf, login: (editingProf.login || '').trim().toUpperCase(), password: (editingProf.password || '').trim(), degrees: Number(editingProf.degrees) || 0, adminPermissions: getNormalizedAdminPermissions(editingProf) }); setEditingProf(null); }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between"><h3 className="font-bold text-base text-amber-400">Editar Equipe</h3><button type="button" onClick={() => setEditingProf(null)}><X className="w-4 h-4" /></button></div>
            <input type="text" required value={editingProf.name} onChange={(e) => setEditingProf({ ...editingProf, name: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input type="text" value={editingProf.login || ''} onChange={(e) => setEditingProf({ ...editingProf, login: e.target.value.toUpperCase() })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono" />
              <input type="text" value={editingProf.password || ''} onChange={(e) => setEditingProf({ ...editingProf, password: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono" />
            </div>
            {editingProf.role === 'prof' && (
              <div className="grid grid-cols-2 gap-2">
                <select value={editingProf.beltId || 'preta'} onChange={(e) => setEditingProf({ ...editingProf, beltId: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm">{ADULT_BELTS.map(b => <option key={b.id} value={b.id}>Faixa {b.name}</option>)}</select>
                <input type="number" min={0} max={6} placeholder="Graus" value={editingProf.degrees ?? 0} onChange={(e) => setEditingProf({ ...editingProf, degrees: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
              </div>
            )}
            {editingProf.role === 'admin' && (() => {
              const perms = getNormalizedAdminPermissions(editingProf);
              return (
                <div className="space-y-1.5">{ADMIN_PERMISSION_OPTIONS.map(opt => <div key={opt.key} className="flex items-center justify-between bg-slate-950 px-3 py-1.5 rounded-xl text-[11px]"><span>{opt.label}</span><button type="button" onClick={() => setEditingProf({ ...editingProf, adminPermissions: { ...perms, [opt.key]: !perms[opt.key] } })} className={`px-2 py-0.5 rounded font-bold ${perms[opt.key] ? 'bg-emerald-500 text-slate-950' : 'bg-red-500 text-white'}`}>{perms[opt.key] ? 'Sim' : 'Não'}</button></div>)}</div>
              );
            })()}
            <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Salvar</button>
            <button type="button" onClick={async () => { await deleteProfessor(editingProf.id); setEditingProf(null); }} className="w-full py-2 rounded-xl bg-red-950/60 text-red-300 font-bold text-xs">Excluir</button>
          </form>
        </div>
      )}

      {feeEditStudent && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <form onSubmit={async (e) => { e.preventDefault(); await saveStudent({ ...feeEditStudent, fee: Math.max(0, Number(feeEditValue) || 0) }); setFeeEditStudent(null); }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
            <h3 className="font-bold text-base text-amber-400">Alterar Mensalidade ({feeEditStudent.name})</h3>
            <input type="number" required value={feeEditValue} onChange={(e) => setFeeEditValue(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
            <div className="flex gap-2">
              <button type="button" onClick={() => setFeeEditStudent(null)} className="flex-1 py-2 rounded-xl bg-slate-800 text-xs font-bold">Cancelar</button>
              <button type="submit" className="flex-1 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">Salvar</button>
            </div>
          </form>
        </div>
      )}

      {creditModalStudent && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <form onSubmit={async (e) => { e.preventDefault(); await saveStudent({ ...creditModalStudent, lastPaidDate: creditPaidDate, lastPaidAmount: Number(creditPaidAmount) || 0, creditBalance: Math.max(0, Number(creditBalanceInput) || 0) }); setCreditModalStudent(null); }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3 text-xs">
            <h3 className="font-bold text-base text-emerald-400">Crédito ({creditModalStudent.name})</h3>
            <input type="date" value={creditPaidDate} onChange={(e) => setCreditPaidDate(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
            <input type="number" placeholder="Valor pago (R$)" value={creditPaidAmount} onChange={(e) => setCreditPaidAmount(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
            <input type="number" placeholder="Saldo de crédito (R$)" value={creditBalanceInput} onChange={(e) => setCreditBalanceInput(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
            <div className="flex gap-2">
              <button type="button" onClick={() => setCreditModalStudent(null)} className="flex-1 py-2 rounded-xl bg-slate-800 font-bold">Cancelar</button>
              <button type="submit" className="flex-1 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold">Salvar</button>
            </div>
          </form>
        </div>
      )}

      {editingSchedule && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <form onSubmit={async (e) => { e.preventDefault(); await saveSchedules(schedules.map(sc => sc.id === editingSchedule.id ? editingSchedule : sc)); setEditingSchedule(null); }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3">
            <h3 className="font-bold text-base text-amber-400">Editar Horário</h3>
            <input type="time" value={editingSchedule.time} onChange={(e) => setEditingSchedule({ ...editingSchedule, time: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
            <input type="text" value={editingSchedule.title} onChange={(e) => setEditingSchedule({ ...editingSchedule, title: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input type="text" value={editingSchedule.tatame || ''} onChange={(e) => setEditingSchedule({ ...editingSchedule, tatame: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs" placeholder="Tatame" />
              <input type="text" value={editingSchedule.days || ''} onChange={(e) => setEditingSchedule({ ...editingSchedule, days: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs" placeholder="Dias" />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditingSchedule(null)} className="flex-1 py-2 rounded-xl bg-slate-800 text-xs font-bold">Cancelar</button>
              <button type="submit" className="flex-1 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">Salvar</button>
            </div>
          </form>
        </div>
      )}

      {renderSharedManagementModals()}
      {renderInstallModal()}
    </div>
  );
}
