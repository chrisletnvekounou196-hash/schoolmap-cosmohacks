import { deepClone, refreshIcons } from './utilitaires.js';

const VARIABLE_LABELS = {
    interro: 'Moy. Interrogations',
    exam: 'Examen',
    tp: 'TP / Projet'
};

export function getDefaultFormulaTokens() {
    return [
        { type: 'paren', value: '(' },
        { type: 'paren', value: '(' },
        { type: 'var', value: 'interro' },
        { type: 'op', value: '+' },
        { type: 'var', value: 'devoir1' },
        { type: 'paren', value: ')' },
        { type: 'op', value: '÷' },
        { type: 'num', value: 2 },
        { type: 'op', value: '+' },
        { type: 'var', value: 'devoir2' },
        { type: 'paren', value: ')' },
        { type: 'op', value: '÷' },
        { type: 'num', value: 2 }
    ];
}

export function getWeightedExamTokens() {
    return [
        { type: 'var', value: 'interro' },
        { type: 'op', value: '×' },
        { type: 'num', value: 0.4 },
        { type: 'op', value: '+' },
        { type: 'var', value: 'exam' },
        { type: 'op', value: '×' },
        { type: 'num', value: 0.6 }
    ];
}

export function getCustomStarterTokens() {
    return [
        { type: 'paren', value: '(' },
        { type: 'var', value: 'interro' },
        { type: 'op', value: '+' },
        { type: 'var', value: 'devoir1' },
        { type: 'paren', value: ')' },
        { type: 'op', value: '÷' },
        { type: 'num', value: 2 }
    ];
}

export function getVariableLabel(code) {
    if (VARIABLE_LABELS[code]) return VARIABLE_LABELS[code];
    const match = /^devoir(\d+)$/.exec(code);
    if (match) return `Devoir ${match[1]}`;
    return code;
}

export function getNextDevoirCode(tokens) {
    let maxIndex = 0;
    tokens.forEach(tok => {
        if (tok.type === 'var') {
            const match = /^devoir(\d+)$/.exec(tok.value);
            if (match) {
                const num = parseInt(match[1], 10);
                if (num > maxIndex) maxIndex = num;
            }
        }
    });
    return `devoir${maxIndex + 1}`;
}

export const formulaDraft = {
    tokens: getDefaultFormulaTokens(),
    selectedIndex: null
};
export let brouillonPreset = 'default';
export let brouillonPersonnalise = false;

/* Formule reellement enregistree (etat serveur), distincte du brouillon
   en cours d'edition : sert a afficher en permanence la formule active. */
let formuleEnregistree = { tokens: null, preset: 'default' };

/* Type deduit des blocs eux-memes, pas du preset memorise : une formule
   modifiee a la main depuis le modele par defaut est bien une formule
   personnalisee, meme si son preset enregistre vaut encore "default". */
function typeDeFormule(tokens) {
    const texte = JSON.stringify(tokens || []);
    if (texte === JSON.stringify(getDefaultFormulaTokens())) return 'default';
    if (texte === JSON.stringify(getWeightedExamTokens())) return 'weighted';
    return 'custom';
}

function libelleTypeFormule(type) {
    if (type === 'weighted') return 'Ponderation / Examen final';
    if (type === 'custom') return 'Ma formule';
    return 'Modele par defaut';
}

export function syncDraftFromState(etat) {
    formulaDraft.tokens = deepClone(etat.formulaTokens);
    formulaDraft.selectedIndex = null;
    brouillonPreset = etat.formulaPreset || 'default';
    brouillonPersonnalise = Boolean(etat.isCustomFormula);
    formuleEnregistree = {
        tokens: deepClone(etat.formulaTokens || []),
        preset: brouillonPreset
    };
}

export function brouillonEstModifie() {
    if (!formuleEnregistree.tokens) return false;
    return JSON.stringify(formulaDraft.tokens) !== JSON.stringify(formuleEnregistree.tokens);
}

