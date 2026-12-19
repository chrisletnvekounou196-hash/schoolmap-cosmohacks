/* Calendrier : vue mensuelle des séances de révision et génération
   automatique d'un planning à partir des réglages choisis. */

import { escapeHtml } from './utilitaires.js';
import { PLANNING_DEFAUT } from './constantes.js';

const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const MOIS = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

let moisCourant = (() => {
    const auj = new Date();
    return { annee: auj.getFullYear(), mois: auj.getMonth() };
})();

function cleDate(date) {
    const a = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const j = String(date.getDate()).padStart(2, '0');
    return `${a}-${m}-${j}`;
}

export function afficherCalendrier(etat) {
    const conteneur = document.getElementById('calendar-view');
    if (!conteneur) return;

    const { annee, mois } = moisCourant;
    const premier = new Date(annee, mois, 1);
    // Lundi = 0 dans notre grille.
    const decalage = (premier.getDay() + 6) % 7;
    const joursDansMois = new Date(annee, mois + 1, 0).getDate();

    const parDate = {};
    for (const rev of etat.planning || []) {
        (parDate[rev.date] = parDate[rev.date] || []).push(rev);
    }
    const nomMatiere = id => etat.subjects.find(s => s.id === id)?.name || 'Matière';

    let cellules = '';
    for (let i = 0; i < decalage; i++) cellules += '<div></div>';
    for (let jour = 1; jour <= joursDansMois; jour++) {
        const date = new Date(annee, mois, jour);
        const cle = cleDate(date);
        const seances = parDate[cle] || [];
        const badges = seances.map(r => `
            <span class="block text-[10px] font-bold bg-brand-600 text-white rounded px-1 py-0.5 truncate" title="${escapeHtml(nomMatiere(r.subjectId))} ${escapeHtml(r.heure || '')}">
                ${escapeHtml(nomMatiere(r.subjectId))} · ${escapeHtml(r.heure || '')}
            </span>`).join('');
        cellules += `
        <div class="min-h-[4.5rem] border border-slate-200 rounded-xl p-1.5 bg-white">
            <span class="text-xs font-extrabold text-slate-500">${jour}</span>
            <div class="space-y-1 mt-1">${badges}</div>
        </div>`;
    }

    const optionsMatiere = etat.subjects.map(s =>
        `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');

    conteneur.innerHTML = `
    <div class="space-y-5">
        <div class="flex items-center justify-between">
            <button type="button" data-action="cal-prev" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold transition-colors">← Mois précédent</button>
            <h2 class="text-lg font-extrabold">${MOIS[mois]} ${annee}</h2>
            <button type="button" data-action="cal-next" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold transition-colors">Mois suivant →</button>
        </div>

        <div class="grid grid-cols-7 gap-1.5 text-center">
            ${JOURS.map(j => `<div class="text-[11px] font-bold uppercase tracking-wide text-slate-500">${j}</div>`).join('')}
            ${cellules}
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <form id="revision-form" class="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                <h3 class="font-extrabold mb-3">Ajouter une séance</h3>
                <label class="block text-xs font-bold text-slate-600 mb-1">Matière</label>
                <select id="rev-subject" class="w-full rounded-xl border border-slate-300 px-3 py-2 mb-3 bg-white">${optionsMatiere}</select>
                <label class="block text-xs font-bold text-slate-600 mb-1">Date</label>
                <input id="rev-date" type="date" required class="w-full rounded-xl border border-slate-300 px-3 py-2 mb-3">
                <div class="grid grid-cols-2 gap-2 mb-3">
                    <div>
                        <label class="block text-xs font-bold text-slate-600 mb-1">Heure</label>
                        <input id="rev-heure" type="time" value="${PLANNING_DEFAUT.heure}" class="w-full rounded-xl border border-slate-300 px-3 py-2">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-600 mb-1">Durée (min)</label>
                        <input id="rev-duree" type="number" min="15" step="15" value="${PLANNING_DEFAUT.dureeMinutes}" class="w-full rounded-xl border border-slate-300 px-3 py-2">
                    </div>
                </div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Sujet (optionnel)</label>
                <input id="rev-sujet" type="text" class="w-full rounded-xl border border-slate-300 px-3 py-2 mb-4" placeholder="Ex : Chapitre 3 — Fonctions">
                <button type="submit" class="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold transition-colors">Ajouter la séance</button>
            </form>

            <form id="generate-form" class="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                <h3 class="font-extrabold mb-3">Générer un planning automatique</h3>
                <label class="block text-xs font-bold text-slate-600 mb-1">Matière</label>
                <select id="gen-subject" class="w-full rounded-xl border border-slate-300 px-3 py-2 mb-3 bg-white">${optionsMatiere}</select>
                <div class="grid grid-cols-2 gap-2 mb-3">
                    <div>
                        <label class="block text-xs font-bold text-slate-600 mb-1">Séances</label>
                        <input id="gen-nb" type="number" min="1" max="30" value="${PLANNING_DEFAUT.seancesParSemaine}" class="w-full rounded-xl border border-slate-300 px-3 py-2">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-600 mb-1">Heure</label>
                        <input id="gen-heure" type="time" value="${PLANNING_DEFAUT.heure}" class="w-full rounded-xl border border-slate-300 px-3 py-2">
                    </div>
                </div>
                <label class="block text-xs font-bold text-slate-600 mb-1">À partir du</label>
                <input id="gen-date" type="date" class="w-full rounded-xl border border-slate-300 px-3 py-2 mb-4">
                <p class="text-xs text-slate-500 mb-4">Séances générées le lundi, mercredi, vendredi et samedi.</p>
                <button type="submit" class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-colors">Générer le planning</button>
            </form>
        </div>

        <div>
            <h3 class="font-extrabold mb-2">Toutes les séances (${(etat.planning || []).length})</h3>
            <div class="space-y-2">
                ${(etat.planning || []).slice().sort((a, b) => a.date.localeCompare(b.date)).map(r => `
                <div class="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                    <span class="text-sm"><strong>${escapeHtml(nomMatiere(r.subjectId))}</strong> · ${escapeHtml(r.date)} · ${escapeHtml(r.heure || '')} (${r.duree || PLANNING_DEFAUT.dureeMinutes} min)${r.sujet ? ' — ' + escapeHtml(r.sujet) : ''}</span>
                    <button type="button" data-action="delete-revision" data-id="${r.id}" class="text-red-500 hover:text-red-700 font-extrabold px-2">×</button>
                </div>`).join('') || '<p class="text-sm text-slate-400">Aucune séance pour le moment.</p>'}
            </div>
        </div>
    </div>`;
}

export function moisPrecedent() {
    moisCourant.mois--;
    if (moisCourant.mois < 0) { moisCourant.mois = 11; moisCourant.annee--; }
}

export function moisSuivant() {
    moisCourant.mois++;
    if (moisCourant.mois > 11) { moisCourant.mois = 0; moisCourant.annee++; }
}
