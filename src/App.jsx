import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Users, DollarSign, CheckCircle2, Clock, Search, LogOut, UserPlus, Camera, KeyRound,
  Copy, Check, QrCode, ChevronRight, AlertCircle, Folder, ArrowLeft, Settings, Trash2,
  X, Calendar, Download, History, ShieldCheck, RefreshCw, Eye, Bell, Gift, Volume2, VolumeX
} from 'lucide-react';

const envUrl =
  (typeof import.meta !== 'undefined' && import.meta.env && (import.meta.env.VITE_SUPABASE_URL || import.meta.env.MY_SUPABASE_URL)) ||
  (typeof process !== 'undefined' && process.env && (process.env.VITE_SUPABASE_URL || process.env.MY_SUPABASE_URL)) || '';
const envKey =
  (typeof import.meta !== 'undefined' && import.meta.env && (import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)) ||
  (typeof process !== 'undefined' && process.env && (process.env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY)) || '';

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
const MIN_BELT_MONTHS = 6;
const REFERRAL_DISCOUNT_PERCENT = 5;
const TOTEM_ANTI_REBOTE_MS = 5 * 60 * 1000;

const FACE_ANGLES = [
  { id: 'front', label: '1. Frente (olhar direto)' },
  { id: 'left', label: '2. Leve esquerda' },
  { id: 'right', label: '3. Leve direita' },
  { id: 'neutral', label: '4. Neutro / sem óculos' },
];

const MERIT_COLORS = {
  azul: { label: 'Azul', hex: '#2563eb' },
  vermelho: { label: 'Vermelho', hex: '#ef4444' },
  amarelo: { label: 'Amarelo', hex: '#facc15' },
  verde: { label: 'Verde', hex: '#10b981' },
};

const DEFAULT_ADMIN_PERMISSIONS = {
  deleteStudents: false, graduateStudents: false, deletePreRegs: true,
  editFees: true, manageFinance: true, editStudents: true, manageSchedules: false, confirmCheckins: true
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
  { id: 'prof-luciano', name: 'Prof. Luciano Richert', role: 'prof', login: 'LUCIANO01', password: '123456', birthDate: '1991-06-07', age: 35, phone: '', beltId: 'preta', degrees: 2, lastGraduationDate: '', classes: 'Adultos, Kids & Baby Kids', ratePerClass: 36, taughtHistory: [], pendingTeacherCheckin: null, pendingTeacherCheckins: [], photo: '', facePhotos: [], faceDescriptors: [] },
  { id: 'prof-cris', name: 'Prof. Cris', role: 'prof', login: 'CRIS02', password: '123456', birthDate: '', age: null, phone: '', beltId: 'marrom', degrees: 2, lastGraduationDate: '', classes: 'Adultos & Kids Juvenil', ratePerClass: 36, taughtHistory: [], pendingTeacherCheckin: null, pendingTeacherCheckins: [], photo: '', facePhotos: [], faceDescriptors: [] },
  { id: 'admin-krya', name: 'Admin Krya', role: 'admin', login: 'ADMIN01', password: '123456', birthDate: '', age: null, phone: '', beltId: 'preta', degrees: 0, lastGraduationDate: '', classes: 'Administração & Recepção', adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS }, photo: '' },
  { id: 'recep-krya', name: 'Admin Recepção', role: 'reception_admin', login: 'RECEPCAO01', password: '123456', birthDate: '', age: null, phone: '', beltId: 'preta', degrees: 0, lastGraduationDate: '', classes: 'Recepção • Acesso Operacional Total', photo: '' }
];

const INITIAL_CONFIG = {
  masterPass: 'krya', adminPass: 'admin', profPass: 'prof', totemLogin: 'totem', totemPass: 'totem123',
  kidsFee: 185, adultFee: 200, teacherClassRate: 36, dueToleranceDays: 0,
  pixKey: '5a8175ab-ae1e-4866-918e-6842e331bbc0', pixBeneficiary: 'CRISTIANE M G NASCIMENT',
  pixFullName: 'Cristiane Maizonetti Guimarães Nascimento', pixCity: 'PORTO ALEGRE', whatsappNumber: '51995667443'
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
  { id: 'branca', name: 'Branca', bgClass: 'bg-slate-100', borderClass: 'border-slate-300', hex: '#f1f5f9', classesPerDegree: 30, maxDegrees: 4 },
  { id: 'azul', name: 'Azul', bgClass: 'bg-blue-600', borderClass: 'border-blue-400', hex: '#2563eb', classesPerDegree: 65, maxDegrees: 4 },
  { id: 'roxa', name: 'Roxa', bgClass: 'bg-purple-600', borderClass: 'border-purple-400', hex: '#9333ea', classesPerDegree: 75, maxDegrees: 4 },
  { id: 'marrom', name: 'Marrom', bgClass: 'bg-amber-900', borderClass: 'border-amber-700', hex: '#78350f', classesPerDegree: 85, maxDegrees: 4 },
  { id: 'preta', name: 'Preta', bgClass: 'bg-zinc-950', borderClass: 'border-slate-100', hex: '#09090b', classesPerDegree: 0, maxDegrees: 6 },
];

const KIDS_BELTS = [
  { id: 'branca', name: 'Branca', mainHex: '#f1f5f9', stripeHex: null },
  { id: 'cinza_branca', name: 'Cinza / Branca', mainHex: '#64748b', stripeHex: '#ffffff' },
  { id: 'cinza', name: 'Cinza', mainHex: '#64748b', stripeHex: null },
  { id: 'cinza_preta', name: 'Cinza / Preta', mainHex: '#64748b', stripeHex: '#09090b' },
  { id: 'amarela_branca', name: 'Amarela / Branca', mainHex: '#facc15', stripeHex: '#ffffff' },
  { id: 'amarela', name: 'Amarela', mainHex: '#facc15', stripeHex: null },
  { id: 'amarela_preta', name: 'Amarela / Preta', mainHex: '#facc15', stripeHex: '#09090b' },
  { id: 'laranja_branca', name: 'Laranja / Branca', mainHex: '#f97316', stripeHex: '#ffffff' },
  { id: 'laranja', name: 'Laranja', mainHex: '#f97316', stripeHex: null },
  { id: 'laranja_preta', name: 'Laranja / Preta', mainHex: '#f97316', stripeHex: '#09090b' },
  { id: 'verde_branca', name: 'Verde / Branca', mainHex: '#059669', stripeHex: '#ffffff' },
  { id: 'verde', name: 'Verde', mainHex: '#059669', stripeHex: null },
  { id: 'verde_preta', name: 'Verde / Preta', mainHex: '#059669', stripeHex: '#09090b' },
];

let faceApiPromiseCache = null;
async function loadFaceApiRuntime() {
  if (typeof window !== 'undefined' && window.faceapi?.nets) return window.faceapi;
  if (faceApiPromiseCache) return faceApiPromiseCache;
  faceApiPromiseCache = (async () => {
    if (typeof document !== 'undefined') {
      await new Promise((res, rej) => {
        const ex = document.querySelector('script[data-krya-faceapi="1"]');
        if (ex) {
          if (window.faceapi?.nets) { res(); return; }
          ex.addEventListener('load', res, { once: true });
          ex.addEventListener('error', () => rej(new Error('cdn')), { once: true });
          return;
        }
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/dist/face-api.min.js';
        s.async = true;
        s.dataset.kryaFaceapi = '1';
        s.onload = res;
        s.onerror = () => rej(new Error('cdn'));
        document.head.appendChild(s);
      });
      if (window.faceapi?.nets) return window.faceapi;
    }
    throw new Error('face-api.js indisponível');
  })().catch((e) => { faceApiPromiseCache = null; throw e; });
  return faceApiPromiseCache;
}

function pickBestFemalePtBrVoice() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = (window.speechSynthesis.getVoices() || []).filter(v => String(v.lang || '').toLowerCase().startsWith('pt'));
  if (!voices.length) return null;
  const hints = ['female', 'mulher', 'luciana', 'francisca', 'camila', 'vitoria', 'vitória', 'helena', 'mariana', 'google português do brasil'];
  return voices
    .map(v => {
      const h = `${v.name} ${v.voiceURI}`.toLowerCase();
      return {
        v,
        score: (String(v.lang).toLowerCase().includes('pt-br') ? 10 : 0)
          + (hints.some(k => h.includes(k)) ? 25 : 0)
          + (/natural|neural|online/.test(h) ? 8 : 0)
          - (/daniel|felipe|male/.test(h) ? 15 : 0)
      };
    })
    .sort((a, b) => b.score - a.score)[0]?.v || voices[0];
}

function speakTotemMessage(text, enabled = true) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pt-BR'; u.rate = 1.02; u.pitch = 1.08;
    const v = pickBestFemalePtBrVoice();
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  } catch {}
}

