/* SchoolMap v2 - JavaScript d'AFFICHAGE uniquement.
 *
 * Ce fichier ne contient aucun algorithme metier :
 *  - il recupere l'etat et l'analyse calculee par Python (GET /api/etat)
 *  - il envoie chaque action au serveur (POST /api/action)
 *  - il affiche les donnees recues (modules tableauDeBord.js, previsions.js...)
 *  - il gere les interactions locales d'affichage (onglets, calendrier affiche,
 *    curseurs What-If, brouillon de formule) sans jamais calculer une moyenne.
 */
import { afficherApercuGlobal } from './apercu.js';
import { afficherCalendrier } from './calendrier.js';
import { afficherGraphiques } from './graphiques.js';
import {
    brouillonEstModifie, brouillonPreset, changeBlockValue, choisirPreset, formulaDraft,
    handleFormulaBlockValueClick, insertFormulaBlock, pickFormulaBlock,
    popFormulaBlock, restaurerBrouillonActif, syncDraftFromState
} from './formule.js';
import { appliquerTraductions, getLangue, initTraductions, langueDejaChoisie, setLangue } from './i18n.js';
import { afficherPrevisions } from './previsions.js';
import { afficherReglages } from './reglages.js';
import { afficherSaisieMatiere, rafraichirIndiceSaisie } from './saisie.js';
import {
    definirContexteSetup, getCibleSetup, closeSetupWizard, openSetupWizard,
    setupNextStep, setupPrevStep, setupSyncTarget, syncSetupWizard
} from './setup.js';
import { afficherTableauDeBord } from './tableauDeBord.js';
import { toIsoDate } from './dates.js';
import { libellePeriode, periodesOrganisation, refreshIcons } from './utilitaires.js';
import { afficherWhatIf, appliquerScoresWhatIf } from './whatif.js';

let etat = null;
let analyse = null;
let sauvegardeDisponible = false;
let barreRestaurationFermee = false;
let simulations = null;
let actuels = null;
let matiereSaisieId = null;

const panneau = {
    view: 'week',
    selectedDate: toIsoDate(new Date()),
    cursorDate: new Date(),
    editingTaskId: null
};

let sequenceObjectif = 0;
let sequenceWhatIf = 0;
let sequenceApercu = 0;
let minuteurObjectif = null;
let minuteurSetup = null;

// ---------------------------------------------------------------------------
// Toasts et boite de confirmation (affichage pur)
// ---------------------------------------------------------------------------
function showToast(text, kind = 'success') {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const item = document.createElement('div');
    const palette = {
        success: 'bg-navy-900 text-white border-slate-700',
        info: 'bg-brand-600 text-white border-brand-500',
        warning: 'bg-amber-600 text-white border-amber-500',
        error: 'bg-rose-600 text-white border-rose-500'
    };
    item.className = `pointer-events-auto px-4 py-3 rounded-xl shadow-lg border text-xs sm:text-sm font-semibold transition-all duration-300 translate-y-2 opacity-0 ${palette[kind] || palette.success}`;
    item.textContent = text;
    root.appendChild(item);
    requestAnimationFrame(() => item.classList.remove('translate-y-2', 'opacity-0'));
    setTimeout(() => {
        item.classList.add('translate-y-2', 'opacity-0');
        setTimeout(() => item.remove(), 300);
    }, 3200);
}

let rappelConfirmation = null;

function askConfirm(title, message, onYes) {
    const dialog = document.getElementById('confirm-dialog');
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    rappelConfirmation = onYes;
    dialog.classList.remove('hidden');
    dialog.classList.add('flex');
}

function bindConfirmDialog() {
    const dialog = document.getElementById('confirm-dialog');
    if (!dialog || dialog.dataset.bound === 'true') return;
    dialog.dataset.bound = 'true';
    const close = () => {
        dialog.classList.add('hidden');
        dialog.classList.remove('flex');
        rappelConfirmation = null;
    };
    document.getElementById('confirm-cancel').addEventListener('click', close);
    document.getElementById('confirm-ok').addEventListener('click', () => {
        const callback = rappelConfirmation;
        close();
        if (callback) callback();
    });
}

