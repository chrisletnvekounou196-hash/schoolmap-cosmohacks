/* Éditeur de formule : trois méthodes (modèle par défaut, pondération,
   formule personnalisée), puis composition par blocs que l'utilisateur
   peut réordonner, modifier ou supprimer avant validation. */

import { deepClone, escapeHtml } from './utilitaires.js';
import { EVAL_LABELS } from './constantes.js';

/* -- Blocs de base ------------------------------------------------------- */

const tokVar = cle => ({ type: 'var', var: cle });
const tokOp = op => ({ type: 'op', op });
const tokNum = valeur => ({ type: 'num', value: valeur });
const tokLp = () => ({ type: 'lp' });
const tokRp = () => ({ type: 'rp' });

export function getDefaultFormulaTokens() {
    return [
        tokLp(),
        tokVar('interro'), tokOp('+'),
        tokVar('devoir1'), tokOp('+'),
        tokVar('devoir2'),
        tokRp(),
        tokOp('/'), tokNum(3),
    ];
}

export function getWeightedExamTokens() {
    return [
        tokLp(),
        tokLp(),
        tokVar('interro'), tokOp('+'),
        tokVar('devoir1'), tokOp('+'),
        tokVar('devoir2'),
        tokRp(),
        tokOp('/'), tokNum(3),
        tokRp(),
        tokOp('*'), tokNum(0.6),
        tokOp('+'),
        tokVar('examen'), tokOp('*'), tokNum(0.4),
    ];
}

export function getCustomStarterTokens() {
    return [
        tokLp(),
        tokVar('interro'), tokOp('+'),
        tokVar('devoir1'),
        tokRp(),
        tokOp('/'), tokNum(2),
    ];
}

export function getVariableLabel(cle) {
    return EVAL_LABELS[cle] || cle;
}

/* -- Brouillon d'édition -------------------------------------------------- */

export const formulaDraft = { tokens: [], selectedIndex: null };
let brouillonPreset = 'default';
let brouillonPersonnalise = false;

/* Formule réellement enregistrée (état serveur), distincte du brouillon
   en cours d'édition : sert à afficher en permanence la formule active. */
let formuleEnregistree = { tokens: null, preset: 'default' };

/* Type déduit des blocs eux-mêmes, pas du preset mémorisé : une formule
   modifiée à la main depuis le modèle par défaut est bien une formule
   personnalisée, même si son preset enregistré vaut encore « default ». */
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
        preset: brouillonPreset,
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
        /* Revenir sur « Créer ma formule » doit retrouver la formule
           personnalisée déjà enregistrée, pas repartir du modèle vierge. */
        formulaDraft.tokens = deepClone(formuleEnregistree.tokens);
        brouillonPersonnalise = true;
    } else {
        formulaDraft.tokens = getCustomStarterTokens();
        brouillonPersonnalise = true;
    }
    renderFormulaBuilders();
}

export function setBrouillonPersonnalise(valeur) {
    brouillonPersonnalise = Boolean(valeur);
}

/* -- Rendu ---------------------------------------------------------------- */

function tokenLabel(bloc) {
    if (bloc.type === 'var') return getVariableLabel(bloc.var);
    if (bloc.type === 'op') return bloc.op;
    if (bloc.type === 'num') return String(bloc.value);
    if (bloc.type === 'lp') return '(';
    if (bloc.type === 'rp') return ')';
    if (bloc.type === 'coef') return 'Coef ' + getVariableLabel(bloc.value);
    return '?';
}

function tokenClasses(bloc, index) {
    const base = 'px-3 py-2 rounded-xl border-2 text-sm font-extrabold transition-all select-none';
    const selectionne = formulaDraft.selectedIndex === index
        ? ' bloc-formule-selectionne' : '';
    if (bloc.type === 'var') return `${base} bg-brand-600 text-white border-brand-600 cursor-pointer${selectionne}`;
    if (bloc.type === 'op') return `${base} bg-slate-800 text-white border-slate-800 min-w-[2.5rem] text-center cursor-pointer${selectionne}`;
    if (bloc.type === 'num') return `${base} bg-amber-100 text-amber-800 border-amber-300 cursor-pointer${selectionne}`;
    if (bloc.type === 'lp' || bloc.type === 'rp') return `${base} bg-white text-slate-700 border-slate-300 cursor-pointer${selectionne}`;
    return `${base} bg-violet-100 text-violet-800 border-violet-300 cursor-pointer${selectionne}`;
}