const uid = (p = 'id') => (typeof crypto !== 'undefined' && crypto.randomUUID) ? `${p}_${crypto.randomUUID().slice(0, 8)}` : `${p}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
const todayPt = (d = new Date()) => d.toLocaleDateString('pt-BR');
const todayIso = (d = new Date()) => d.toISOString().slice(0, 10);
const compKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const cycleKey = (dueDay, d = new Date()) => `${compKey(d)}-${String(Math.min(new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), Math.max(1, Number(dueDay) || 5))).padStart(2, '0')}`;
const readLS = (k, fb) => { try { const r = typeof window !== 'undefined' && window.localStorage?.getItem(k); return r ? (JSON.parse(r) ?? fb) : fb; } catch { return fb; } };
const writeLS = (k, v) => { try { if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const normStr = (s = '') => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const recOf = (row) => (!row ? null : (row.data && typeof row.data === 'object' ? row.data : row));
const validCpf = (c = '') => { const d = String(c).replace(/\D/g, ''); return d.length === 11 && !/^(\d)\1{10}$/.test(d); };
const validRg = (r = '') => String(r).replace(/[^a-zA-Z0-9]/g, '').length >= 5;
const validPass = (p = '') => String(p).trim().length >= 4;
const isUsed = (v) => v === true || v === 'true' || v === 1 || v === '1';
const normPerms = (m) => ({ ...DEFAULT_ADMIN_PERMISSIONS, ...(m?.adminPermissions && typeof m.adminPermissions === 'object' ? m.adminPermissions : {}), editStudents: true });
const normCfg = (p) => (!p || typeof p !== 'object') ? { ...INITIAL_CONFIG } : { ...INITIAL_CONFIG, ...p, dueToleranceDays: p.dueToleranceDays !== undefined ? Math.max(0, Number(p.dueToleranceDays) || 0) : 0 };
const normFin = (raw) => {
  if (!raw || typeof raw !== 'object') return { ...INITIAL_MASTER_FINANCE, stockItems: INITIAL_STOCK_ITEMS.map(x => ({ ...x })) };
  const items = Array.isArray(raw.stockItems) && raw.stockItems.length
    ? raw.stockItems.map((it, i) => ({ id: it.id || `item_${i}`, name: String(it.name || 'Item'), stockQty: Math.max(0, +it.stockQty || 0), soldQty: Math.max(0, +it.soldQty || 0), costPrice: Math.max(0, +it.costPrice || 0), sellPrice: Math.max(0, +it.sellPrice || 0) }))
    : INITIAL_STOCK_ITEMS.map(x => ({ ...x }));
  return { waterBill: Math.max(0, +raw.waterBill || 0), electricityBill: Math.max(0, +raw.electricityBill || 0), otherExpenses: Math.max(0, +raw.otherExpenses || 0), stockItems: items };
};
const matchQ = (p, q) => !q || [p?.name, p?.code, p?.phone, p?.beltId].some(v => normStr(v).includes(q));
const roleLabel = (r) => ({ promoted_student: 'Aluno/Admin', reception_admin: 'Admin Recepção', admin: 'Admin' })[r] || 'Prof';
const isAdultBelt = (id) => ['azul', 'roxa', 'marrom', 'preta'].includes(id);
const isKidsCat = (c) => c === 'Kids / Juvenil (7-15)' || c === 'Kids / Juvenil (7-16)';
const adultClasses = (id) => ADULT_BELTS.find(x => x.id === id)?.classesPerDegree ?? 30;
const kidsClasses = (age, id) => age <= 6 ? 12 : age <= 12 ? (id.startsWith('branca') || id.startsWith('cinza') ? 15 : id.startsWith('amarela') || id.startsWith('laranja') ? 20 : 22) : (id.startsWith('branca') || id.startsWith('cinza') ? 20 : id.startsWith('amarela') || id.startsWith('laranja') ? 22 : 25);
const refDisc5 = (fee) => Math.round((Math.max(0, +fee || 0) * REFERRAL_DISCOUNT_PERCENT) / 100);
const attOrigin = (att) => (att?.origin === 'totem' || String(att?.confirmedBy || '').toLowerCase().includes('totem')) ? 'Totem Facial' : 'Manual';

function diffStudentChanges(prev, next) {
  if (!prev || !next) return '';
  const items = [];
  const cmp = (label, a, b, fmt = (v) => v || 'vazio') => {
    const va = String(a ?? '').trim();
    const vb = String(b ?? '').trim();
    if (va !== vb) items.push(`${label}: ${fmt(va)} → ${fmt(vb)}`);
  };
  cmp('Nome', prev.name, next.name);
  cmp('Código', prev.code, next.code);
  if (String(prev.password ?? '') !== String(next.password ?? '')) items.push('Senha alterada');
  cmp('WhatsApp', prev.phone, next.phone);
  cmp('E-mail', prev.email, next.email);
  cmp('Nascimento', prev.birthDate, next.birthDate);
  cmp('Categoria', prev.category, next.category);
  cmp('Faixa', prev.beltId, next.beltId);
  cmp('Graus', prev.degrees ?? 0, next.degrees ?? 0);
  cmp('Aulas no grau', prev.classesInCurrentDegree ?? 0, next.classesInCurrentDegree ?? 0);
  cmp('Últ. graduação', prev.lastGraduationDate, next.lastGraduationDate);
  cmp('Mensalidade', prev.fee ?? 0, next.fee ?? 0, (v) => `R$ ${v}`);
  cmp('Vencimento', prev.dueDay ?? 5, next.dueDay ?? 5, (v) => `dia ${v}`);
  cmp('Pagamento', prev.paymentStatus, next.paymentStatus);
  cmp('Status', prev.status, next.status);
  if (Boolean(prev.isPromotedAdmin) !== Boolean(next.isPromotedAdmin)) {
    items.push(`Admin: ${prev.isPromotedAdmin ? 'Sim' : 'Não'} → ${next.isPromotedAdmin ? 'Sim' : 'Não'}`);
  }
  const prevMerits = (prev.meritStripes || []).map(m => m.color).join(',');
  const nextMerits = (next.meritStripes || []).map(m => m.color).join(',');
  if (prevMerits !== nextMerits) {
    items.push(`Méritos: [${prevMerits || 'nenhum'}] → [${nextMerits || 'nenhum'}]`);
  }
  return items.join(' | ');
}

function monthsSinceIso(isoDate) {
  if (!isoDate) return null;
  const dt = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return null;
  const now = new Date();
  return (now.getFullYear() - dt.getFullYear()) * 12 + (now.getMonth() - dt.getMonth());
}

function getGraduationAlert(st) {
  if (!st || st.status === 'Inativo') return null;
  const adult = st.category === 'Adultos (16+)' || isAdultBelt(st.beltId);
  const deg = +st.degrees || 0;
  const cls = +st.classesInCurrentDegree || 0;
  const maxDeg = adult ? (ADULT_BELTS.find(b => b.id === st.beltId)?.maxDegrees ?? 4) : 8;
  const target = adult ? adultClasses(st.beltId) : kidsClasses(st.age ?? 10, st.beltId);
  const monthsInBelt = monthsSinceIso(st.lastGraduationDate);
  const alertKey = `${st.beltId}-${deg}-${target}`;
  if (st.dismissedGraduationAlertKey === alertKey) return null;

  if (target > 0 && cls >= target) {
    return {
      key: alertKey,
      kind: deg >= maxDeg ? 'ready_belt' : 'ready_degree',
      title: deg >= maxDeg ? 'Pronto para troca de faixa' : `Recebe o ${deg + 1}º grau`,
      detail: `${cls}/${target} aulas${monthsInBelt !== null && deg >= maxDeg ? ` • ${monthsInBelt}m na faixa (mín. ${MIN_BELT_MONTHS}m)` : ''}`,
    };
  }
  if (target > 0 && cls === target - 1) {
    return {
      key: alertKey,
      kind: 'next_class_degree',
      title: `Na próxima aula recebe o ${deg + 1}º grau`,
      detail: `Falta 1 aula (${cls}/${target})`,
    };
  }
  return null;
}

function AvatarThumb({ photo, name, size = 'w-11 h-11', ring = 'border-amber-500/40', textClass = 'text-amber-400 text-sm' }) {
  return photo
    ? <img src={photo} alt={name || 'Atleta'} className={`${size} rounded-full object-cover border ${ring} bg-slate-950 shrink-0`} />
    : <div className={`${size} rounded-full bg-slate-800 border ${ring} flex items-center justify-center font-black ${textClass} shrink-0`}>{(name || '?').replace(/^Prof\.?\s*/i, '')[0] || '?'}</div>;
}

function calcFamily({ adults = 0, kids = 0, adultFee = 200, kidsFee = 185, planId = '' }) {
  const a = Math.max(0, +adults || 0), k = Math.max(0, +kids || 0), totalPeople = a + k, standaloneTotal = a * (+adultFee || 200) + k * (+kidsFee || 185);
  if (totalPeople < 2) return { adults: a, kids: k, totalPeople, planId: 'individual', standaloneTotal, finalFee: standaloneTotal, discountAmount: 0, isValidFamily: false, label: 'Selecione ao menos 2 pessoas para Plano Familiar' };
  const table = { '0_2': ['2k', 340], '1_1': ['1a_1k', 350], '2_0': ['2a', 360], '0_3': ['3k', 490], '1_2': ['3p', 500], '2_1': ['2a_1k', 515], '3_0': ['3a', 530], '2_2': ['2a_2k', 650] };
  let matchedPlanId = planId || '', finalFee = null;
  if (+adultFee === 200 && +kidsFee === 185 && table[`${a}_${k}`]) [matchedPlanId, finalFee] = table[`${a}_${k}`];
  if (finalFee === null) {
    const pct = totalPeople === 2 ? 0.1 : totalPeople === 3 ? 0.12 : 0.15;
    finalFee = Math.min(Math.max(5, standaloneTotal - 5), Math.max(5, Math.round((standaloneTotal * (1 - pct)) / 5) * 5));
  }
  const parts = [a && `${a} ${a === 1 ? 'Adulto' : 'Adultos'}`, k && `${k} ${k === 1 ? 'Kid' : 'Kids'}`].filter(Boolean);
  return { adults: a, kids: k, totalPeople, planId: matchedPlanId || `custom_${a}a_${k}k`, standaloneTotal, finalFee, discountAmount: Math.max(0, standaloneTotal - finalFee), isValidFamily: true, label: `Plano Familiar (${parts.join(' + ')} • ${totalPeople} pessoas)` };
}

function countsFromPlan(planId = '', fb = 'Adultos (16+)') {
  const map = { '2k': [0, 2], '1a_1k': [1, 1], '2a': [2, 0], '3k': [0, 3], '3p': [1, 2], '2a_1k': [2, 1], '3a': [3, 0], '2a_2k': [2, 2] };
  if (map[planId]) return { adults: map[planId][0], kids: map[planId][1] };
  const m = String(planId).match(/^custom_(\d+)a_(\d+)k$/);
  return m ? { adults: +m[1] || 0, kids: +m[2] || 0 } : (fb === 'Adultos (16+)' ? { adults: 1, kids: 1 } : { adults: 0, kids: 2 });
}

const stQueue = (st) => Array.isArray(st?.pendingCheckins) && st.pendingCheckins.length ? st.pendingCheckins : (st?.pendingCheckin?.scheduleId ? [{ id: st.pendingCheckin.id || uid('chk'), scheduleId: st.pendingCheckin.scheduleId, label: st.pendingCheckin.label || 'Aula', date: st.pendingCheckin.date || todayPt() }] : []);
const hasStAtt = (st, d) => Boolean(d) && ((st?.attendanceHistory || []).some(a => a.date === d) || stQueue(st).some(p => p.date === d));
const profQueue = (p) => Array.isArray(p?.pendingTeacherCheckins) && p.pendingTeacherCheckins.length ? p.pendingTeacherCheckins : (p?.pendingTeacherCheckin?.scheduleId ? [{ id: p.pendingTeacherCheckin.id || uid('pchk'), scheduleId: p.pendingTeacherCheckin.scheduleId, label: p.pendingTeacherCheckin.label || 'Aula', date: p.pendingTeacherCheckin.date || todayPt(), status: p.pendingTeacherCheckin.status || 'pendente', source: p.pendingTeacherCheckin.source || 'App' }] : []);
const hasProfAtt = (p, sid, d) => Boolean(sid && d) && ((p?.taughtHistory || []).some(a => a.date === d && a.scheduleId === sid) || profQueue(p).some(x => x.date === d && x.scheduleId === sid));
const minOf = (t = '00:00') => { const m = String(t).trim().match(/^(\d{1,2}):(\d{2})$/); return m ? +m[1] * 60 + +m[2] : 1440; };
const sortSched = (list = []) => [...list].sort((a, b) => (minOf(a?.time) - minOf(b?.time)) || String(a?.title || '').localeCompare(String(b?.title || ''), 'pt-BR'));

function targetWds(sc, base = new Date()) {
  const t = normStr(sc?.title), d = normStr(sc?.days);
  if (t.includes('open mat')) { const w = [d.includes('sex') && 5, d.includes('sab') && 6, d.includes('dom') && 0].filter(x => x !== false); return w.length ? w : [5, 6, 0]; }
  if (d.includes('seg a sex')) return [1, 2, 3, 4, 5];
  const w = [['dom', 0], ['seg', 1], ['ter', 2], ['qua', 3], ['qui', 4], ['sex', 5], ['sab', 6]].filter(([k]) => d.includes(k)).map(([, v]) => v);
  return w.length ? w : [base.getDay()];
}

function schedDate(sc, base = new Date()) {
  const wds = targetWds(sc, base), start = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  for (let o = 0; o <= 7; o++) { const c = new Date(start.getFullYear(), start.getMonth(), start.getDate() + o); if (wds.includes(c.getDay())) return c.toLocaleDateString('pt-BR'); }
  return start.toLocaleDateString('pt-BR');
}

const matchSchedNow = (list = [], now = new Date()) => { const m = now.getHours() * 60 + now.getMinutes(), wd = now.getDay(); return list.filter(sc => targetWds(sc, now).includes(wd)).map(sc => ({ sc, diff: m - minOf(sc.time) })).filter(({ diff }) => diff >= -10 && diff <= 15).sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff))[0]?.sc || null; };

function calcAge(s) {
  if (!s?.includes('-')) return null; const p = s.split('-').map(Number); if (p.length < 3 || p.some(Number.isNaN)) return null;
  const b = new Date(p[0], p[1] - 1, p[2]), t = new Date(); if (Number.isNaN(b.getTime()) || b > new Date(t.getFullYear(), t.getMonth(), t.getDate())) return null;
  let age = t.getFullYear() - b.getFullYear(); if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) age--;
  return age >= 4 ? age : null;
}

const gradYearAge = (s, fb = 18) => s ? (new Date().getFullYear() - new Date(s + 'T12:00:00').getFullYear() || fb) : fb;
const catFromAge = (age, b) => gradYearAge(b, age ?? 18) >= 16 ? 'Adultos (16+)' : ((age ?? 18) <= 6 ? 'Baby Kids (4-6)' : 'Kids / Juvenil (7-15)');
const beltsFor = (cat, b, age) => cat === 'Adultos (16+)' ? ADULT_BELTS : (gradYearAge(b, age ?? 12) >= 15 ? [...KIDS_BELTS, { ...ADULT_BELTS[1], name: 'Azul (Juvenil / Adulto)' }] : KIDS_BELTS);
const rankVal = (p) => { const id = p?.beltId || 'branca', adult = p?.category === 'Adultos (16+)' || isAdultBelt(id), idx = (adult ? ADULT_BELTS : KIDS_BELTS).findIndex(b => b.id === id); return (adult ? 100 + (idx + 1) * 10 : (idx + 1) * 5) * 100000 + (+p?.degrees || 0) * 1000 + (+p?.classesInCurrentDegree || 0); };
const cmpGrad = (a, b) => (rankVal(b) - rankVal(a)) || String(a?.name || '').localeCompare(String(b?.name || ''), 'pt-BR');
const addAtt = (st, label, confirmedBy = 'Tatame/Admin', dateStr = '', scheduleId = '') => [{ id: uid('att'), date: dateStr || todayPt(), label: label || 'Aula Confirmada', confirmedBy, scheduleId, origin: String(confirmedBy).toLowerCase().includes('totem') ? 'totem' : 'manual' }, ...(st.attendanceHistory || [])].slice(0, 60);
const compressImg = (file, max = 300, q = 0.75) => new Promise((res) => { const r = new FileReader(); r.onload = (e) => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); let w = img.width, h = img.height; if (w > h && w > max) { h *= max / w; w = max; } else if (h >= w && h > max) { w *= max / h; h = max; } c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); res(c.toDataURL('image/jpeg', q)); }; img.src = e.target.result; }; r.readAsDataURL(file); });

function profStats(prof, rate = 36, now = new Date()) {
  const cur = compKey(now), prev = compKey(new Date(now.getFullYear(), now.getMonth() - 1, 1)), hist = prof?.taughtHistory || [], u = Math.max(0, +(prof?.ratePerClass ?? rate ?? 36) || 0), n = hist.filter(i => i.competence === cur).length;
  return { currentComp: cur, previousComp: prev, currentClasses: n, previousClasses: hist.filter(i => i.competence === prev).length, unitRate: u, currentEarned: n * u, history: hist };
}

function acceptedMs(st) {
  if (st?.termsAcceptedIso) { const ms = new Date(st.termsAcceptedIso).getTime(); if (!Number.isNaN(ms)) return ms; }
  const m = String(st?.termsAcceptedAt || '').match(/^(\d{2})\/(\d{2})\/(\d{4})(?:,\s*(\d{2}):(\d{2})(?::(\d{2}))?)?/);
  return m ? new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime() : Date.now();
}

function reportState(st, nowMs = Date.now()) {
  if (!st?.hasSpecialCondition) return { requiresReport: false, hasReport: true, isExpired: false, daysRemaining: null };
  const dl = st.medicalReportDeadlineMs ? +st.medicalReportDeadlineMs : acceptedMs(st) + MEDICAL_REPORT_GRACE_DAYS * 86400000, has = Boolean(st.medicalReportPhoto);
  return { requiresReport: true, hasReport: has, isExpired: !has && nowMs > dl, daysRemaining: Math.max(0, Math.ceil((dl - nowMs) / 86400000)) };
}

function mergeSt(ex, st) {
  const dl = st.hasSpecialCondition ? (st.medicalReportDeadlineMs || ex?.medicalReportDeadlineMs || (acceptedMs(st) + MEDICAL_REPORT_GRACE_DAYS * 86400000)) : null;
  const q = st.pendingCheckins !== undefined ? (Array.isArray(st.pendingCheckins) ? st.pendingCheckins : []) : (st.pendingCheckin !== undefined ? stQueue(st) : stQueue(ex));
  return {
    ...(ex || {}), ...st,
    isPromotedAdmin: st.isPromotedAdmin !== undefined ? Boolean(st.isPromotedAdmin) : Boolean(ex?.isPromotedAdmin),
    adminPermissions: st.adminPermissions !== undefined ? normPerms(st) : normPerms(ex),
    photo: st.photo !== undefined ? st.photo : (ex?.photo || ''),
    facePhotos: st.facePhotos !== undefined ? (st.facePhotos || []) : (ex?.facePhotos || []),
    faceDescriptors: st.faceDescriptors !== undefined ? (st.faceDescriptors || []) : (ex?.faceDescriptors || []),
    medicalReportPhoto: st.medicalReportPhoto !== undefined ? st.medicalReportPhoto : (ex?.medicalReportPhoto || ''),
    medicalReportDeadlineMs: dl,
    lastGraduationDate: st.lastGraduationDate !== undefined ? st.lastGraduationDate : (ex?.lastGraduationDate || ''),
    meritStripes: st.meritStripes !== undefined ? (st.meritStripes || []) : (ex?.meritStripes || []),
    dismissedGraduationAlertKey: st.dismissedGraduationAlertKey !== undefined ? st.dismissedGraduationAlertKey : (ex?.dismissedGraduationAlertKey || ''),
    pendingCheckins: q, pendingCheckin: q[0] || null,
    attendanceHistory: Array.isArray(st.attendanceHistory) && st.attendanceHistory.length >= (ex?.attendanceHistory?.length || 0) ? st.attendanceHistory : (ex?.attendanceHistory || []),
    referralsSent: st.referralsSent || ex?.referralsSent || [],
    referralDiscountPending: st.referralDiscountPending !== undefined ? Boolean(st.referralDiscountPending) : Boolean(ex?.referralDiscountPending),
    referralDiscountUsed: st.referralDiscountUsed !== undefined ? Boolean(st.referralDiscountUsed) : Boolean(ex?.referralDiscountUsed),
    lastUnblockedCycleKey: st.lastUnblockedCycleKey !== undefined ? st.lastUnblockedCycleKey : (ex?.lastUnblockedCycleKey || '')
  };
}

function finState(st, all, tol = 0) {
  const dep = st.familyRole === 'dependente' && Boolean(st.familyTitularId), ref = (dep ? all.find(s => s.id === st.familyTitularId) : st) || st;
  const now = new Date(), cur = compKey(now), dueDay = +ref.dueDay || 5, ck = cycleKey(dueDay, now), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const reached = now.getDate() >= Math.min(dim, dueDay + Math.max(0, +tol || 0));
  const paid = ref.paymentStatus === 'Em dia' && (ref.paidCompetence === cur || ref.lastPaidDate?.startsWith(cur)) && (!reached || ref.lastUnblockedCycleKey === ck);
  const overdue = !paid && ref.paymentStatus !== 'Aguardando aprovação' && (ref.paymentStatus === 'Vencido' || reached);
  const status = paid ? 'Em dia' : ref.paymentStatus === 'Aguardando aprovação' ? 'Aguardando aprovação' : overdue ? 'Vencido' : 'Pendente';
  const rep = reportState(st, now.getTime()), cred = dep ? 0 : Math.max(0, +ref.creditBalance || 0), raw = dep ? 0 : Math.max(0, +ref.fee || 0), disc = dep ? 0 : Math.min(raw, cred);
  return { isDependent: dep, titular: ref, paymentStatus: status, dueDay, currentCycleKey: ck, fee: dep ? 0 : ref.fee, creditBalance: cred, discountApplied: disc, chargeAmount: dep ? 0 : Math.max(0, raw - disc), lastPaidDate: ref.lastPaidDate || '', lastPaidAmount: ref.lastPaidAmount ?? '', isBlocked: st.status === 'Inativo' || ref.status === 'Inativo' || overdue || rep.isExpired, isOverdue: overdue, medicalReportExpired: rep.isExpired, medicalReportDaysRemaining: rep.daysRemaining, hasMedicalReport: rep.hasReport, hasOneTimeReferralDiscount: Boolean(ref.referralDiscountPending && !ref.referralDiscountUsed && cred > 0) };
}

const dedupePre = (list) => Array.from((list || []).reduce((m, it) => { if (!it?.token) return m; const n = { ...it, used: isUsed(it.used) }, p = m.get(n.token); if (!p || (n.used && !p.used)) m.set(n.token, n); return m; }, new Map()).values());
const preLink = (pr) => { if (typeof window === 'undefined') return ''; const q = new URLSearchParams({ token: pr.token }); [['n', pr.name], ['p', pr.phone], ['e', pr.email], ['ref', pr.referredByCode]].forEach(([k, v]) => v && q.set(k, v)); return `${window.location.origin}${window.location.pathname}?${q}`; };
const preWa = (pr) => { const d = (pr.phone || '').replace(/\D/g, ''); return `${d ? `https://wa.me/55${d}?text=` : 'https://wa.me/?text='}${encodeURIComponent(`Olá ${(pr.name || 'Atleta').trim()}! Complete sua ficha na Krya BJJ: ${preLink(pr)}`)}`; };
const urlPre = () => { if (typeof window === 'undefined') return null; const q = new URLSearchParams(window.location.search), t = q.get('token'); return t ? { token: t.trim().toUpperCase(), name: q.get('n') || '', phone: q.get('p') || '', email: q.get('e') || '', referredByCode: (q.get('ref') || '').trim().toUpperCase(), used: false } : null; };
const emv = (id, v) => `${id}${String(v.length).padStart(2, '0')}${v}`;

function pixPayload({ key, name, city, amount, txid = '***' }) {
  let crc = 0xFFFF;
  const p = emv('00', '01')
    + emv('26', emv('00', 'br.gov.bcb.pix') + emv('01', String(key || '').trim() || INITIAL_CONFIG.pixKey))
    + emv('52', '0000') + emv('53', '986')
    + (amount ? emv('54', (+amount).toFixed(2)) : '')
    + emv('58', 'BR')
    + emv('59', (name || INITIAL_CONFIG.pixBeneficiary).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9 ]/g, '').toUpperCase().slice(0, 25))
    + emv('60', (city || 'PORTO ALEGRE').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9 ]/g, '').toUpperCase().slice(0, 15))
    + emv('62', emv('05', (txid || '***').replace(/[^a-zA-Z0-9]/g, '').slice(0, 25) || '***'))
    + '6304';
  for (let i = 0; i < p.length; i++) { crc ^= p.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF; }
  return p + crc.toString(16).toUpperCase().padStart(4, '0');
}

const bdayDays = (s) => { if (!s?.includes('-')) return null; const [, m, d] = s.split('-').map(Number); if (Number.isNaN(m) || Number.isNaN(d)) return null; const now = new Date(), t = new Date(now.getFullYear(), now.getMonth(), now.getDate()); let n = new Date(now.getFullYear(), m - 1, d); if (n < t) n = new Date(now.getFullYear() + 1, m - 1, d); return Math.round((n - t) / 86400000); };
const isBday = (s) => bdayDays(s) === 0;
const turnAge = (s, fb = 0) => s?.includes('-') ? Math.max(1, new Date().getFullYear() - (+s.split('-')[0] || fb)) : fb;
const bdayDm = (s) => s?.includes('-') ? `${s.split('-')[2]}/${s.split('-')[1]}` : '';
const bdayWa = (st) => { const f = (st.name || 'Atleta').split(' ')[0], d = (st.phone || '').replace(/\D/g, ''); return `${d ? `https://wa.me/55${d}?text=` : 'https://wa.me/?text='}${encodeURIComponent(`${st.age < 18 && st.guardianName ? `Olá ${st.guardianName}! Aniversário de ${f}! 🎉🥋` : `Parabéns, ${f}! 🎉🥋`}\n\nA família Krya BJJ deseja saúde e conquistas! Oss! 🖤💛`)}`; };
const staffCreds = (name, r = 'prof') => { const fb = { reception_admin: 'RECEPCAO', admin: 'ADMIN' }[r] || 'PROF', c = (name || fb).replace(/^(prof\.?|admin\.?|adm\.?|recep[cç][aã]o\.?)\s*/i, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '') || fb; return { login: `${c}${Math.floor(10 + Math.random() * 89)}`, password: String(Math.floor(100000 + Math.random() * 900000)) }; };
function stCode(fullName, age, existing = [], pref = '') {
  const set = new Set(existing.map(s => (s?.code || '').trim().toUpperCase()).filter(Boolean));
  if (pref && !set.has(pref.trim().toUpperCase())) return pref.trim().toUpperCase();
  const base = `${(fullName || 'ALUNO').normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '') || 'ALUNO'}${String(age).padStart(2, '0')}`;
  if (!set.has(base)) return base;
  for (let i = 2; i <= 99; i++) if (!set.has(`${base}_${i}`)) return `${base}_${i}`;
  return `${base}_${Math.floor(100 + Math.random() * 900)}`;
}
const refLink = (c) => typeof window === 'undefined' ? '' : `${window.location.origin}${window.location.pathname}?token=IND-${Math.floor(1000 + Math.random() * 9000)}&ref=${encodeURIComponent((c || '').trim().toUpperCase())}`;
const refWa = (n, c, l) => `https://wa.me/?text=${encodeURIComponent(`Treino na *Krya BJJ* e te indico! 🥋🔥\n${l}\nCódigo: *${c}* (${n}). Oss!`)}`;
const credWa = (phone, name, code, password) => { const d = (phone || '').replace(/\D/g, ''); return `${d ? `https://wa.me/55${d}?text=` : 'https://wa.me/?text='}${encodeURIComponent(`Olá ${name}! Acesso Krya BJJ:\n${typeof window !== 'undefined' ? window.location.origin : ''}\nLogin: ${code}\nSenha: ${password}`)}`; };
const recMail = (email, name, code, password) => `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Recuperação de Senha - Krya BJJ')}&body=${encodeURIComponent(`Olá ${name},\nLogin: ${code}\nSenha: ${password}\nOss!`)}`;

function PixModal({ open, onClose, amount, cfg, txid, step, setStep, copied, onCopy, onCash }) {
  if (!open) return null;
  const p = pixPayload({ key: cfg.pixKey, name: cfg.pixBeneficiary, city: cfg.pixCity || 'PORTO ALEGRE', amount, txid });
  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-4 text-center">
        <div className="flex items-center justify-between"><h3 className="font-bold text-base text-white">{step === 'choose' ? 'Escolha como pagar' : 'Pagamento Pix • Krya BJJ'}</h3><button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-slate-800 text-slate-400"><X className="w-4 h-4" /></button></div>
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 text-xs space-y-1"><div className="text-slate-400">Valor a Pagar: <strong className="text-emerald-400 text-sm">R$ {amount},00</strong></div>{step === 'pix' && <><div className="text-slate-400">Favorecido: <strong className="text-slate-200">{cfg.pixFullName || cfg.pixBeneficiary}</strong></div><div className="text-[11px] font-mono text-amber-300 break-all">Chave PIX: {cfg.pixKey}</div></>}</div>
        {step === 'choose' ? (
          <div className="space-y-2.5 text-left">
            <button type="button" onClick={() => setStep('pix')} className="w-full p-3.5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-emerald-500/50 flex items-center justify-between"><div className="flex items-center gap-3"><QrCode className="w-5 h-5 text-emerald-400" /><div><div className="font-bold text-sm text-white">Pix (QR Code / Copia e Cola)</div><div className="text-[11px] text-slate-400">Libera após confirmação</div></div></div><ChevronRight className="w-4 h-4 text-emerald-400" /></button>
            <button type="button" onClick={onCash} className="w-full p-3.5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-amber-500/50 flex items-center justify-between"><div className="flex items-center gap-3"><DollarSign className="w-5 h-5 text-amber-400" /><div><div className="font-bold text-sm text-white">Dinheiro</div><div className="text-[11px] text-slate-400">Requer autorização do Admin/Master</div></div></div><ChevronRight className="w-4 h-4 text-amber-400" /></button>
          </div>
        ) : (
          <><div className="bg-white p-3 rounded-2xl w-44 h-44 mx-auto"><img src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(p)}`} alt="QR Code Pix" className="w-full h-full" /></div><button type="button" onClick={() => onCopy(p)} className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-black flex items-center justify-center gap-2">{copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? 'Código Pix Copiado!' : 'Copiar Pix Copia e Cola'}</button><button type="button" onClick={() => setStep('choose')} className="w-full py-1.5 text-xs text-slate-400">← Voltar</button></>
        )}
      </div>
    </div>
  );
}

function FaceEnrollmentModal({ student, onSaveFaceData, onLogout }) {
  const videoRef = useRef(null), apiRef = useRef(null);
  const [ready, setReady] = useState(false), [idx, setIdx] = useState(0), [caps, setCaps] = useState(() => (student?.facePhotos || []).slice(0, 4)), [descs, setDescs] = useState(() => (student?.faceDescriptors || []).slice(0, 4)), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true, stream = null;
    (async () => {
      setErr(''); setReady(false);
      try {
        const api = await loadFaceApiRuntime(); apiRef.current = api; const URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model';
        await Promise.all([api.nets.tinyFaceDetector.loadFromUri(URL), api.nets.faceLandmark68Net.loadFromUri(URL), api.nets.faceRecognitionNet.loadFromUri(URL)]);
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
        if (!active) { stream.getTracks().forEach(t => t.stop()); return; }
        if (videoRef.current) videoRef.current.srcObject = stream;
        setReady(true);
      } catch { if (active) setErr('Não foi possível abrir a câmera ou carregar o leitor facial.'); }
    })();
    return () => { active = false; stream?.getTracks().forEach(t => t.stop()); };
  }, [retry]);

  const capture = async () => {
    const api = apiRef.current; if (!videoRef.current || !ready || busy || !api) return;
    setBusy(true); setErr('');
    try {
      const det = await api.detectSingleFace(videoRef.current, new api.TinyFaceDetectorOptions()).withFaceLandmarks().withFaceDescriptor();
      if (!det) { setErr('Rosto não detectado. Ajuste a luz e tente novamente.'); return; }
      const box = det.detection?.box, vw = videoRef.current.videoWidth || 640, vh = videoRef.current.videoHeight || 480;
      if (!box || box.width < vw * 0.16 || box.height < vh * 0.16) { setErr('Aproxime mais o rosto da câmera.'); return; }
      const c = document.createElement('canvas'); c.width = c.height = 240; const ctx = c.getContext('2d'); ctx.translate(240, 0); ctx.scale(-1, 1); ctx.drawImage(videoRef.current, 0, 0, 240, 240);
      const k = FACE_ANGLES[idx].id;
      setCaps(p => [...p.filter(x => x.angle !== k), { angle: k, photo: c.toDataURL('image/jpeg', 0.7) }]);
      setDescs(p => [...p.filter(x => x.angle !== k), { angle: k, descriptor: Array.from(det.descriptor) }]);
      if (idx < 3) setIdx(idx + 1);
    } catch { setErr('Falha ao processar a captura.'); } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-sm bg-slate-900 border-2 border-amber-500/60 rounded-3xl p-5 space-y-4 my-auto">
        <div className="flex items-center justify-between gap-2"><div><h3 className="font-black text-base text-amber-400">Cadastro Facial Obrigatório</h3><p className="text-[11px] text-slate-400">{student.age < 18 && student.guardianName ? `Responsável: ${student.guardianName} • ` : ''}4 ângulos exclusivos para o Totem</p></div><button type="button" onClick={onLogout} className="text-xs text-slate-400 hover:text-white">Sair</button></div>
        <div className="grid grid-cols-2 gap-1.5 text-[11px]">{FACE_ANGLES.map((a, i) => { const ok = caps.some(c => c.angle === a.id); return <button key={a.id} type="button" onClick={() => setIdx(i)} className={`px-2.5 py-1.5 rounded-xl border text-left font-bold truncate ${idx === i ? 'bg-amber-500/20 border-amber-400 text-amber-200' : ok ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-slate-950 border-slate-800 text-slate-400'}`}>{ok ? '✓ ' : ''}{a.label}</button>; })}</div>
        <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-black aspect-square"><video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover scale-x-[-1]" /></div>
        {err && <div className="text-xs text-red-300 bg-red-950/60 border border-red-700/60 rounded-xl p-2.5 flex items-center justify-between gap-2"><span>{err}</span><button type="button" onClick={() => setRetry(t => t + 1)} className="px-2.5 py-1 rounded-lg bg-red-800 text-white font-bold shrink-0">Tentar</button></div>}
        <div className="grid grid-cols-2 gap-2"><button type="button" disabled={!ready || busy} onClick={capture} className="py-3 rounded-xl bg-amber-500 disabled:opacity-50 text-slate-950 font-black text-xs">{busy ? 'Lendo...' : `Capturar (${caps.length}/4)`}</button><button type="button" disabled={caps.length < 4 || descs.length < 4 || busy} onClick={async () => { setBusy(true); try { await onSaveFaceData(caps, descs); } finally { setBusy(false); } }} className="py-3 rounded-xl bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black text-xs">Concluir Biometria</button></div>
      </div>
    </div>
  );
}

function FacialTotemPanel({ students, professors = [], schedules, dueToleranceDays = 0, onRegisterAttendance, onRegisterTeacherPending, onLogout }) {
  const videoRef = useRef(null), streamRef = useRef(null), apiRef = useRef(null), resetRef = useRef(null), coolRef = useRef(false), seenRef = useRef(new Map()), streakRef = useRef(0);
  const r = { st: useRef(students), pr: useRef(professors), sc: useRef(schedules), tol: useRef(dueToleranceDays), reg: useRef(onRegisterAttendance), prof: useRef(onRegisterTeacherPending) };
  r.st.current = students; r.pr.current = professors; r.sc.current = schedules; r.tol.current = dueToleranceDays; r.reg.current = onRegisterAttendance; r.prof.current = onRegisterTeacherPending;
  const [ready, setReady] = useState(false), [status, setStatus] = useState('loading'), [msg, setMsg] = useState('Carregando câmera e reconhecimento facial...'), [matched, setMatched] = useState(''), [matcher, setMatcher] = useState(null), [baseCount, setBaseCount] = useState(0), [voice, setVoice] = useState(true), [retry, setRetry] = useState(0), [reload, setReload] = useState(0);
  const voiceRef = useRef(voice); voiceRef.current = voice;

  const playVideo = useCallback(() => {
    const s = streamRef.current, v = videoRef.current;
    if (!s || !v) return;
    if (!s.getVideoTracks().some(t => t.readyState === 'live')) { setRetry(x => x + 1); return; }
    if (v.srcObject !== s) v.srcObject = s;
    requestAnimationFrame(() => { v.play().catch(() => {}); });
  }, []);

  const backReady = useCallback(() => {
    if (resetRef.current) clearTimeout(resetRef.current);
    resetRef.current = setTimeout(() => { coolRef.current = false; setMatched(''); setStatus('ready'); setMsg('Posicione o rosto em frente à câmera'); playVideo(); }, 3500);
  }, [playVideo]);

  useEffect(() => () => { if (resetRef.current) clearTimeout(resetRef.current); }, []);
  useEffect(() => { if (typeof window !== 'undefined' && 'speechSynthesis' in window) { const h = () => pickBestFemalePtBrVoice(); window.speechSynthesis.addEventListener('voiceschanged', h); return () => window.speechSynthesis.removeEventListener('voiceschanged', h); } }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setReady(false); setStatus('loading'); setMsg('Carregando câmera e reconhecimento facial...');
      try {
        const api = await loadFaceApiRuntime(); apiRef.current = api; const URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model';
        await Promise.all([api.nets.tinyFaceDetector.loadFromUri(URL), api.nets.faceLandmark68Net.loadFromUri(URL), api.nets.faceRecognitionNet.loadFromUri(URL)]);
        let s = streamRef.current;
        if (!s?.getVideoTracks().some(t => t.readyState === 'live')) { s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }); streamRef.current = s; }
        if (!active) { s.getTracks().forEach(t => t.stop()); return; }
        if (videoRef.current) { videoRef.current.srcObject = s; await videoRef.current.play().catch(() => {}); }
        if (active) { setReady(true); setStatus('ready'); setMsg('Posicione o rosto em frente à câmera'); }
      } catch { if (active) { setReady(false); setStatus('error'); setMsg('Erro ao acessar a câmera ou carregar o leitor facial.'); } }
    })();
    return () => { active = false; streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null; };
  }, [retry]);

  useEffect(() => { if (status === 'ready') playVideo(); }, [status, playVideo]);

  const sig = useMemo(() => `${students.map(s => `${s.id}:${s.faceDescriptors?.length || 0}`).join('|')}__${professors.filter(p => !['admin', 'reception_admin'].includes(p.role)).map(p => `prof:${p.id}:${p.faceDescriptors?.length || 0}`).join('|')}__${reload}`, [students, professors, reload]);
  useEffect(() => {
    const api = apiRef.current; if (!api || !ready) return;
    const labeled = [], push = (p, k) => { const d = (p.faceDescriptors || []).map(x => Array.isArray(x?.descriptor) ? new Float32Array(x.descriptor) : null).filter(Boolean); if (d.length) labeled.push(new api.LabeledFaceDescriptors(k, d)); };
    r.st.current.forEach(s => push(s, s.id)); r.pr.current.filter(p => !['admin', 'reception_admin'].includes(p.role)).forEach(p => push(p, `prof:${p.id}`));
    setBaseCount(labeled.length); setMatcher(labeled.length ? new api.FaceMatcher(labeled, 0.55) : null);
  }, [sig, ready]);

  useEffect(() => {
    const api = apiRef.current; if (!matcher || !ready || status !== 'ready' || !api) return;
    const iv = setInterval(async () => {
      if (coolRef.current || !videoRef.current || videoRef.current.readyState < 2) return;
      try {
        const det = await api.detectSingleFace(videoRef.current, new api.TinyFaceDetectorOptions()).withFaceLandmarks().withFaceDescriptor();
        if (!det) { if (++streakRef.current >= 4) setMsg('Rosto não detectado — aproxime ou melhore a luz'); return; }
        streakRef.current = 0;
        const best = matcher.findBestMatch(det.descriptor);
        if (best.label === 'unknown') { coolRef.current = true; setMatched('Rosto não cadastrado'); setStatus('unregistered'); setMsg('Faça o cadastro facial de 4 ângulos no app ou procure a equipe.'); speakTotemMessage('Rosto não cadastrado. Procure a equipe.', voiceRef.current); backReady(); return; }
        const nowMs = Date.now(); if (nowMs - (seenRef.current.get(best.label) || 0) < TOTEM_ANTI_REBOTE_MS) return;
        const now = new Date(nowMs), dStr = todayPt(now), sched = matchSchedNow(r.sc.current, now);
        if (best.label.startsWith('prof:')) {
          const prof = r.pr.current.find(p => p.id === best.label.slice(5)); if (!prof) return;
          coolRef.current = true; seenRef.current.set(best.label, nowMs); setMatched(prof.name);
          if (!sched) { setStatus('outside'); setMsg('Fora do horário de check-in (-10/+15 min).'); speakTotemMessage('Fora do horário de check-in.', voiceRef.current); }
          else if (hasProfAtt(prof, sched.id, dStr)) { setStatus('already'); setMsg(`Aula de ${sched.time} já registrada/pendente hoje.`); speakTotemMessage('Presença já registrada hoje.', voiceRef.current); }
          else { await r.prof.current?.(prof, sched, dStr); setStatus('pending_teacher'); setMsg(`Enviado para aprovação do Admin/Master • ${sched.time}`); speakTotemMessage('Aula registrada. Aguardando aprovação.', voiceRef.current); }
          backReady(); return;
        }
        const st = r.st.current.find(s => s.id === best.label); if (!st) return;
        coolRef.current = true; seenRef.current.set(best.label, nowMs); setMatched(st.name);
        let latest = st;
        if (supabase) { try { const { data } = await supabase.from('krya_students').select('*').eq('id', st.id).maybeSingle(); const c = recOf(data); if (c?.id) latest = mergeSt(latest, c); } catch {} }
        const fin = finState(latest, r.st.current, r.tol.current);
        if (fin.isOverdue || fin.isBlocked) { setStatus('blocked'); setMsg('Procure o professor ou administrador.'); speakTotemMessage('Acesso bloqueado. Procure o professor ou administrador.', voiceRef.current); }
        else if (hasStAtt(latest, dStr)) { setStatus('already'); setMsg(`Você já fez a presença nesse dia (${dStr}).`); speakTotemMessage('Presença já registrada hoje.', voiceRef.current); }
        else if (!sched) { setStatus('outside'); setMsg('Fora do horário de check-in (-10/+15 min).'); speakTotemMessage('Fora do horário de check-in.', voiceRef.current); }
        else { await r.reg.current(latest, dStr, sched); setStatus('ok'); setMsg(`Presença confirmada • ${sched.time} (${dStr})`); speakTotemMessage('Presença confirmada.', voiceRef.current); }
        backReady();
      } catch {}
    }, 800);
    return () => clearInterval(iv);
  }, [matcher, ready, status, backReady]);

  const bg = { ok: 'bg-emerald-600', pending_teacher: 'bg-sky-700', blocked: 'bg-red-700', unregistered: 'bg-slate-800', already: 'bg-amber-600', outside: 'bg-amber-600' }[status] || '';
  return (
    <div className="fixed inset-0 h-dvh w-screen bg-zinc-950 text-white flex flex-col justify-between select-none overflow-hidden" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="absolute top-0 inset-x-0 z-30 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/75 to-transparent">
        <div className="flex items-center gap-2"><img src="/logo-krya.jpg" alt="Krya BJJ" className="w-9 h-9 rounded-xl bg-black p-0.5 border border-white/20" /><span className="font-black text-sm">KRYA BJJ • TOTEM</span><span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/50 border border-white/20">Base: {baseCount}</span></div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => { const n = !voice; setVoice(n); if (n) speakTotemMessage('Voz ativada.', true); }} className="px-2.5 py-1.5 rounded-xl bg-black/40 text-xs font-bold border border-white/25 flex items-center gap-1">{voice ? <Volume2 className="w-3.5 h-3.5 text-emerald-300" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}{voice ? 'Voz' : 'Mudo'}</button>
          <button type="button" onClick={() => setReload(t => t + 1)} className="px-2.5 py-1.5 rounded-xl bg-black/40 text-xs font-bold border border-white/25">Recarregar Base</button>
          {status === 'error' && <button type="button" onClick={() => setRetry(t => t + 1)} className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-black">Tentar Novamente</button>}
          <button type="button" onClick={onLogout} className="px-3.5 py-1.5 rounded-xl bg-black/40 text-xs font-bold border border-white/25">Sair</button>
        </div>
      </div>
      <div className="relative flex-1 w-full bg-black overflow-hidden">
        <style>{`@keyframes kryaScanLine { 0%,100% { top: 8%; opacity: .35; } 50% { top: 90%; opacity: 1; } }`}</style>
        <video ref={videoRef} autoPlay muted playsInline className="absolute inset-0 w-full h-full object-cover scale-x-[-1]" />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10"><div className="relative w-60 h-80 sm:w-64 rounded-[50%] border-2 border-amber-400/90 overflow-hidden" style={{ boxShadow: '0 0 0 9999px rgba(0,0,0,.52)' }}>{status === 'ready' && <div className="absolute inset-x-2 h-0.5 bg-gradient-to-r from-transparent via-amber-300 to-transparent" style={{ animation: 'kryaScanLine 2.4s ease-in-out infinite' }} />}</div></div>
        <div className="absolute inset-x-0 bottom-0 z-10 px-4 py-6 bg-gradient-to-t from-black/85 to-transparent text-center"><p className="text-lg font-black text-amber-300">{baseCount === 0 && status === 'ready' ? 'Base facial vazia — cadastre os 4 ângulos no app' : msg}</p></div>
        {bg && (
          <div className={`absolute inset-0 z-20 ${bg} flex flex-col items-center justify-center text-center space-y-3 px-6`}>
            {status === 'ok' ? <CheckCircle2 className="w-28 h-28 text-white" /> : status === 'blocked' ? <AlertCircle className="w-28 h-28 text-white" /> : status === 'unregistered' ? <Camera className="w-28 h-28 text-amber-300" /> : <Clock className="w-28 h-28 text-white" />}
            <h1 className="text-4xl font-black">{matched}</h1>
            <p className="text-2xl font-black">{status === 'blocked' ? 'Acesso Bloqueado' : status === 'pending_teacher' ? 'Aula Registrada (Pendente)' : status === 'unregistered' ? 'Rosto não cadastrado' : status === 'already' ? 'Presença já registrada hoje' : msg}</p>
            <p className="text-base font-semibold text-white/90">{status === 'blocked' ? 'Procure o professor ou administrador.' : msg}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function BeltVisual({ category, beltId, degrees = 0, behavioral = {}, meritStripes = [] }) {
  if (category === 'Adultos (16+)' || isAdultBelt(beltId)) {
    const b = ADULT_BELTS.find(x => x.id === beltId) || ADULT_BELTS[0];
    return <div className="w-full max-w-xs mx-auto my-2"><div className={`h-8 rounded-md flex items-center justify-end overflow-hidden border-2 ${b.borderClass}`} style={{ backgroundColor: b.hex }}><div className="h-full w-24 flex items-center justify-evenly px-1.5 border-x border-slate-300/40" style={{ backgroundColor: b.id === 'preta' ? '#dc2626' : '#09090b' }}>{Array.from({ length: b.maxDegrees }).map((_, i) => <div key={i} className={`h-full w-1.5 ${i < degrees ? 'opacity-100' : 'opacity-20'}`} style={{ backgroundColor: b.id === 'preta' ? '#ffffff' : '#f8fafc' }} />)}</div><div className="w-4 h-full" style={{ backgroundColor: b.hex }} /></div></div>;
  }
  const kb = KIDS_BELTS.find(x => x.id === beltId) || KIDS_BELTS[0], base = Math.min(4, degrees), ov = Math.max(0, Math.min(4, degrees - 4));
  const merits = Array.isArray(meritStripes) ? meritStripes : [];
  return (
    <div className="w-full max-w-xs mx-auto my-2">
      <div className="h-8 rounded-md relative flex items-center justify-end overflow-hidden border-2 border-slate-500/80" style={{ backgroundColor: kb.mainHex }}>
        {merits.length > 0 && (
          <div className="absolute left-2 h-full flex items-center gap-1 z-10">
            {merits.map(m => (
              <span
                key={m.id}
                title={`Mérito: ${MERIT_COLORS[m.color]?.label || m.color}`}
                className="w-1.5 h-5 rounded-sm border border-black/40"
                style={{ backgroundColor: MERIT_COLORS[m.color]?.hex || '#38bdf8' }}
              />
            ))}
          </div>
        )}
        {kb.stripeHex && <div className="absolute inset-x-0 h-2.5" style={{ backgroundColor: kb.stripeHex }} />}
        <div className="relative z-10 h-full w-24 border-x border-slate-700/80 flex items-center justify-evenly px-1.5" style={{ backgroundColor: '#09090b' }}>{[0, 1, 2, 3].map(i => <div key={i} className={`h-full w-2 ${i < ov || i < base ? 'opacity-100' : 'opacity-20'}`} style={{ backgroundColor: i < ov ? '#ef4444' : '#ffffff' }} />)}</div>
        <div className="w-4 h-full" style={{ backgroundColor: kb.mainHex }} />
      </div>
      <div className="flex justify-center gap-2 mt-1.5">{[['rel', 'bg-yellow-400'], ['comp', 'bg-blue-500'], ['notas', 'bg-red-500'], ['hab', 'bg-emerald-500']].map(([k, c]) => <span key={k} className={`w-3 h-3 rounded-full border border-slate-600 ${behavioral?.[k] ? c : 'bg-slate-800 opacity-40'}`} />)}</div>
    </div>
  );
}

function FamilyCalcBox({ adults, kids, onA, onK, adultFee, kidsFee }) {
  const c = calcFamily({ adults, kids, adultFee, kidsFee });
  return (
    <div className="bg-slate-950 border border-amber-500/30 rounded-2xl p-3 space-y-2.5 text-xs">
      <div className="font-bold text-amber-300">Calcular Plano Familiar por Quantidade (mín. 2 pessoas)</div>
      <div className="grid grid-cols-2 gap-2">{[['Adultos', adultFee, adults, onA], ['Kids', kidsFee, kids, onK]].map(([lbl, fee, val, fn]) => <div key={lbl} className="bg-slate-900 border border-slate-800 rounded-xl p-2 flex items-center justify-between"><div><div className="font-bold text-white">{lbl}</div><div className="text-[10px] text-slate-400">R$ {fee},00</div></div><div className="flex items-center gap-1.5"><button type="button" onClick={() => fn(Math.max(0, val - 1))} className="w-6 h-6 rounded-lg bg-slate-800 font-black text-amber-300">-</button><span className="font-mono font-bold text-sm w-4 text-center">{val}</span><button type="button" onClick={() => fn(Math.min(10, val + 1))} className="w-6 h-6 rounded-lg bg-slate-800 font-black text-emerald-400">+</button></div></div>)}</div>
      {c.isValidFamily ? <div className="bg-slate-900/90 border border-emerald-500/30 rounded-xl p-2.5 flex items-center justify-between gap-2"><div className="min-w-0"><div className="font-bold text-white truncate">{c.label}</div><div className="text-[11px] text-slate-400">Avulso: <span className="line-through">R$ {c.standaloneTotal},00</span> • Economia: <strong className="text-emerald-400">R$ {c.discountAmount},00</strong></div></div><div className="text-right shrink-0"><div className="text-[10px] text-slate-400">Total Mensal</div><div className="text-base font-black text-emerald-400">R$ {c.finalFee},00</div></div></div> : <div className="text-[11px] text-amber-300">{c.label}</div>}
    </div>
  );
}

export default function App() {
  const initPre = useMemo(() => urlPre(), []);
  const isIOS = useMemo(() => typeof window !== 'undefined' && /iphone|ipad|ipod/i.test(window.navigator.userAgent), []);
  const [installEv, setInstallEv] = useState(null), [installed, setInstalled] = useState(() => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator?.standalone === true)), [showInst, setShowInst] = useState(false);
  const [cloudOk, setCloudOk] = useState(false), [cloudMsg, setCloudMsg] = useState('Sincronizando com Supabase...'), [loading, setLoading] = useState(true), [errMsg, setErrMsg] = useState(''), [toast, setToast] = useState('');

  const [students, setStudents] = useState(() => readLS('krya_students_v1', []));
  const [professors, setProfessors] = useState(() => readLS('krya_profs_v1', INITIAL_PROFESSORS));
  const [preRegs, setPreRegs] = useState(() => dedupePre(readLS('krya_preregs_v1', [])));
  const [schedules, setSchedules] = useState(() => sortSched(readLS('krya_schedules_v1', INITIAL_SCHEDULES)));
  const [config, setConfig] = useState(() => normCfg(readLS('krya_config_v1', INITIAL_CONFIG)));
  const [finance, setFinance] = useState(() => normFin(readLS('krya_finances_stock_v1', INITIAL_MASTER_FINANCE)));
  const [logs, setLogs] = useState(() => { const s = readLS('krya_audit_logs_v1', []); return Array.isArray(s) ? s : []; });

  const orderedSched = useMemo(() => sortSched(schedules), [schedules]);
  const refs = { st: useRef(students), pr: useRef(professors), lg: useRef(logs), aq: useRef(Promise.resolve()), sq: useRef(Promise.resolve()) };
  refs.st.current = students; refs.pr.current = professors; refs.lg.current = logs;

  const [role, setRole] = useState(() => initPre ? 'complete_prereg' : (typeof window !== 'undefined' ? (window.localStorage?.getItem('krya_role_v1') || null) : null));
  const [stId, setStId] = useState(() => typeof window !== 'undefined' ? window.localStorage?.getItem('krya_student_id_v1') : null);
  const [prId, setPrId] = useState(() => typeof window !== 'undefined' ? window.localStorage?.getItem('krya_prof_id_v1') : null);

  const [loginIn, setLoginIn] = useState(''), [passIn, setPassIn] = useState(''), [loginErr, setLoginErr] = useState('');
  const [tab, setTab] = useState('alunos'), [folder, setFolder] = useState(null), [q, setQ] = useState(''), [finFilter, setFinFilter] = useState('todos');
  const [stSchedId, setStSchedId] = useState(() => sortSched(INITIAL_SCHEDULES)[0]?.id || ''), [stTab, setStTab] = useState('inicio'), [teamCat, setTeamCat] = useState('todos'), [teamQ, setTeamQ] = useState(''), [mateHistId, setMateHistId] = useState(null);
  const [showRef, setShowRef] = useState(false), [refLinkVal, setRefLinkVal] = useState(''), [copiedRef, setCopiedRef] = useState(false);
  const [staffSchedId, setStaffSchedId] = useState(() => sortSched(INITIAL_SCHEDULES)[0]?.id || ''), [profTab, setProfTab] = useState('chamada'), [promoMode, setPromoMode] = useState('student'), [admView, setAdmView] = useState('menu'), [admQ, setAdmQ] = useState(''), [admOnlyPend, setAdmOnlyPend] = useState(false), [sharePre, setSharePre] = useState(null);

  const [scTime, setScTime] = useState('18:30'), [scTitle, setScTitle] = useState(''), [scTatame, setScTatame] = useState('Tatame 1'), [scDays, setScDays] = useState('Seg a Sex'), [editSc, setEditSc] = useState(null);
  const [viewPrId, setViewPrId] = useState(null);
  const [showForgot, setShowForgot] = useState(false), [fEmail, setFEmail] = useState(''), [fVer, setFVer] = useState(''), [fErr, setFErr] = useState(''), [recSt, setRecSt] = useState(null), [searchingRec, setSearchingRec] = useState(false);

  const [preTok, setPreTok] = useState(() => initPre?.token || null), [preFb, setPreFb] = useState(() => initPre), [showPreMod, setShowPreMod] = useState(false), [npName, setNpName] = useState(''), [npPhone, setNpPhone] = useState(''), [npEmail, setNpEmail] = useState(''), [doneCreds, setDoneCreds] = useState(null), [subPre, setSubPre] = useState(false);
  const [cName, setCName] = useState(() => initPre?.name || ''), [cPhone, setCPhone] = useState(() => initPre?.phone || ''), [cEmail, setCEmail] = useState(() => initPre?.email || ''), [cRef, setCRef] = useState(() => initPre?.referredByCode || ''), [cBirth, setCBirth] = useState(''), [cGName, setCGName] = useState(''), [cGCpf, setCGCpf] = useState(''), [cGRg, setCGRg] = useState(''), [cGPhone, setCGPhone] = useState(''), [cCondAgreed, setCCondAgreed] = useState(false), [cSpec, setCSpec] = useState(false), [cSpecDesc, setCSpecDesc] = useState(''), [cMedPhoto, setCMedPhoto] = useState(''), [cCep, setCCep] = useState(''), [cAddr, setCAddr] = useState(''), [cNum, setCNum] = useState(''), [cDue, setCDue] = useState(5), [cPhoto, setCPhoto] = useState(''), [cFam, setCFam] = useState(false), [cFamA, setCFamA] = useState(1), [cFamK, setCFamK] = useState(2), [cFamMem, setCFamMem] = useState(''), [cTerms, setCTerms] = useState(false);
  const [rGName, setRGName] = useState(''), [rGCpf, setRGCpf] = useState(''), [rGRg, setRGRg] = useState(''), [rGPhone, setRGPhone] = useState(''), [rCondAgreed, setRCondAgreed] = useState(false), [rSpec, setRSpec] = useState(false), [rSpecDesc, setRSpecDesc] = useState(''), [rMedPhoto, setRMedPhoto] = useState(''), [rTerms, setRTerms] = useState(false), [savingTerm, setSavingTerm] = useState(false);

  const [showFamReq, setShowFamReq] = useState(false), [rqA, setRqA] = useState(1), [rqK, setRqK] = useState(2), [rqMem, setRqMem] = useState(''), [showPass, setShowPass] = useState(false), [newPass, setNewPass] = useState(''), [showPix, setShowPix] = useState(false), [pixStep, setPixStep] = useState('choose'), [copiedPix, setCopiedPix] = useState(false);
  const [paySt, setPaySt] = useState(null), [feeSt, setFeeSt] = useState(null), [feeVal, setFeeVal] = useState(''), [credSt, setCredSt] = useState(null), [credDate, setCredDate] = useState(''), [credAmt, setCredAmt] = useState(''), [credBal, setCredBal] = useState('');
  const [editSt, setEditSt] = useState(null), [editPr, setEditPr] = useState(null), [editPre, setEditPre] = useState(null), [delConf, setDelConf] = useState(false), [delPrConf, setDelPrConf] = useState(false);
  const [npfName, setNpfName] = useState(''), [npfPhone, setNpfPhone] = useState(''), [npfBirth, setNpfBirth] = useState(''), [npfGradDate, setNpfGradDate] = useState(''), [npfRole, setNpfRole] = useState('prof'), [npfBelt, setNpfBelt] = useState('preta'), [npfDeg, setNpfDeg] = useState(0), [lastPr, setLastPr] = useState(null);

  const errNotify = (m) => { setErrMsg(m); setTimeout(() => setErrMsg(p => p === m ? '' : p), 5000); };
  const toastNotify = (m) => { setToast(m); setTimeout(() => setToast(p => p === m ? '' : p), 3500); };
  const pushNav = (nav) => { try { window.history?.pushState({ kryaNav: true, ...nav }, ''); } catch {} };
  const copyTxt = async (t, m, fn) => { try { await navigator.clipboard?.writeText(t); fn?.(true); if (m) toastNotify(m); } catch { fn?.(false); errNotify('Não foi possível copiar automaticamente.'); } };

  useEffect(() => { if (!orderedSched.length) return; if (!orderedSched.some(s => s.id === stSchedId)) setStSchedId(orderedSched[0].id); if (!orderedSched.some(s => s.id === staffSchedId)) setStaffSchedId(orderedSched[0].id); }, [orderedSched, stSchedId, staffSchedId]);
  useEffect(() => { if (typeof window === 'undefined') return; const p = (e) => { e.preventDefault(); setInstallEv(e); }; const i = () => { setInstalled(true); setInstallEv(null); setShowInst(false); }; window.addEventListener('beforeinstallprompt', p); window.addEventListener('appinstalled', i); return () => { window.removeEventListener('beforeinstallprompt', p); window.removeEventListener('appinstalled', i); }; }, []);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPop = () => {
      const hit = [[showRef, () => setShowRef(false)], [mateHistId, () => setMateHistId(null)], [viewPrId, () => setViewPrId(null)], [editSt, () => { setEditSt(null); setDelConf(false); }], [editPr, () => { setEditPr(null); setDelPrConf(false); }], [editPre, () => { setEditPre(null); setDelConf(false); }], [editSc, () => setEditSc(null)], [showPreMod, () => setShowPreMod(false)], [showPix, () => setShowPix(false)], [showPass, () => setShowPass(false)], [showFamReq, () => setShowFamReq(false)], [showInst, () => setShowInst(false)], [paySt, () => setPaySt(null)], [feeSt, () => setFeeSt(null)], [credSt, () => setCredSt(null)]].find(([v]) => Boolean(v));
      if (hit) { hit[1](); return; }
      if (admView !== 'menu') { setAdmView('menu'); setQ(''); setAdmOnlyPend(false); } else if (folder) { setFolder(null); setQ(''); } else if (stTab !== 'inicio') setStTab('inicio'); else if (profTab !== 'chamada') setProfTab('chamada');
    };
    window.addEventListener('popstate', onPop); return () => window.removeEventListener('popstate', onPop);
  });

  useEffect(() => { writeLS('krya_students_v1', students); }, [students]); useEffect(() => { writeLS('krya_profs_v1', professors); }, [professors]); useEffect(() => { writeLS('krya_preregs_v1', preRegs); }, [preRegs]);
  useEffect(() => { writeLS('krya_schedules_v1', orderedSched); }, [orderedSched]); useEffect(() => { writeLS('krya_config_v1', config); }, [config]); useEffect(() => { writeLS('krya_finances_stock_v1', finance); }, [finance]); useEffect(() => { writeLS('krya_audit_logs_v1', logs); }, [logs]);
  useEffect(() => { try { if (role && role !== 'complete_prereg') window.localStorage?.setItem('krya_role_v1', role); else if (!role) window.localStorage?.removeItem('krya_role_v1'); } catch {} }, [role]);
  useEffect(() => { try { stId ? window.localStorage?.setItem('krya_student_id_v1', stId) : window.localStorage?.removeItem('krya_student_id_v1'); } catch {} }, [stId]);
  useEffect(() => { try { prId ? window.localStorage?.setItem('krya_prof_id_v1', prId) : window.localStorage?.removeItem('krya_prof_id_v1'); } catch {} }, [prId]);

  const curSt = useMemo(() => students.find(s => s.id === stId) || null, [students, stId]);
  const curPr = useMemo(() => professors.find(p => p.id === prId) || null, [professors, prId]);
  const viewPr = useMemo(() => professors.find(p => p.id === viewPrId) || null, [professors, viewPrId]);
  const mateSt = useMemo(() => students.find(s => s.id === mateHistId) || null, [students, mateHistId]);
  const isPromoAdm = Boolean(role === 'student' && curSt?.isPromotedAdmin), isAnyAdm = ['master', 'admin', 'reception_admin'].includes(role) || isPromoAdm;
  const actor = isPromoAdm && curSt?.name ? `${curSt.name} (Aluno/Admin)` : curPr?.name || { master: 'Master', reception_admin: 'Admin Recepção', admin: 'Admin', prof: 'Professor' }[role] || 'Sistema';
  const onlyProfs = useMemo(() => professors.filter(p => !['admin', 'reception_admin'].includes(p.role)), [professors]);
  const promoSts = useMemo(() => students.filter(s => Boolean(s.isPromotedAdmin)), [students]);
  const pendPre = useMemo(() => dedupePre(preRegs).filter(p => !isUsed(p.used)), [preRegs]);
  const bdayToday = useMemo(() => students.filter(s => isBday(s.birthDate)), [students]);
  const bdaySoon = useMemo(() => students.map(s => ({ student: s, days: bdayDays(s.birthDate) })).filter(x => x.days >= 1 && x.days <= 7).sort((a, b) => a.days - b.days), [students]);
  const pendStEntries = useMemo(() => students.flatMap(s => stQueue(s).map(checkin => ({ student: s, checkin }))), [students]);
  const pendPrEntries = useMemo(() => professors.flatMap(p => profQueue(p).map(checkin => ({ prof: p, checkin }))), [professors]);
  const actStaffSched = useMemo(() => orderedSched.find(s => s.id === staffSchedId) || orderedSched[0] || null, [orderedSched, staffSchedId]);

  const teamList = useMemo(() => {
    const act = students.filter(s => s.status !== 'Inativo').sort(cmpGrad), pr = [...onlyProfs].sort(cmpGrad);
    return { professores: pr.map(d => ({ kind: 'prof', data: d })), adultos: act.filter(s => s.category === 'Adultos (16+)').map(d => ({ kind: 'student', data: d })), kids: act.filter(s => isKidsCat(s.category)).map(d => ({ kind: 'student', data: d })), baby_kids: act.filter(s => s.category === 'Baby Kids (4-6)').map(d => ({ kind: 'student', data: d })) }[teamCat] || [...pr.map(d => ({ kind: 'prof', data: d })), ...act.map(d => ({ kind: 'student', data: d }))];
  }, [students, onlyProfs, teamCat]);

  const audit = (actionType, description) => {
    const next = [{ id: uid('log'), timestamp: new Date().toLocaleString('pt-BR'), actorName: actor, actorRole: role || 'system', actionType, description }, ...refs.lg.current].slice(0, 300);
    refs.lg.current = next; setLogs(next); writeLS('krya_audit_logs_v1', next);
    refs.aq.current = refs.aq.current.then(async () => { if (!supabase) return; const p = { id: AUDIT_LOGS_CLOUD_ID, isSystemConfig: true, logs: next }; const { error } = await supabase.from('krya_professors').upsert({ id: AUDIT_LOGS_CLOUD_ID, data: p }); if (error) await supabase.from('krya_professors').upsert(p); }).catch(() => {});
    return refs.aq.current;
  };
  const upSys = async (id, k, v) => { if (!supabase) return; const p = { id, isSystemConfig: true, [k]: v }; const { error } = await supabase.from('krya_professors').upsert({ id, data: p }); if (error) await supabase.from('krya_professors').upsert(p); };
  const saveCfg = async (n) => { const x = normCfg(n); setConfig(x); writeLS('krya_config_v1', x); await upSys(CONFIG_CLOUD_ID, 'config', x); };
  const saveSched = async (n, d = '') => { const s = sortSched(n); setSchedules(s); writeLS('krya_schedules_v1', s); await upSys(SCHEDULES_CLOUD_ID, 'schedules', s); if (d) await audit('GRADE_HORARIOS', `${actor} ${d}`); };
  const saveFin = async (n, d = '') => { const x = normFin(n); setFinance(x); writeLS('krya_finances_stock_v1', x); await upSys(FINANCES_STOCK_CLOUD_ID, 'masterFinance', x); if (d) await audit('FINANCAS_ESTOQUE', `${actor} ${d}`); };
  const pushStCloud = async (obj) => { if (!supabase) return; const { error } = await supabase.from('krya_students').upsert({ id: obj.id, data: obj }); if (error) { const { error: fb } = await supabase.from('krya_students').upsert(obj); if (fb) errNotify(`Erro ao sincronizar aluno (${obj.name})`); } };

  const syncCloud = async (showToast = false) => {
    if (!supabase) return; setLoading(true);
    try {
      const [stR, prR, preR] = await Promise.all([supabase.from('krya_students').select('*'), supabase.from('krya_professors').select('*'), supabase.from(PREREGS_TABLE).select('*')]);
      if (!(stR.error || prR.error)) {
        setCloudOk(true); setCloudMsg('Conectado ao Supabase Nuvem');
        if (stR.data?.length) { const cs = stR.data.map(recOf).filter(Boolean); setStudents(prev => { const m = new Map(prev.map(s => [s.id, s])); return cs.map(s => mergeSt(m.get(s.id), s)); }); }
        if (prR.data?.length) {
          const all = prR.data.map(recOf).filter(Boolean), sys = (id) => all.find(x => x.id === id);
          if (sys(SCHEDULES_CLOUD_ID)?.schedules) setSchedules(sortSched(sys(SCHEDULES_CLOUD_ID).schedules));
          if (sys(CONFIG_CLOUD_ID)?.config) setConfig(normCfg(sys(CONFIG_CLOUD_ID).config));
          if (sys(FINANCES_STOCK_CLOUD_ID)?.masterFinance) setFinance(normFin(sys(FINANCES_STOCK_CLOUD_ID).masterFinance));
          if (Array.isArray(sys(AUDIT_LOGS_CLOUD_ID)?.logs)) setLogs(sys(AUDIT_LOGS_CLOUD_ID).logs);
          const rp = all.filter(x => ![SCHEDULES_CLOUD_ID, CONFIG_CLOUD_ID, AUDIT_LOGS_CLOUD_ID, FINANCES_STOCK_CLOUD_ID].includes(x.id) && !x.isSystemConfig);
          if (rp.length) setProfessors(rp.map(p => ({ ...p, pendingTeacherCheckins: profQueue(p) })));
        }
        if (!preR.error && preR.data?.length) setPreRegs(dedupePre(preR.data.map(recOf)));
        if (showToast) toastNotify('Dados sincronizados com a nuvem!');
      } else setCloudMsg('Modo local (sem conexão com nuvem)');
    } catch { setCloudMsg('Modo local (sem conexão com nuvem)'); } finally { setLoading(false); }
  };

  useEffect(() => {
    if (!supabase) { setLoading(false); setCloudMsg('Modo local ativo'); return; }
    syncCloud(false);
    let ch = null;
    try {
      ch = supabase.channel('krya-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'krya_students' }, (p) => { if (p.eventType === 'DELETE') { if (p.old?.id) setStudents(prev => prev.filter(x => x.id !== p.old.id)); return; } const rec = recOf(p.new); if (!rec?.id) return; setStudents(prev => { const ex = prev.find(x => x.id === rec.id), m = mergeSt(ex, rec); return ex ? prev.map(x => x.id === rec.id ? m : x) : [...prev, m]; }); })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'krya_professors' }, (p) => { if (p.eventType === 'DELETE') { const id = p.old?.id; if (id && ![SCHEDULES_CLOUD_ID, CONFIG_CLOUD_ID, AUDIT_LOGS_CLOUD_ID, FINANCES_STOCK_CLOUD_ID].includes(id)) setProfessors(prev => prev.filter(x => x.id !== id)); return; } const rec = recOf(p.new); if (rec?.id === SCHEDULES_CLOUD_ID && Array.isArray(rec.schedules)) { setSchedules(sortSched(rec.schedules)); return; } if (rec?.id === CONFIG_CLOUD_ID && rec.config) { setConfig(normCfg(rec.config)); return; } if (rec?.id === FINANCES_STOCK_CLOUD_ID && rec.masterFinance) { setFinance(normFin(rec.masterFinance)); return; } if (rec?.id === AUDIT_LOGS_CLOUD_ID && Array.isArray(rec.logs)) { setLogs(rec.logs); return; } if (rec?.id && !rec.isSystemConfig) { const np = { ...rec, pendingTeacherCheckins: profQueue(rec) }; setProfessors(prev => prev.some(x => x.id === np.id) ? prev.map(x => x.id === np.id ? np : x) : [...prev, np]); } })
        .on('postgres_changes', { event: '*', schema: 'public', table: PREREGS_TABLE }, (p) => { if (p.eventType === 'DELETE') { if (p.old?.token) setPreRegs(prev => prev.filter(x => x.token !== p.old.token)); return; } const rec = recOf(p.new); if (!rec?.token) return; const n = { ...rec, used: isUsed(rec.used) }; setPreRegs(prev => dedupePre(prev.some(x => x.token === n.token) ? prev.map(x => x.token === n.token ? n : x) : [n, ...prev])); })
        .subscribe();
    } catch {}
    return () => { try { if (ch && supabase) supabase.removeChannel(ch); } catch {} };
  }, []);

  const saveSt = useCallback((st, meta = null) => {
    refs.sq.current = refs.sq.current.then(async () => {
      const ex = refs.st.current.find(x => x.id === st.id);
      let m = mergeSt(ex, st);
      if (ex && isAnyAdm && curSt?.id === ex.id) {
        const pq = stQueue(ex), nq = stQueue(m);
        if ((+m.classesInCurrentDegree || 0) > (+ex.classesInCurrentDegree || 0) || (m.attendanceHistory?.length || 0) > (ex.attendanceHistory?.length || 0) || nq.length < pq.length) {
          m = { ...m, classesInCurrentDegree: Math.min(+m.classesInCurrentDegree || 0, +ex.classesInCurrentDegree || 0), attendanceHistory: ex.attendanceHistory || [], pendingCheckins: pq, pendingCheckin: pq[0] || null };
          errNotify('Administradores não podem acrescentar aulas nem confirmar/recusar a própria presença.');
        }
      }
      const now = new Date(), cur = compKey(now), ck = cycleKey(m.dueDay, now), reached = now.getDate() >= Math.min(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), (+m.dueDay || 5) + (+config.dueToleranceDays || 0));
      if (m.paymentStatus === 'Em dia') {
        m = { ...m, paidCompetence: cur, lastPaidDate: m.lastPaidDate?.startsWith(cur) ? m.lastPaidDate : todayIso(now), lastUnblockedCycleKey: reached ? ck : (m.lastUnblockedCycleKey || ''), pendingPaymentMethod: '' };
        if (m.referralDiscountPending && !m.referralDiscountUsed) m = { ...m, referralDiscountPending: false, referralDiscountUsed: true };
      } else if (ex?.paymentStatus === 'Em dia') m = { ...m, paidCompetence: '', lastUnblockedCycleKey: '' };
      let list = refs.st.current.some(x => x.id === m.id) ? refs.st.current.map(x => x.id === m.id ? m : x) : [...refs.st.current, m];
      const refC = (m.referredByCode || '').trim().toUpperCase();
      if (m.paymentStatus === 'Em dia' && ex?.paymentStatus !== 'Em dia' && refC && !m.referralRewardGranted) {
        const idx = list.findIndex(s => (s.code || '').trim().toUpperCase() === refC && s.id !== m.id);
        if (idx >= 0) {
          const ref = list[idx], disc = refDisc5(ref.fee), upd = { ...ref, creditBalance: (+ref.creditBalance || 0) + disc, referralDiscountPending: true, referralDiscountUsed: false, referralsSent: [...(ref.referralsSent || []).filter(r => r.friendStudentId !== m.id), { id: uid('ref_ok'), friendName: m.name, friendContact: m.phone || m.email || '', friendStudentId: m.id, status: 'pago_desconto_5_proxima', discountAmount: disc, date: todayPt() }] };
          list = list.map((it, i) => i === idx ? upd : it); m = { ...m, referralRewardGranted: true };
          await pushStCloud(upd); await audit('INDICACAO_5_OFF', `Amigo ${m.name} pagou; ${ref.name} (${ref.code}) recebeu 5% (R$ ${disc},00)`);
        }
      }
      refs.st.current = list; setStudents(list); await pushStCloud(m);
      if (meta?.description) await audit(meta.type || 'ALUNO', `${actor} ${meta.description}`);
      else if (!ex) await audit('CADASTRO_ALUNO', `${actor} cadastrou ${m.name} (${m.code})`);
    }).catch(() => {});
    return refs.sq.current;
  }, [actor, config.dueToleranceDays, curSt?.id, isAnyAdm]);

  const savePr = async (p, meta = null) => {
    const q = profQueue(p), m = { ...(refs.pr.current.find(x => x.id === p.id) || {}), ...p, pendingTeacherCheckins: q, pendingTeacherCheckin: q[0] || null, adminPermissions: normPerms(p) };
    const next = refs.pr.current.some(x => x.id === m.id) ? refs.pr.current.map(x => x.id === m.id ? m : x) : [...refs.pr.current, m];
    refs.pr.current = next; setProfessors(next);
    if (supabase) { const { error } = await supabase.from('krya_professors').upsert({ id: m.id, data: m }); if (error) await supabase.from('krya_professors').upsert(m); }
    if (meta?.description) await audit(meta.type || 'EQUIPE', `${actor} ${meta.description}`);
  };
  const delPr = async (id) => {
    const t = refs.pr.current.find(p => p.id === id);
    const next = refs.pr.current.filter(p => p.id !== id);
    refs.pr.current = next; setProfessors(next);
    if (supabase) await supabase.from('krya_professors').delete().eq('id', id);
    if (t) await audit('EXCLUSAO_EQUIPE', `${actor} excluiu ${t.name} (${roleLabel(t.role)})`);
  };
  const savePre = async (pr) => { const n = { ...pr, used: isUsed(pr.used) }; setPreRegs(p => dedupePre(p.some(x => x.token === n.token) ? p.map(x => x.token === n.token ? n : x) : [n, ...p])); if (supabase) { const { error } = await supabase.from(PREREGS_TABLE).upsert({ token: n.token, name: n.name, phone: n.phone, email: n.email, used: n.used }); if (error) await supabase.from(PREREGS_TABLE).upsert({ token: n.token, data: n }); } };
  const delSt = async (id) => {
    const t = refs.st.current.find(s => s.id === id), deps = refs.st.current.filter(s => s.familyRole === 'dependente' && s.familyTitularId === id);
    setStudents(p => p.filter(x => x.id !== id).map(s => (s.familyRole === 'dependente' && s.familyTitularId === id) ? { ...s, familyRole: 'individual', familyTitularId: '', familyPlanId: '', familyAdults: 0, familyKids: 0, familyMembersNote: '', paymentStatus: 'Pendente', paidCompetence: '', pendingPaymentMethod: '', fee: s.category === 'Adultos (16+)' ? config.adultFee : config.kidsFee } : s));
    if (supabase) { await supabase.from('krya_students').delete().eq('id', id); for (const d of deps) await pushStCloud({ ...d, familyRole: 'individual', familyTitularId: '', familyPlanId: '', familyAdults: 0, familyKids: 0, familyMembersNote: '', paymentStatus: 'Pendente', paidCompetence: '', pendingPaymentMethod: '', fee: d.category === 'Adultos (16+)' ? config.adultFee : config.kidsFee }); }
    if (t) await audit('EXCLUSAO_ALUNO', `${actor} excluiu ${t.name} (${t.code})`);
  };
  const openFicha = (t) => { const eff = finState(t, students, config.dueToleranceDays), cnt = countsFromPlan(t.familyPlanId, t.category); pushNav({ modal: 'student', id: t.id }); setEditSt({ ...t, paymentStatus: eff.paymentStatus, familyAdults: t.familyAdults ?? cnt.adults, familyKids: t.familyKids ?? cnt.kids, lastGraduationDate: t.lastGraduationDate || '', meritStripes: Array.isArray(t.meritStripes) ? t.meritStripes : [] }); setDelConf(false); };
  const logout = () => {
    setRole(null); setStId(null); setPrId(null); setViewPrId(null); setMateHistId(null); setShowRef(false); setFolder(null); setAdmView('menu'); setAdmQ(''); setAdmOnlyPend(false); setSharePre(null); setStTab('inicio'); setTeamQ(''); setProfTab('chamada'); setPromoMode('student'); setPreTok(null); setPreFb(null);
    try { ['krya_role_v1', 'krya_student_id_v1', 'krya_prof_id_v1'].forEach(k => window.localStorage?.removeItem(k)); if (window.location.search.includes('token=')) window.history.replaceState({}, '', window.location.pathname); } catch {}
  };
  const doLogin = (e) => {
    e.preventDefault(); setLoginErr(''); setPromoMode('student'); setStTab('inicio'); setAdmView('menu'); setAdmQ(''); setSharePre(null);
    const u = loginIn.trim(), p = passIn.trim();
    if (!u || !p) { setLoginErr('Informe seu login/código/e-mail e senha para entrar.'); return; }
    if (u.toLowerCase() === 'master' && p === config.masterPass) { setPrId(null); setRole('master'); setTab('alunos'); setFolder(null); return; }
    if (u.toLowerCase() === (config.totemLogin || 'totem').toLowerCase() && p === (config.totemPass || 'totem123')) { setPrId(null); setStId(null); setRole('totem'); return; }
    const staff = professors.find(x => x.login?.toLowerCase() === u.toLowerCase() && x.password === p);
    if (staff) { setPrId(staff.id); if (['admin', 'reception_admin'].includes(staff.role)) { setRole(staff.role); setAdmView('menu'); setTab('alunos'); setFolder(null); } else { setProfTab('chamada'); setRole('prof'); } return; }
    if (u.toLowerCase() === 'admin' && p === config.adminPass) { setPrId(null); setRole('admin'); setAdmView('menu'); return; }
    if (u.toLowerCase() === 'prof' && p === config.profPass) { setPrId(null); setProfTab('chamada'); setRole('prof'); return; }
    const st = students.find(x => x.code.toLowerCase() === u.toLowerCase() || (x.email && x.email.toLowerCase() === u.toLowerCase()));
    if (st && p === st.password) { setStId(st.id); setStTab('inicio'); setRole('student'); return; }
    setLoginErr('Login ou senha inválidos. Verifique seu código de aluno ou senha da equipe.');
  };
  const doInstall = async () => { if (installEv) { installEv.prompt(); const { outcome } = await installEv.userChoice; if (outcome === 'accepted') setInstalled(true); setInstallEv(null); } else { pushNav({ modal: 'install' }); setShowInst(true); } };

  const isMaster = role === 'master', isRecep = role === 'reception_admin', isAdm = role === 'admin';
  const perms = isAdm ? normPerms(curPr) : isPromoAdm ? normPerms(curSt) : null;
  const canAll = isMaster || isRecep, canDelSt = canAll || !!perms?.deleteStudents, canGradSt = canAll || !!perms?.graduateStudents, canChk = canAll || !!perms?.confirmCheckins, canFee = canAll || !!perms?.editFees, canFin = canAll || !!perms?.manageFinance, canDelPre = canAll || !!perms?.deletePreRegs;
  const curComp = compKey(), qN = normStr(q), admQN = normStr(admQ), teamQN = normStr(teamQ);

  const gradAlertBanner = (() => {
    const alerts = students
      .map(s => ({ student: s, alert: getGraduationAlert(s) }))
      .filter(x => Boolean(x.alert));
    if (!alerts.length) return null;
    return (
      <div className="bg-amber-500/10 border border-amber-500/50 rounded-2xl p-3.5 space-y-2 text-xs">
        <div className="font-black text-amber-300 flex items-center justify-between">
          <span>🏅 Avisos de Graduação ({alerts.length})</span>
          <span className="text-[10px] text-slate-400">Meta Alliance / IBJJF</span>
        </div>
        {alerts.map(({ student: s, alert }) => (
          <div key={s.id} className="bg-slate-900 border border-slate-800 rounded-xl p-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <AvatarThumb photo={s.photo} name={s.name} size="w-9 h-9" />
              <div className="min-w-0">
                <div className="font-bold text-white truncate">{s.name}</div>
                <div className="text-[11px] text-amber-300 truncate">{alert.title} • {alert.detail}</div>
              </div>
            </div>
            {isMaster && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button type="button" onClick={() => openFicha(s)} className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold">Graduar</button>
                <button type="button" title="Silenciar aviso deste grau" onClick={() => saveSt({ ...s, dismissedGraduationAlertKey: alert.key })} className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"><X className="w-3.5 h-3.5" /></button>
              </div>
            )}
          </div>
        ))}
      </div>
    );
  })();

  const renderPendingStudentCard = (s, c, allowSelfBlock = false) => (
    <div key={c.id} className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex flex-col gap-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <AvatarThumb photo={s.photo} name={s.name} size="w-9 h-9" />
          <div className="font-bold text-sm text-white leading-snug break-words">{s.name}</div>
        </div>
        {allowSelfBlock && s.id === curSt?.id ? (
          <span className="text-[11px] text-slate-500 shrink-0">Bloqueado</span>
        ) : (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={async () => {
                const rem = stQueue(s).filter(x => x.id !== c.id);
                await saveSt({ ...s, classesInCurrentDegree: (+s.classesInCurrentDegree || 0) + 1, attendanceHistory: addAtt(s, c.label, actor, c.date, c.scheduleId || ''), pendingCheckins: rem, pendingCheckin: rem[0] || null });
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold"
            >
              Confirmar
            </button>
            <button
              type="button"
              onClick={async () => {
                const rem = stQueue(s).filter(x => x.id !== c.id);
                await saveSt({ ...s, pendingCheckins: rem, pendingCheckin: rem[0] || null });
              }}
              className="px-2.5 py-1.5 rounded-lg bg-red-950 text-red-200 font-bold"
            >
              Recusar
            </button>
          </div>
        )}
      </div>
      <div className="bg-slate-950 border border-slate-800/80 rounded-xl px-3 py-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
        <span className="font-mono font-bold text-emerald-400">Dia: {c.date || todayPt()}</span>
        <span className="text-slate-600">•</span>
        <span className="font-semibold text-amber-300">{c.label || 'Aula'}</span>
      </div>
    </div>
  );

  const banners = <>{toast && <div className="bg-emerald-950/80 border border-emerald-500/60 text-emerald-200 rounded-2xl p-3 text-xs font-semibold">{toast}</div>}{errMsg && <div className="bg-red-950/80 border border-red-600/60 text-red-200 rounded-2xl p-3 text-xs">{errMsg}</div>}</>;
  const instModal = showInst && <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"><div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-4"><div className="flex items-center justify-between"><h3 className="font-bold text-base text-amber-400 flex items-center gap-2"><Download className="w-4 h-4" /> Instalar App Krya BJJ</h3><button type="button" onClick={() => setShowInst(false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-400"><X className="w-4 h-4" /></button></div><ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-200">{isIOS ? <><li>Compartilhar no Safari</li><li>Adicionar à Tela de Início</li></> : <><li>3 pontinhos (⋮)</li><li>Instalar aplicativo</li></>}</ol><button type="button" onClick={() => setShowInst(false)} className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Entendi</button></div></div>;
  const bdayBanner = (soon = false) => (bdayToday.length || (soon && bdaySoon.length)) ? <div className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-3.5 space-y-2.5">{bdayToday.map(s => <div key={s.id} className="bg-slate-900/90 border border-amber-500/30 rounded-xl p-2.5 flex items-center justify-between gap-2"><div className="min-w-0"><div className="font-bold text-sm text-white truncate">🎂 {s.name} <span className="text-amber-400">({turnAge(s.birthDate, s.age)} anos)</span></div><div className="text-[11px] text-slate-400 truncate">{s.category}</div></div><a href={bdayWa(s)} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs shrink-0">Mandar Parabéns</a></div>)}{soon && bdaySoon.length > 0 && <div className="flex flex-wrap gap-1.5 pt-1">{bdaySoon.map(({ student: s, days }) => <span key={s.id} className="text-[11px] bg-slate-900 border border-slate-700 px-2.5 py-1 rounded-lg"><strong>{s.name.split(' ')[0]}</strong> • {bdayDm(s.birthDate)} ({days === 1 ? 'amanhã' : `em ${days}d`})</span>)}</div>}</div> : null;

  const stCard = (t) => {
    const f = finState(t, students, config.dueToleranceDays);
    return (
      <div key={t.id} onClick={() => openFicha(t)} className={`w-full bg-slate-900 hover:bg-slate-800/90 border rounded-2xl p-3.5 flex items-center justify-between gap-2.5 cursor-pointer ${f.isBlocked || f.paymentStatus !== 'Em dia' ? 'border-amber-500/40' : 'border-slate-800'}`}>
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <AvatarThumb photo={t.photo} name={t.name} size="w-12 h-12" />
          <div className="min-w-0 flex-1">
            <div className="font-bold text-sm text-white truncate flex items-center gap-1.5"><span className="truncate underline decoration-amber-500/40">{t.name}</span>{t.isPromotedAdmin && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">Admin</span>}{isBday(t.birthDate) && <span>🎂</span>}</div>
            <div className="text-xs text-slate-400 truncate">{t.code} • Faixa {t.beltId} ({t.degrees}º) • {f.isDependent ? `Dep. ${f.titular.name}` : `Venc. dia ${t.dueDay}`}</div>
            {f.isBlocked && <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-300">{f.isOverdue ? 'Mensalidade Vencida' : 'Bloqueado / Inativo'}</span>}
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${f.paymentStatus === 'Em dia' ? 'bg-emerald-500/15 text-emerald-400' : f.paymentStatus === 'Vencido' ? 'bg-red-500/20 text-red-300' : 'bg-amber-500/15 text-amber-300'}`}>{f.paymentStatus === 'Aguardando aprovação' ? 'Em análise' : f.paymentStatus}</span>
          <button type="button" onClick={(e) => { e.stopPropagation(); openFicha(t); }} className="p-2.5 rounded-xl bg-slate-800 text-amber-400"><Settings className="w-4 h-4" /></button>
        </div>
      </div>
    );
  };

  const sharedModals = (
    <>
      {showPreMod && <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"><form onSubmit={async (e) => { e.preventDefault(); if (!npName.trim()) return; const pr = { token: 'KRYA-' + Math.floor(1000 + Math.random() * 9000), name: npName.trim(), phone: npPhone.trim(), email: npEmail.trim(), createdAt: todayPt(), used: false }; await savePre(pr); await audit('PRE_CADASTRO', `${actor} gerou pré-cadastro para ${pr.name} (${pr.token})`); setNpName(''); setNpPhone(''); setNpEmail(''); setShowPreMod(false); if (['admin', 'reception_admin'].includes(role) || (role === 'student' && promoMode === 'admin')) { setSharePre(pr); setAdmView('menu'); } else { setTab('precadastro'); setFolder(null); toastNotify(`Pré-cadastro criado para ${pr.name}!`); } }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3"><h3 className="font-bold text-base text-white">Novo Pré-Cadastro (Gerar Link)</h3><input type="text" required placeholder="Nome completo do aluno" value={npName} onChange={(e) => setNpName(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm" /><input type="text" required placeholder="Telefone / WhatsApp" value={npPhone} onChange={(e) => setNpPhone(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm" /><input type="email" required placeholder="E-mail" value={npEmail} onChange={(e) => setNpEmail(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm" /><div className="flex gap-2"><button type="button" onClick={() => setShowPreMod(false)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold">Cancelar</button><button type="submit" className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">Gerar Link</button></div></form></div>}
      {editPre && <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"><form onSubmit={async (e) => { e.preventDefault(); await savePre({ ...editPre }); await audit('PRE_CADASTRO', `${actor} editou pré-cadastro de ${editPre.name}`); setEditPre(null); }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3 text-xs"><div className="flex justify-between"><h3 className="font-bold text-base text-amber-400">Ficha de Pré-Cadastro</h3><button type="button" onClick={() => setEditPre(null)}><X className="w-4 h-4" /></button></div><div><input type="text" required value={editPre.name || ''} onChange={(e) => setEditPre({ ...editPre, name: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Nome completo</span></div><div><input type="text" value={editPre.phone || ''} onChange={(e) => setEditPre({ ...editPre, phone: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Telefone / WhatsApp</span></div><div><input type="email" value={editPre.email || ''} onChange={(e) => setEditPre({ ...editPre, email: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">E-mail</span></div><a href={preWa(editPre)} target="_blank" rel="noreferrer" className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs block text-center">Enviar Link no WhatsApp</a><button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Salvar Alterações</button>{canDelPre && <button type="button" onClick={async () => { const tk = editPre.token; setPreRegs(p => p.filter(x => x.token !== tk)); if (supabase) await supabase.from(PREREGS_TABLE).delete().eq('token', tk); setEditPre(null); }} className="w-full py-2 rounded-xl bg-red-950/60 text-red-300 font-bold text-xs">Excluir Pré-Cadastro</button>}</form></div>}
      {editSt && (() => {
        const ownAdm = isAnyAdm && curSt?.id === editSt.id, fc = calcFamily({ adults: editSt.familyAdults ?? 0, kids: editSt.familyKids ?? 0, adultFee: config.adultFee, kidsFee: config.kidsFee, planId: editSt.familyPlanId });
        const isKids = isKidsCat(editSt.category) || editSt.category === 'Baby Kids (4-6)';
        return (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto">
            <form onSubmit={async (e) => {
              e.preventDefault();
              if (!validPass(editSt.password)) { errNotify('A senha do aluno deve ter pelo menos 4 caracteres.'); return; }
              const famRole = editSt.familyRole || 'individual', titId = famRole === 'dependente' ? (editSt.familyTitularId || '') : '';
              if (famRole === 'dependente' && !titId) { errNotify('Selecione o irmão/aluno titular.'); return; }
              if (famRole === 'titular' && !fc.isValidFamily) { errNotify('Plano Familiar exige ao menos 2 pessoas.'); return; }
              const paidNow = editSt.paymentStatus === 'Em dia', nowD = new Date(), prev = refs.st.current.find(s => s.id === editSt.id);
              const beltChg = Boolean(prev && prev.beltId !== editSt.beltId), degChg = Boolean(prev && (+prev.degrees || 0) !== (+editSt.degrees || 0)), gradChg = beltChg || degChg;
              const rawCls = gradChg ? 0 : (+editSt.classesInCurrentDegree || 0), lockCls = ownAdm ? Math.min(rawCls, +prev?.classesInCurrentDegree || 0) : rawCls;
              const nextGradDate = editSt.lastGraduationDate || (gradChg ? todayIso(nowD) : (prev?.lastGraduationDate || ''));
              const updatedStudent = {
                ...editSt,
                password: editSt.password.trim(),
                age: calcAge(editSt.birthDate) ?? editSt.age ?? 18,
                degrees: +editSt.degrees || 0,
                classesInCurrentDegree: lockCls,
                lastGraduationDate: nextGradDate,
                meritStripes: Array.isArray(editSt.meritStripes) ? editSt.meritStripes : [],
                dismissedGraduationAlertKey: gradChg ? '' : (editSt.dismissedGraduationAlertKey || ''),
                familyRole: famRole,
                familyTitularId: titId,
                familyAdults: famRole === 'titular' ? (+editSt.familyAdults || 0) : 0,
                familyKids: famRole === 'titular' ? (+editSt.familyKids || 0) : 0,
                familyPlanId: famRole === 'titular' ? fc.planId : '',
                fee: famRole === 'dependente' ? 0 : (+editSt.fee || 0),
                creditBalance: famRole === 'dependente' ? 0 : Math.max(0, +editSt.creditBalance || 0),
                dueDay: +editSt.dueDay || 5,
                paidCompetence: paidNow ? curComp : '',
                lastPaidDate: paidNow ? (editSt.lastPaidDate?.startsWith(curComp) ? editSt.lastPaidDate : todayIso(nowD)) : '',
                lastUnblockedCycleKey: paidNow ? cycleKey(editSt.dueDay, nowD) : '',
                pendingPaymentMethod: paidNow ? '' : (editSt.pendingPaymentMethod || ''),
                isPromotedAdmin: Boolean(editSt.isPromotedAdmin),
                adminPermissions: normPerms(editSt)
              };
              const changes = prev ? diffStudentChanges(prev, updatedStudent) : '';
              await saveSt(updatedStudent, {
                type: beltChg ? 'TROCA_FAIXA' : degChg ? 'TROCA_GRAU' : 'EDICAO_ALUNO',
                description: `atualizou ${editSt.name} (${editSt.code})${gradChg ? ' [Aulas zeradas]' : ''}${changes ? ` — ${changes}` : ''}`
              });
              setEditSt(null); setDelConf(false); toastNotify(`Ficha de ${editSt.name} salva!`);
            }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-md w-full space-y-3 my-auto max-h-[90vh] overflow-y-auto text-xs">
              <div className="flex justify-between"><h3 className="font-bold text-base text-amber-400 flex items-center gap-2"><Settings className="w-4 h-4" /> Ficha Cadastral do Aluno</h3><button type="button" onClick={() => { setEditSt(null); setDelConf(false); }}><X className="w-4 h-4" /></button></div>
              {isMaster && <div className="bg-slate-950 border border-amber-500/40 rounded-2xl p-3 space-y-2"><button type="button" onClick={async () => { const n = !editSt.isPromotedAdmin, u = { ...editSt, isPromotedAdmin: n, adminPermissions: normPerms(editSt) }; setEditSt(u); await saveSt(u, { type: 'PROMOCAO_ADMIN', description: `${n ? 'promoveu' : 'removeu admin de'} ${editSt.name}` }); }} className={`w-full py-2 rounded-xl text-xs font-black ${editSt.isPromotedAdmin ? 'bg-red-950/70 text-red-200' : 'bg-amber-500 text-slate-950'}`}>{editSt.isPromotedAdmin ? 'Remover Promoção de Admin' : 'Promover Perfil para Admin'}</button>{editSt.isPromotedAdmin && ADMIN_PERMISSION_OPTIONS.map(o => <div key={o.key} className="flex justify-between bg-slate-900 px-3 py-1.5 rounded-xl text-[11px]"><span>{o.label}</span><button type="button" onClick={() => setEditSt({ ...editSt, adminPermissions: { ...normPerms(editSt), [o.key]: !normPerms(editSt)[o.key] } })} className={`px-2 py-0.5 rounded font-bold ${normPerms(editSt)[o.key] ? 'bg-emerald-500 text-slate-950' : 'bg-red-500 text-white'}`}>{normPerms(editSt)[o.key] ? 'Sim' : 'Não'}</button></div>)}</div>}
              <div><input type="text" required value={editSt.name} onChange={(e) => setEditSt({ ...editSt, name: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Nome completo</span></div>
              <div className="grid grid-cols-2 gap-2"><div><input type="text" required value={editSt.code} onChange={(e) => setEditSt({ ...editSt, code: e.target.value.toUpperCase() })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Login / Código</span></div><div><input type="text" required value={editSt.password} onChange={(e) => setEditSt({ ...editSt, password: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Senha</span></div></div>
              <div className="grid grid-cols-2 gap-2"><div><input type="text" value={editSt.phone || ''} onChange={(e) => setEditSt({ ...editSt, phone: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">WhatsApp</span></div><div><input type="email" value={editSt.email || ''} onChange={(e) => setEditSt({ ...editSt, email: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">E-mail</span></div></div>
              <div className="grid grid-cols-2 gap-2"><div><input type="date" value={editSt.birthDate || ''} onChange={(e) => { const b = e.target.value, a = calcAge(b) ?? editSt.age ?? 18; setEditSt({ ...editSt, birthDate: b, age: a, category: catFromAge(a, b) }); }} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Data de nascimento</span></div><div><select value={isKidsCat(editSt.category) ? 'Kids / Juvenil (7-15)' : editSt.category} onChange={(e) => setEditSt({ ...editSt, category: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"><option value="Adultos (16+)">Adultos (16+)</option><option value="Kids / Juvenil (7-15)">Kids / Juvenil (7-15)</option><option value="Baby Kids (4-6)">Baby Kids (4-6)</option></select><span className="text-[10px] text-slate-400 block mt-1 pl-1">Categoria</span></div></div>
              <div className="grid grid-cols-3 gap-2">
                <div><select disabled={!canGradSt} value={editSt.beltId} onChange={(e) => setEditSt({ ...editSt, beltId: e.target.value, degrees: 0, classesInCurrentDegree: 0 })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2 py-2 text-sm">{beltsFor(editSt.category, editSt.birthDate, editSt.age).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select><span className="text-[10px] text-slate-400 block mt-1 pl-1">Faixa</span></div>
                <div><input type="number" disabled={!canGradSt} min={0} max={8} value={editSt.degrees} onChange={(e) => setEditSt({ ...editSt, degrees: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Graus</span></div>
                <div><input type="number" disabled={!isMaster} min={0} value={editSt.classesInCurrentDegree} onChange={(e) => setEditSt({ ...editSt, classesInCurrentDegree: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm disabled:opacity-60" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Número de aulas</span></div>
              </div>
              <div><input type="date" disabled={!canGradSt} value={editSt.lastGraduationDate || ''} onChange={(e) => setEditSt({ ...editSt, lastGraduationDate: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm disabled:opacity-60" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Data da última graduação (faixa e/ou graus)</span></div>
              {isKids && (
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-amber-300">Graus Coloridos (Mérito — não conta p/ faixa)</span>
                    <span className="text-[10px] text-slate-400">{(editSt.meritStripes || []).length}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {Object.entries(MERIT_COLORS).map(([key, info]) => (
                      <button key={key} type="button" onClick={() => setEditSt({ ...editSt, meritStripes: [...(editSt.meritStripes || []), { id: uid('merit'), color: key, date: todayPt() }] })} className="py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-bold flex items-center justify-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: info.hex }} />
                        {info.label}
                      </button>
                    ))}
                  </div>
                  {(editSt.meritStripes || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(editSt.meritStripes || []).map(m => (
                        <button key={m.id} type="button" onClick={() => setEditSt({ ...editSt, meritStripes: (editSt.meritStripes || []).filter(x => x.id !== m.id) })} className="px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[10px] text-slate-200">
                          {MERIT_COLORS[m.color]?.label || m.color} ×
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2"><div><input type="number" disabled={editSt.familyRole === 'dependente' || !canFee} value={editSt.familyRole === 'dependente' ? 0 : editSt.fee} onChange={(e) => setEditSt({ ...editSt, fee: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Mensalidade (R$)</span></div><div><input type="number" min={1} max={31} value={editSt.dueDay} onChange={(e) => setEditSt({ ...editSt, dueDay: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Dia do vencimento</span></div></div>
              <div className="grid grid-cols-2 gap-2"><div><select disabled={!canFin} value={editSt.paymentStatus} onChange={(e) => setEditSt({ ...editSt, paymentStatus: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm"><option value="Em dia">Em dia</option><option value="Aguardando aprovação">Aguardando aprovação</option><option value="Pendente">Pendente</option><option value="Vencido">Vencido</option></select><span className="text-[10px] text-slate-400 block mt-1 pl-1">Pagamento</span></div><div><select value={editSt.status || 'Ativo'} onChange={(e) => setEditSt({ ...editSt, status: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm"><option value="Ativo">Ativo</option><option value="Inativo">Inativo (Bloqueado)</option></select><span className="text-[10px] text-slate-400 block mt-1 pl-1">Status da conta</span></div></div>
              <div className="grid grid-cols-2 gap-2"><a href={credWa(editSt.phone, editSt.name, editSt.code, editSt.password)} target="_blank" rel="noreferrer" className="py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-center">Enviar Login e Senha</a><button type="button" onClick={() => { const id = editSt.id; setEditSt(null); setStId(id); setPromoMode('student'); setStTab('inicio'); setRole('student'); }} className="py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold flex items-center justify-center gap-1"><Eye className="w-3.5 h-3.5 text-amber-400" /> Ver App do Aluno</button></div>
              {isMaster && <button type="button" disabled={!(editSt.faceDescriptors?.length || editSt.facePhotos?.length)} onClick={async () => { const u = { ...editSt, facePhotos: [], faceDescriptors: [] }; setEditSt(u); await saveSt(u, { type: 'RESET_BIOMETRIA', description: `resetou biometria de ${editSt.name}` }); toastNotify('Biometria resetada.'); }} className="w-full py-2.5 rounded-xl bg-slate-800 border border-amber-500/40 text-amber-300 font-bold">Resetar Biometria Facial ({(editSt.faceDescriptors || []).length}/4)</button>}
              <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold">Salvar Alterações</button>
              {canDelSt && editSt.id !== curSt?.id && (!delConf ? <button type="button" onClick={() => setDelConf(true)} className="w-full py-2.5 rounded-xl bg-red-950/60 text-red-300 font-bold flex items-center justify-center gap-1.5"><Trash2 className="w-3.5 h-3.5" /> Excluir Aluno</button> : <div className="flex gap-2"><button type="button" onClick={() => setDelConf(false)} className="flex-1 py-2 rounded-lg bg-slate-800 font-bold">Cancelar</button><button type="button" onClick={async () => { await delSt(editSt.id); setEditSt(null); }} className="flex-1 py-2 rounded-lg bg-red-600 text-white font-bold">Sim, Excluir</button></div>)}
            </form>
          </div>
        );
      })()}
      {paySt && (() => { const f = finState(paySt, students, config.dueToleranceDays), amt = f.chargeAmount ?? paySt.fee, nxtC = Math.max(0, (+paySt.creditBalance || 0) - (f.discountApplied || 0)); return <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"><div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3"><h3 className="font-bold text-base">Autorizar Baixa Manual</h3><p className="text-xs text-slate-400">Aluno: <strong>{paySt.name}</strong> • Valor: <strong>R$ {amt},00</strong></p>{['Dinheiro', 'Cartão de Crédito (Maquininha)', 'Cartão de Débito (Maquininha)', 'Pix (Conferido no Banco)'].map(m => <button key={m} onClick={() => { saveSt({ ...paySt, paymentStatus: 'Em dia', paidCompetence: curComp, lastPaidDate: todayIso(), lastUnblockedCycleKey: f.currentCycleKey, creditBalance: nxtC, status: 'Ativo', lastPaymentMethod: m, pendingPaymentMethod: '' }, { type: 'BAIXA_FINANCEIRA', description: `baixa (${m}) ${paySt.name} • R$ ${amt},00` }); setPaySt(null); }} className="w-full py-2.5 px-3 rounded-xl bg-slate-950 border border-slate-800 text-left text-xs font-bold flex justify-between"><span>{m}</span><ChevronRight className="w-4 h-4 text-emerald-400" /></button>)}<button onClick={() => setPaySt(null)} className="w-full py-2 text-xs text-slate-400">Cancelar</button></div></div>; })()}
    </>
  );

  if (role === 'complete_prereg') {
    const pr = preRegs.find(p => p.token === preTok) || preFb || (preTok ? { token: preTok, name: cName, phone: cPhone, email: cEmail, referredByCode: cRef, used: false } : null);
    const age = calcAge(cBirth), isMin = age !== null && age < 18, fc = calcFamily({ adults: cFamA, kids: cFamK, adultFee: config.adultFee, kidsFee: config.kidsFee });
    const ok = Boolean(cName.trim() && cPhone.trim() && cEmail.trim() && cBirth && age !== null && cAddr.trim() && cNum.trim() && cTerms && (!isMin || (cGName.trim() && validCpf(cGCpf) && validRg(cGRg) && cGPhone.trim() && cCondAgreed)) && (!cSpec || cSpecDesc.trim()) && (!cFam || (fc.isValidFamily && cFamMem.trim())));
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 p-4 flex items-center justify-center"><div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4"><div className="flex items-center gap-2.5"><img src="/logo-krya.jpg" alt="Krya BJJ" className="w-10 h-10 rounded-xl bg-black p-0.5 shrink-0" /><span className="font-bold text-base">KRYA BJJ — Ficha Cadastral</span></div><button onClick={() => { setDoneCreds(null); logout(); }} className="text-xs text-slate-400">Voltar ao Login</button></div>
        {!pr ? <div className="text-center py-8"><AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3" /><h2 className="font-bold text-lg">Link inválido ou expirado</h2></div> : doneCreds ? <div className="text-center py-4 space-y-4"><CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" /><h2 className="text-xl font-bold">Cadastro Salvo!</h2><div className="bg-slate-950 border border-amber-500/40 rounded-xl p-4 text-sm space-y-1"><div className="flex justify-between"><span>Login:</span><strong className="text-amber-400 font-mono">{doneCreds.code}</strong></div><div className="flex justify-between"><span>Senha:</span><strong className="text-emerald-400 font-mono">{doneCreds.password}</strong></div></div><button onClick={() => { setStId(doneCreds.studentId); setDoneCreds(null); setRole('student'); }} className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm">Entrar no Meu Painel</button></div> : isUsed(pr.used) ? <div className="text-center py-8 space-y-3"><h2 className="font-bold text-lg">Link já utilizado</h2><button onClick={logout} className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Ir para o Login</button></div> : (
          <form onSubmit={async (e) => { e.preventDefault(); if (!ok || subPre) return; setSubPre(true); try { const cat = catFromAge(age, cBirth), code = stCode(cName.trim(), age, students), pass = String(Math.floor(100000 + Math.random() * 900000)), nowMs = Date.now(), st = { id: uid(code), code, password: pass, name: cName.trim(), email: cEmail.trim(), phone: cPhone.trim(), birthDate: cBirth, age, category: cat, beltId: 'branca', degrees: 0, classesInCurrentDegree: 0, lastGraduationDate: '', meritStripes: [], behavioral: { rel: false, comp: false, notas: false, hab: false }, guardianName: isMin ? cGName.trim() : '', guardianCpf: isMin ? cGCpf.trim() : '', guardianRg: isMin ? cGRg.trim() : '', guardianPhone: isMin ? cGPhone.trim() : '', studentConductAgreed: isMin ? cCondAgreed : true, hasSpecialCondition: cSpec, specialConditionDesc: cSpec ? cSpecDesc.trim() : '', medicalReportPhoto: cSpec ? cMedPhoto : '', medicalReportDeadlineMs: cSpec ? nowMs + MEDICAL_REPORT_GRACE_DAYS * 86400000 : null, address: `${cAddr}, nº ${cNum}`, dueDay: +cDue, fee: cat === 'Adultos (16+)' ? config.adultFee : config.kidsFee, creditBalance: 0, paymentStatus: 'Pendente', status: 'Ativo', familyRole: 'individual', familyRequest: cFam ? { planId: fc.planId, adults: cFamA, kids: cFamK, calculatedFee: fc.finalFee, membersText: cFamMem.trim(), status: 'pending' } : null, referredByCode: (cRef || pr.referredByCode || '').trim().toUpperCase(), attendanceHistory: [], termsAccepted: true, termsAcceptedAt: new Date(nowMs).toLocaleString('pt-BR'), termsAcceptedIso: new Date(nowMs).toISOString(), photo: cPhoto, facePhotos: [], faceDescriptors: [] }; await saveSt(st); await savePre({ ...pr, used: true, generatedCode: code }); setDoneCreds({ code, password: pass, studentId: st.id }); } finally { setSubPre(false); } }} className="space-y-3">
            <input type="text" required placeholder="Nome Completo *" value={cName} onChange={(e) => setCName(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" />
            <div className="grid grid-cols-2 gap-2"><input type="text" required placeholder="WhatsApp *" value={cPhone} onChange={(e) => setCPhone(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" /><input type="email" required placeholder="E-mail *" value={cEmail} onChange={(e) => setCEmail(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" /></div>
            <input type="date" required value={cBirth} onChange={(e) => setCBirth(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" />
            {isMin && <div className="bg-slate-950 border border-amber-500/40 rounded-xl p-3 space-y-2"><input type="text" required placeholder="Responsável *" value={cGName} onChange={(e) => setCGName(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm" /><div className="grid grid-cols-2 gap-2"><input type="text" required placeholder="CPF *" value={cGCpf} onChange={(e) => setCGCpf(e.target.value)} className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm" /><input type="text" required placeholder="RG *" value={cGRg} onChange={(e) => setCGRg(e.target.value)} className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm" /></div><input type="text" required placeholder="WhatsApp responsável *" value={cGPhone} onChange={(e) => setCGPhone(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm" /></div>}
            <div className="grid grid-cols-3 gap-2"><input type="text" required maxLength={8} placeholder="CEP *" value={cCep} onChange={async (e) => { const cl = e.target.value.replace(/\D/g, ''); setCCep(cl); if (cl.length === 8) { try { const d = await (await fetch(`https://viacep.com.br/ws/${cl}/json/`)).json(); if (!d.erro) setCAddr(`${d.logradouro}, ${d.bairro} - ${d.localidade}/${d.uf}`); } catch {} } }} className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" /><input type="text" required placeholder="Nº *" value={cNum} onChange={(e) => setCNum(e.target.value)} className="col-span-2 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" /></div>
            <input type="text" required placeholder="Endereço *" value={cAddr} onChange={(e) => setCAddr(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm" />
            <div className="grid grid-cols-5 gap-2">{[5, 10, 15, 20, 25].map(d => <button type="button" key={d} onClick={() => setCDue(d)} className={`py-2 rounded-xl text-xs font-bold border ${cDue === d ? 'bg-amber-500 text-slate-950' : 'bg-slate-950 border-slate-800'}`}>Dia {d}</button>)}</div>
            <label className="flex items-center gap-2 text-xs font-bold text-amber-300"><input type="checkbox" checked={cFam} onChange={(e) => setCFam(e.target.checked)} />Plano Familiar</label>
            {cFam && <><FamilyCalcBox adults={cFamA} kids={cFamK} onA={setCFamA} onK={setCFamK} adultFee={config.adultFee} kidsFee={config.kidsFee} /><input type="text" required placeholder="Familiares *" value={cFamMem} onChange={(e) => setCFamMem(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs" /></>}
            <label className="flex items-start gap-2 text-xs"><input type="checkbox" required checked={cTerms} onChange={(e) => setCTerms(e.target.checked)} className="mt-0.5 accent-emerald-500" /><span>Concordo com o Termo da Krya BJJ.</span></label>
            {isMin && <label className="flex items-start gap-2 text-xs text-amber-200"><input type="checkbox" required checked={cCondAgreed} onChange={(e) => setCCondAgreed(e.target.checked)} className="mt-0.5 accent-amber-500" /><span>Aluno/Juvenil: concordo com as regras.</span></label>}
            <button type="submit" disabled={!ok || subPre} className="w-full py-3 rounded-xl bg-emerald-500 disabled:bg-slate-800 text-slate-950 font-bold text-sm">{subPre ? 'Salvando...' : 'Concordo — Finalizar Cadastro'}</button>
          </form>
        )}
      </div></div>
    );
  }

  if (!role) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4"><div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-6">
        <div className="text-center space-y-2"><img src="/logo-krya.jpg" alt="Krya BJJ" className="w-40 mx-auto rounded-2xl border border-amber-500/30 bg-black p-1" /><p className="text-xs text-slate-400">Sistema Oficial de Gestão, Graduação & Portal do Aluno</p><span className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full ${cloudOk ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-300'}`}>{loading ? 'Sincronizando com Supabase...' : cloudMsg}</span></div>
        <form onSubmit={doLogin} className="space-y-3">
          <input type="text" placeholder="Código do Aluno, Professor, Admin, Totem ou Perfil" value={loginIn} onChange={(e) => setLoginIn(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
          <input type="password" placeholder="Senha" value={passIn} onChange={(e) => setPassIn(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
          {loginErr && <p className="text-xs text-red-400">{loginErr}</p>}
          <button type="submit" className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm">Entrar no Sistema</button>
          <button type="button" onClick={() => { setFEmail(''); setFVer(''); setFErr(''); setRecSt(null); setShowForgot(true); }} className="w-full py-2 text-xs text-amber-400 font-semibold">Esqueci minha senha</button>
          {!installed && <button type="button" onClick={doInstall} className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs flex items-center justify-center gap-2"><Download className="w-4 h-4 text-amber-400" /> Instalar App no Celular</button>}
        </form>
      </div>
      {showForgot && <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"><div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-4"><div className="flex justify-between"><h3 className="font-bold text-amber-400">Recuperar Senha</h3><button type="button" onClick={() => setShowForgot(false)}><X className="w-4 h-4" /></button></div>{!recSt ? <form onSubmit={async (e) => { e.preventDefault(); setSearchingRec(true); try { const f = students.find(s => s.email?.trim().toLowerCase() === fEmail.trim().toLowerCase() && (s.birthDate === fVer.trim() || (s.phone || '').replace(/\D/g, '').slice(-4) === fVer.replace(/\D/g, ''))); if (f) setRecSt(f); else setFErr('Dados não conferem.'); } finally { setSearchingRec(false); } }} className="space-y-3"><input type="email" required placeholder="E-mail" value={fEmail} onChange={(e) => setFEmail(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm" /><input type="text" required placeholder="Data (AAAA-MM-DD) ou 4 dígitos" value={fVer} onChange={(e) => setFVer(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm" />{fErr && <p className="text-xs text-red-400">{fErr}</p>}<button type="submit" disabled={searchingRec} className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">Recuperar</button></form> : <div className="space-y-3 text-xs"><div className="bg-slate-950 p-3 rounded-xl">Login: <strong className="text-amber-400">{recSt.code}</strong> • Senha: <strong className="text-emerald-400">{recSt.password}</strong></div><a href={recMail(recSt.email, recSt.name, recSt.code, recSt.password)} className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold block text-center">Enviar por E-mail</a></div>}</div></div>}
      {instModal}</div>
    );
  }

  if (role === 'totem') {
    return <FacialTotemPanel students={students} professors={professors} schedules={orderedSched} dueToleranceDays={config.dueToleranceDays} onLogout={logout} onRegisterAttendance={async (st, dStr, sc) => { const latest = refs.st.current.find(s => s.id === st.id) || st; if (hasStAtt(latest, dStr)) return; await saveSt({ ...latest, classesInCurrentDegree: (+latest.classesInCurrentDegree || 0) + 1, attendanceHistory: addAtt(latest, sc ? `${sc.time} — ${sc.title} (${sc.tatame})` : 'Check-in Facial (Totem)', 'Totem Facial', dStr, sc?.id || '') }, { type: 'CHECKIN_FACIAL', description: `presença facial ${latest.name} (${latest.code}) ${dStr}` }); }} onRegisterTeacherPending={async (prof, sc, dStr) => { const q = profQueue(prof), item = { id: uid('pchk'), scheduleId: sc.id, label: `${sc.time} — ${sc.title} (${sc.tatame})`, date: dStr, status: 'pendente', source: 'Totem Facial' }, nextQ = [...q, item]; await savePr({ ...prof, pendingTeacherCheckins: nextQ, pendingTeacherCheckin: nextQ[0] || null }, { type: 'CHECKIN_PROF_TOTEM', description: `aula pendente ${prof.name} ${dStr}` }); }} />;
  }

  if (role === 'student' && !(isPromoAdm && promoMode === 'admin')) {
    const st = curSt || students[0]; if (!st) return null;
    if (!st.termsAccepted) {
      const isMin = +st.age < 18, ok = rTerms && (!isMin || (rGName.trim() && validCpf(rGCpf) && validRg(rGRg) && rGPhone.trim() && rCondAgreed)) && (!rSpec || rSpecDesc.trim());
      return <div className="min-h-screen bg-slate-950 text-slate-100 p-4 flex items-center justify-center"><div className="w-full max-w-md bg-slate-900 border border-amber-500/40 rounded-3xl p-6 space-y-4"><div className="flex justify-between"><h2 className="font-bold">Termo • Krya BJJ</h2><button onClick={logout} className="text-xs text-slate-400">Sair</button></div>{isMin && <div className="space-y-2"><input type="text" placeholder="Responsável *" value={rGName} onChange={(e) => setRGName(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm" /><div className="grid grid-cols-2 gap-2"><input type="text" placeholder="CPF *" value={rGCpf} onChange={(e) => setRGCpf(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm" /><input type="text" placeholder="RG *" value={rGRg} onChange={(e) => setRGRg(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm" /></div><input type="text" placeholder="WhatsApp *" value={rGPhone} onChange={(e) => setRGPhone(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm" /></div>}<label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={rTerms} onChange={(e) => setRTerms(e.target.checked)} className="mt-0.5 accent-emerald-500" /><span>Concordo com o Termo.</span></label>{isMin && <label className="flex items-start gap-2 text-xs text-amber-200"><input type="checkbox" checked={rCondAgreed} onChange={(e) => setRCondAgreed(e.target.checked)} className="mt-0.5 accent-amber-500" /><span>Juvenil: concordo.</span></label>}<button disabled={!ok || savingTerm} onClick={async () => { setSavingTerm(true); try { const nowMs = Date.now(); await saveSt({ ...st, guardianName: isMin ? rGName.trim() : st.guardianName, guardianCpf: isMin ? rGCpf.trim() : st.guardianCpf, guardianRg: isMin ? rGRg.trim() : st.guardianRg, guardianPhone: isMin ? rGPhone.trim() : st.guardianPhone, studentConductAgreed: isMin ? rCondAgreed : true, hasSpecialCondition: rSpec, specialConditionDesc: rSpec ? rSpecDesc.trim() : '', medicalReportPhoto: rSpec ? rMedPhoto : '', medicalReportDeadlineMs: rSpec ? nowMs + MEDICAL_REPORT_GRACE_DAYS * 86400000 : null, termsAccepted: true, termsAcceptedAt: new Date(nowMs).toLocaleString('pt-BR'), termsAcceptedIso: new Date(nowMs).toISOString() }); } finally { setSavingTerm(false); } }} className="w-full py-3 rounded-xl bg-emerald-500 disabled:bg-slate-800 text-slate-950 font-bold text-sm">Confirmar e Assinar Termo</button></div></div>;
    }
    const f = finState(st, students, config.dueToleranceDays), aw = f.paymentStatus === 'Aguardando aprovação';
    const onCash = () => { saveSt({ ...st, paymentStatus: 'Aguardando aprovação', pendingPaymentMethod: 'Dinheiro' }, { type: 'PAGAMENTO_DINHEIRO', description: `Dinheiro ${st.name} (${st.code})` }); setShowPix(false); toastNotify('Solicitação em Dinheiro enviada.'); };
    if (f.isOverdue || (f.isBlocked && !f.medicalReportExpired)) {
      return <div className="min-h-screen bg-zinc-950 text-slate-100 p-4 flex items-center justify-center"><div className="w-full max-w-sm bg-slate-900 border-2 border-red-600/80 rounded-3xl p-6 text-center space-y-4"><AlertCircle className="w-12 h-12 text-red-400 mx-auto" /><h2 className="text-xl font-black">Acesso Bloqueado</h2><p className="text-xs text-red-300">{aw ? 'Aguardando autorização.' : 'Sua mensalidade está vencida.'}</p>{!f.isDependent && !aw && <button onClick={() => { setCopiedPix(false); setPixStep('choose'); setShowPix(true); }} className="w-full py-3.5 rounded-2xl bg-emerald-500 text-slate-950 font-black text-sm">Pagar Mensalidade Agora</button>}<button onClick={logout} className="w-full py-2.5 rounded-xl bg-slate-800 text-xs font-bold">Sair da Conta</button></div><PixModal open={showPix} onClose={() => setShowPix(false)} amount={f.chargeAmount} cfg={config} txid={st.code} step={pixStep} setStep={setPixStep} copied={copiedPix} onCopy={(p) => copyTxt(p, 'Código Pix copiado!', setCopiedPix)} onCash={onCash} /></div>;
    }
    if (!Array.isArray(st.faceDescriptors) || st.faceDescriptors.length < 4) return <FaceEnrollmentModal student={st} onLogout={logout} onSaveFaceData={async (facePhotos, faceDescriptors) => { await saveSt({ ...st, facePhotos, faceDescriptors }, { type: 'BIOMETRIA_FACIAL', description: `4 ângulos ${st.name}` }); toastNotify('Biometria salva!'); }} />;

    const adB = st.category === 'Adultos (16+)' || isAdultBelt(st.beltId), tgt = adB ? adultClasses(st.beltId) : kidsClasses(st.age, st.beltId), pct = tgt > 0 ? Math.min(100, Math.round((st.classesInCurrentDegree / tgt) * 100)) : 100;
    const nowTime = new Date(), nowMin = nowTime.getHours() * 60 + nowTime.getMinutes(), todayWd = nowTime.getDay();
    const isManualSchedOpenNow = (sc) => {
      if (!sc || !targetWds(sc, nowTime).includes(todayWd)) return false;
      const diff = nowMin - minOf(sc.time);
      return diff >= -15 && nowMin <= 23 * 60 + 59;
    };
    const openSchedules = orderedSched.filter(isManualSchedOpenNow);
    const selSc = openSchedules.find(s => s.id === stSchedId) || openSchedules[0] || null;
    const selD = selSc ? schedDate(selSc, nowTime) : todayPt(nowTime);
    const marked = selSc ? hasStAtt(st, selD) : false;
    const pq = stQueue(st), hist = st.attendanceHistory || [];
    const schedBox = (
      <div className="bg-slate-900 border-2 border-amber-500/40 rounded-3xl p-4 space-y-3">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-sm font-black flex items-center gap-1.5"><Clock className="w-4 h-4 text-amber-400" /> Presença no Tatame</h3>
            <p className="text-[10px] text-slate-400">Janela manual: 15 min antes até meia-noite de hoje</p>
          </div>
          <button type="button" onClick={() => setStTab('historico')} className="text-xs font-bold text-emerald-400">Histórico ({hist.length})</button>
        </div>
        {pq.map(c => <div key={c.id} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between text-xs"><span><strong className="text-emerald-400 font-mono mr-1.5">{c.date}</strong>{c.label}</span><button type="button" onClick={async () => { const rem = pq.filter(x => x.id !== c.id); await saveSt({ ...st, pendingCheckins: rem, pendingCheckin: rem[0] || null }); }} className="text-red-300 underline">Cancelar</button></div>)}
        {openSchedules.length === 0 ? (
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 text-center text-xs text-slate-400">
            Nenhuma turma aberta no app agora (abre 15 min antes até 23:59). No Totem Facial segue -10/+15 min.
          </div>
        ) : (
          openSchedules.map(sc => {
            const d = schedDate(sc, nowTime);
            return <button key={sc.id} type="button" disabled={f.isBlocked} onClick={() => setStSchedId(sc.id)} className={`w-full p-2.5 rounded-2xl border text-left flex justify-between text-xs ${selSc?.id === sc.id ? 'bg-amber-500/20 border-amber-400' : 'bg-slate-950 border-slate-800'}`}><span><strong className="text-emerald-400 font-mono mr-1.5">{d}</strong><strong className="text-amber-400 font-mono mr-2">{sc.time}</strong>{sc.title}</span>{hasStAtt(st, d) && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">Marcado</span>}</button>;
          })
        )}
        <button
          disabled={f.isBlocked || !selSc || marked}
          onClick={async () => {
            if (!selSc || !isManualSchedOpenNow(selSc)) {
              errNotify('Fora da janela manual (15 min antes até meia-noite).');
              return;
            }
            const nq = [...pq, { id: uid('chk'), scheduleId: selSc.id, label: `${selSc.time} — ${selSc.title} (${selSc.tatame})`, date: selD }];
            await saveSt({ ...st, pendingCheckins: nq, pendingCheckin: nq[0] || null });
            toastNotify(`Presença enviada (${selD} • ${selSc.time})!`);
          }}
          className={`w-full py-3.5 rounded-2xl font-black text-sm ${!selSc || f.isBlocked ? 'bg-slate-800 text-slate-400' : marked ? 'bg-slate-800 text-emerald-300' : 'bg-amber-500 text-slate-950'}`}
        >
          {f.isBlocked ? 'Presença Bloqueada' : !selSc ? 'Fora da Janela Manual' : marked ? `Já Marcado em ${selD}` : `Marcar Presença (${selD} • ${selSc.time})`}
        </button>
      </div>
    );

    return (
      <div className="min-h-screen bg-zinc-950 text-slate-100 pb-24">
        <div className="bg-slate-900/95 border-b border-slate-800 px-4 py-3 flex items-center justify-between sticky top-0 z-20 gap-2"><div className="flex items-center gap-2.5 min-w-0"><img src="/logo-krya.jpg" alt="Krya BJJ" className="w-9 h-9 rounded-xl bg-black p-0.5 border border-amber-500/40 shrink-0" /><div className="min-w-0"><div className="font-black text-sm truncate">KRYA BJJ</div><div className="text-[10px] text-amber-400 font-mono truncate">{st.code} • {todayPt()}</div></div></div><div className="flex items-center gap-1.5 shrink-0"><button onClick={() => { setRefLinkVal(refLink(st.code)); setCopiedRef(false); setShowRef(true); }} className="text-[11px] bg-amber-500/15 border border-amber-500/40 text-amber-300 font-bold px-2.5 py-1.5 rounded-xl">Indicar</button>{st.isPromotedAdmin && <button onClick={() => { setAdmView('menu'); setPromoMode('admin'); }} className="text-[11px] bg-amber-500 text-slate-950 font-black px-2.5 py-1.5 rounded-xl">Admin</button>}<button onClick={() => syncCloud(true)} className="p-2 rounded-xl bg-slate-800"><RefreshCw className="w-3.5 h-3.5" /></button><button onClick={() => { setNewPass(''); setShowPass(true); }} className="text-[11px] bg-slate-800 px-2.5 py-1.5 rounded-xl">Senha</button><button onClick={logout} className="text-[11px] bg-slate-800 px-2.5 py-1.5 rounded-xl">Sair</button></div></div>
        <div className="max-w-md mx-auto p-4 space-y-4">
          {banners}
          {!installed && <button onClick={doInstall} className="w-full py-2.5 rounded-2xl bg-slate-900 border border-amber-500/40 text-amber-300 font-bold text-xs flex items-center justify-center gap-2"><Download className="w-4 h-4" /> Instalar App na Tela Inicial</button>}
          {stTab === 'historico' && <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-2"><div className="flex justify-between items-center mb-1"><h3 className="text-sm font-black text-amber-400">Meu Histórico de Presenças</h3><span className="text-xs font-mono text-emerald-400">{hist.length} aula(s)</span></div>{hist.length === 0 ? <div className="text-xs text-slate-400 py-4 text-center">Nenhuma presença registrada ainda.</div> : hist.map(a => <div key={a.id} className="bg-slate-950 border border-slate-800 rounded-2xl p-3 flex justify-between items-center gap-2 text-xs"><div className="min-w-0"><div className="font-bold text-white truncate">{a.label}</div><div className="text-[10px] text-emerald-400">{attOrigin(a)} • {a.confirmedBy || 'Tatame'}</div></div><span className="text-emerald-400 font-mono font-bold shrink-0">{a.date}</span></div>)}</div>}
          {stTab === 'colegas' && (
            <div className="space-y-3">
              <input type="text" placeholder="Buscar colega..." value={teamQ} onChange={(e) => setTeamQ(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm" />
              <div className="flex gap-1.5 overflow-x-auto">{[['todos', 'Todos'], ['professores', 'Professores'], ['adultos', 'Adultos'], ['kids', 'Kids'], ['baby_kids', 'Baby Kids']].map(([id, l]) => <button key={id} onClick={() => setTeamCat(id)} className={`px-3 py-1.5 rounded-xl text-xs font-bold ${teamCat === id ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-400'}`}>{l}</button>)}</div>
              {teamList.filter(e => normStr(e.data.name).includes(teamQN)).map(e => {
                const isProfEntry = e.kind === 'prof';
                const histCount = isProfEntry ? (e.data.taughtHistory?.length || 0) : (e.data.attendanceHistory?.length || 0);
                return (
                  <div key={`${e.kind}_${e.data.id}`} className={`bg-slate-900 border rounded-3xl p-4 space-y-2 ${e.data.id === st.id && !isProfEntry ? 'border-amber-500/60' : isProfEntry ? 'border-purple-500/30' : 'border-slate-800'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarThumb photo={e.data.photo} name={e.data.name} ring={isProfEntry ? 'border-purple-400/50' : 'border-amber-500/40'} textClass={isProfEntry ? 'text-purple-300 text-sm' : 'text-amber-400 text-sm'} />
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-white truncate flex items-center gap-1.5">
                            <span className="truncate">{e.data.name}</span>
                            {e.data.id === st.id && !isProfEntry && <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-bold shrink-0">Você</span>}
                            {isProfEntry && <span className="text-[10px] bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full font-bold shrink-0">Prof</span>}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">Faixa {e.data.beltId || 'preta'} • {e.data.degrees || 0}º grau{!isProfEntry ? ` • ${e.data.classesInCurrentDegree || 0} aulas` : ''}</div>
                        </div>
                      </div>
                      {!isProfEntry && (
                        <button type="button" onClick={() => { pushNav({ modal: 'mateHistory', id: e.data.id }); setMateHistId(e.data.id); }} className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-bold shrink-0">
                          Histórico ({histCount})
                        </button>
                      )}
                    </div>
                    <BeltVisual category={isProfEntry ? 'Adultos (16+)' : e.data.category} beltId={e.data.beltId || 'preta'} degrees={e.data.degrees || 0} behavioral={e.data.behavioral} meritStripes={e.data.meritStripes} />
                  </div>
                );
              })}
            </div>
          )}
          {stTab === 'tatame' && schedBox}
          {stTab === 'inicio' && (
            <>
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3">
                <div className="flex justify-between items-center gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <AvatarThumb photo={st.photo} name={st.name} size="w-14 h-14" />
                      <label title="Alterar foto de perfil" className="absolute -bottom-1 -right-1 bg-amber-500 text-slate-950 p-1 rounded-full cursor-pointer">
                        <Camera className="w-3 h-3" />
                        <input type="file" accept="image/*" className="hidden" onChange={async (e) => { if (e.target.files?.[0]) { await saveSt({ ...st, photo: await compressImg(e.target.files[0], 300, 0.75) }); toastNotify('Foto de perfil atualizada!'); } }} />
                      </label>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-amber-400 uppercase truncate">{st.beltId} • {st.degrees}º Grau</div>
                      <h2 className="text-base font-black truncate">{st.name}</h2>
                      <div className="text-[11px] text-slate-400 truncate">{st.category} • {hist.length} presença(s){(st.meritStripes || []).length > 0 ? ` • ${(st.meritStripes || []).length} mérito(s)` : ''}</div>
                    </div>
                  </div>
                  <span className="text-xs font-black px-2.5 py-1 rounded-xl bg-slate-950 text-emerald-400 shrink-0">{pct}%</span>
                </div>
                <BeltVisual category={st.category} beltId={st.beltId} degrees={st.degrees} behavioral={st.behavioral} meritStripes={st.meritStripes} />
              </div>
              {schedBox}
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3"><div className="flex justify-between"><div><div className="text-xs text-slate-400">Venc. dia {st.dueDay}</div><div className="text-lg font-black">R$ {f.paymentStatus !== 'Em dia' ? f.chargeAmount : st.fee},00</div></div><span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400">{f.paymentStatus}</span></div>{!f.isDependent && f.paymentStatus !== 'Em dia' && <button onClick={() => { setCopiedPix(false); setPixStep('choose'); setShowPix(true); }} className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm">Pagar Mensalidade (R$ {f.chargeAmount},00)</button>}{(!st.familyRole || st.familyRole === 'individual') && st.familyRequest?.status !== 'pending' && <button onClick={() => { setRqA(1); setRqK(2); setRqMem(''); setShowFamReq(true); }} className="w-full py-2 rounded-xl bg-slate-800 text-amber-300 text-xs font-bold">Solicitar Plano Familiar</button>}</div>
            </>
          )}
        </div>
        <div className="fixed bottom-0 inset-x-0 bg-slate-900/95 border-t border-slate-800 px-2 py-2 z-20"><div className="max-w-md mx-auto grid grid-cols-4 gap-1">{[['inicio', 'Início', CheckCircle2], ['tatame', 'Tatame', Clock], ['historico', 'Histórico', History], ['colegas', 'Colegas', Users]].map(([id, l, Ic]) => <button key={id} onClick={() => setStTab(id)} className={`py-1.5 rounded-xl flex flex-col items-center text-[11px] font-bold ${stTab === id ? 'bg-amber-500/15 text-amber-400' : 'text-slate-400'}`}><Ic className="w-4 h-4" />{l}</button>)}</div></div>
        {mateSt && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3 my-auto max-h-[85vh] overflow-y-auto text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarThumb photo={mateSt.photo} name={mateSt.name} size="w-11 h-11" />
                  <div className="min-w-0"><h3 className="font-bold text-sm text-amber-400 truncate">Presenças de {mateSt.name}</h3><p className="text-[10px] text-slate-400">{mateSt.beltId} • {mateSt.degrees}º grau • {(mateSt.attendanceHistory || []).length} aula(s)</p></div>
                </div>
                <button type="button" onClick={() => setMateHistId(null)} className="p-1.5 rounded-lg bg-slate-800 text-slate-400"><X className="w-4 h-4" /></button>
              </div>
              {!(mateSt.attendanceHistory || []).length ? <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 text-center text-slate-400">Nenhuma presença confirmada registrada ainda.</div> : (
                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">{(mateSt.attendanceHistory || []).map(a => <div key={a.id} className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 flex justify-between items-center gap-2"><span className="text-white truncate">{a.label} <span className="text-[9px] text-emerald-400">[{attOrigin(a)}]</span></span><span className="text-emerald-400 font-mono shrink-0">{a.date}</span></div>)}</div>
              )}
              <button type="button" onClick={() => setMateHistId(null)} className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold">Fechar</button>
            </div>
          </div>
        )}
        <PixModal open={showPix} onClose={() => setShowPix(false)} amount={f.chargeAmount} cfg={config} txid={st.code} step={pixStep} setStep={setPixStep} copied={copiedPix} onCopy={(p) => copyTxt(p, 'Código Pix copiado!', setCopiedPix)} onCash={onCash} />
        {showRef && <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"><div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3 text-center"><div className="flex justify-between"><h3 className="font-bold text-amber-400">Indicar Amigo • 5% OFF</h3><button onClick={() => setShowRef(false)}><X className="w-4 h-4" /></button></div><div className="bg-white p-3 rounded-2xl w-40 h-40 mx-auto"><img src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(refLinkVal || refLink(st.code))}`} alt="QR" className="w-full h-full" /></div><div className="grid grid-cols-2 gap-2"><button onClick={() => copyTxt(refLinkVal || refLink(st.code), 'Link copiado!', setCopiedRef)} className="py-2.5 rounded-xl bg-slate-800 text-amber-300 text-xs font-bold">{copiedRef ? 'Copiado!' : 'Copiar Link'}</button><a href={refWa(st.name, st.code, refLinkVal || refLink(st.code))} target="_blank" rel="noreferrer" className="py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center justify-center">WhatsApp</a></div></div></div>}
        {showFamReq && <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"><form onSubmit={async (e) => { e.preventDefault(); const c = calcFamily({ adults: rqA, kids: rqK, adultFee: config.adultFee, kidsFee: config.kidsFee }); if (!c.isValidFamily) return; await saveSt({ ...st, familyRequest: { planId: c.planId, adults: rqA, kids: rqK, calculatedFee: c.finalFee, membersText: rqMem.trim(), status: 'pending' } }); setShowFamReq(false); }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3"><FamilyCalcBox adults={rqA} kids={rqK} onA={setRqA} onK={setRqK} adultFee={config.adultFee} kidsFee={config.kidsFee} /><input type="text" required placeholder="Familiares *" value={rqMem} onChange={(e) => setRqMem(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm" /><button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">Enviar</button></form></div>}
        {showPass && <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"><div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3"><input type="text" placeholder="Nova senha" value={newPass} onChange={(e) => setNewPass(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm" /><button onClick={() => { if (validPass(newPass)) { saveSt({ ...st, password: newPass.trim() }); setShowPass(false); } }} className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">Salvar</button></div></div>}
        {instModal}
      </div>
    );
  }

  if (role === 'prof') {
    const dStr = todayPt(), stats = profStats(curPr, config.teacherClassRate ?? 36), pend = pendStEntries.filter(e => e.checkin.scheduleId === actStaffSched?.id), markedPr = curPr && actStaffSched ? hasProfAtt(curPr, actStaffSched.id, dStr) : false;
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex justify-between items-center sticky top-0 z-20"><div className="flex items-center gap-2 min-w-0"><AvatarThumb photo={curPr?.photo} name={curPr?.name || 'Prof'} size="w-8 h-8" ring="border-emerald-500/40" textClass="text-emerald-300 text-xs" /><span className="font-bold text-sm truncate">{curPr ? `Tatame • ${curPr.name}` : 'Tatame • Professor'}</span></div><div className="flex gap-1.5"><button onClick={() => syncCloud(true)} className="p-2 rounded-lg bg-slate-800"><RefreshCw className="w-3.5 h-3.5" /></button><button onClick={logout} className="text-xs bg-slate-800 px-2.5 py-1.5 rounded-lg">Sair</button></div></div>
        <div className="max-w-lg mx-auto p-4 space-y-4">{banners}{gradAlertBanner}{bdayBanner(false)}<div className="grid grid-cols-2 gap-2"><button onClick={() => setProfTab('chamada')} className={`py-2.5 rounded-xl text-xs font-bold ${profTab === 'chamada' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900'}`}>Presenças ({pend.length})</button><button onClick={() => setProfTab('repasse')} className={`py-2.5 rounded-xl text-xs font-bold ${profTab === 'repasse' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900'}`}>Repasse (R$ {stats.currentEarned},00)</button></div>{profTab === 'repasse' ? <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-2">{stats.history.map(h => <div key={h.id} className="bg-slate-950 rounded-xl px-3 py-2 flex justify-between text-xs"><span>{h.label}</span><span className="text-emerald-400 font-mono">{h.date}</span></div>)}</div> : <><select value={actStaffSched?.id || ''} onChange={(e) => setStaffSchedId(e.target.value)} className="w-full bg-slate-900 border border-amber-500/50 rounded-2xl px-4 py-3 text-sm font-black">{orderedSched.map(s => <option key={s.id} value={s.id}>{s.time} — {s.title}</option>)}</select>{curPr && <button disabled={markedPr || !actStaffSched} onClick={async () => { const nq = [...profQueue(curPr), { id: uid('pchk'), scheduleId: actStaffSched.id, label: `${actStaffSched.time} — ${actStaffSched.title} (${actStaffSched.tatame})`, date: dStr, status: 'pendente', source: 'App' }]; await savePr({ ...curPr, pendingTeacherCheckins: nq, pendingTeacherCheckin: nq[0] || null }); }} className="w-full py-2.5 rounded-2xl bg-emerald-500 disabled:bg-slate-800 text-slate-950 font-black text-xs">{markedPr ? 'Aula Já Marcada Hoje' : 'Enviar Aula p/ Aprovação'}</button>}{pend.map(({ student: s, checkin: c }) => renderPendingStudentCard(s, c, false))}</>}</div>
      </div>
    );
  }

  const adSts = students.filter(s => s.category === 'Adultos (16+)').sort(cmpGrad), kdSts = students.filter(s => isKidsCat(s.category)).sort(cmpGrad), bbSts = students.filter(s => s.category === 'Baby Kids (4-6)').sort(cmpGrad), ordSts = [...students].sort(cmpGrad);
  const revOk = students.filter(s => s.familyRole !== 'dependente' && finState(s, students, config.dueToleranceDays).paymentStatus === 'Em dia').reduce((a, s) => a + (+s.fee || 0), 0);
  const revPend = students.filter(s => s.familyRole !== 'dependente' && finState(s, students, config.dueToleranceDays).paymentStatus !== 'Em dia').reduce((a, s) => a + (+finState(s, students, config.dueToleranceDays).chargeAmount || 0), 0);
  const awCnt = students.filter(s => s.familyRole !== 'dependente' && finState(s, students, config.dueToleranceDays).paymentStatus === 'Aguardando aprovação').length;
  const ovCnt = students.filter(s => s.familyRole !== 'dependente' && finState(s, students, config.dueToleranceDays).paymentStatus === 'Vencido').length;
  const famReqs = students.filter(s => s.familyRequest?.status === 'pending');

  if (!isMaster) {
    const sec = { adultos: ['Alunos Adultos (16+)', adSts], kids: ['Kids / Juvenil (7–15)', kdSts], baby_kids: ['Baby Kids (4–6)', bbSts] }[admView];
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex justify-between items-center sticky top-0 z-20"><div className="flex items-center gap-2.5"><img src="/logo-krya.jpg" alt="Krya BJJ" className="w-10 h-10 rounded-xl bg-black p-0.5 shrink-0" /><div><div className="font-black text-sm">KRYA BJJ</div><div className="text-[10px] text-amber-400 font-bold">{actor}</div></div></div><div className="flex gap-1.5">{isPromoAdm && <button onClick={() => setPromoMode('student')} className="text-xs bg-amber-500 text-slate-950 font-black px-2.5 py-1.5 rounded-lg">Painel do Aluno</button>}<button onClick={() => syncCloud(true)} className="p-2 rounded-xl bg-slate-800"><RefreshCw className="w-3.5 h-3.5" /></button><button onClick={logout} className="p-2 rounded-xl bg-slate-800"><LogOut className="w-4 h-4" /></button></div></div>
        <div className="max-w-lg mx-auto px-4 pt-4 space-y-3">{banners}{gradAlertBanner}{bdayBanner(true)}{admView === 'menu' ? <>{sharePre && <div className="bg-emerald-950/90 border-2 border-emerald-500 rounded-3xl p-4 space-y-2"><div className="flex justify-between font-black text-sm text-emerald-300"><span>Pré-cadastro de {sharePre.name} pronto!</span><button onClick={() => setSharePre(null)}><X className="w-4 h-4" /></button></div><div className="grid grid-cols-2 gap-2"><a href={preWa(sharePre)} target="_blank" rel="noreferrer" className="py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs text-center">WhatsApp</a><button onClick={() => copyTxt(preLink(sharePre), 'Link copiado!')} className="py-2.5 rounded-xl bg-slate-900 text-emerald-200 font-bold text-xs">Copiar Link</button></div></div>}<input type="text" placeholder="Busca rápida..." value={admQ} onChange={(e) => setAdmQ(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-2xl px-4 py-2.5 text-sm" />{admQN ? ordSts.filter(s => matchQ(s, admQN)).map(stCard) : <><button onClick={() => setShowPreMod(true)} className="w-full p-4 rounded-2xl bg-amber-500 text-slate-950 font-black text-left flex justify-between"><span>+ Novo Pré-Cadastro</span><ChevronRight /></button>{[['aguardando', 'Aguardando Finalizar Ficha', pendPre.length], ['adultos', 'Alunos Adultos (16+)', adSts.length], ['kids', 'Kids / Juvenil (7–15)', kdSts.length], ['baby_kids', 'Baby Kids (4–6)', bbSts.length], ...(canChk ? [['presencas', 'Confirmar Presenças', pendStEntries.length + pendPrEntries.length]] : []), ...(canFin ? [['financeiro', 'Financeiro & Baixas', awCnt + famReqs.length]] : [])].map(([id, t, c]) => <button key={id} onClick={() => { setAdmView(id); setQ(''); setAdmOnlyPend(false); }} className="w-full p-4 rounded-2xl bg-slate-900 border border-slate-800 flex justify-between items-center text-left"><span className="font-black text-sm">{t}</span><span className="px-2.5 py-1 rounded-full bg-slate-950 text-amber-400 text-xs font-black">{c}</span></button>)}</>}</> : <><button onClick={() => setAdmView('menu')} className="text-xs font-bold text-amber-400 px-3 py-1.5 rounded-xl bg-slate-900">← Voltar ao Menu</button>{admView === 'aguardando' && pendPre.map(p => <div key={p.token} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex justify-between items-center"><div><div className="font-bold text-sm">{p.name}</div><div className="text-xs text-slate-400">{p.phone}</div></div><a href={preWa(p)} target="_blank" rel="noreferrer" className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs">WhatsApp</a></div>)}{sec && <><input type="text" placeholder="Buscar..." value={q} onChange={(e) => setQ(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm" /><div className="flex gap-2"><button onClick={() => setAdmOnlyPend(false)} className={`flex-1 py-2 rounded-xl text-xs font-bold ${!admOnlyPend ? 'bg-slate-200 text-slate-950' : 'bg-slate-900'}`}>Todos ({sec[1].length})</button><button onClick={() => setAdmOnlyPend(true)} className={`flex-1 py-2 rounded-xl text-xs font-bold ${admOnlyPend ? 'bg-red-500 text-white' : 'bg-slate-900'}`}>Só Inativos / Vencidos</button></div>{sec[1].filter(s => matchQ(s, qN)).filter(s => !admOnlyPend || finState(s, students, config.dueToleranceDays).isBlocked || finState(s, students, config.dueToleranceDays).paymentStatus !== 'Em dia').map(stCard)}</>}{admView === 'presencas' && <>{pendPrEntries.map(({ prof, checkin: c }) => <div key={c.id} className="bg-emerald-500/10 border border-emerald-500/40 p-3.5 rounded-2xl flex flex-col gap-2 text-xs"><div className="flex justify-between items-center gap-2"><div className="font-bold text-sm">{prof.name} <span className="text-[10px] text-emerald-300">(Prof)</span></div><button onClick={async () => { const rem = profQueue(prof).filter(x => x.id !== c.id); await savePr({ ...prof, taughtHistory: [{ id: uid('prof_att'), date: c.date, competence: curComp, scheduleId: c.scheduleId || '', label: c.label, amount: +(prof.ratePerClass ?? config.teacherClassRate ?? 36) || 0 }, ...(prof.taughtHistory || [])], pendingTeacherCheckins: rem, pendingTeacherCheckin: rem[0] || null }); }} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold shrink-0">Aprovar</button></div><div className="bg-slate-950 rounded-xl px-3 py-2 text-[11px] text-amber-300">Dia: <span className="font-mono font-bold text-emerald-400">{c.date || todayPt()}</span> • {c.label}</div></div>)}{pendStEntries.map(({ student: s, checkin: c }) => renderPendingStudentCard(s, c, true))}</>}{admView === 'financeiro' && ordSts.map(s => { const f = finState(s, students, config.dueToleranceDays); return <div key={s.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex justify-between items-center text-xs"><div className="flex items-center gap-2.5 min-w-0"><AvatarThumb photo={s.photo} name={s.name} size="w-9 h-9" /><div className="truncate"><strong>{s.name}</strong> • R$ {f.chargeAmount},00 • {f.paymentStatus}</div></div>{f.paymentStatus === 'Em dia' ? <span className="text-emerald-400 font-bold shrink-0">Em dia ✓</span> : <button onClick={() => setPaySt(s)} className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold shrink-0">Dar Baixa</button>}</div>; })}</>}</div>
        {sharedModals}{instModal}
      </div>
    );
  }

  const stkProfit = (finance.stockItems || []).reduce((a, i) => a + ((+i.sellPrice || 0) - (+i.costPrice || 0)) * (+i.soldQty || 0), 0);
  const prPay = onlyProfs.reduce((a, p) => a + profStats(p, config.teacherClassRate ?? 36).currentEarned, 0);
  const bills = (+finance.waterBill || 0) + (+finance.electricityBill || 0) + (+finance.otherExpenses || 0);
  const net = revOk + stkProfit - bills - prPay;
  const folders = [['adultos', 'Alunos Adultos', '16+ anos', adSts], ['kids', 'Kids / Juvenil', '7 a 15 anos', kdSts], ['baby_kids', 'Baby Kids', '4 a 6 anos', bbSts], ['professores', 'Professores & Admins', 'Equipe', [...onlyProfs, ...promoSts]]];
  const curFold = folders.find(x => x[0] === folder);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex justify-between items-center sticky top-0 z-20"><div className="flex items-center gap-2.5"><img src="/logo-krya.jpg" alt="Krya BJJ" className="w-10 h-10 rounded-xl bg-black p-0.5 shrink-0" /><div><div className="font-black text-sm">KRYA BJJ</div><div className="text-[10px] text-amber-400 font-bold">Controle Total • Dono Master</div></div></div><div className="flex gap-2"><button onClick={() => syncCloud(true)} className="p-2 rounded-xl bg-slate-800"><RefreshCw className="w-4 h-4" /></button><button onClick={() => setShowPreMod(true)} className="flex items-center gap-1.5 bg-amber-500 text-slate-950 font-bold text-xs px-3 py-2 rounded-xl"><UserPlus className="w-4 h-4" /> Pré-Cadastro</button><button onClick={logout} className="p-2 rounded-xl bg-slate-800"><LogOut className="w-4 h-4" /></button></div></div>
      <div className="max-w-4xl mx-auto px-4 pt-4 space-y-3">
        {banners}{gradAlertBanner}{bdayBanner(true)}
        <div className="flex gap-2 overflow-x-auto pb-2">{[['alunos', `Turmas & Equipe (${students.length + onlyProfs.length + promoSts.length})`], ['horarios', `Horários & Presenças (${pendStEntries.length + pendPrEntries.length})`], ['precadastro', `Pré-Cadastrados (${pendPre.length})`], ['cadastrados', `Cadastrados (${students.length})`], ['financeiro', `Financeiro (${ovCnt} venc. • ${famReqs.length + awCnt} pend.)`], ['controle_master', 'Finanças & Estoque'], ['historico', `Histórico (${logs.length})`], ['config', 'Configurações']].map(([id, l]) => <button key={id} onClick={() => { setTab(id); setFolder(null); setQ(''); }} className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${tab === id ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 border border-slate-800'}`}>{l}</button>)}</div>
        {tab === 'alunos' && (!folder ? <div className="grid sm:grid-cols-2 gap-3">{folders.map(([id, t, sub, items]) => <button key={id} onClick={() => { setFolder(id); setQ(''); }} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex justify-between items-center text-left"><div className="flex items-center gap-3.5"><Folder className="w-6 h-6 text-amber-400" /><div><div className="font-black text-base">{t}</div><div className="text-xs text-slate-400">{sub}</div></div></div><span className="px-2.5 py-1 rounded-full bg-slate-950 text-xs font-black text-amber-400">{items.length}</span></button>)}</div> : <div className="space-y-3"><button onClick={() => setFolder(null)} className="text-xs font-bold text-amber-400 px-2.5 py-1.5 rounded-xl bg-slate-900">← Pastas</button><input type="text" placeholder="Buscar..." value={q} onChange={(e) => setQ(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm" />{folder === 'professores' ? <div className="space-y-3">{onlyProfs.filter(p => matchQ(p, qN)).map(p => <div key={p.id} onClick={() => setViewPrId(p.id)} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex justify-between items-center cursor-pointer"><div className="flex items-center gap-3 min-w-0"><AvatarThumb photo={p.photo} name={p.name} size="w-11 h-11" ring="border-purple-400/50" textClass="text-purple-300 text-sm" /><div className="min-w-0"><div className="font-bold text-sm truncate">{p.name} <span className="text-[10px] text-amber-400">({roleLabel(p.role)})</span></div><div className="text-xs text-slate-400 truncate">{profStats(p, config.teacherClassRate ?? 36).currentClasses} aula(s) no mês • {p.phone || 'Sem celular'}{p.lastGraduationDate ? ` • Grad.: ${p.lastGraduationDate}` : ''}</div></div></div><button onClick={(e) => { e.stopPropagation(); setDelPrConf(false); setEditPr({ ...p, age: p.age ?? calcAge(p.birthDate) ?? '', phone: p.phone || '', lastGraduationDate: p.lastGraduationDate || '', ratePerClass: p.ratePerClass ?? config.teacherClassRate ?? 36, adminPermissions: normPerms(p) }); }} className="p-2 rounded-xl bg-slate-800 text-amber-400 shrink-0"><Settings className="w-4 h-4" /></button></div>)}<form onSubmit={async (e) => { e.preventDefault(); if (!npfName.trim()) return; const cr = staffCreds(npfName.trim(), npfRole), calcA = calcAge(npfBirth); await savePr({ id: uid('staff'), name: npfName.trim(), phone: npfPhone.trim(), birthDate: npfBirth, age: calcA, lastGraduationDate: npfGradDate, role: npfRole, ...cr, ratePerClass: +(config.teacherClassRate ?? 36), taughtHistory: [], beltId: npfRole === 'prof' ? npfBelt : 'preta', degrees: npfRole === 'prof' ? +npfDeg : 0, adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS }, photo: '', facePhotos: [], faceDescriptors: [] }); setLastPr(cr); setNpfName(''); setNpfPhone(''); setNpfBirth(''); setNpfGradDate(''); }} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs"><div className="grid sm:grid-cols-2 gap-2"><div><input type="text" placeholder="Nome" value={npfName} onChange={(e) => setNpfName(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Nome</span></div><div><input type="text" placeholder="Celular / WhatsApp" value={npfPhone} onChange={(e) => setNpfPhone(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Celular</span></div></div><div className="grid sm:grid-cols-2 gap-2"><div><input type="date" value={npfBirth} onChange={(e) => setNpfBirth(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Data de nascimento</span></div><div><input type="date" value={npfGradDate} onChange={(e) => setNpfGradDate(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Data da última graduação</span></div></div><button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Adicionar Equipe</button>{lastPr && <div className="text-xs text-emerald-400 font-mono">{lastPr.login} / {lastPr.password}</div>}</form></div> : <div className="grid sm:grid-cols-2 gap-3">{(curFold?.[3] || []).filter(s => matchQ(s, qN)).map(stCard)}</div>}</div>)}
        {tab === 'horarios' && <div className="space-y-3">{pendPrEntries.map(({ prof, checkin: c }) => <div key={c.id} className="bg-emerald-500/10 border border-emerald-500/40 rounded-2xl p-3.5 flex flex-col gap-2 text-xs"><div className="flex justify-between items-center gap-2"><div className="font-bold text-sm">{prof.name} <span className="text-[10px] text-emerald-300">({c.source || 'App'})</span></div><button onClick={async () => { const rem = profQueue(prof).filter(x => x.id !== c.id); await savePr({ ...prof, taughtHistory: [{ id: uid('prof_att'), date: c.date, competence: curComp, scheduleId: c.scheduleId || '', label: c.label, amount: +(prof.ratePerClass ?? config.teacherClassRate ?? 36) || 0 }, ...(prof.taughtHistory || [])], pendingTeacherCheckins: rem, pendingTeacherCheckin: rem[0] || null }); }} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-black shrink-0">Aprovar Aula</button></div><div className="bg-slate-950 rounded-xl px-3 py-2 text-[11px] text-amber-300">Dia: <span className="font-mono font-bold text-emerald-400">{c.date || todayPt()}</span> • {c.label}</div></div>)}{pendStEntries.map(({ student: s, checkin: c }) => renderPendingStudentCard(s, c, false))}{orderedSched.map(sc => <div key={sc.id} className="flex justify-between items-center bg-slate-900 border border-slate-800 p-3 rounded-xl text-xs"><div><strong>{sc.time}</strong> {sc.title} • {sc.tatame}</div><div className="flex gap-1.5"><button onClick={() => setEditSc({ ...sc })} className="p-2 rounded-lg bg-slate-800"><Settings className="w-4 h-4" /></button><button onClick={() => saveSched(schedules.filter(x => x.id !== sc.id))} className="p-2 rounded-lg bg-slate-800 text-red-400"><Trash2 className="w-4 h-4" /></button></div></div>)}<form onSubmit={async (e) => { e.preventDefault(); if (!scTitle.trim()) return; await saveSched([...schedules, { id: uid('h'), time: scTime, title: scTitle.trim(), tatame: scTatame, days: scDays }]); setScTitle(''); }} className="flex gap-2"><input type="time" value={scTime} onChange={(e) => setScTime(e.target.value)} className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><input type="text" placeholder="Turma" value={scTitle} onChange={(e) => setScTitle(e.target.value)} className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><button type="submit" className="px-4 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">+ Horário</button></form></div>}
        {tab === 'precadastro' && pendPre.map(p => <div key={p.token} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex justify-between items-center"><div><div className="font-bold">{p.name}</div><div className="text-xs text-slate-400">{p.phone} • {p.email}</div></div><div className="flex gap-2"><a href={preWa(p)} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold">WhatsApp</a><button onClick={() => setEditPre({ ...p })} className="p-2 rounded-xl bg-slate-800"><Settings className="w-4 h-4" /></button></div></div>)}
        {tab === 'cadastrados' && <div className="space-y-2.5"><input type="text" placeholder="Buscar..." value={q} onChange={(e) => setQ(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm" />{ordSts.filter(s => matchQ(s, qN)).map(stCard)}</div>}
        {tab === 'financeiro' && <div className="space-y-3"><div className="grid grid-cols-2 gap-3"><div className="bg-slate-900 border border-slate-800 rounded-2xl p-4"><div className="text-xs text-slate-400">Recebido</div><div className="text-xl font-black text-emerald-400">R$ {revOk},00</div></div><div className="bg-slate-900 border border-slate-800 rounded-2xl p-4"><div className="text-xs text-slate-400">A Receber</div><div className="text-xl font-black text-amber-400">R$ {revPend},00</div></div></div>{ordSts.filter(s => { const st = finState(s, students, config.dueToleranceDays).paymentStatus; return finFilter === 'todos' || (finFilter === 'aguardando' && st === 'Aguardando aprovação') || (finFilter === 'pendente' && ['Pendente', 'Vencido'].includes(st)) || (finFilter === 'em_dia' && st === 'Em dia'); }).map(s => { const f = finState(s, students, config.dueToleranceDays); return <div key={s.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex justify-between items-center text-xs"><div className="flex items-center gap-2.5 min-w-0"><AvatarThumb photo={s.photo} name={s.name} size="w-9 h-9" /><div className="truncate"><strong>{s.name}</strong> • R$ {f.chargeAmount},00 • {f.paymentStatus}</div></div><div className="flex gap-1.5 shrink-0">{!f.isDependent && (f.paymentStatus === 'Em dia' ? <button onClick={() => saveSt({ ...s, paymentStatus: 'Pendente', paidCompetence: '', lastPaidDate: '', lastUnblockedCycleKey: '' })} className="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-400 font-bold">Em dia ✓</button> : <button onClick={() => setPaySt(s)} className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold">Dar Baixa</button>)}{!f.isDependent && <><button onClick={() => { setFeeSt(s); setFeeVal(String(s.fee ?? 0)); }} className="px-2.5 py-1.5 rounded-xl bg-slate-800 text-amber-300 font-bold">Valor</button><button onClick={() => { setCredSt(s); setCredDate(s.lastPaidDate || ''); setCredAmt(String(s.lastPaidAmount ?? s.fee ?? 0)); setCredBal(String(s.creditBalance ?? 0)); }} className="px-2.5 py-1.5 rounded-xl bg-slate-800 text-emerald-300 font-bold">Crédito</button></>}</div></div>; })}</div>}
        {tab === 'controle_master' && <div className="space-y-4"><div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5"><div className="bg-slate-900 rounded-2xl p-3.5"><div className="text-[11px] text-slate-400">Receita</div><div className="text-lg font-black text-emerald-400">R$ {revOk},00</div></div><div className="bg-slate-900 rounded-2xl p-3.5"><div className="text-[11px] text-slate-400">Estoque</div><div className="text-lg font-black text-amber-400">R$ {stkProfit},00</div></div><div className="bg-slate-900 rounded-2xl p-3.5"><div className="text-[11px] text-slate-400">Profs</div><div className="text-lg font-black text-purple-300">-R$ {prPay},00</div></div><div className="bg-slate-900 rounded-2xl p-3.5"><div className="text-[11px] text-slate-400">Contas</div><div className="text-lg font-black text-red-400">-R$ {bills},00</div></div><div className="bg-slate-900 border border-emerald-500/40 rounded-2xl p-3.5"><div className="text-[11px] text-slate-400">Líquido</div><div className="text-lg font-black text-emerald-400">R$ {net},00</div></div></div>{(finance.stockItems || []).map(i => <div key={i.id} className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex justify-between items-center text-xs"><div><strong>{i.name}</strong> • Estoque: {i.stockQty} • Vendidos: {i.soldQty}</div><button disabled={i.stockQty <= 0} onClick={() => saveFin({ ...finance, stockItems: finance.stockItems.map(x => x.id === i.id ? { ...x, stockQty: x.stockQty - 1, soldQty: x.soldQty + 1 } : x) })} className="px-3 py-1.5 rounded-xl bg-emerald-500 disabled:opacity-40 text-slate-950 font-black">Vender 1</button></div>)}</div>}
        {tab === 'historico' && <div className="space-y-2">{logs.map(l => <div key={l.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex justify-between items-start gap-2 text-xs"><span className="whitespace-pre-line break-words"><strong className="text-amber-400">[{l.actionType}]</strong> {l.description}</span><span className="text-slate-400 font-mono shrink-0">{l.timestamp}</span></div>)}</div>}
        {tab === 'config' && <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 grid sm:grid-cols-2 gap-3 text-xs"><div><label className="text-slate-400 block mb-1">Senha Master</label><input type="text" value={config.masterPass} onChange={(e) => saveCfg({ ...config, masterPass: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div><div><label className="text-slate-400 block mb-1">Chave Pix</label><input type="text" value={config.pixKey} onChange={(e) => saveCfg({ ...config, pixKey: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono" /></div><div><label className="text-slate-400 block mb-1">Mensalidade Adulto</label><input type="number" value={config.adultFee} onChange={(e) => saveCfg({ ...config, adultFee: +e.target.value || 0 })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div><div><label className="text-slate-400 block mb-1">Tolerância (dias)</label><input type="number" min={0} value={config.dueToleranceDays ?? 0} onChange={(e) => saveCfg({ ...config, dueToleranceDays: Math.max(0, +e.target.value || 0) })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /></div></div>}
      </div>
      {viewPr && <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"><div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-md w-full space-y-3 text-xs"><div className="flex justify-between items-center gap-2"><div className="flex items-center gap-2.5 min-w-0"><AvatarThumb photo={viewPr.photo} name={viewPr.name} size="w-11 h-11" ring="border-purple-400/50" textClass="text-purple-300 text-sm" /><h3 className="font-bold text-base truncate">{viewPr.name}</h3></div><button onClick={() => setViewPrId(null)}><X className="w-4 h-4" /></button></div><div className="text-slate-400 space-y-0.5"><div>Celular: <strong className="text-white">{viewPr.phone || 'Não informado'}</strong></div><div>Idade: <strong className="text-white">{calcAge(viewPr.birthDate) ?? viewPr.age ?? 'Não informada'}</strong></div><div>Graduação: <strong className="text-amber-300">{viewPr.beltId || 'preta'} • {viewPr.degrees || 0}º grau</strong></div><div>Última graduação: <strong className="text-emerald-300">{viewPr.lastGraduationDate || 'Não informada'}</strong></div></div>{(viewPr.taughtHistory || []).map(h => <div key={h.id} className="bg-slate-950 rounded-xl px-3 py-2 flex justify-between"><span>{h.label}</span><span className="text-emerald-400 font-mono">{h.date}</span></div>)}</div></div>}
      {editPr && (() => {
        const prevPr = refs.pr.current.find(p => p.id === editPr.id);
        const computedAge = calcAge(editPr.birthDate);
        return (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto">
            <form onSubmit={async (e) => {
              e.preventDefault();
              if (!validPass(editPr.password)) { errNotify('A senha da equipe deve ter pelo menos 4 caracteres.'); return; }
              const gradChanged = Boolean(prevPr && (prevPr.beltId !== editPr.beltId || (+prevPr.degrees || 0) !== (+editPr.degrees || 0)));
              const nextGradDate = editPr.lastGraduationDate || (gradChanged ? todayIso() : (prevPr?.lastGraduationDate || ''));
              const nextAge = computedAge ?? (editPr.age === '' || editPr.age === undefined ? null : Math.max(0, +editPr.age || 0));
              await savePr({ ...editPr, name: editPr.name.trim(), phone: (editPr.phone || '').trim(), age: nextAge, lastGraduationDate: nextGradDate, login: (editPr.login || '').trim().toUpperCase(), password: (editPr.password || '').trim(), degrees: +editPr.degrees || 0, ratePerClass: Math.max(0, +editPr.ratePerClass || 0), adminPermissions: normPerms(editPr) }, { type: gradChanged ? 'GRADUACAO_EQUIPE' : 'EDICAO_EQUIPE', description: `atualizou ${editPr.name} (${roleLabel(editPr.role)})` });
              setEditPr(null); setDelPrConf(false); toastNotify(`Cadastro de ${editPr.name} salvo!`);
            }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-md w-full space-y-3 my-auto max-h-[90vh] overflow-y-auto text-xs">
              <div className="flex justify-between items-center"><h3 className="font-bold text-base text-amber-400">Editar Professor / Equipe</h3><button type="button" onClick={() => { setEditPr(null); setDelPrConf(false); }}><X className="w-4 h-4" /></button></div>
              <div className="flex items-center gap-3 bg-slate-950 border border-slate-800 rounded-2xl p-3">
                <AvatarThumb photo={editPr.photo} name={editPr.name} size="w-12 h-12" />
                <label className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold cursor-pointer flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" /> Foto de Perfil
                  <input type="file" accept="image/*" className="hidden" onChange={async (e) => { if (e.target.files?.[0]) setEditPr({ ...editPr, photo: await compressImg(e.target.files[0], 300, 0.75) }); }} />
                </label>
              </div>
              <div><input type="text" required value={editPr.name || ''} onChange={(e) => setEditPr({ ...editPr, name: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Nome</span></div>
              <div className="grid grid-cols-2 gap-2">
                <div><input type="date" value={editPr.birthDate || ''} onChange={(e) => { const b = e.target.value, a = calcAge(b); setEditPr({ ...editPr, birthDate: b, ...(a !== null ? { age: a } : {}) }); }} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Data de nascimento</span></div>
                <div><input type="number" min={0} max={120} value={computedAge ?? (editPr.age ?? '')} onChange={(e) => setEditPr({ ...editPr, age: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Idade</span></div>
              </div>
              <div><input type="text" value={editPr.phone || ''} onChange={(e) => setEditPr({ ...editPr, phone: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Celular / WhatsApp</span></div>
              <div className="grid grid-cols-2 gap-2">
                <div><input type="text" required value={editPr.login || ''} onChange={(e) => setEditPr({ ...editPr, login: e.target.value.toUpperCase() })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Login</span></div>
                <div><input type="text" required value={editPr.password || ''} onChange={(e) => setEditPr({ ...editPr, password: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Senha</span></div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div><select value={editPr.beltId || 'preta'} onChange={(e) => setEditPr({ ...editPr, beltId: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm">{ADULT_BELTS.map(b => <option key={b.id} value={b.id}>Faixa {b.name}</option>)}</select><span className="text-[10px] text-slate-400 block mt-1 pl-1">Graduação (Faixa)</span></div>
                <div><input type="number" min={0} max={8} value={editPr.degrees ?? 0} onChange={(e) => setEditPr({ ...editPr, degrees: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Graus</span></div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div><input type="date" value={editPr.lastGraduationDate || ''} onChange={(e) => setEditPr({ ...editPr, lastGraduationDate: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Data da última graduação</span></div>
                <div><input type="number" min={0} value={editPr.ratePerClass ?? config.teacherClassRate ?? 36} onChange={(e) => setEditPr({ ...editPr, ratePerClass: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Valor aula (R$)</span></div>
              </div>
              <div><input type="text" value={editPr.classes || ''} onChange={(e) => setEditPr({ ...editPr, classes: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Turmas / Observações</span></div>
              {editPr.role === 'admin' && ADMIN_PERMISSION_OPTIONS.map(o => <div key={o.key} className="flex justify-between bg-slate-950 px-3 py-1.5 rounded-xl text-[11px]"><span>{o.label}</span><button type="button" onClick={() => setEditPr({ ...editPr, adminPermissions: { ...normPerms(editPr), [o.key]: !normPerms(editPr)[o.key] } })} className={`px-2 py-0.5 rounded font-bold ${normPerms(editPr)[o.key] ? 'bg-emerald-500 text-slate-950' : 'bg-red-500 text-white'}`}>{normPerms(editPr)[o.key] ? 'Sim' : 'Não'}</button></div>)}
              <button type="button" disabled={!(editPr.faceDescriptors?.length || editPr.facePhotos?.length)} onClick={async () => { const u = { ...editPr, facePhotos: [], faceDescriptors: [] }; setEditPr(u); await savePr(u, { type: 'RESET_BIOMETRIA_PROF', description: `resetou reconhecimento facial de ${editPr.name}` }); toastNotify('Reconhecimento facial resetado.'); }} className="w-full py-2.5 rounded-xl bg-slate-800 border border-amber-500/40 text-amber-300 font-bold">Resetar Reconhecimento Facial ({(editPr.faceDescriptors || []).length}/4)</button>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Salvar</button>
              {!delPrConf ? <button type="button" onClick={() => setDelPrConf(true)} className="w-full py-2 rounded-xl bg-red-950/60 text-red-300 font-bold text-xs">Excluir</button> : <div className="flex gap-2"><button type="button" onClick={() => setDelPrConf(false)} className="flex-1 py-2 rounded-lg bg-slate-800 font-bold">Cancelar</button><button type="button" onClick={async () => { await delPr(editPr.id); setEditPr(null); setDelPrConf(false); }} className="flex-1 py-2 rounded-lg bg-red-600 text-white font-bold">Sim, Excluir</button></div>}
            </form>
          </div>
        );
      })()}
      {feeSt && <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"><form onSubmit={async (e) => { e.preventDefault(); await saveSt({ ...feeSt, fee: Math.max(0, +feeVal || 0) }); setFeeSt(null); }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3"><div><input type="number" value={feeVal} onChange={(e) => setFeeVal(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Mensalidade (R$)</span></div><button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Salvar</button></form></div>}
      {credSt && <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"><form onSubmit={async (e) => { e.preventDefault(); await saveSt({ ...credSt, lastPaidDate: credDate, lastPaidAmount: +credAmt || 0, creditBalance: Math.max(0, +credBal || 0) }); setCredSt(null); }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3 text-xs"><div><input type="date" value={credDate} onChange={(e) => setCredDate(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Data do último pagamento</span></div><div><input type="number" value={credBal} onChange={(e) => setCredBal(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Saldo de crédito (R$)</span></div><button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold">Salvar</button></form></div>}
      {editSc && <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"><form onSubmit={async (e) => { e.preventDefault(); await saveSched(schedules.map(s => s.id === editSc.id ? editSc : s)); setEditSc(null); }} className="bg-slate-900 border border-slate-700 rounded-3xl p-5 max-w-sm w-full space-y-3"><div><input type="time" value={editSc.time} onChange={(e) => setEditSc({ ...editSc, time: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Horário</span></div><div><input type="text" value={editSc.title} onChange={(e) => setEditSc({ ...editSc, title: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm" /><span className="text-[10px] text-slate-400 block mt-1 pl-1">Turma</span></div><button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">Salvar</button></form></div>}
      {sharedModals}{instModal}
    </div>
  );
}
