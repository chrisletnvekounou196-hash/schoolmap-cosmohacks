import { COLOR_PRESETS } from './constantes.js';
import { escapeHtml } from './utilitaires.js';
import { renderFormulaBuilderIn } from './formule.js';

export function afficherReglages(etat, analyse) {
    document.getElementById('settings-target-range').value = etat.targetAverage;
    document.getElementById('settings-target-input').value = etat.targetAverage;
    document.getElementById('settings-target-badge').textContent = `${Number(etat.targetAverage).toFixed(2)} / 20`;

    renderFormulaBuilderIn('settings-builder-mount');

    const sumWeights = analyse.totalWeight;
    document.getElementById('settings-total-weight').textContent = sumWeights;

    const tbody = document.getElementById('settings-subjects-tbody');
    tbody.innerHTML = etat.subjects.map(sub => {
        const col = sub.color || COLOR_PRESETS[0];
        return `
            <tr class="hover:bg-slate-50/70">
                <td class="py-2.5 px-2">
                    <div class="flex items-center gap-2">
                        <button type="button" data-action="subject-regenerate-color" data-id="${sub.id}" class="w-4 h-4 rounded-full shrink-0 border border-black/15 hover:scale-110 transition-transform" style="background-color: ${col.hex}" title="Changer la couleur"></button>
                        <input type="text" value="${escapeHtml(sub.name)}" data-change="subject-field" data-id="${sub.id}" data-field="name" class="w-full bg-transparent font-bold text-navy-900 focus:bg-white focus:ring-1 focus:ring-brand-500 rounded-lg px-1.5 py-1 outline-none text-xs sm:text-sm">
                    </div>
                </td>
                <td class="py-2.5 px-2 text-center">
                    <input type="number" min="0.5" max="50" step="0.5" value="${sub.weight}" data-change="subject-field" data-id="${sub.id}" data-field="weight" class="w-16 text-center rounded-lg border border-slate-300 py-1 text-xs font-extrabold text-navy-900">
                </td>
                <td class="py-2.5 px-2 text-center">
                    <input type="checkbox" ${sub.isStrong ? 'checked' : ''} data-change="subject-field" data-id="${sub.id}" data-field="isStrong" class="w-4 h-4 accent-emerald-600 rounded cursor-pointer">
                </td>
                <td class="py-2.5 px-2 text-right">
                    <button type="button" data-action="subject-delete" data-id="${sub.id}" class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                </td>
            </tr>
        `;
    }).join('');
}