export function renderFormulaBuilders() {
    const container = document.getElementById('formula-builder');
    if (!container) return;

    const nextDevoirKey = getNextDevoirCode(formulaDraft.tokens);
    const nextDevoirLabel = getVariableLabel(nextDevoirKey);
    /* Statut explicite : formule active (enregistrée) vs brouillon en cours. */
    const typeBrouillon = typeDeFormule(formulaDraft.tokens);
    const typeEnregistree = formuleEnregistree.tokens
        ? typeDeFormule(formuleEnregistree.tokens)
        : typeBrouillon;
    const brouillonModifie = formuleEnregistree.tokens
        ? JSON.stringify(formulaDraft.tokens) !== JSON.stringify(formuleEnregistree.tokens)
        : false;
    const texteStatut = `Formule active : ${libelleTypeFormule(typeEnregistree)}${brouillonModifie ? ' • Brouillon non enregistre' : ''}`;

    container.innerHTML = `
        <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                <span>${texteStatut}</span>
                ${brouillonModifie ? '<button type="button" data-action="formula-restore-active" class="px-2.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-bold transition-colors">Revenir a la formule active</button>' : ''}
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button type="button" data-action="formula-preset" data-preset="default" class="p-3.5 rounded-xl border-2 text-left transition-all ${typeBrouillon === 'default' ? 'border-brand-600 bg-brand-50/60' : 'border-slate-200 bg-white hover:border-slate-300'}">
                    <span class="block font-extrabold text-sm">Modèle par défaut</span>
                    <span class="block text-xs text-slate-500 mt-1">(Interro + Devoir 1 + Devoir 2) / 3</span>
                </button>
                <button type="button" data-action="formula-preset" data-preset="weighted" class="p-3.5 rounded-xl border-2 text-left transition-all ${typeBrouillon === 'weighted' ? 'border-brand-600 bg-brand-50/60' : 'border-slate-200 bg-white hover:border-slate-300'}">
                    <span class="block font-extrabold text-sm">Pondération / Examen final</span>
                    <span class="block text-xs text-slate-500 mt-1">Moyenne des devoirs × 0,6 + Examen × 0,4</span>
                </button>
                <button type="button" data-action="formula-preset" data-preset="custom" class="p-3.5 rounded-xl border-2 text-left transition-all ${typeBrouillon === 'custom' ? 'border-brand-600 bg-brand-50/60' : 'border-slate-200 bg-white hover:border-slate-300'}">
                    <span class="block font-extrabold text-sm">Créer ma formule</span>
                    <span class="block text-xs text-slate-500 mt-1">Compose ta propre formule bloc par bloc</span>
                </button>
            </div>

            ${brouillonPersonnalise ? `
            <div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
                <div>
                    <p class="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">Ta formule</p>
                    <div class="flex flex-wrap items-center gap-1.5" id="formula-blocks">
                        ${formulaDraft.tokens.map((bloc, i) => `
                            <button type="button" data-action="select-block" data-index="${i}" class="${tokenClasses(bloc, i)}">${escapeHtml(tokenLabel(bloc))}</button>
                        `).join('') || '<span class="text-sm text-slate-400">Formule vide — ajoute des blocs ci-dessous.</span>'}
                    </div>
                </div>

                <div class="flex flex-wrap gap-2">
                    <button type="button" data-action="pop-block" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold transition-colors">Retirer le dernier</button>
                    <button type="button" data-action="validate-formula" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors">Valider la formule</button>
                </div>

                <div>
                    <p class="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">Ajouter un bloc</p>
                    <div class="flex flex-wrap gap-1.5">
                        <button type="button" data-action="insert-block" data-kind="var" data-value="interro" class="px-2.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 border border-brand-200 text-xs font-bold">Interro</button>
                        <button type="button" data-action="insert-block" data-kind="var" data-value="${nextDevoirKey}" class="px-2.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 border border-brand-200 text-xs font-bold">${escapeHtml(nextDevoirLabel)}</button>
                        <button type="button" data-action="insert-block" data-kind="var" data-value="examen" class="px-2.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 border border-brand-200 text-xs font-bold">Examen</button>
                        <button type="button" data-action="insert-block" data-kind="op" data-value="+" class="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold">+</button>
                        <button type="button" data-action="insert-block" data-kind="op" data-value="-" class="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold">−</button>
                        <button type="button" data-action="insert-block" data-kind="op" data-value="*" class="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold">×</button>
                        <button type="button" data-action="insert-block" data-kind="op" data-value="/" class="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold">÷</button>
                        <button type="button" data-action="insert-block" data-kind="lp" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold">(</button>
                        <button type="button" data-action="insert-block" data-kind="rp" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold">)</button>
                        <button type="button" data-action="insert-block" data-kind="num" data-value="2" class="px-2.5 py-1.5 rounded-lg bg-amber-100 border border-amber-300 text-xs font-bold">2</button>
                        <button type="button" data-action="insert-block" data-kind="num" data-value="0.5" class="px-2.5 py-1.5 rounded-lg bg-amber-100 border border-amber-300 text-xs font-bold">0,5</button>
                    </div>
                </div>

                <div class="flex gap-2 items-center">
                    <label class="text-xs font-bold text-slate-600" for="block-value-input">Valeur du bloc sélectionné</label>
                    <input id="block-value-input" type="text" inputmode="decimal" class="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" placeholder="Ex : 3">
                    <button type="button" data-action="apply-block-value" class="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-colors">Appliquer</button>
                    <button type="button" data-action="delete-block" class="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition-colors">Supprimer le bloc</button>
                </div>
            </div>` : ''}
        </div>
    `;
}

