/* SchoolMap - langue de l'interface : francais / anglais, anglais par defaut.
 *
 * Les gabarits existants (index.html, js/*.js, messages Python) sont ecrits
 * en francais. Ce module traduit la couche d'affichage au rendu :
 *  - EXACT : traduction des noeuds de texte entiers (libelles statiques),
 *  - FRAGMENTS : traduction des morceaux de phrases contenant des valeurs
 *    dynamiques (nombres, noms de matieres...), du plus long au plus court.
 * Un MutationObserver retraduit le contenu genere apres coup (cartes,
 * toasts, messages du serveur...). Le sens inverse restaure le francais
 * quand on rebascule. Les donnees saisies par l'utilisateur (noms de
 * matieres, titres de seances) ne sont pas dans le dictionnaire et restent
 * donc telles quelles, hors fragments de phrases types du planning genere.
 */

const CLEF_STOCKAGE = 'schoolmap-lang';

let langue = 'en';
let langueChoisie = false;
try {
    const conservee = localStorage.getItem(CLEF_STOCKAGE);
    if (conservee === 'fr' || conservee === 'en') {
        langue = conservee;
        langueChoisie = true;
    }
} catch (e) { /* localStorage indisponible : anglais par defaut */ }

export function getLangue() {
    return langue;
}

/* True si l'utilisateur a deja choisi une langue (localStorage ou session) :
   sert a ne demander la langue que tout au premier lancement. */
export function langueDejaChoisie() {
    return langueChoisie;
}

export function localeCourante() {
    return langue === 'fr' ? 'fr-FR' : 'en-GB';
}

