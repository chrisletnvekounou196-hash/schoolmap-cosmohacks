/* Saisie par matière : sélection de la matière, carte détaillée avec
   moyenne isolée, valeur coefficientée et liste des notes. */

import { COLOR_PRESETS } from './constantes.js';
import { escapeHtml } from './utilitaires.js';
import { getVariableLabel } from './formule.js';

export function afficherSaisieMatiere(etat, analyse, matiereSelectionneeId) {
    const subSelect = document.getElementById('grade-subject');
    subSelect.innerHTML = etat.subjects.map(s =>
        `<option value="${s.id}" ${s.id === matiereSelectionneeId ? 'selected' : ''}>${escapeHtml(s.name)} (Coeff. ${s.weight})</option>`
    ).join('');

    const typeSelect = document.getElementById('grade-type');
    const prevSelection = typeSelect.value;
    const nonInterroKeys = [...analyse.parametres.devoirs, ...analyse.parametres.examens, ...analyse.parametres.extras];

    typeSelect.innerHTML = [
        `<option value="interro">Interrogation (nombre libre)</option>`,
        ...nonInterroKeys.map(k => `<option value="${k}">${getVariableLabel(k)} (1 note max)</option>`)
    ].join('');

    if (prevSelection && (prevSelection === 'interro' || nonInterroKeys.includes(prevSelection))) {
        typeSelect.value = prevSelection;
    }

    rafraichirIndiceSaisie(etat, analyse, matiereSelectionneeId);
}

function couleurMatiere(index) {
    return COLOR_PRESETS[index % COLOR_PRESETS.length].hex;
}

export function rafraichirIndiceSaisie(etat, analyse, matiereSelectionneeId) {
    const detail = document.getElementById('grade-detail');
    if (!detail) return;

    const sub = etat.subjects.find(s => s.id === matiereSelectionneeId);
    if (!sub) {
        detail.innerHTML = `<p class="text-slate-500">Sélectionne une matière pour voir ses notes.</p>`;
        return;
    }

    const index = etat.subjects.indexOf(sub);
    const col = { hex: couleurMatiere(index) };
    const stats = analyse.statsParMatiere[sub.id] || {
        average: null, interrogations: [], interroAvg: null, evalMap: {}, notes: [],
    };

    const evalCardsHtml = Object.entries(stats.evalMap || {})
        .map(([cle, infos]) => {
            if (cle === 'interro') return '';
            const valeur = infos.value !== null && infos.value !== undefined
                ? Number(infos.value).toFixed(2) + ' / 20'
                : '-- / 20';
            return `
            <div class="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-3 flex items-center justify-between">
                <span class="text-sm font-bold text-slate-600">${escapeHtml(getVariableLabel(cle))}</span>
                <span class="text-base font-extrabold">${valeur}</span>
            </div>`;
        })
        .join('');

    const interrosHtml = (stats.interrogations || []).map((n, i) => `
        <span class="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-full px-3 py-1 text-sm font-bold">
            Interro ${i + 1} : ${Number(n.value).toFixed(2)}
            <button type="button" data-action="delete-grade" data-id="${n.id}" class="text-red-500 hover:text-red-700 font-extrabold" title="Supprimer">×</button>
        </span>`).join('');

    const autresNotesHtml = (stats.notes || [])
        .filter(n => n.type !== 'interro')
        .map(n => `
        <div class="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
            <span class="text-sm font-bold">${escapeHtml(getVariableLabel(n.type))}</span>
            <span class="flex items-center gap-2">
                <span class="font-extrabold">${Number(n.value).toFixed(2)} / 20</span>
                <button type="button" data-action="delete-grade" data-id="${n.id}" class="text-red-500 hover:text-red-700 font-extrabold" title="Supprimer">×</button>
            </span>
        </div>`).join('');

    const card = document.createElement('div');
    card.className = 'rounded-3xl overflow-hidden border border-slate-200 shadow-sm';
    card.innerHTML = `
        <div class="px-5 py-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3" style="background-color: ${col.hex}">
            <div>
                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-black/20 text-white">
                    Matiere isolee
                </span>
                <h3 class="text-xl font-extrabold mt-1">${escapeHtml(sub.name)} <span class="text-xs font-semibold opacity-90">(Coefficient ${sub.weight})</span></h3>
            </div>
            <div class="bg-black/20 px-4 py-2.5 rounded-2xl flex items-center gap-3 shrink-0">
                <div class="text-right">
                    <span class="block text-[10px] font-bold uppercase tracking-wider opacity-85">Moyenne</span>
                    <span class="text-2xl font-extrabold">${stats.average !== null && stats.average !== undefined ? Number(stats.average).toFixed(2) + ' / 20' : '-- / 20'}</span>
                </div>
                <div class="w-px self-stretch bg-white/25"></div>
                <div class="text-right">
                    <span class="block text-[10px] font-bold uppercase tracking-wider opacity-85">Coefficientee</span>
                    <span class="text-2xl font-extrabold">${stats.average !== null && stats.average !== undefined ? (Number(stats.average) * Number(sub.weight)).toFixed(2) + ' pts' : '-- pts'}</span>
                </div>
            </div>
        </div>

        <div class="p-5 sm:p-6 space-y-5 bg-white">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                ${evalCardsHtml}
            </div>

            <div>
                <h4 class="text-sm font-extrabold text-slate-700 mb-2">
                    Interrogations (${stats.interrogations.length}) ${stats.interroAvg !== null ? `• Moyenne : ${Number(stats.interroAvg).toFixed(2)}/20` : ''}
                </h4>
                <div class="flex flex-wrap gap-2">
                    ${interrosHtml || '<span class="text-sm text-slate-400">Aucune interrogation.</span>'}
                </div>
            </div>

            <div>
                <h4 class="text-sm font-extrabold text-slate-700 mb-2">Autres évaluations</h4>
                <div class="space-y-2">
                    ${autresNotesHtml || '<p class="text-sm text-slate-400">Aucune autre évaluation.</p>'}
                </div>
            </div>

            ${stats.error ? `<p class="text-xs font-bold text-amber-600 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">Formule incomplète : ${escapeHtml(stats.error)}</p>` : ''}
        </div>
    `;
    detail.innerHTML = '';
    detail.appendChild(card);
}
