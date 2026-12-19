/* Constantes partagées de l'interface : couleurs des matières,
   étiquettes des types d'évaluation et réglages du planning. */

export const COLOR_PRESETS = [
    { hex: '#0ea5e9', name: 'Bleu' },
    { hex: '#6366f1', name: 'Indigo' },
    { hex: '#a855f7', name: 'Violet' },
    { hex: '#ec4899', name: 'Rose' },
    { hex: '#f43f5e', name: 'Rouge' },
    { hex: '#f97316', name: 'Orange' },
    { hex: '#eab308', name: 'Jaune' },
    { hex: '#22c55e', name: 'Vert' },
    { hex: '#14b8a6', name: 'Sarcelle' },
    { hex: '#64748b', name: 'Ardoise' },
];

/* Libellés affichés pour chaque type d'évaluation. */
export const EVAL_LABELS = {
    interrogation: 'Interrogation',
    devoir1: 'Devoir 1',
    devoir2: 'Devoir 2',
    devoir3: 'Devoir 3',
    devoir4: 'Devoir 4',
    examen: 'Examen final',
    examen1: 'Examen 1',
    examen2: 'Examen 2',
    composition: 'Composition',
    oral: 'Oral',
    pratique: 'Travaux pratiques',
};

/* Réglages par défaut du générateur de planning de révisions. */
export const PLANNING_DEFAUT = {
    seancesParSemaine: 4,
    dureeMinutes: 60,
    heure: '18:00',
    jours: [0, 2, 4, 5], // lundi, mercredi, vendredi, samedi
};

export const COULEUR_DEFAUT = COLOR_PRESETS[0].hex;