// ---------------------------------------------------------------------------
// Communication avec le serveur Python
// ---------------------------------------------------------------------------
async function envoyerAction(action, params = {}, options = {}) {
    let payload;
    try {
        const reponse = await fetch('/api/action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, params })
        });
        payload = await reponse.json();
    } catch (err) {
        showToast('Serveur injoignable. Lance serveur.py puis recharge la page.', 'error');
        return { ok: false };
    }

    if (!payload.ok) {
        showToast(payload.message || 'Action refusee par le serveur.', payload.kind || 'error');
        return payload;
    }

    etat = payload.etat;
    analyse = payload.analyse;
    if (typeof payload.sauvegardeDisponible === 'boolean') {
        sauvegardeDisponible = payload.sauvegardeDisponible;
    }

    if (['enregistrer_formule', 'reinitialiser_formule', 'charger_exemple', 'importer_etat', 'terminer_setup'].includes(action)) {
        syncDraftFromState(etat);
    }
    if (payload.dateSelectionnee) {
        panneau.selectedDate = payload.dateSelectionnee;
    }

    renderAll();
    majBarreRestauration();
    if (options.setup) rafraichirSetup();
    if (payload.message) showToast(payload.message, payload.kind || 'success');
    if (payload.onglet) switchTab(payload.onglet);
    return payload;
}

function renderAll() {
    if (!etat || !analyse) return;
    definirContexteSetup(etat);

    const pill = document.getElementById('header-formula-pill');
    if (!etat.isCustomFormula && etat.formulaPreset === 'default') {
        pill.textContent = 'Formule par defaut';
    } else if (etat.formulaPreset === 'weighted') {
        pill.textContent = 'Ponderation / Examen';
    } else {
        pill.textContent = 'Formule personnalisee';
    }
    document.getElementById('nav-grades-count').textContent = etat.grades.length;

    if (!matiereSaisieId || !etat.subjects.some(s => s.id === matiereSaisieId)) {
        matiereSaisieId = etat.subjects.some(s => s.id === etat.selectedSubjectId)
            ? etat.selectedSubjectId
            : etat.subjects[0]?.id;
    }

    afficherTableauDeBord(etat, analyse);
    afficherPrevisions(etat, analyse);
    afficherSaisieMatiere(etat, analyse, matiereSaisieId);
    rafraichirIndiceSaisie(etat);
    afficherApercuGlobal(etat, analyse);
    afficherCalendrier(etat, analyse, panneau);
    if (simulations) afficherWhatIf(etat, analyse, simulations, actuels);
    afficherReglages(etat, analyse);
    afficherGraphiques(analyse);
    majSwitcherPeriode();
    refreshIcons();
    demanderApercuFormule();
}

// ---------------------------------------------------------------------------
// Navigation et assistant (affichage local)
// ---------------------------------------------------------------------------
async function switchTab(tabName) {
    document.querySelectorAll('.tab-panel').forEach(panel => panel.classList.add('hidden'));
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('border-brand-600', 'text-brand-600');
        btn.classList.add('border-transparent', 'text-slate-500');
    });
    document.getElementById(`tab-${tabName}`)?.classList.remove('hidden');
    const activeTab = document.getElementById(`tab-btn-${tabName}`);
    if (activeTab) {
        activeTab.classList.remove('border-transparent', 'text-slate-500');
        activeTab.classList.add('border-brand-600', 'text-brand-600');
    }
    if (tabName === 'dashboard') afficherGraphiques(analyse);
    if (tabName === 'whatif') {
        await assurerSimulations();
        if (simulations) {
            afficherWhatIf(etat, analyse, simulations, actuels);
            await evaluerWhatIf();
        }
    }
    refreshIcons();
}

