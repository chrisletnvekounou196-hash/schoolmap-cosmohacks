/* Point d'entrée de l'interface : charge l'état depuis le serveur,
   rend chaque onglet et route toutes les actions de l'utilisateur. */

import {
    brouillonEstModifie, changeBlockValue, choisirPreset, deleteSelectedBlock,
    formulaDraft, getVariableLabel, handleFormulaBlockValueClick,
    insertFormulaBlock, popFormulaBlock, restaurerBrouillonActif,
    syncDraftFromState,
} from './formule.js';
import { afficherCalendrier, moisPrecedent, moisSuivant } from './calendrier.js';
import { afficherGraphiques } from './graphiques.js';
import { afficherPrevisions } from './previsions.js';
import { afficherReglages, telechargerExport } from './reglages.js';
import { afficherSaisieMatiere, rafraichirIndiceSaisie } from './saisie.js';
import { afficherTableauDeBord } from './tableauDeBord.js';
import { appliquerTraductions, getLangue, initTraductions, langueDejaChoisie, setLangue } from './i18n.js';
import { codesPeriodes, deepClone, escapeHtml } from './utilitaires.js';

const NEUTRE = new Set();
let etatCourant = null;
let analyseCourante = null;
let apercuAnalyse = null;
let ongletActif = 'dashboard';

const $ = id => document.getElementById(id);

/* -- Appels API ----------------------------------------------------------- */

async function appelerAction(action, donnees = {}) {
    const reponse = await fetch('/api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, donnees }),
    });
    if (!reponse.ok) throw new Error(`Erreur serveur (${reponse.status})`);
    const payload = await reponse.json();
    appliquerReponseServeur(payload);
    if (payload.message) afficherToast(payload.message);
    return payload;
}

function appliquerReponseServeur(payload) {
    etatCourant = payload.etat;
    analyseCourante = payload.analyse;
    syncDraftFromState(etatCourant);
}

async function demanderApercuFormule() {
    const reponse = await fetch('/api/formule/apercu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tokens: formulaDraft.tokens }),
    });
    if (!reponse.ok) return;
    const payload = await reponse.json();
    apercuAnalyse = payload.analyse;
    rendreOnglets();
}

/* -- Rendu ---------------------------------------------------------------- */

function rendreOnglets() {
    if (!etatCourant) return;
    const analyseAffichee = apercuAnalyse && ongletActif === 'formula'
        ? apercuAnalyse : analyseCourante;

    document.querySelectorAll('.tab-panel').forEach(panneau => {
        panneau.classList.toggle('hidden', panneau.id !== `tab-${ongletActif}`);
    });
    document.querySelectorAll('#onglets button').forEach(btn => {
        const actif = btn.dataset.tab === ongletActif;
        btn.className = `px-4 py-2 rounded-t-xl text-sm font-bold transition-colors ${actif ? 'bg-brand-600 text-white' : 'bg-slate-200 hover:bg-slate-300'}`;
    });

    rendreBasculePeriode();
    const matiereSel = etatCourant.selectedSubjectId
        || etatCourant.subjects[0]?.id;

    if (ongletActif === 'dashboard') afficherTableauDeBord(etatCourant, analyseAffichee);
    if (ongletActif === 'grades') afficherSaisieMatiere(etatCourant, analyseAffichee, matiereSel);
    if (ongletActif === 'calendar') afficherCalendrier(etatCourant);
    if (ongletActif === 'charts') afficherGraphiques(etatCourant, analyseAffichee);
    if (ongletActif === 'forecast') afficherPrevisions(etatCourant, analyseAffichee);
    if (ongletActif === 'settings') afficherReglages(etatCourant);

    if (ongletActif === 'grades') brancherFormulaireNote();
    if (ongletActif === 'calendar') brancherFormulairesCalendrier();
    if (ongletActif === 'forecast') brancherFormulairesObjectifs();
    if (ongletActif === 'settings') brancherFormulairesReglages();
    appliquerTraductions();
}

function rendreBasculePeriode() {
    const conteneur = $('periode-codes');
    if (!conteneur || !etatCourant) return;
    const periodes = codesPeriodes(etatCourant.organisation);
    conteneur.innerHTML = periodes.map(code => `
        <button type="button" data-action="periode-code" data-code="${code}"
            class="px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${code === etatCourant.periodeActive ? 'bg-brand-600 text-white' : 'bg-slate-100 hover:bg-slate-200'}">
            ${code === 'T1' ? 'Trimestre 1' : code === 'T2' ? 'Trimestre 2' : code === 'T3' ? 'Trimestre 3' : code === 'S1' ? 'Semestre 1' : 'Semestre 2'}
        </button>`).join('');

    const btnTrim = document.querySelector('[data-action="periode-org-trimestre"]');
    const btnSem = document.querySelector('[data-action="periode-org-semestre"]');
    if (btnTrim && btnSem) {
        const trimActif = etatCourant.organisation === 'trimestre';
        btnTrim.className = `px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${trimActif ? 'bg-brand-600 text-white' : 'bg-slate-100 hover:bg-slate-200'}`;
        btnSem.className = `px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${!trimActif ? 'bg-brand-600 text-white' : 'bg-slate-100 hover:bg-slate-200'}`;
    }
}