/* --- Dictionnaire : texte francais entier -> traduction anglaise --- */
const EXACT = {
    "0 % termine": "0% complete",
    "Actuel et cible par matiere": "Current vs target by subject",
    "Ajouter": "Add",
    "Ajouter au jour": "Add to day",
    "Ajouter une seance": "Add a session",
    "Ajuster l'objectif": "Adjust target",
    "Annuler": "Cancel",
    "Apercu global": "Overview",
    "Apercu global par matiere": "Overview by subject",
    "As-tu deja quelques notes ? (Facultatif)": "Do you already have some grades? (Optional)",
    "Aujourd'hui": "Today",
    "Choisis ta langue": "Choose your language",
    "Comment est organisee ton annee ?": "How is your school year organized?",
    "Choisis comment tes notes sont separees au fil de l'annee. Tu pourras changer ce choix plus tard en rouvrant l'assistant.": "Choose how your grades are separated during the year. You can change this choice later by reopening the wizard.",
    "Par trimestre": "By trimester",
    "Par semestre": "By semester",
    "Trimestre 1, Trimestre 2, Trimestre 3": "Trimester 1, Trimester 2, Trimester 3",
    "Semestre 1, Semestre 2": "Semester 1, Semester 2",
    "Trimestre 1": "Trimester 1",
    "Trimestre 2": "Trimester 2",
    "Trimestre 3": "Trimester 3",
    "Semestre 1": "Semester 1",
    "Semestre 2": "Semester 2",
    "Periode": "Period",
    "Organisation definie : trimestre.": "Organization set to trimester.",
    "Organisation definie : semestre.": "Organization set to semester.",
    "Organisation invalide.": "Invalid organization.",
    "Periode invalide.": "Invalid period.",
    "Tu pourras changer de langue a tout moment avec le bouton globe dans l'en-tete.": "You can change the language at any time with the globe button in the header.",
    "Bouge les curseurs pour voir l'impact direct sur chaque matiere et sur ta moyenne generale.": "Move the sliders to see the direct impact on each subject and on your overall average.",
    "Cap sur la suite": "Next needed",
    "Cet objectif n'est plus atteignable mathematiquement": "This target is no longer mathematically reachable",
    "Chaque barre reprend la couleur de la matiere": "Each bar uses its subject's color",
    "Chaque matiere garde sa couleur propre sur l'en-tete et les badges, sur le fond sombre glassmorphism.": "Each subject keeps its own color in the header and badges, on the dark glassmorphism background.",
    "Chaque matiere recoit une couleur unique pour eviter toute confusion. Indique le": "Each subject gets a unique color to avoid confusion. Enter the",
    "Charger un exemple": "Load a sample",
    "Clique sur un bloc pour le modifier ou utilise les boutons pour ajouter": "Click a block to edit it, or use the buttons to add",
    ", un operateur ou un nombre.": ", an operator or a number.",
    "Clique sur une pastille couleur pour en generer une autre sans doublon": "Click a color dot to generate another one, with no duplicates",
    "Coche une seance terminee, deplace-la sur un autre jour ou modifie son contenu": "Check off a finished session, move it to another day, or edit its content",
    "Coefficient :": "Coefficient:",
    "Comment calcules-tu ta moyenne ?": "How do you calculate your average?",
    "Confirmer": "Confirm",
    "Continuer": "Continue",
    "Couleur et matiere": "Color and subject",
    "Courbe de moyenne generale": "Overall average curve",
    "Dans la cible": "On target",
    "Definir comme cibles": "Set as targets",
    "Dim": "Sun",
    "Ecart actuel": "Current gap",
    "En": "In",
    "En avance": "Ahead",
    "En attente": "Waiting",
    "Enregistrer": "Save",
    "Enregistrer la note": "Save grade",
    "Epreuve": "Assessment",
    "Evolution note apres note face a ton objectif": "Grade-by-grade evolution against your target",
    "Exemple": "Sample",
    "Exporter": "Export",
    "Formule et matieres": "Formula and subjects",
    "Formule par defaut": "Default formula",
    "Formule par defaut prete a l'emploi": "Ready-to-use default formula",
    "Formule personnalisee": "Custom formula",
    "Garde la regle par defaut, modifie-la ou compose la tienne librement selon ton etablissement.": "Keep the default rule, change it, or build your own according to your school.",
    "Garder tel quel": "Keep as is",
    "Generer la semaine": "Generate week",
    "Importer": "Import",
    "Jeu": "Thu",
    "La matiere choisie reste active apres enregistrement": "The selected subject stays active after saving",
    "Le calcul tient compte de tes notes deja saisies. Si un devoir en Francais, Histoire-Geographie, Philosophie ou EPS demande plus de 18/20, il est plafonne a 18/20 et le surplus est reporte sur les autres matieres.": "The calculation takes your grades already entered into account. If a test in French, History-Geography, Philosophy or Physical Education requires more than 18/20, it is capped at 18/20 and the excess is carried over to the other subjects.",
    "Les notes exactes qui font le plus bouger ta moyenne generale": "The exact grades that move your overall average the most",
    "Lun": "Mon",
    "Mar": "Tue",
    "Matiere": "Subject",
    "Matiere et couleur": "Subject and color",
    "Matiere forte": "Strong subject",
    "Matieres et coefficients": "Subjects and coefficients",
    "Mer": "Wed",
    "Mode sauvetage": "Rescue mode",
    "Modifie ta formule a tout moment ou reviens au modele de depart.": "Change your formula at any time or go back to the original model.",
    "Mois": "Month",
    "Moyenne": "Average",
    "Coefficientee": "Weighted",
    "Moyenne actuelle": "Current average",
    "Moyenne generale cible": "Target overall average",
    "Moyenne generale visee (/ 20)": "Target overall average (/20)",
    "Moyenne reelle": "Actual average",
    "Moyenne simulee": "Simulated average",
    "Moyenne visee": "Target average",
    "Non saisi": "Not entered",
    "Note (/ 20)": "Grade (/20)",
    "Note (/20)": "Grade (/20)",
    "Note a viser au": "Grade to aim for on the",
    "Note moyenne a viser": "Average grade needed",
    "Notes exactes a viser pour atteindre": "Exact grades to aim for to reach",
    "Objectif": "Target",
    "Objectif de moyenne generale": "Overall average target",
    "Objectif et notes": "Target and grades",
    "Objectif vise": "Targeted average",
    "Objectifs par epreuve": "Targets by assessment",
    "Organise tes seances sur le calendrier et coche tes avances jour apres jour": "Organize your sessions on the calendar and check off your progress day by day",
    "Ouvrir mon espace": "Open my workspace",
    "Par rapport a la cible": "Compared to the target",
    "Pilote tes moyennes, anticipe tes notes et organise tes revisions": "Track your averages, anticipate your grades and organize your revision",
    "Plafonne a 18/20 max sur devoir": "Capped at 18/20 max on tests",
    "Plafond 18/20 sur devoirs : Francais, Histoire-Geographie, Philosophie, EPS": "18/20 cap on tests: French, History-Geography, Philosophy and PE",
    "Planificateur de revisions": "Study planner",
    "Plus de creneaux sur les matieres a renforcer": "More slots for subjects that need strengthening",
    "Point de situation": "Status",
    "Pour le jour selectionne": "For the selected day",
    "Precedent": "Previous",
    "Previsions": "Forecasts",
    "Pret": "Ready",
    "Prochaines epreuves a cibler en premier": "Next assessments to target first",
    "Programme recommande": "Recommended program",
    "Regle ta methode, tes matieres et ton objectif en quelques secondes": "Set your method, subjects and target in a few seconds",
    "Regularite": "Consistency",
    "Reinitialiser": "Reset",
    "Reinitialiser par defaut": "Reset to default",
    "Remplit la semaine a partir du jour selectionne en mettant davantage de seances sur les matieres ou tu as du retard ou un fort coefficient.": "Fills the week starting from the selected day, putting more sessions on subjects where you are behind or with a high coefficient.",
    "Report actif": "Carry-over active",
    "Resolution de ta formule": "Solving your formula",
    "Retirer": "Remove",
    "Retour": "Back",
    "Revisions": "Study plan",
    "Saisie par matiere": "Grades by subject",
    "Saisir une note": "Enter a grade",
    "Sam": "Sat",
    "Sauvegarde locale automatique dans ton navigateur": "Automatic local backup in your browser",
    "Seances du jour": "Today's sessions",
    "Selon ta formule active": "According to your active formula",
    "Semaine": "Week",
    "Simulation What-If": "What-If simulation",
    "Simuler": "Simulate",
    "Suppr.": "Del.",
    "Ta methode de calcul": "Your calculation method",
    "Tableau de bord": "Dashboard",
    "Tes matieres": "Your subjects",
    "Teste differents scenarios de notes": "Test different grade scenarios",
    "Tout pres": "Almost there",
    "Toutes les previsions": "All forecasts",
    "Total coefficients :": "Total coefficients:",
    "Tu peux les entrer maintenant ou passer directement au tableau de bord.": "You can enter them now or go straight to the dashboard.",
    "Type d'epreuve": "Assessment type",
    "Valider la formule": "Save formula",
    "Ven": "Fri",
    "Vider le jour": "Clear day",
    "de chaque matiere et coche tes": "for each subject and check your",
    "jour(s) valide(s)": "valid day(s)",
    "matieres fortes": "strong subjects",
    "A rattraper": "To catch up",
    "Apercu en direct": "Live preview",
    "Aucune interrogation": "No quizzes",
    "Aucune note saisie pour le moment": "No grades entered yet",
    "Aucune note saisie pour l'instant.": "No grades entered yet.",
    "Aucune seance prevue pour cette journee": "No session planned for this day",
    "Creer ma formule": "Create my formula",
    "Compose ta propre regle bloc par bloc": "Build your own rule block by block",
    "Base avec coefficients ou pourcentages": "Base with coefficients or percentages",
    "Ponderation / Examen": "Weighting / Exam",
    "Ponderation / Examen final": "Weighting / Final exam",
    "Modele Interrogations et Devoirs": "Quizzes and Tests model",
    "Moy. Interrogations": "Quiz average",
    "Moy. Interrogations en": "Quiz average in",
    "Examen": "Exam",
    "TP / Projet": "Lab / Project",
    "Interrogation": "Quiz",
    "Interrogation (nombre libre)": "Quiz (unlimited number)",
    "1 note max": "1 grade max",
    "Matiere isolee": "Single subject",
    "Moyenne =": "Average =",
    "Nombre ou ponderation :": "Number or weight:",
    "Operateur :": "Operator:",
    "Parenthese :": "Parenthesis:",
    "Remplacer par :": "Replace with:",
    "+ Moy. Interrogations": "+ Quiz average",
    "+ Examen": "+ Exam",
    "+ TP / Projet": "+ Lab / Project",
    "+ Operateur": "+ Operator",
    "+ Nombre": "+ Number",
    "Retirer dernier": "Remove last",
    "Notes test : Interros =": "Test notes: Quizzes =",
    ", Devoir 1 =": ", Test 1 =",
    ", Devoir 2 =": ", Test 2 =",
    ", Examen =": ", Exam =",
    "Termine !": "Done!",
    "Utilise le formulaire a droite ou clique sur « Generer la semaine » pour repartir tes revisions selon tes matieres prioritaires.": "Use the form on the right or click \"Generate week\" to spread your revision according to your priority subjects.",
    "Nom de la matiere (ex: Algorithmique, Economie)": "Subject name (e.g. Algorithms, Economics)",
    "Ex: 14.5": "E.g. 14.5",
    "Ex: Exercices sur les fonctions, Fiche chapitre 3": "E.g. Exercises on functions, Chapter 3 sheet",
    "Nouvelle matiere": "New subject",
    "Exporter en JSON": "Export as JSON",
    "Importer un fichier JSON": "Import a JSON file",
    "Suivant": "Next",
    "Avancer d'un jour": "Move one day earlier",
    "Reporter au lendemain": "Move to tomorrow",
    "Modifier": "Edit",
    "Supprimer": "Delete",
    "Changer la couleur": "Change color",
    "Sections principales": "Main sections",
    "Serveur injoignable. Lance serveur.py puis recharge la page.": "Server unreachable. Start serveur.py then reload the page.",
    "Serveur injoignable.": "Server unreachable.",
    "Action refusee par le serveur.": "The server refused this action.",
    "Sauvegarde JSON exportee.": "JSON backup exported.",
    "Sauvegarde restauree.": "Backup restored.",
    "Aucune sauvegarde disponible.": "No backup available.",
    "Charger l'exemple ?": "Load the sample?",
    "Ton travail actuel (matieres, notes, planning, formule) sera remplace par l'exemple. Une sauvegarde sera creee et tu pourras la restaurer juste apres.": "Your current work (subjects, grades, planner, formula) will be replaced by the sample. A backup will be created and you can restore it right after.",
    "Tes donnees precedentes sont sauvegardees et peuvent etre restaurees.": "Your previous data is saved and can be restored.",
    "Restaurer mes donnees": "Restore my data",
    "Restaurer": "Restore",
    "Restaurer la sauvegarde": "Restore the backup",
    "Fermer": "Close",
    "Simulation reinitialisee.": "Simulation reset.",
    "Impossible de lire ce fichier JSON.": "Could not read this JSON file.",
    "Rouvrir l'assistant de configuration ?": "Reopen the setup wizard?",
    "Tu pourras ajuster ta methode de calcul, tes matieres, leurs coefficients et ton objectif sans perdre tes notes.": "You can adjust your calculation method, subjects, coefficients and target without losing your grades.",
    "Parentheses a verifier": "Check the parentheses",
    "Formule active : Modele par defaut": "Active formula: Default model",
    "Formule active : Ponderation / Examen final": "Active formula: Weighting / Final exam",
    "Formule active : Ma formule": "Active formula: My formula",
    "Formule active : Modele par defaut • Brouillon non enregistre": "Active formula: Default model • Unsaved draft",
    "Formule active : Ponderation / Examen final • Brouillon non enregistre": "Active formula: Weighting / Final exam • Unsaved draft",
    "Formule active : Ma formule • Brouillon non enregistre": "Active formula: My formula • Unsaved draft",
    "Revenir a la formule active": "Back to active formula",
    "Remplacer le brouillon ?": "Replace the draft?",
    "Ton brouillon actuel n'est pas enregistre. La formule active restera celle qui calcule tes moyennes tant que tu ne valides pas.": "Your current draft is not saved. The active formula will keep calculating your averages until you save.",
    "Erreur serveur inattendue.": "Unexpected server error.",
    "Route API inconnue.": "Unknown API route.",
    "Matiere introuvable.": "Subject not found.",
    "Saisis une note comprise entre 0 et 20.": "Enter a grade between 0 and 20.",
    "La formule ne peut pas etre evaluee. Verifie les blocs et parentheses.": "The formula cannot be evaluated. Check the blocks and parentheses.",
    "Indique un nom et un coefficient superieur a 0.": "Enter a name and a coefficient greater than 0.",
    "Garde au moins une matiere.": "Keep at least one subject.",
    "Exemple charge.": "Sample loaded.",
    "Objectif invalide.": "Invalid target.",
    "Formule enregistree.": "Formula saved.",
    "Formule par defaut retablie.": "Default formula restored.",
    "Matiere supprimee.": "Subject deleted.",
    "Note enregistree.": "Grade saved.",
    "Note ajoutee.": "Grade added.",
    "Note supprimee.": "Grade deleted.",
    "Espace configure.": "Setup complete.",
    "Fichier JSON non reconnu.": "Unrecognized JSON file.",
    "Sauvegarde importee.": "Backup imported.",
    "Seance ajoutee au planning.": "Session added to the planner.",
    "Seance mise a jour.": "Session updated.",
    "Seance retiree.": "Session removed.",
    "Journee videe.": "Day cleared.",
    "Programme hebdomadaire genere selon tes priorites.": "Weekly program generated based on your priorities.",
    "Nouvelles cibles par matiere appliquees.": "New subject targets applied.",
    "Questions courtes et verification des formules ou notions essentielles.": "Short questions and review of essential formulas or concepts.",
    "Revoir le cours, refaire les exemples types et verifier les erreurs frequentes.": "Review the lesson, redo the typical examples and check frequent mistakes.",
};

