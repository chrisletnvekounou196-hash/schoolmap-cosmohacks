import { COLOR_PRESETS } from './constantes.js';
import { escapeHtml } from './utilitaires.js';
import { getVariableLabel } from './formule.js';

export function afficherWhatIf(etat, analyse, simulations, actuels) {
    const container = document.getElementById('whatif-grid');
    const keys = [...analyse.parametres.devoirs, ...analyse.parametres.extras];

    container.innerHTML = etat.subjects.map(sub => {
        const sim = simulations[sub.id] || { interro: 14, devoir1: 14, devoir2: 14 };
        const col = sub.color || COLOR_PRESETS[0];
        const stats = { interroAvg: actuels[sub.id]?.interro ?? null, evalMap: {} };
        const maxDevoir = analyse.forecasts.find(f => f.id === sub.id)?.cappedDevoir ? 18 : 20;

        const slidersHtml = keys.map(k => {
            const isDevoir = /^devoir\d+$/.test(k);
            const cap = isDevoir ? maxDevoir : 20;
            const curVal = Math.min(cap, Number(sim[k] ?? 14));
            const existingVal = actuels[sub.id]?.[k] ?? null;
            return `
                <div>
                    <div class="flex justify-between text-xs font-semibold mb-1">
                        <span class="text-slate-700">${getVariableLabel(k)} ${existingVal !== null ? `(Actuel : ${existingVal.toFixed(2)})` : `(Max ${cap}/20)`}</span>
                        <span id="wi-readout-${sub.id}-${k}" class="font-extrabold text-emerald-600">${curVal.toFixed(2)}/20</span>
                    </div>
                    <input type="range" min="0" max="${cap}" step="0.25" value="${curVal}" data-input="whatif-slider" data-id="${sub.id}" data-key="${k}" class="w-full accent-emerald-600 cursor-pointer">
                </div>
            `;
        }).join('');

        return `
            <div class="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div class="px-5 py-3 text-white flex items-center justify-between" style="background-color: ${col.hex}">
                    <div class="flex items-center gap-2">
                        <h3 class="font-extrabold text-base">${escapeHtml(sub.name)}</h3>
                        <span class="px-2 py-0.5 text-[11px] font-bold bg-black/20 rounded-md">Coeff. ${sub.weight}</span>
                    </div>
                    <div class="text-right">
                        <span class="block text-[9px] font-bold uppercase opacity-85">Simulation</span>
                        <span id="wi-score-${sub.id}" class="text-sm font-extrabold">14.00 / 20</span>
                    </div>
                </div>
                <div class="p-4 space-y-3 bg-white">
                    <div>
                        <div class="flex justify-between text-xs font-semibold mb-1">
                            <span class="text-slate-700">Moy. Interrogations ${stats.interroAvg !== null ? `(Actuel : ${stats.interroAvg.toFixed(2)})` : ''}</span>
                            <span id="wi-readout-${sub.id}-interro" class="font-extrabold text-brand-600">${Number(sim.interro).toFixed(2)}/20</span>
                        </div>
                        <input type="range" min="0" max="20" step="0.25" value="${sim.interro}" data-input="whatif-slider" data-id="${sub.id}" data-key="interro" class="w-full accent-brand-600 cursor-pointer">
                    </div>
                    ${slidersHtml}
                </div>
            </div>
        `;
    }).join('');

}

export function appliquerScoresWhatIf(etat, analyse, simulations, resultats) {
    if (!resultats || !resultats.scores) return;
    const cles = [...analyse.parametres.devoirs, ...analyse.parametres.extras];

    etat.subjects.forEach(sub => {
        const sim = simulations[sub.id] || {};
        const scoreEl = document.getElementById(`wi-score-${sub.id}`);
        if (scoreEl && Number.isFinite(resultats.scores[sub.id])) {
            scoreEl.textContent = `${resultats.scores[sub.id].toFixed(2)} / 20`;
        }
        const interroEl = document.getElementById(`wi-readout-${sub.id}-interro`);
        if (interroEl && sim.interro !== undefined) {
            interroEl.textContent = `${Number(sim.interro).toFixed(2)}/20`;
        }
        cles.forEach(k => {
            const el = document.getElementById(`wi-readout-${sub.id}-${k}`);
            if (el && sim[k] !== undefined) el.textContent = `${Number(sim[k]).toFixed(2)}/20`;
        });
    });

    const avgEl = document.getElementById('whatif-avg');
    const badgeEl = document.getElementById('whatif-badge');
    if (!avgEl || !badgeEl) return;
    avgEl.textContent = Number(resultats.moyenneGenerale).toFixed(2);
    const diff = Number(resultats.ecart);
    if (diff >= 0) {
        avgEl.className = 'text-3xl font-extrabold text-emerald-600';
        badgeEl.className = 'inline-block mt-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800';
        badgeEl.textContent = `Objectif atteint (+${diff.toFixed(2)})`;
    } else {
        avgEl.className = 'text-3xl font-extrabold text-amber-600';
        badgeEl.className = 'inline-block mt-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800';
        badgeEl.textContent = `Ecart de ${diff.toFixed(2)} pt`;
    }
}
