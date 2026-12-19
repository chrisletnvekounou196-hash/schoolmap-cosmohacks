/* Graphiques : barres CSS des moyennes par matière et répartition
   des points coefficientés. Aucune librairie externe. */

import { escapeHtml, formaterMoyenne, couleurPourMoyenne } from './utilitaires.js';

export function afficherGraphiques(etat, analyse) {
    const conteneur = document.getElementById('charts-view');
    if (!conteneur) return;

    const lignes = etat.subjects.map(matiere => {
        const stats = analyse?.statsParMatiere?.[matiere.id];
        const moyenne = stats?.average ?? null;
        const largeur = moyenne !== null ? Math.min(100, (moyenne / 20) * 100) : 0;
        const couleur = couleurPourMoyenne(moyenne);
        return `
        <div>
            <div class="flex justify-between text-sm mb-1">
                <span class="font-bold">${escapeHtml(matiere.name)} <span class="text-slate-400 font-semibold">(coeff. ${matiere.weight})</span></span>
                <span class="font-extrabold" style="color: ${couleur}">${moyenne !== null ? formaterMoyenne(moyenne) + ' / 20' : '-- / 20'}</span>
            </div>
            <div class="barre-moyenne"><div style="width: ${largeur}%; background: ${couleur}"></div></div>
        </div>`;
    }).join('');

    // Répartition des points coefficientés utiles à la moyenne générale.
    const totalPoints = etat.subjects.reduce((somme, matiere) => {
        const moy = analyse?.statsParMatiere?.[matiere.id]?.average;
        return somme + (moy !== null && moy !== undefined ? moy * matiere.weight : 0);
    }, 0);

    const repartition = etat.subjects.map(matiere => {
        const moy = analyse?.statsParMatiere?.[matiere.id]?.average;
        const points = moy !== null && moy !== undefined ? moy * matiere.weight : 0;
        const part = totalPoints > 0 ? (points / totalPoints) * 100 : 0;
        return `
        <div class="flex items-center gap-3">
            <span class="w-40 text-sm font-bold truncate">${escapeHtml(matiere.name)}</span>
            <div class="barre-moyenne flex-1"><div style="width: ${part}%; background: #2563eb"></div></div>
            <span class="w-24 text-right text-sm font-extrabold">${formaterMoyenne(points)} pts</span>
        </div>`;
    }).join('');

    conteneur.innerHTML = `
    <div class="space-y-8">
        <div>
            <h2 class="text-base font-extrabold mb-3">Moyennes par matière</h2>
            <div class="space-y-4">${lignes || '<p class="text-sm text-slate-400">Aucune matière.</p>'}</div>
        </div>
        <div>
            <h2 class="text-base font-extrabold mb-3">Points coefficientés (calcul de la moyenne générale)</h2>
            <div class="space-y-3">${repartition}</div>
            <p class="text-xs text-slate-500 mt-3">Moyenne générale = Σ (moyenne × coefficient) ÷ Σ des coefficients des matières avec une moyenne.</p>
        </div>
    </div>`;
}
