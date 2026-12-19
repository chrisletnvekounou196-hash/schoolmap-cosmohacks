import { COLOR_PRESETS } from './constantes.js';
import { escapeHtml } from './utilitaires.js';
import { getVariableLabel } from './formule.js';

export function afficherPrevisions(etat, analyse) {
    document.getElementById('fc-target-display').textContent = `${Number(etat.targetAverage).toFixed(2)}/20`;

    // La phrase cite TOUTES les matieres soumises au plafond 18/20
    // (Francais, Histoire-Geographie, Philosophie, EPS), pas seulement
    // celle(s) qui depasse(nt) deja 18 dans le calcul courant.
    const nomsPlafond = analyse.cappedRuleNames?.length ? analyse.cappedRuleNames : analyse.cappedNames;
    const pillPlafond = document.getElementById('fc-capped-rule-pill');
    if (pillPlafond && nomsPlafond.length > 0) {
        pillPlafond.textContent = `Plafond 18/20 sur devoirs : ${nomsPlafond.join(', ')}`;
    }

    const redBox = document.getElementById('fc-redistribution-box');
    const redCopy = document.getElementById('fc-redistribution-copy');
    if (analyse.cappedNames.length > 0) {
        redBox.classList.remove('hidden');
        redCopy.textContent = `Plafond 18/20 applique sur les devoirs en ${nomsPlafond.join(', ')}. Le surplus est reporte sur les autres matieres.`;
    } else {
        redBox.classList.add('hidden');
    }

    const grid = document.getElementById('forecasts-grid');
    grid.innerHTML = analyse.forecasts.map(item => {
        const col = item.color || COLOR_PRESETS[0];
        const evalLines = Object.entries(item.evalTargets).map(([key, info]) => `
            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-semibold text-slate-700">Note a viser au <strong>${getVariableLabel(key)} de ${escapeHtml(item.name)}</strong> :</span>
                    <span class="px-2.5 py-1 rounded-lg font-extrabold text-xs shrink-0" style="background-color: ${info.done ? 'rgba(255,255,255,0.12)' : col.badgeBg}; color: ${info.done ? '#e2e8f0' : col.badgeText}">
                        ${info.done ? `Saisi (${info.target.toFixed(2)}/20)` : `${info.target.toFixed(2)} / 20`}
                    </span>
                </div>
                ${info.capped ? '<span class="inline-block text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">Plafonne a 18/20 max sur devoir</span>' : ''}
            </div>
        `).join('');

        return `
            <div class="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden flex flex-col justify-between">
                <div>
                    <div class="px-5 py-3.5 text-white flex items-center justify-between" style="background-color: ${col.hex}">
                        <h3 class="font-extrabold text-base">${escapeHtml(item.name)}</h3>
                        <span class="px-2.5 py-0.5 rounded-lg bg-black/20 text-white text-xs font-extrabold">Coeff. ${item.weight}</span>
                    </div>

                    <div class="p-5 space-y-4">
                        <div class="flex flex-wrap gap-1.5">
                            ${item.isStrong ? '<span class="px-2 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">Matiere forte</span>' : ''}
                            ${item.cappedDevoir ? '<span class="px-2 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 rounded-md">Devoirs max 18/20</span>' : ''}
                            ${item.shiftedPoints > 0 ? `<span class="px-2 py-0.5 text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-md">+${item.shiftedPoints.toFixed(2)} pt reporte</span>` : ''}
                        </div>

                        <div class="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                            <div>
                                <span class="block text-[11px] font-semibold text-slate-500">Moyenne actuelle</span>
                                <span class="text-xl font-extrabold text-navy-900">${item.average !== null ? item.average.toFixed(2) : '--'}<span class="text-xs font-normal text-slate-400">/20</span></span>
                            </div>
                            <div class="text-right border-l border-slate-200 pl-3">
                                <span class="subject-ink block text-[11px] font-bold" style="color: ${col.hex}">Moyenne visee</span>
                                <span class="subject-ink text-xl font-extrabold" style="color: ${col.hex}">${item.targetSubAvg.toFixed(2)}<span class="text-xs font-normal opacity-75">/20</span></span>
                            </div>
                        </div>

                        <div class="space-y-2">
                            <p class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Objectifs par epreuve</p>
                            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
                                <span class="text-xs font-semibold text-slate-700">Moy. Interrogations en <strong>${escapeHtml(item.name)}</strong> :</span>
                                <span class="px-2.5 py-1 rounded-lg font-extrabold text-xs shrink-0" style="background-color: ${col.badgeBg}; color: ${col.badgeText}">
                                    ${item.targetInterro.toFixed(2)} / 20
                                </span>
                            </div>
                            ${evalLines}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}
