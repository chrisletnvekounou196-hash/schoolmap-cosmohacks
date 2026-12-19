import { COLOR_PRESETS } from './constantes.js';
import { escapeHtml, noteDansPeriodeActive } from './utilitaires.js';
import { getVariableLabel } from './formule.js';

export function afficherSaisieMatiere(etat, analyse, matiereSelectionneeId) {
    const subSelect = document.getElementById('grade-subject');
    subSelect.innerHTML = etat.subjects.map(s =>
        `<option value="${s.id}" ${s.id === matiereSelectionneeId ? 'selected' : ''}>${escapeHtml(s.name)} (Coeff. ${s.weight})</option>`
    ).join('');

    const typeSelect = document.getElementById('grade-type');
    const prevSelection = typeSelect.value;
    const nonInterroKeys = [...analyse.parametres.devoirs, ...analyse.parametres.extras];

    typeSelect.innerHTML = [
        `<option value="interro">Interrogation (nombre libre)</option>`,
        ...nonInterroKeys.map(k => `<option value="${k}">${getVariableLabel(k)} (1 note max)</option>`)
    ].join('');

    if (prevSelection && (prevSelection === 'interro' || nonInterroKeys.includes(prevSelection))) {
        typeSelect.value = prevSelection;
    }

    rafraichirIndiceSaisie(etat);

    const card = document.getElementById('isolated-subject-card');
    const sub = etat.subjects.find(s => s.id === matiereSelectionneeId) || etat.subjects[0];
    if (!sub) return;

    const col = sub.color || COLOR_PRESETS[0];
    const stats = analyse.statsParMatiere[sub.id];

    const evalCardsHtml = nonInterroKeys.map(k => {
        const info = stats.evalMap[k] || { record: null, value: null };
        return `
            <div class="bg-slate-50 p-4 rounded-xl border border-slate-200 flex items-center justify-between">
                <div>
                    <span class="block text-xs font-extrabold text-navy-900">${getVariableLabel(k)}</span>
                    <span class="text-[11px] text-slate-500">1 note max</span>
                    <span class="subject-ink block text-lg font-extrabold mt-1" style="color: ${info.value !== null ? col.hex : '#cbd5e1'}">
                        ${info.value !== null ? `${info.value.toFixed(2)} / 20` : 'Non saisi'}
                    </span>
                </div>
                ${info.recordId ? `<button type="button" data-action="grade-remove" data-id="${info.recordId}" class="p-2 text-slate-400 hover:text-rose-600 rounded-lg" title="Supprimer"><i data-lucide="trash-2" class="w-4 h-4"></i></button>` : ''}
            </div>
        `;
    }).join('');

    const interroRowsHtml = stats.interrogations.length > 0
        ? stats.interrogations.map((g, index) => `
            <div class="flex items-center justify-between bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200">
                <div class="flex items-center gap-2.5">
                    <span class="px-2.5 py-0.5 rounded-lg font-extrabold text-xs" style="background-color: ${col.badgeBg}; color: ${col.badgeText}">Interrogation ${index + 1}</span>
                    <span class="font-extrabold text-sm text-navy-900">${Number(g.value).toFixed(2)} / 20</span>
                </div>
                <button type="button" data-action="grade-remove" data-id="${g.id}" class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg" title="Supprimer">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
            </div>
        `).join('')
        : `<p class="text-xs text-slate-500 italic bg-slate-50 p-3 rounded-xl border border-dashed border-slate-200">Aucune interrogation saisie en ${escapeHtml(sub.name)}.</p>`;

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
                    <span class="text-2xl font-extrabold">${stats.average !== null ? stats.average.toFixed(2) + ' / 20' : '-- / 20'}</span>
                </div>
                <div class="w-px self-stretch bg-white/25"></div>
                <div class="text-right">
                    <span class="block text-[10px] font-bold uppercase tracking-wider opacity-85">Coefficientee</span>
                    <span class="text-2xl font-extrabold">${stats.average !== null ? (stats.average * Number(sub.weight)).toFixed(2) + ' pts' : '-- pts'}</span>
                </div>
            </div>
        </div>

        <div class="p-5 sm:p-6 space-y-5 bg-white">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                ${evalCardsHtml}
            </div>

            <div class="space-y-2.5">
                <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    Interrogations (${stats.interrogations.length}) ${stats.interroAvg !== null ? `• Moyenne : ${stats.interroAvg.toFixed(2)}/20` : ''}
                </h4>
                <div class="space-y-2">
                    ${interroRowsHtml}
                </div>
            </div>
        </div>
    `;
}

export function rafraichirIndiceSaisie(etat) {
    const subjectId = document.getElementById('grade-subject').value;
    const type = document.getElementById('grade-type').value;
    const notice = document.getElementById('grade-replace-notice');
    const submitLabel = document.getElementById('grade-submit-text');

    if (type !== 'interro') {
        const existing = etat.grades.find(
            g => g.subjectId === subjectId && g.type === type && noteDansPeriodeActive(g, etat)
        );
        if (existing) {
            notice.classList.remove('hidden');
            notice.textContent = `Une note existe deja pour ${getVariableLabel(type)} (${Number(existing.value).toFixed(2)}/20). Valider remplacera l'ancienne valeur.`;
            submitLabel.textContent = `Remplacer ${getVariableLabel(type)}`;
            return;
        }
    }
    notice.classList.add('hidden');
    submitLabel.textContent = 'Enregistrer la note';
}