/* --- Fragments : phrases contenant des valeurs dynamiques --- */
const FRAGMENTS = [
    ["Avec ta moyenne actuelle de ", "With your current average of "],
    [", meme en obtenant 20/20 sur les epreuves restantes (18/20 maximum sur les devoirs de Francais, Histoire-Geographie, Philosophie et EPS), tu ne peux pas depasser ", ", even with 20/20 on the remaining assessments (18/20 maximum on tests in French, History-Geography, Philosophy and PE), you cannot exceed "],
    ["sur les devoirs de Francais, Histoire-Geographie, Philosophie et EPS", "on tests in French, History-Geography, Philosophy and PE"],
    ["Plafond 18/20 applique sur les devoirs en ", "The 18/20 cap applied to tests in "],
    ["Plafond 18/20 sur devoirs : ", "18/20 cap on tests: "],
    ["Francais, Histoire-Geographie, Philosophie, EPS", "French, History-Geography, Philosophy and PE"],
    [". Le surplus est reporte sur les autres matieres.", ". The excess is carried over to the other subjects."],
    ["Les prochaines notes cles te permettront d'atteindre ", "The next key grades will let you reach "],
    [". Ajoute tes notes ou explore les previsions et le simulateur What-If.", ". Add your grades or explore forecasts and the What-If simulator."],
    [". Commence par les matieres affichees ci-dessous.", ". Start with the subjects shown below."],
    ["Entrainement sur les points cles pour viser ", "Practice on key points to aim for "],
    ["Simulation en conditions reelles avant ", "Practice under real conditions before "],
    ["Une note existe deja pour ", "A grade already exists for "],
    ["Nouvel objectif fixe a ", "New target set to "],
    ["Nouvelle couleur attribuee a ", "New color assigned to "],
    ["Programme hebdomadaire genere", "Weekly program generated"],
    ["Seance deplacee au ", "Session moved to "],
    ["Exercices cibles : ", "Targeted exercises: "],
    ["Fiche methode et revision : ", "Method sheet and revision: "],
    ["Sujet type chronometre : ", "Timed practice test: "],
    ["Consolidation rapide : ", "Quick consolidation: "],
    ["Maximum atteignable : ", "Maximum achievable: "],
    ["Ta moyenne actuelle (", "Your current average ("],
    [") depasse ton objectif de ", ") is above your target by "],
    ["de moyenne en interrogations en ", " average in quizzes in "],
    ["Aucune interrogation saisie en ", "No quiz entered for "],
    ["Objectif fixe a ", "Target set at "],
    [" point(s) au-dessus de la cible", " point(s) above the target"],
    [" point(s) sous la cible", " point(s) below the target"],
    [" note(s) enregistree(s)", " grade(s) recorded"],
    ["Tu es a ", "You are at "],
    ["Pour viser ", "To reach "],
    ["Moy. Interrogations en ", "Quiz average in "],
    ["Programme du ", "Schedule for "],
    ["les devoirs en ", "tests in "],
    ["les interrogations", "quizzes"],
    ["sur les devoirs de ", "on tests in "],
    ["Passer a ", "Switch to "],
    ["Il te manque ", "You are missing "],
    [" pour atteindre ", " to reach "],
    ["). Valider remplacera l'ancienne valeur.", "). Saving will replace the old value."],
    ["Moy. Interrogations ", "Quiz average "],
    ["Objectif atteint (", "Target reached ("],
    ["Devoirs max", "Tests max"],
    ["au Devoir ", "on Test "],
    ["(Actuel : ", "(Current: "],
    ["Interrogations (", "Quizzes ("],
    ["• Moyenne : ", "• Average: "],
    ["• Moy : ", "• Avg.: "],
    ["Saisi (", "Entered ("],
    ["Ecart de ", "Gap of "],
    ["Action inconnue : ", "Unknown action: "],
    ["Nouvelle couleur attribuee", "New color assigned"],
    ["sur les devoirs", "on tests"],
    ["avant ", "before "],
    ["viser ", "aim for "],
    ["Examen mis a jour", "Exam updated"],
    [" mis a jour", " updated"],
    ["Remplacer ", "Replace "],
    ["Ouvrir ", "Open "],
    ["Interrogation ", "Quiz "],
    ["(objectif ", "(target "],
    ["Examen (", "Exam ("],
    ["Devoirs ", "Tests "],
    ["Devoir ", "Test "],
    [" jan", " Jan"],
    [" fevr", " Feb"],
    [" mars", " Mar"],
    [" avr", " Apr"],
    [" juin", " June"],
    [" juil", " July"],
    [" aout", " Aug"],
    [" sept", " Sept"],
    [" oct", " Oct"],
    [" nov", " Nov"],
    [" dec", " Dec"],
    [" mai", " May"],
    [" % termine", "% complete"],
    ["% fait", "% done"],
    [", il faut viser ", ", you need to aim for "],
    [", il faut ", ", you need "],
    [" en ", " in "],
    [" de ", " in "],
    [" au ", " on "],
];

