import { COLOR_PRESETS } from './constantes.js';
import { escapeHtml } from './utilitaires.js';
import { getVariableLabel } from './formule.js';

export function afficherTableauDeBord(etat, analyse) {
    const rescueBox = document.getElementById('rescue-banner');
    if (analyse.rescueActive && !etat.rescueDismissed) {
        rescueBox.classList.remove('hidden');
        document.getElementById('rescue-ceiling-label').textContent = `Maximum atteignable : ${analyse.ceilingGeneralAvg.toFixed(2)} / 20`;
        document.getElementById('rescue-apply-text').textContent = `Passer a ${analyse.suggestedRescueTarget.toFixed(2)} / 20`;
        document.getElementById('rescue-copy').innerHTML = `Avec ta moyenne actuelle de <strong>${analyse.currentAvg.toFixed(2)}/20</strong>, meme en obtenant 20/20 sur les epreuves restantes (18/20 maximum sur les devoirs de Francais, Histoire-Geographie, Philosophie et EPS), tu ne peux pas depasser <strong>${analyse.ceilingGeneralAvg.toFixed(2)}/20</strong>.`;
    } else {
        rescueBox.classList.add('hidden');
    }

    const currEl = document.getElementById('kpi-current');
    const currSub = document.getElementById('kpi-current-sub');
    if (analyse.currentAvg !== null) {
        currEl.textContent = analyse.currentAvg.toFixed(2);
        currSub.textContent = `${etat.grades.length} note(s) enregistree(s)`;
    } else {
        currEl.textContent = '--';
        currSub.textContent = 'Aucune note saisie pour le moment';
    }

    document.getElementById('kpi-target').textContent = Number(etat.targetAverage).toFixed(2);

    const gapEl = document.getElementById('kpi-gap');
    const gapSub = document.getElementById('kpi-gap-sub');
    if (analyse.gap !== null) {
        const sign = analyse.gap >= 0 ? '+' : '';
        gapEl.textContent = `${sign}${analyse.gap.toFixed(2)}`;
        gapEl.className = `text-3xl font-extrabold ${analyse.gap >= 0 ? 'text-emerald-600' : 'text-rose-600'}`;
        gapSub.textContent = analyse.gap >= 0
            ? `${analyse.gap.toFixed(2)} point(s) au-dessus de la cible`
            : `${Math.abs(analyse.gap).toFixed(2)} point(s) sous la cible`;
    } else {
        gapEl.textContent = '--';
        gapEl.className = 'text-3xl font-extrabold text-slate-400';
        gapSub.textContent = 'Par rapport a la cible';
    }

    document.getElementById('kpi-next').textContent = analyse.nextNeededAvg.toFixed(2);

    const banner = document.getElementById('status-banner');
    const badge = document.getElementById('status-badge');
    const msg = document.getElementById('status-message');
    const icon = document.getElementById('status-icon');

    if (analyse.standing === 'ahead') {
        banner.className = 'rounded-2xl p-5 sm:p-6 border bg-emerald-50/70 border-emerald-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4';
        badge.className = 'px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800';
        badge.textContent = 'En avance';
        icon.className = 'p-3 rounded-2xl bg-emerald-100 text-emerald-700 shrink-0 mt-0.5';
        msg.innerHTML = `Ta moyenne actuelle (<strong>${analyse.currentAvg.toFixed(2)}/20</strong>) depasse ton objectif de <strong>+${analyse.gap.toFixed(2)} point(s)</strong>.`;
    } else if (analyse.standing === 'close') {
        banner.className = 'rounded-2xl p-5 sm:p-6 border bg-brand-50/60 border-brand-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4';
        badge.className = 'px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-brand-100 text-brand-800';
        badge.textContent = 'Tout pres';
        icon.className = 'p-3 rounded-2xl bg-brand-100 text-brand-700 shrink-0 mt-0.5';
        msg.innerHTML = `Tu es a <strong>${analyse.currentAvg.toFixed(2)}/20</strong>. Les prochaines notes cles te permettront d'atteindre <strong>${Number(etat.targetAverage).toFixed(2)}/20</strong>.`;
    } else if (analyse.standing === 'behind') {
        banner.className = 'rounded-2xl p-5 sm:p-6 border bg-amber-50/80 border-amber-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4';
        badge.className = 'px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-100 text-amber-800';
        badge.textContent = 'A rattraper';
        icon.className = 'p-3 rounded-2xl bg-amber-100 text-amber-700 shrink-0 mt-0.5';
        msg.innerHTML = `Il te manque <strong>${Math.abs(analyse.gap).toFixed(2)} point(s)</strong> pour atteindre <strong>${Number(etat.targetAverage).toFixed(2)}/20</strong>. Commence par les matieres affichees ci-dessous.`;
    } else {
        banner.className = 'rounded-2xl p-5 sm:p-6 border bg-white border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4';
        badge.className = 'px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-slate-100 text-slate-700';
        badge.textContent = 'Pret';
        icon.className = 'p-3 rounded-2xl bg-brand-50 text-brand-600 shrink-0 mt-0.5';
        msg.innerHTML = `Objectif fixe a <strong>${Number(etat.targetAverage).toFixed(2)}/20</strong>. Ajoute tes notes ou explore les previsions et le simulateur What-If.`;
    }

    const topGrid = document.getElementById('top-targets-grid');
    const topFour = [...analyse.forecasts].sort((a, b) => b.priorityScore - a.priorityScore).slice(0, 4);

    topGrid.innerHTML = topFour.map((item, idx) => {
        const col = item.color || COLOR_PRESETS[0];
        const nextPending = Object.entries(item.evalTargets).find(([_, info]) => !info.done);
        const advice = nextPending
            ? `viser <strong>${nextPending[1].target.toFixed(1)}/20 au ${getVariableLabel(nextPending[0])} de ${escapeHtml(item.name)}</strong>`
            : `viser <strong>${item.targetInterro.toFixed(1)}/20 de moyenne en interrogations en ${escapeHtml(item.name)}</strong>`;

        return `
            <div class="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm flex items-start gap-3.5">
                <div class="w-8 h-8 rounded-xl text-white font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5" style="background-color: ${col.hex}">
                    ${idx + 1}
                </div>
                <div class="space-y-1">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="font-extrabold text-sm text-navy-900">${escapeHtml(item.name)}</span>
                        <span class="px-2 py-0.5 text-[10px] font-bold rounded-md" style="background-color: ${col.badgeBg}; color: ${col.badgeText}">Coeff. ${item.weight}</span>
                    </div>
                    <p class="text-xs text-slate-700 leading-relaxed">
                        Pour viser <strong>${item.targetSubAvg.toFixed(2)}/20</strong> en ${escapeHtml(item.name)}, il faut ${advice}.
                    </p>
                </div>
            </div>
        `;
    }).join('');
}