export function restaurerBrouillonActif() {
    if (!formuleEnregistree.tokens) return;
    formulaDraft.tokens = deepClone(formuleEnregistree.tokens);
    formulaDraft.selectedIndex = null;
    brouillonPreset = formuleEnregistree.preset;
    brouillonPersonnalise = typeDeFormule(formuleEnregistree.tokens) !== 'default';
    renderFormulaBuilders();
}

export function choisirPreset(preset) {
    brouillonPreset = preset;
    formulaDraft.selectedIndex = null;
    if (preset === 'default') {
        formulaDraft.tokens = getDefaultFormulaTokens();
        brouillonPersonnalise = false;
    } else if (preset === 'weighted') {
        formulaDraft.tokens = getWeightedExamTokens();
        brouillonPersonnalise = true;
    } else if (formuleEnregistree.tokens && typeDeFormule(formuleEnregistree.tokens) === 'custom') {
        // Revenir sur "Creer ma formule" doit retrouver la formule
        // personnalisee deja enregistree, pas repartir du modele vierge.
        formulaDraft.tokens = deepClone(formuleEnregistree.tokens);
        brouillonPersonnalise = true;
    } else {
        formulaDraft.tokens = getCustomStarterTokens();
        brouillonPersonnalise = true;
    }
    renderFormulaBuilders();
}

export function handleFormulaBlockValueClick(rawValue) {
    const current = formulaDraft.tokens[formulaDraft.selectedIndex];
    if (!current) return;
    changeBlockValue(current.type === 'num' ? parseFloat(rawValue) : rawValue);
}

