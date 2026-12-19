import { COLOR_PRESETS } from './constantes.js';
import { escapeHtml, noteDansPeriodeActive, refreshIcons } from './utilitaires.js';
import { formulaDraft, getVariableLabel, renderFormulaBuilderIn } from './formule.js';

let etapeSetup = 1;
let etatSetup = null;
let cibleSetup = 14.5;

export function definirContexteSetup(etat) {
    etatSetup = etat;
    cibleSetup = Number(etat.targetAverage);
}

export function getCibleSetup() {
    return cibleSetup;
}

export function clesBrouillon() {
    const numeros = new Set([1, 2]);
    const extras = new Set();
    formulaDraft.tokens.forEach(tok => {
        if (tok.type !== 'var') return;
        const match = /^devoir(\d+)$/.exec(tok.value);
        if (match) numeros.add(parseInt(match[1], 10));
        else if (tok.value !== 'interro') extras.add(tok.value);
    });
    return [
        ...Array.from(numeros).sort((a, b) => a - b).map(n => `devoir${n}`),
        ...extras
    ];
}

export function openSetupWizard() {
    etapeSetup = 1;
    formulaDraft.tokens = JSON.parse(JSON.stringify(etatSetup.formulaTokens));
    formulaDraft.selectedIndex = null;
    const overlay = document.getElementById('setup-overlay');
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    syncSetupWizard();
}

export function closeSetupWizard() {
    const overlay = document.getElementById('setup-overlay');
    overlay.classList.add('hidden');
    overlay.classList.remove('flex');
}

export function syncSetupWizard() {
    [1, 2, 3].forEach(step => {
        const panel = document.getElementById(`setup-step-${step}`);
        const ind = document.getElementById(`setup-ind-${step}`);
        if (step === etapeSetup) {
            panel.classList.remove('hidden');
            ind.className = 'flex items-center gap-2 bg-white/15 px-3 py-2 rounded-xl border border-white/30';
            ind.querySelector('span:first-child').className = 'w-6 h-6 rounded-full bg-emerald-400 text-navy-900 font-bold text-xs flex items-center justify-center shrink-0';
        } else {
            panel.classList.add('hidden');
            ind.className = 'flex items-center gap-2 bg-white/5 px-3 py-2 rounded-xl border border-white/10 opacity-70';
            ind.querySelector('span:first-child').className = 'w-6 h-6 rounded-full bg-white/20 text-white font-bold text-xs flex items-center justify-center shrink-0';
        }
    });

    // Cartes d'organisation (trimestre/semestre) : seule celle de l'etat est selectionnee.
    const organisationChoisie = etatSetup?.organisation === 'semestre' ? 'semestre' : 'trimestre';
    [['trimestre', 'setup-org-trimestre'], ['semestre', 'setup-org-semestre']].forEach(([valeur, id]) => {
        const carte = document.getElementById(id);
        if (!carte) return;
        carte.className = valeur === organisationChoisie
            ? 'p-3.5 rounded-xl border-2 border-brand-600 bg-brand-50/60 text-left transition-all'
            : 'p-3.5 rounded-xl border-2 border-slate-200 bg-white hover:border-slate-300 text-left transition-all';
    });

    document.getElementById('setup-btn-prev').classList.toggle('hidden', etapeSetup === 1);
    document.getElementById('setup-btn-next').classList.toggle('hidden', etapeSetup === 3);
    document.getElementById('setup-btn-finish').classList.toggle('hidden', etapeSetup !== 3);

    renderFormulaBuilderIn('setup-builder-mount');
    renderSetupSubjects();

    document.getElementById('setup-target-range').value = cibleSetup;
    document.getElementById('setup-target-input').value = cibleSetup;
    document.getElementById('setup-target-badge').textContent = `${Number(cibleSetup).toFixed(2)} / 20`;
    populateSetupGradeInputs();
    renderSetupGradesList();
    refreshIcons();
}

export function setupNextStep() {
    if (etapeSetup < 3) {
        etapeSetup += 1;
        syncSetupWizard();
    }
}