function majModalLangue() {
    // Affiche seulement au tout premier lancement d'un navigateur :
    // des qu'une langue est choisie (ici ou via le bouton globe), elle
    // est memorisee et l'ecran ne revient plus.
    const modal = document.getElementById('lang-choice-overlay');
    if (!modal) return;
    const afficher = !langueDejaChoisie();
    modal.classList.toggle('hidden', !afficher);
    modal.classList.toggle('flex', afficher);
}

function majSwitcherPeriode() {
    // Boutons de periode aux libelles explicites (Trimestre 1... ou Semestre 1...) :
    // seule la periode active compte dans les calculs affiches.
    const conteneur = document.getElementById('periode-switcher');
    if (!conteneur || !etat) return;
    const periodes = periodesOrganisation(etat.organisation);
    const active = periodes.includes(etat.periodeActive) ? etat.periodeActive : periodes[0];
    conteneur.innerHTML = periodes.map(code => {
        const classe = code === active
            ? 'px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-brand-600 text-white shadow-sm transition-all'
            : 'px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold text-slate-500 hover:text-navy-900 transition-all';
        return `<button type="button" data-action="switch-periode" data-periode="${code}" class="${classe}">${libellePeriode(code)}</button>`;
    }).join('');
}

function majBarreRestauration() {
    const barre = document.getElementById('restore-bar');
    if (barre) {
        barre.classList.toggle('hidden', !(sauvegardeDisponible && !barreRestaurationFermee));
    }
    // Le bouton d'en-tete reste toujours visible, grise sans sauvegarde :
    // cliquer dessus explique alors qu'il n'y a rien a restaurer.
    const bouton = document.getElementById('restore-header-btn');
    if (bouton) {
        bouton.classList.toggle('is-disabled', !sauvegardeDisponible);
        bouton.setAttribute('aria-disabled', String(!sauvegardeDisponible));
    }
}

function changerLangue(nouvelleLangue) {
    // i18n.js traduit le DOM existant, puis on regenere les contenus
    // dynamiques (cartes, dates, graphiques) dans la nouvelle langue.
    setLangue(nouvelleLangue);
    if (etat && analyse) {
        renderAll();
        rafraichirSetup();
        refreshIcons();
    }
    appliquerTraductions(document);
}

function rafraichirSetup() {
    definirContexteSetup(etat);
    syncSetupWizard();
    refreshIcons();
    demanderApercuFormule();
}

function ouvrirAssistant() {
    definirContexteSetup(etat);
    syncDraftFromState(etat);
    openSetupWizard();
    demanderApercuFormule();
}

// ---------------------------------------------------------------------------
// What-If : les scores viennent de Python, le JS ne fait qu'afficher
// ---------------------------------------------------------------------------
function clesWhatIfValides() {
    if (!simulations || !etat.subjects.length) return false;
    const cles = [...analyse.parametres.devoirs, ...analyse.parametres.extras];
    const entree = simulations[etat.subjects[0].id];
    return Boolean(entree) && cles.every(k => k in entree) && Object.keys(entree).length === cles.length + 1;
}

async function assurerSimulations(force = false) {
    if (!force && clesWhatIfValides()) return;
    try {
        const reponse = await fetch('/api/whatif/init', { method: 'POST' });
        const payload = await reponse.json();
        if (payload.ok) {
            simulations = payload.simulations;
            actuels = payload.actuels;
        }
    } catch (err) {
        showToast('Serveur injoignable.', 'error');
    }
}

async function evaluerWhatIf() {
    if (!simulations) return;
    const sequence = ++sequenceWhatIf;
    try {
        const reponse = await fetch('/api/whatif/evaluer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ simulations })
        });
        const payload = await reponse.json();
        if (sequence === sequenceWhatIf && payload.ok) {
            appliquerScoresWhatIf(etat, analyse, simulations, payload);
        }
    } catch (err) {
        // Le curseur reste affiche avec sa derniere valeur connue.
    }
}