/* -- Formulaire de note --------------------------------------------------- */

function brancherFormulaireNote() {
    const forme = $('grade-form');
    if (!forme) return;
    const select = $('grade-subject');
    select?.addEventListener('change', async () => {
        await appelerAction('selectionner-matiere', { matiereId: select.value });
        rafraichirIndiceSaisie(etatCourant, analyseCourante, etatCourant.selectedSubjectId);
    });
    forme.onsubmit = async evenement => {
        evenement.preventDefault();
        const valeurBrute = $('grade-value').value.replace(',', '.');
        const valeur = Number(valeurBrute);
        if (Number.isNaN(valeur) || valeur < 0 || valeur > 20) {
            afficherToast('La note doit être entre 0 et 20.');
            return;
        }
        await appelerAction('ajouter-note', {
            matiereId: $('grade-subject').value,
            type: $('grade-type').value,
            valeur,
        });
        $('grade-value').value = '';
        rendreOnglets();
    };
}

/* -- Formulaire du calendrier --------------------------------------------- */

function brancherFormulairesCalendrier() {
    const ajouter = $('revision-form');
    ajouter.onsubmit = async evenement => {
        evenement.preventDefault();
        await appelerAction('ajouter-revision', {
            matiereId: $('rev-subject').value,
            date: $('rev-date').value,
            heure: $('rev-heure').value,
            duree: Number($('rev-duree').value),
            sujet: $('rev-sujet').value,
        });
        rendreOnglets();
    };
    const generer = $('generate-form');
    generer.onsubmit = async evenement => {
        evenement.preventDefault();
        await appelerAction('generer-planning', {
            matiereId: $('gen-subject').value,
            nbSeances: Number($('gen-nb').value),
            heure: $('gen-heure').value,
            duree: 60,
            dateDebut: $('gen-date').value || undefined,
            jours: [0, 2, 4, 5],
        });
        rendreOnglets();
    };
}

/* -- Objectifs et réglages ------------------------------------------------- */

function brancherFormulairesObjectifs() {
    document.querySelectorAll('[data-form="objectif"]').forEach(forme => {
        forme.onsubmit = async evenement => {
            evenement.preventDefault();
            const entree = forme.querySelector('input');
            const valeur = Number(String(entree.value).replace(',', '.'));
            if (Number.isNaN(valeur) || valeur < 0 || valeur > 20) {
                afficherToast('L\'objectif doit être entre 0 et 20.');
                return;
            }
            await appelerAction('definir-objectif', {
                matiereId: forme.dataset.subject,
                valeur,
            });
            rendreOnglets();
        };
    });
}

function brancherFormulairesReglages() {
    const ajout = $('add-subject-form');
    if (ajout) {
        ajout.onsubmit = async evenement => {
            evenement.preventDefault();
            await appelerAction('ajouter-matiere', {
                nom: $('new-subject-name').value.trim(),
                coefficient: Number($('new-subject-weight').value),
            });
            rendreOnglets();
        };
    }
    const importeur = $('import-file');
    if (importeur) {
        importeur.onchange = async () => {
            const fichier = importeur.files?.[0];
            if (!fichier) return;
            try {
                const texte = await fichier.text();
                const etatImporte = JSON.parse(texte);
                await appelerAction('importer-etat', { etat: etatImporte });
            } catch {
                afficherToast('Fichier invalide : importation annulée.');
            }
            rendreOnglets();
        };
    }
}

/* -- Toast et confirmations ------------------------------------------------ */