export function setupPrevStep() {
    if (etapeSetup > 1) {
        etapeSetup -= 1;
        syncSetupWizard();
    }
}

export function renderSetupSubjects() {
    const tbody = document.getElementById('setup-subjects-tbody');
    tbody.innerHTML = etatSetup.subjects.map(sub => {
        const col = sub.color || COLOR_PRESETS[0];
        return `
            <tr class="hover:bg-slate-50/70">
                <td class="py-2.5 px-4">
                    <div class="flex items-center gap-2.5">
                        <span class="w-4 h-4 rounded-full shrink-0 border border-black/10" style="background-color: ${col.hex}"></span>
                        <span class="font-bold text-slate-900">${escapeHtml(sub.name)}</span>
                    </div>
                </td>
                <td class="py-2.5 px-3 text-center">
                    <input type="number" min="0.5" max="50" step="0.5" value="${sub.weight}" data-change="setup-subject-field" data-id="${sub.id}" data-field="weight" class="w-20 text-center rounded-lg border border-slate-300 py-1 text-xs font-extrabold text-slate-900">
                </td>
                <td class="py-2.5 px-3 text-center">
                    <input type="checkbox" ${sub.isStrong ? 'checked' : ''} data-change="setup-subject-field" data-id="${sub.id}" data-field="isStrong" class="w-4 h-4 accent-emerald-600 rounded cursor-pointer">
                </td>
                <td class="py-2.5 px-3 text-right">
                    <button type="button" data-action="setup-remove-subject" data-id="${sub.id}" class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                </td>
            </tr>
        `;
    }).join('');
    refreshIcons();
}

export function setupSyncTarget(val) {
    const num = Math.max(0, Math.min(20, parseFloat(val) || 14.5));
    cibleSetup = num;
    document.getElementById('setup-target-range').value = num;
    document.getElementById('setup-target-input').value = num;
    document.getElementById('setup-target-badge').textContent = `${num.toFixed(2)} / 20`;
}

export function populateSetupGradeInputs() {
    const subSel = document.getElementById('setup-grade-subject');
    subSel.innerHTML = etatSetup.subjects.map(s =>
        `<option value="${s.id}" ${s.id === etatSetup.selectedSubjectId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
    ).join('');

    const typeSel = document.getElementById('setup-grade-type');
    const nonInterro = clesBrouillon();
    typeSel.innerHTML = [
        `<option value="interro">Interrogation</option>`,
        ...nonInterro.map(k => `<option value="${k}">${getVariableLabel(k)}</option>`)
    ].join('');
}

export function renderSetupGradesList() {
    const container = document.getElementById('setup-grades-list');
    const list = etatSetup.grades.filter(g => noteDansPeriodeActive(g, etatSetup));

    if (list.length === 0) {
        container.innerHTML = `<p class="text-xs text-slate-500 italic">Aucune note saisie pour l'instant.</p>`;
        return;
    }

    const counters = {};
    container.innerHTML = list.map(g => {
        const sub = etatSetup.subjects.find(s => s.id === g.subjectId);
        let label = getVariableLabel(g.type);
        if (g.type === 'interro') {
            counters[g.subjectId] = (counters[g.subjectId] || 0) + 1;
            label = `Interrogation ${counters[g.subjectId]}`;
        }
        return `
            <div class="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-indigo-100 text-xs">
                <div class="flex items-center gap-2">
                    <span class="px-2 py-0.5 rounded-lg bg-brand-50 text-brand-700 font-extrabold">${Number(g.value).toFixed(2)}/20</span>
                    <span class="font-bold text-slate-900">${escapeHtml(sub ? sub.name : 'Matiere')}</span>
                    <span class="text-slate-400">•</span>
                    <span class="font-semibold text-indigo-700">${label}</span>
                </div>
                <button type="button" data-action="setup-delete-grade" data-id="${g.id}" class="text-slate-400 hover:text-rose-600 p-1"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>
            </div>
        `;
    }).join('');
    refreshIcons();
}