const FRAGMENTS_TRIE = [...FRAGMENTS].sort((a, b) => b[0].length - a[0].length);
const FRAGMENTS_INV = FRAGMENTS.map(([fr, en]) => [en, fr])
    .sort((a, b) => b[0].length - a[0].length);
const EXACT_INV = {};
for (const [fr, en] of Object.entries(EXACT)) {
    if (!(en in EXACT_INV)) EXACT_INV[en] = fr;
}

function traduireChaine(valeur, versAnglais) {
    if (typeof valeur !== 'string') return valeur;
    const m = valeur.match(/^(\s*)([\s\S]*?)(\s*)$/);
    if (!m || !m[2]) return valeur;
    const centre = m[2];
    // Correspondance exacte sur le texte tronque, sinon remplacement des
    // fragments sur la chaine complete : les fragments en debut/fin de
    // noeud (ex. "Pour viser ", " pour atteindre ") gardent leurs espaces.
    if (versAnglais && centre in EXACT) return m[1] + EXACT[centre] + m[3];
    if (!versAnglais && centre in EXACT_INV) return m[1] + EXACT_INV[centre] + m[3];
    let out = valeur;
    const fragments = versAnglais ? FRAGMENTS_TRIE : FRAGMENTS_INV;
    for (const [source, cible] of fragments) {
        if (out.includes(source)) out = out.split(source).join(cible);
    }
    return out;
}