// ---------------------------------------------------------------------------
// Apercu de la formule brouillon : calcule par Python, affiche par JS
// ---------------------------------------------------------------------------
async function demanderApercuFormule() {
    const sequence = ++sequenceApercu;
    try {
        const reponse = await fetch('/api/formule/apercu', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tokens: formulaDraft.tokens })
        });
        const payload = await reponse.json();
        if (sequence !== sequenceApercu) return;
        document.querySelectorAll('.formula-preview-value').forEach(el => {
            if (payload.score === null || payload.score === undefined) {
                el.textContent = 'Parentheses a verifier';
                el.className = 'formula-preview-value text-base font-extrabold text-rose-300';
            } else {
                el.textContent = `${Number(payload.score).toFixed(2)} / 20`;
                el.className = 'formula-preview-value text-base font-extrabold text-emerald-300';
            }
        });
    } catch (err) {
        // Pas d'apercu si le serveur est injoignable.
    }
}

function planifierObjectif(valeur) {
    clearTimeout(minuteurObjectif);
    const sequence = ++sequenceObjectif;
    minuteurObjectif = setTimeout(() => {
        if (sequence === sequenceObjectif) envoyerAction('definir_objectif', { value: valeur });
    }, 200);
}

function afficherCalendrierSeul() {
    if (!etat || !analyse) return;
    afficherCalendrier(etat, analyse, panneau);
    refreshIcons();
}