export function renderFormulaBuilderIn(targetId) {
    const container = document.getElementById(targetId);
    if (!container) return;

    const nextDevoirKey = getNextDevoirCode(formulaDraft.tokens);
    const nextDevoirLabel = getVariableLabel(nextDevoirKey);
    // Statut explicite : formule active (enregistree) vs brouillon en cours.
    const typeBrouillon = typeDeFormule(formulaDraft.tokens);
    const typeEnregistree = formuleEnregistree.tokens
        ? typeDeFormule(formuleEnregistree.tokens)
        : typeBrouillon;
    const brouillonModifie = formuleEnregistree.tokens
        ? JSON.stringify(formulaDraft.tokens) !== JSON.stringify(formuleEnregistree.tokens)
        : false;
    const texteStatut = `Formule active : ${libelleTypeFormule(typeEnregistree)}${brouillonModifie ? ' • Brouillon non enregistre' : ''}`;

    const blockChips = formulaDraft.tokens.map((tok, index) => {
        const active = formulaDraft.selectedIndex === index;
        let styleClass = 'bg-slate-200 text-slate-800 border-slate-300';
        if (tok.type === 'var') styleClass = 'bg-brand-600 text-white border-brand-700';
        else if (tok.type === 'op') styleClass = 'bg-amber-100 text-amber-900 border-amber-300';
        else if (tok.type === 'num') styleClass = 'bg-emerald-100 text-emerald-900 border-emerald-300';

        const focusClass = active ? 'ring-4 ring-brand-400/50 scale-105' : 'hover:scale-105';
        return `
            <button type="button" data-action="formula-pick" data-index="${index}" class="px-3 py-2 rounded-xl border-2 font-extrabold text-xs sm:text-sm shadow-sm transition-all cursor-pointer ${styleClass} ${focusClass}">
                ${getVariableLabel(tok.value)}
            </button>
        `;
    }).join('');

    let inspectorHtml = `
        <p class="text-xs text-slate-500 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200">
            Clique sur un bloc pour le modifier ou utilise les boutons pour ajouter <strong>Moy. Interrogations</strong>, <strong>${nextDevoirLabel}</strong>, <strong>Examen</strong>, <strong>TP / Projet</strong>, un operateur ou un nombre.
        </p>
    `;

    if (formulaDraft.selectedIndex !== null && formulaDraft.tokens[formulaDraft.selectedIndex]) {
        const current = formulaDraft.tokens[formulaDraft.selectedIndex];
        if (current.type === 'op') {
            inspectorHtml = `
                <div class="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-bold text-amber-900">Operateur :</span>
                    <div class="flex items-center gap-1.5">
                        ${['+', '-', '×', '÷'].map(op => `
                            <button type="button" data-action="formula-change-value" data-value="${op}" class="w-9 h-9 rounded-lg font-extrabold text-sm ${current.value === op ? 'bg-amber-600 text-white' : 'bg-white text-amber-900 border border-amber-300 hover:bg-amber-100'}">${op}</button>
                        `).join('')}
                    </div>
                </div>
            `;
        } else if (current.type === 'num') {
            inspectorHtml = `
                <div class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-bold text-emerald-900">Nombre ou ponderation :</span>
                    <div class="flex flex-wrap items-center gap-1.5">
                        ${[0.3, 0.4, 0.6, 0.7, 2, 3, 4].map(n => `
                            <button type="button" data-action="formula-change-value" data-value="${n}" class="px-2.5 py-1.5 rounded-lg font-extrabold text-xs ${Number(current.value) === n ? 'bg-emerald-600 text-white' : 'bg-white text-emerald-900 border border-emerald-300 hover:bg-emerald-100'}">${n}</button>
                        `).join('')}
                        <input type="number" min="0.05" max="100" step="0.05" value="${current.value}" data-change="formula-change-value" class="w-20 rounded-lg border border-emerald-300 bg-white px-2 py-1 text-xs font-extrabold text-center">
                    </div>
                </div>
            `;
        } else if (current.type === 'var') {
            const choices = ['interro', 'devoir1', 'devoir2', 'devoir3', 'exam', 'tp'];
            inspectorHtml = `
                <div class="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-bold text-indigo-900">Remplacer par :</span>
                    <div class="flex flex-wrap items-center gap-1.5">
                        ${choices.map(code => `
                            <button type="button" data-action="formula-change-value" data-value="${code}" class="px-2.5 py-1.5 rounded-lg font-bold text-xs ${current.value === code ? 'bg-brand-600 text-white' : 'bg-white text-brand-800 border border-indigo-200 hover:bg-indigo-100'}">${getVariableLabel(code)}</button>
                        `).join('')}
                    </div>
                </div>
            `;
        } else if (current.type === 'paren') {
            inspectorHtml = `
                <div class="p-3.5 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-between gap-2">
                    <span class="text-xs font-bold text-slate-800">Parenthese :</span>
                    <div class="flex items-center gap-1.5">
                        <button type="button" data-action="formula-change-value" data-value="(" class="px-3 py-1.5 rounded-lg font-extrabold text-xs ${current.value === '(' ? 'bg-navy-900 text-white' : 'bg-white border border-slate-300'}">(</button>
                        <button type="button" data-action="formula-change-value" data-value=")" class="px-3 py-1.5 rounded-lg font-extrabold text-xs ${current.value === ')' ? 'bg-navy-900 text-white' : 'bg-white border border-slate-300'}">)</button>
                    </div>
                </div>
            `;
        }
    }

    container.innerHTML = `
        <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                <span>${texteStatut}</span>
                ${brouillonModifie ? '<button type="button" data-action="formula-restore-active" class="px-2.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-bold transition-colors">Revenir a la formule active</button>' : ''}
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button type="button" data-action="formula-preset" data-preset="default" class="p-3.5 rounded-xl border-2 text-left transition-all ${typeBrouillon === 'default' ? 'border-brand-600 bg-brand-50/60' : 'border-slate-200 bg-white hover:border-slate-300'}">
                    <span class="block text-xs font-extrabold text-navy-900">Modele Interrogations et Devoirs</span>
                    <span class="block text-[11px] text-slate-500 mt-0.5">Formule par defaut prete a l'emploi</span>
                </button>
                <button type="button" data-action="formula-preset" data-preset="weighted" class="p-3.5 rounded-xl border-2 text-left transition-all ${typeBrouillon === 'weighted' ? 'border-brand-600 bg-brand-50/60' : 'border-slate-200 bg-white hover:border-slate-300'}">
                    <span class="block text-xs font-extrabold text-navy-900">Ponderation / Examen final</span>
                    <span class="block text-[11px] text-slate-500 mt-0.5">Base avec coefficients ou pourcentages</span>
                </button>
                <button type="button" data-action="formula-preset" data-preset="custom" class="p-3.5 rounded-xl border-2 text-left transition-all ${typeBrouillon === 'custom' ? 'border-brand-600 bg-brand-50/60' : 'border-slate-200 bg-white hover:border-slate-300'}">
                    <span class="block text-xs font-extrabold text-navy-900">Creer ma formule</span>
                    <span class="block text-[11px] text-slate-500 mt-0.5">Compose ta propre regle bloc par bloc</span>
                </button>
            </div>

            <div class="p-4 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-300 flex flex-wrap items-center gap-2">
                <span class="text-xs font-extrabold text-slate-500 mr-1">Moyenne =</span>
                ${blockChips}
            </div>

            ${inspectorHtml}

            <div class="flex flex-wrap items-center gap-2">
                <button type="button" data-action="formula-insert" data-block-type="var" data-block-value="interro" class="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold">+ Moy. Interrogations</button>
                <button type="button" data-action="formula-insert" data-block-type="var" data-block-value="${nextDevoirKey}" class="px-2.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm">+ ${nextDevoirLabel}</button>
                <button type="button" data-action="formula-insert" data-block-type="var" data-block-value="exam" class="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold">+ Examen</button>
                <button type="button" data-action="formula-insert" data-block-type="var" data-block-value="tp" class="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold">+ TP / Projet</button>
                <button type="button" data-action="formula-insert" data-block-type="op" data-block-value="+" class="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold">+ Operateur</button>
                <button type="button" data-action="formula-insert" data-block-type="num" data-block-value="2" class="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold">+ Nombre</button>
                <button type="button" data-action="formula-insert" data-block-type="paren" data-block-value="(" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold">+ (</button>
                <button type="button" data-action="formula-insert" data-block-type="paren" data-block-value=")" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold">+ )</button>
                <button type="button" data-action="formula-pop" class="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold ml-auto">Retirer dernier</button>
            </div>

            <div class="p-3.5 rounded-xl bg-navy-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                    <span class="block text-[10px] uppercase tracking-wider text-slate-400 font-bold">Apercu en direct</span>
                    <span>Notes test : Interros = <strong>12</strong>, Devoir 1 = <strong>14</strong>, Devoir 2 = <strong>15</strong>, Examen = <strong>15</strong></span>
                </div>
                <div class="text-right">
                    <span class="formula-preview-value text-base font-extrabold text-slate-300">...</span>
                </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button type="button" data-action="formula-reset" class="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors">
                    Reinitialiser par defaut
                </button>
                <button type="button" data-action="formula-save" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors flex items-center gap-1.5">
                    <i data-lucide="check" class="w-4 h-4"></i>
                    <span>Valider la formule</span>
                </button>
            </div>
        </div>
    `;
    refreshIcons();
}

export function renderFormulaBuilders() {
    renderFormulaBuilderIn('setup-builder-mount');
    renderFormulaBuilderIn('settings-builder-mount');
}

export function pickFormulaBlock(idx) {
    formulaDraft.selectedIndex = formulaDraft.selectedIndex === idx ? null : idx;
    renderFormulaBuilders();
}

export function changeBlockValue(val) {
    if (formulaDraft.selectedIndex === null || !formulaDraft.tokens[formulaDraft.selectedIndex]) return;
    if (typeof val === 'number' && (Number.isNaN(val) || val <= 0)) return;
    formulaDraft.tokens[formulaDraft.selectedIndex].value = val;
    renderFormulaBuilders();
}

export function insertFormulaBlock(type, value) {
    formulaDraft.tokens.push({ type, value });
    formulaDraft.selectedIndex = formulaDraft.tokens.length - 1;
    renderFormulaBuilders();
}

export function popFormulaBlock() {
    if (formulaDraft.tokens.length <= 1) return;
    formulaDraft.tokens.pop();
    if (formulaDraft.selectedIndex !== null && formulaDraft.selectedIndex >= formulaDraft.tokens.length) {
        formulaDraft.selectedIndex = null;
    }
    renderFormulaBuilders();
}