function noeudAPresaire(node) {
    const parent = node.parentElement;
    if (!parent) return true;
    const tag = parent.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA') return true;
    return Boolean(parent.closest && parent.closest('[data-no-translate]'));
}

let enCours = false;

export function appliquerTraductions(racine = document) {
    const versAnglais = langue === 'en';
    enCours = true;
    try {
        const doc = racine.nodeType === 9 ? racine : racine.ownerDocument;
        if (!doc || !doc.body) return;
        const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
                if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
                return noeudAPresaire(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
            }
        });
        const noeuds = [];
        while (walker.nextNode()) noeuds.push(walker.currentNode);
        for (const node of noeuds) {
            const traduit = traduireChaine(node.nodeValue, versAnglais);
            if (traduit !== node.nodeValue) node.nodeValue = traduit;
        }
        const elements = [];
        if (racine.nodeType === 1 && racine.matches && racine.matches('[placeholder], [title], [aria-label]')) {
            elements.push(racine);
        }
        racine.querySelectorAll?.('[placeholder], [title], [aria-label]').forEach(el => elements.push(el));
        for (const el of elements) {
            if (el.closest && el.closest('[data-no-translate]')) continue;
            for (const attr of ['placeholder', 'title', 'aria-label']) {
                const valeur = el.getAttribute(attr);
                if (!valeur) continue;
                const traduit = traduireChaine(valeur, versAnglais);
                if (traduit !== valeur) el.setAttribute(attr, traduit);
            }
        }
        if (doc.title) {
            const titre = traduireChaine(doc.title, versAnglais);
            if (titre !== doc.title) doc.title = titre;
        }
    } finally {
        enCours = false;
    }
}

export function majBoutonLangue() {
    const label = document.getElementById('lang-switch-label');
    const bouton = document.getElementById('lang-switch-btn');
    if (label) label.textContent = langue === 'en' ? 'FR' : 'EN';
    if (bouton) {
        bouton.title = langue === 'en' ? 'Switch to French' : 'Passer en anglais';
        bouton.setAttribute('aria-label', bouton.title);
    }
}

export function setLangue(nouvelle) {
    if (nouvelle !== 'fr' && nouvelle !== 'en') return;
    langue = nouvelle;
    langueChoisie = true;
    try { localStorage.setItem(CLEF_STOCKAGE, langue); } catch (e) { /* ignore */ }
    document.documentElement.lang = langue;
    majBoutonLangue();
    appliquerTraductions(document);
}

let observateur = null;
let minuteur = null;

export function initTraductions() {
    document.documentElement.lang = langue;
    majBoutonLangue();
    appliquerTraductions(document);
    if (observateur || !document.body) return;
    observateur = new MutationObserver(() => {
        if (enCours) return;
        clearTimeout(minuteur);
        minuteur = setTimeout(() => appliquerTraductions(document), 0);
    });
    observateur.observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['placeholder', 'title', 'aria-label']
    });
}