// ---------------------------------------------------------------------------
// Actions d'interface (delegation data-action / data-change / data-input)
// ---------------------------------------------------------------------------
const clickActions = {
    'switch-tab': dataset => switchTab(dataset.tab),
    'lang-switch': () => changerLangue(getLangue() === 'en' ? 'fr' : 'en'),
    'setup-organisation': dataset => envoyerAction('definir_organisation', { organisation: dataset.org }, { setup: true }),
    'switch-periode': dataset => envoyerAction('definir_periode', { periode: dataset.periode }),
    'lang-choice': dataset => {
        changerLangue(dataset.lang);
        majModalLangue();
        refreshIcons();
        // Premier lancement : l'assistant de configuration s'ouvre
        // seulement apres le choix de la langue.
        if (etat && !etat.setupDone) ouvrirAssistant();
    },
    'load-sample': dataset => askConfirm(
        "Charger l'exemple ?",
        'Ton travail actuel (matieres, notes, planning, formule) sera remplace par l\'exemple. Une sauvegarde sera creee et tu pourras la restaurer juste apres.',
        async () => {
            barreRestaurationFermee = false;
            const payload = await envoyerAction('charger_exemple');
            if (payload.ok) {
                // sauvegardeDisponible vient de la reponse du serveur :
                // false si on recharge l'exemple deja affiche sans sauvegarde.
                majBarreRestauration();
                if (dataset.fromSetup === 'true') closeSetupWizard();
            }
        }
    ),
    'restore-backup': async () => {
        if (!sauvegardeDisponible) {
            showToast('Aucune sauvegarde disponible.', 'warning');
            return;
        }
        const payload = await envoyerAction('restaurer_sauvegarde');
        if (payload.ok) majBarreRestauration();
    },
    'restore-dismiss': () => {
        barreRestaurationFermee = true;
        majBarreRestauration();
    },
    'export-backup': () => {
        const payload = JSON.stringify(etat, null, 2);
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `schoolmap_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        showToast('Sauvegarde JSON exportee.');
    },
    'open-setup-confirm': () => askConfirm(
        "Rouvrir l'assistant de configuration ?",
        'Tu pourras ajuster ta methode de calcul, tes matieres, leurs coefficients et ton objectif sans perdre tes notes.',
        ouvrirAssistant
    ),
    'setup-prev': () => { setupPrevStep(); demanderApercuFormule(); },
    'setup-next': () => { setupNextStep(); demanderApercuFormule(); },
    'setup-finish': async () => {
        const payload = await envoyerAction('terminer_setup', {
            tokens: formulaDraft.tokens,
            preset: brouillonPreset,
            target: getCibleSetup()
        });
        if (payload.ok) closeSetupWizard();
    },
    'setup-add-subject': async () => {
        const nom = document.getElementById('setup-new-sub-name').value;
        const poids = document.getElementById('setup-new-sub-weight').value;
        const payload = await envoyerAction('ajouter_matiere_setup', { name: nom, weight: poids }, { setup: true });
        if (payload.ok) {
            document.getElementById('setup-new-sub-name').value = '';
            document.getElementById('setup-new-sub-weight').value = '2';
        }
    },
    'setup-add-grade': async () => {
        const payload = await envoyerAction('note_setup_upsert', {
            subjectId: document.getElementById('setup-grade-subject').value,
            type: document.getElementById('setup-grade-type').value,
            value: document.getElementById('setup-grade-value').value
        }, { setup: true });
        if (payload.ok) document.getElementById('setup-grade-value').value = '';
    },
    'setup-remove-subject': dataset => envoyerAction('supprimer_matiere_setup', { id: dataset.id }, { setup: true }),
    'setup-delete-grade': dataset => envoyerAction('supprimer_note_setup', { id: dataset.id }, { setup: true }),
    'formula-pick': dataset => { pickFormulaBlock(parseInt(dataset.index, 10)); demanderApercuFormule(); },
    'formula-change-value': dataset => { handleFormulaBlockValueClick(dataset.value); demanderApercuFormule(); },
    'formula-preset': dataset => {
        const appliquer = () => { choisirPreset(dataset.preset); demanderApercuFormule(); };
        // Ne pas perdre silencieusement un brouillon modifie non enregistre
        // quand on bascule vers une autre methode.
        if (brouillonEstModifie()) {
            askConfirm(
                'Remplacer le brouillon ?',
                "Ton brouillon actuel n'est pas enregistre. La formule active restera celle qui calcule tes moyennes tant que tu ne valides pas.",
                appliquer
            );
        } else {
            appliquer();
        }
    },
    'formula-restore-active': () => { restaurerBrouillonActif(); demanderApercuFormule(); },
    'formula-insert': dataset => {
        insertFormulaBlock(
            dataset.blockType,
            dataset.blockType === 'num' ? parseFloat(dataset.blockValue) : dataset.blockValue
        );
        demanderApercuFormule();
    },
    'formula-pop': () => { popFormulaBlock(); demanderApercuFormule(); },
    'formula-reset': () => envoyerAction('reinitialiser_formule'),
    'formula-save': () => envoyerAction('enregistrer_formule', { tokens: formulaDraft.tokens, preset: brouillonPreset }),
    'rescue-apply': () => envoyerAction('appliquer_sauvetage'),
    'rescue-dismiss': () => envoyerAction('ignorer_sauvetage'),
    'grade-remove': dataset => envoyerAction('supprimer_note', { id: dataset.id }),
    'open-subject': dataset => {
        matiereSaisieId = dataset.id;
        renderAll();
        switchTab('grades');
    },
    'planner-view': dataset => {
        panneau.view = dataset.mode;
        const btnWeek = document.getElementById('planner-view-week');
        const btnMonth = document.getElementById('planner-view-month');
        const actif = 'px-3.5 py-1.5 rounded-lg text-xs font-bold bg-brand-600 text-white shadow-sm transition-all flex items-center gap-1.5';
        const inactif = 'px-3.5 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-navy-900 transition-all flex items-center gap-1.5';
        btnWeek.className = panneau.view === 'week' ? actif : inactif;
        btnMonth.className = panneau.view === 'month' ? actif : inactif;
        afficherCalendrierSeul();
    },
    'planner-navigate': dataset => {
        const direction = parseInt(dataset.direction, 10);
        if (panneau.view === 'week') panneau.cursorDate.setDate(panneau.cursorDate.getDate() + direction * 7);
        else panneau.cursorDate.setMonth(panneau.cursorDate.getMonth() + direction);
        afficherCalendrierSeul();
    },
    'planner-today': () => {
        panneau.cursorDate = new Date();
        panneau.selectedDate = toIsoDate(new Date());
        panneau.editingTaskId = null;
        afficherCalendrierSeul();
    },
    'planner-generate': () => envoyerAction('generer_semaine', { date: panneau.selectedDate }),
    'planner-clear-day': () => envoyerAction('jour_vider', { date: panneau.selectedDate }),
    'planner-select-day': dataset => {
        panneau.selectedDate = dataset.date;
        panneau.editingTaskId = null;
        afficherCalendrierSeul();
    },
    'planner-toggle-task': dataset => envoyerAction('tache_basculer', { date: panneau.selectedDate, id: dataset.id }),
    'planner-cancel-edit': () => {
        panneau.editingTaskId = null;
        afficherCalendrierSeul();
    },
    'planner-save-edit': async dataset => {
        const payload = await envoyerAction('tache_enregistrer', {
            date: panneau.selectedDate,
            id: dataset.id,
            subjectId: document.getElementById(`edit-task-sub-${dataset.id}`)?.value,
            title: document.getElementById(`edit-task-title-${dataset.id}`)?.value,
            duration: document.getElementById(`edit-task-dur-${dataset.id}`)?.value
        });
        if (payload.ok) {
            panneau.editingTaskId = null;
            afficherCalendrierSeul();
        }
    },
    'planner-shift-task': dataset => envoyerAction('tache_decaler', {
        date: panneau.selectedDate, id: dataset.id, delta: parseInt(dataset.direction, 10)
    }),
    'planner-start-edit': dataset => {
        panneau.editingTaskId = dataset.id;
        afficherCalendrierSeul();
    },
    'planner-delete-task': dataset => envoyerAction('tache_supprimer', { date: panneau.selectedDate, id: dataset.id }),
    'whatif-apply': () => envoyerAction('whatif_appliquer', { simulations }),
    'whatif-reset': async () => {
        await assurerSimulations(true);
        if (simulations) {
            afficherWhatIf(etat, analyse, simulations, actuels);
            await evaluerWhatIf();
        }
        showToast('Simulation reinitialisee.', 'info');
    },
    'subject-regenerate-color': dataset => envoyerAction('nouvelle_couleur', { id: dataset.id }),
    'subject-delete': dataset => envoyerAction('supprimer_matiere', { id: dataset.id })
};

const changeActions = {
    'import-backup': async (dataset, el) => {
        const fichier = el.files?.[0];
        el.value = '';
        if (!fichier) return;
        let data;
        try {
            data = JSON.parse(await fichier.text());
        } catch (err) {
            showToast('Impossible de lire ce fichier JSON.', 'error');
            return;
        }
        await envoyerAction('importer_etat', { data });
    },
    'target-goal': (dataset, el) => envoyerAction('definir_objectif', { value: el.value }),
    'grade-subject': (dataset, el) => {
        matiereSaisieId = el.value;
        afficherSaisieMatiere(etat, analyse, matiereSaisieId);
        rafraichirIndiceSaisie(etat);
        refreshIcons();
    },
    'grade-type-hint': () => rafraichirIndiceSaisie(etat),
    'subject-field': (dataset, el) => envoyerAction('modifier_matiere', {
        id: dataset.id,
        field:dataset.field,
        value: dataset.field === 'isStrong' ? el.checked : el.value
    }),
    'setup-subject-field': (dataset, el) => envoyerAction('modifier_matiere_setup', {
        id: dataset.id,
        field: dataset.field,
        value: dataset.field === 'isStrong' ? el.checked : el.value
    }, { setup: true }),
    'formula-change-value': (dataset, el) => {
        changeBlockValue(parseFloat(el.value));
        demanderApercuFormule();
    }
};

const inputActions = {
    'setup-target': (dataset, el) => {
        setupSyncTarget(el.value);
        clearTimeout(minuteurSetup);
        const valeur = el.value;
        minuteurSetup = setTimeout(() => envoyerAction('definir_objectif', { value: valeur }), 250);
    },
    'target-goal': (dataset, el) => {
        const badge = document.getElementById('settings-target-badge');
        if (badge) badge.textContent = `${Number(el.value).toFixed(2)} / 20`;
        const saisie = document.getElementById('settings-target-input');
        if (saisie && saisie !== el) saisie.value = el.value;
        planifierObjectif(el.value);
    },
    'whatif-slider': (dataset, el) => {
        if (!simulations) return;
        if (!simulations[dataset.id]) simulations[dataset.id] = { interro: 14, devoir1: 14, devoir2: 14 };
        simulations[dataset.id][dataset.key] = parseFloat(el.value);
        const readout = document.getElementById(`wi-readout-${dataset.id}-${dataset.key}`);
        if (readout) readout.textContent = `${parseFloat(el.value).toFixed(2)}/20`;
        evaluerWhatIf();
    }
};

const submitActions = {
    'grade-form': async event => {
        event.preventDefault();
        const payload = await envoyerAction('note_upsert', {
            subjectId: document.getElementById('grade-subject').value,
            type: document.getElementById('grade-type').value,
            value: document.getElementById('grade-value').value
        });
        if (payload.ok) document.getElementById('grade-value').value = '';
    },
    'planner-add-task': async event => {
        event.preventDefault();
        const payload = await envoyerAction('tache_ajouter', {
            date: panneau.selectedDate,
            subjectId: document.getElementById('planner-task-subject').value,
            title: document.getElementById('planner-task-title').value,
            duration: document.getElementById('planner-task-duration').value
        });
        if (payload.ok) document.getElementById('planner-task-title').value = '';
    },
    'settings-add-subject': async event => {
        event.preventDefault();
        const payload = await envoyerAction('ajouter_matiere_reglages', {
            name: document.getElementById('settings-new-sub-name').value,
            weight: document.getElementById('settings-new-sub-weight').value
        });
        if (payload.ok) {
            document.getElementById('settings-new-sub-name').value = '';
            document.getElementById('settings-new-sub-weight').value = '2';
        }
    }
};

function bindDelegatedEvents() {
    document.addEventListener('click', event => {
        const el = event.target.closest('[data-action]');
        if (!el) return;
        const handler = clickActions[el.dataset.action];
        if (handler) handler(el.dataset, el, event);
    });
    document.addEventListener('change', event => {
        const el = event.target.closest('[data-change]');
        if (!el) return;
        const handler = changeActions[el.dataset.change];
        if (handler) handler(el.dataset, el, event);
    });
    document.addEventListener('input', event => {
        const el = event.target.closest('[data-input]');
        if (!el) return;
        const handler = inputActions[el.dataset.input];
        if (handler) handler(el.dataset, el, event);
    });
    document.addEventListener('submit', event => {
        const handler = submitActions[event.target?.dataset?.submit];
        if (handler) handler(event);
    });
}

// ---------------------------------------------------------------------------
// Demarrage
// ---------------------------------------------------------------------------
async function init() {
    try {
        bindConfirmDialog();
        bindDelegatedEvents();
        const reponse = await fetch('/api/etat');
        const payload = await reponse.json();
        etat = payload.etat;
        analyse = payload.analyse;
        if (typeof payload.sauvegardeDisponible === 'boolean') {
            sauvegardeDisponible = payload.sauvegardeDisponible;
        }
        definirContexteSetup(etat);
        syncDraftFromState(etat);
        matiereSaisieId = etat.selectedSubjectId;
        renderAll();
        appliquerTraductions(document);
        majBarreRestauration();
        majModalLangue();
        if (!etat.setupDone && langueDejaChoisie()) ouvrirAssistant();
    } catch (err) {
        console.error(err);
        showToast('Serveur injoignable. Lance serveur.py puis recharge la page.', 'error');
    }
}

initTraductions();
majModalLangue();
init();