let minuteurToast = null;
function afficherToast(message) {
    const toast = $('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(minuteurToast);
    minuteurToast = setTimeout(() => toast.classList.add('hidden'), 2600);
}

let callbackConfirmation = null;
function askConfirm(titre, texte, enCasDOk) {
    $('confirm-title').textContent = titre;
    $('confirm-text').textContent = texte;
    callbackConfirmation = enCasDOk;
    const modale = $('confirm-modal');
    modale.classList.remove('hidden');
    modale.classList.add('flex');
}
function fermerConfirmation(valeur) {
    const modale = $('confirm-modal');
    modale.classList.add('hidden');
    modale.classList.remove('flex');
    const cb = callbackConfirmation;
    callbackConfirmation = null;
    if (valeur && cb) cb();
}

/* -- Actions globales (délégation de clics) -------------------------------- */

const ACTIONS = {
    'choose-lang': async dataset => {
        setLangue(dataset.lang);
        $('lang-choice-overlay').classList.add('hidden');
        $('lang-choice-overlay').classList.remove('flex');
        await appelerAction('definir-langue', { langue: dataset.lang });
        rendreOnglets();
    },
    'toggle-lang': async () => {
        const nouvelle = getLangue() === 'fr' ? 'en' : 'fr';
        setLangue(nouvelle);
        await appelerAction('definir-langue', { langue: nouvelle });
        rendreOnglets();
    },
    'tab': dataset => {
        ongletActif = dataset.tab;
        apercuAnalyse = null;
        rendreOnglets();
    },
    'periode-org-trimestre': async () => {
        await appelerAction('choisir-organisation', { organisation: 'trimestre' });
        rendreOnglets();
    },
    'periode-org-semestre': async () => {
        await appelerAction('choisir-organisation', { organisation: 'semestre' });
        rendreOnglets();
    },
    'periode-code': async dataset => {
        await appelerAction('changer-periode', { periode: dataset.code });
        rendreOnglets();
    },
    'load-example': async () => {
        await appelerAction('charger-exemple');
        rendreOnglets();
    },
    'reset-all': () => askConfirm(
        'Réinitialiser les données ?',
        'Toutes tes notes, matières et réglages seront effacés. Cette action est définitive.',
        async () => { await appelerAction('reinitialiser'); rendreOnglets(); }),
    'delete-grade': async dataset => {
        await appelerAction('supprimer-note', { noteId: dataset.id });
        rendreOnglets();
    },
    'delete-subject': async dataset => {
        await appelerAction('supprimer-matiere', { matiereId: dataset.id });
        rendreOnglets();
    },
    'delete-objectif': async dataset => {
        await appelerAction('supprimer-objectif', { matiereId: dataset.id });
        rendreOnglets();
    },
    'delete-revision': async dataset => {
        await appelerAction('supprimer-revision', { revisionId: dataset.id });
        rendreOnglets();
    },
    'export-state': () => telechargerExport(etatCourant),
    'cal-prev': () => { moisPrecedent(); afficherCalendrier(etatCourant); },
    'cal-next': () => { moisSuivant(); afficherCalendrier(etatCourant); },
    'formula-preset': dataset => {
        const appliquer = () => { choisirPreset(dataset.preset); demanderApercuFormule(); };
        /* Ne pas perdre silencieusement un brouillon modifié non enregistré
           quand on bascule vers une autre méthode. */
        if (brouillonEstModifie()) {
            askConfirm(
                'Remplacer le brouillon ?',
                "Ton brouillon actuel n'est pas enregistré. La formule active restera celle qui calcule tes moyennes tant que tu ne valides pas.",
                appliquer);
        } else {
            appliquer();
        }
    },
    'formula-restore-active': () => { restaurerBrouillonActif(); demanderApercuFormule(); },
    'select-block': dataset => { handleFormulaBlockValueClick(Number(dataset.index)); },
    'insert-block': dataset => { insertFormulaBlock(dataset.kind, dataset.value); demanderApercuFormule(); },
    'pop-block': () => { popFormulaBlock(); demanderApercuFormule(); },
    'delete-block': () => { deleteSelectedBlock(); demanderApercuFormule(); },
    'apply-block-value': () => {
        const entree = $('block-value-input');
        if (entree) changeBlockValue(entree.value);
        demanderApercuFormule();
    },
    'validate-formula': async () => {
        await appelerAction('definir-formule', { tokens: deepClone(formulaDraft.tokens) });
        apercuAnalyse = null;
        rendreOnglets();
    },
};

document.addEventListener('click', evenement => {
    const cible = evenement.target.closest('[data-action]');
    if (!cible) return;
    const gestionnaire = ACTIONS[cible.dataset.action];
    if (gestionnaire) gestionnaire(cible.dataset);
});

$('confirm-ok')?.addEventListener('click', () => fermerConfirmation(true));
$('confirm-cancel')?.addEventListener('click', () => fermerConfirmation(false));

/* -- Démarrage -------------------------------------------------------------- */

async function demarrer() {
    try {
        const reponse = await fetch('/api/etat');
        const payload = await reponse.json();
        appliquerReponseServeur(payload);
    } catch {
        afficherToast('Impossible de joindre le serveur SchoolMap.');
        return;
    }

    const overlay = $('lang-choice-overlay');
    const langueServeur = etatCourant.langue === 'en' ? 'en' : 'fr';
    if (!langueDejaChoisie()) {
        overlay.classList.remove('hidden');
        overlay.classList.add('flex');
        initTraductions(langueServeur);
    } else {
        initTraductions(langueServeur);
    }

    rendreOnglets();
}

demarrer();
