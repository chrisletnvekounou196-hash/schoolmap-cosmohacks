import { COLOR_PRESETS } from './constantes.js';
import { escapeHtml, refreshIcons } from './utilitaires.js';
import { getVariableLabel } from './formule.js';

export function afficherApercuGlobal(etat, analyse) {
    const nonInterroKeys = [...analyse.parametres.devoirs, ...analyse.parametres.extras];

    const grid = document.getElementById('overview-grid');
    grid.innerHTML = etat.subjects.map(sub => {
        const col = sub.color || COLOR_PRESETS[0];
        const stats = analyse.statsParMatiere[sub.id];

        const interroBadges = stats.interrogations.length > 0
            ? stats.interrogations.map((g, idx) => `
                <div class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold" style="background-color: ${col.badgeBg}; color: ${col.badgeText}">
                    <span>Interrogation ${idx + 1}</span>
                    <span class="font-extrabold">${Number(g.value).toFixed(2)} / 20</span>
                </div>
            `).join('')
            : `<p class="text-xs text-slate-400 italic">Aucune interrogation</p>`;

        const evalBadges = nonInterroKeys.map(k => {
            const val = stats.evalMap[k]?.value ?? null;
            return `
                <div class="px-3 py-2 rounded-xl" style="background-color: ${val !== null ? col.badgeBg : 'rgba(255,255,255,0.06)'}; color: ${val !== null ? col.badgeText : '#cbd5e1'}; border: 1px solid ${val !== null ? col.border : 'rgba(255,255,255,0.12)'}">
                    <span class="block text-[10px] font-bold uppercase opacity-85">${getVariableLabel(k)}</span>
                    <span class="text-sm font-extrabold">${val !== null ? `${val.toFixed(2)} / 20` : '--'}</span>
                </div>
            `;
        }).join('');

        return `
            <div class="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden flex flex-col justify-between">
                <div>
                    <div class="px-5 py-3.5 text-white flex items-center justify-between" style="background-color: ${col.hex}">
                        <div>
                            <h3 class="font-extrabold text-base">${escapeHtml(sub.name)}</h3>
                            <span class="text-[11px] opacity-90 font-semibold">Coefficient ${sub.weight}</span>
                        </div>
                        <div class="text-right bg-black/20 px-3 py-1 rounded-xl">
                            <span class="block text-[9px] uppercase font-bold opacity-85">Moyenne</span>
                            <span class="text-base font-extrabold">${stats.average !== null ? stats.average.toFixed(2) + '/20' : '--'}</span>
                        </div>
                    </div>

                    <div class="p-4 space-y-3 bg-white">
                        <div class="space-y-1.5">
                            <span class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                                Interrogations (${stats.interrogations.length}) ${stats.interroAvg !== null ? `• Moy : ${stats.interroAvg.toFixed(2)}/20` : ''}
                            </span>
                            ${interroBadges}
                        </div>
                        <div class="grid grid-cols-2 gap-2 pt-1">
                            ${evalBadges}
                        </div>
                    </div>
                </div>

                <div class="px-4 py-2.5 border-t border-slate-100 bg-slate-50/60 flex justify-end">
                    <button type="button" data-action="open-subject" data-id="${sub.id}" class="subject-ink text-xs font-extrabold hover:underline flex items-center gap-1" style="color: ${col.hex}">
                        <span>Ouvrir ${escapeHtml(sub.name)}</span>
                        <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
    refreshIcons();
}
