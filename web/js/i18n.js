/* Internationalisation FR/EN : dictionnaire de traductions appliqué
   aux chaînes françaises via data-i18n et aux textes dynamiques. */

const CLE_LANGUE = 'schoolmap-lang';

const TRADUCTIONS_EN = {
    "Pilote tes moyennes": "Track your averages",
    "Charger un exemple": "Load an example",
    "Réinitialiser": "Reset",
    "Periode": "Period",
    "Trimestre": "Trimester",
    "Semestre": "Semester",
    "Tableau de bord": "Dashboard",
    "Saisie par matiere": "Grade entry",
    "Formule et matieres": "Formula & subjects",
    "Calendrier": "Calendar",
    "Graphiques": "Charts",
    "Previsions": "Forecast",
    "Réglages": "Settings",
    "Moyenne generale": "Overall average",
    "Objectif general": "Overall target",
    "Prochaine evaluation": "Next assessment",
    "Vue par matiere": "Subjects overview",
    "Aucune note pour le moment": "No grades yet",
    "Charge un exemple ou saisis tes premieres notes dans Saisie par matiere": "Load an example or enter your first grades in Grade entry",
    "Nouvelle note": "New grade",
    "Matiere": "Subject",
    "Type d evaluation": "Assessment type",
    "Note sur 20": "Grade out of 20",
    "Enregistrer la note": "Save grade",
    "Moyenne": "Average",
    "Coefficientee": "Weighted",
    "Matiere isolee": "Isolated subject",
    "Interrogation (nombre libre)": "Quiz (unlimited)",
    "1 note max": "1 grade max",
    "Formule et matieres": "Formula & subjects",
    "Formule active : Modele par defaut": "Active formula: Default model",
    "Formule active : Ponderation / Examen final": "Active formula: Weighting / Final exam",
    "Formule active : Ma formule": "Active formula: My formula",
    "Formule active : Modele par defaut • Brouillon non enregistre": "Active formula: Default model • Unsaved draft",
    "Formule active : Ponderation / Examen final • Brouillon non enregistre": "Active formula: Weighting / Final exam • Unsaved draft",
    "Formule active : Ma formule • Brouillon non enregistre": "Active formula: My formula • Unsaved draft",
    "Revenir a la formule active": "Back to active formula",
    "Remplacer le brouillon ?": "Replace the draft?",
    "Ton brouillon actuel n'est pas enregistre. La formule active restera celle qui calcule tes moyennes tant que tu ne valides pas.": "Your current draft is not saved. The active formula will keep calculating your averages until you save.",
    "Modele par defaut": "Default model",
    "Ponderation / Examen final": "Weighting / Final exam",
    "Ma formule": "My formula",
    "Creer ma formule": "Create my formula",
    "Valider la formule": "Save formula",
    "Exporter": "Export",
    "Importer": "Import",
};

let langueCourante = 'fr';

export function getLangue() {
    return langueCourante;
}

export function langueDejaChoisie() {
    try {
        return Boolean(localStorage.getItem(CLE_LANGUE));
    } catch {
        return false;
    }
}

export function initTraductions(langueInitiale) {
    langueCourante = langueInitiale === 'en' ? 'en' : 'fr';
    try {
        localStorage.setItem(CLE_LANGUE, langueCourante);
    } catch { /* stockage indisponible : on continue sans persister */ }
    appliquerTraductions();
}

export function setLangue(langue) {
    langueCourante = langue === 'en' ? 'en' : 'fr';
    try {
        localStorage.setItem(CLE_LANGUE, langueCourante);
    } catch { /* ignore */ }
    appliquerTraductions();
}

export function appliquerTraductions() {
    const dictionnaire = langueCourante === 'en' ? TRADUCTIONS_EN : null;
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const cle = el.getAttribute('data-i18n');
        if (!cle) return;
        if (!el.dataset.texteOrigine) el.dataset.texteOrigine = el.textContent;
        el.textContent = dictionnaire?.[cle] ?? el.dataset.texteOrigine;
    });
    document.documentElement.lang = langueCourante;
}

export function traduire(texteFr) {
    if (langueCourante !== 'en') return texteFr;
    return TRADUCTIONS_EN[texteFr] ?? texteFr;
}