export function getNextDevoirCode(tokens) {
    /* Prochain code de devoir libre selon les blocs présents. */
    const presents = new Set((tokens || [])
        .filter(b => b.type === 'var')
        .map(b => b.var));
    for (let i = 1; i <= 4; i++) {
        const cle = `devoir${i}`;
        if (!presents.has(cle)) return cle;
    }
    return 'examen';
}

/* -- Modification du brouillon ------------------------------------------- */

export function insertFormulaBlock(kind, value) {
    let bloc;
    if (kind === 'var') bloc = tokVar(value);
    else if (kind === 'op') bloc = tokOp(value);
    else if (kind === 'num') bloc = tokNum(Number(value));
    else if (kind === 'lp') bloc = tokLp();
    else if (kind === 'rp') bloc = tokRp();
    else return;
    formulaDraft.tokens.push(bloc);
    formulaDraft.selectedIndex = formulaDraft.tokens.length - 1;
    brouillonPersonnalise = true;
    renderFormulaBuilders();
}

export function popFormulaBlock() {
    formulaDraft.tokens.pop();
    formulaDraft.selectedIndex = null;
    renderFormulaBuilders();
}

export function handleFormulaBlockValueClick(index) {
    formulaDraft.selectedIndex = index;
    renderFormulaBuilders();
}

export function changeBlockValue(newValue) {
    const idx = formulaDraft.selectedIndex;
    if (idx === null || idx < 0 || idx >= formulaDraft.tokens.length) return;
    const bloc = formulaDraft.tokens[idx];
    if (bloc.type === 'num') {
        const parsed = Number(String(newValue).replace(',', '.'));
        if (!Number.isNaN(parsed)) bloc.value = parsed;
    } else if (bloc.type === 'var') {
        bloc.var = String(newValue).trim() || bloc.var;
    }
    renderFormulaBuilders();
}

export function deleteSelectedBlock() {
    const idx = formulaDraft.selectedIndex;
    if (idx === null || idx < 0) return;
    formulaDraft.tokens.splice(idx, 1);
    formulaDraft.selectedIndex = null;
    renderFormulaBuilders();
}

export function removeFormulaBlock(index) {
    if (index < 0 || index >= formulaDraft.tokens.length) return;
    formulaDraft.tokens.splice(index, 1);
    formulaDraft.selectedIndex = null;
    renderFormulaBuilders();
}

export { brouillonPreset, brouillonPersonnalise };
