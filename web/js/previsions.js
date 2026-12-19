/* Prévisions : objectifs par matière, écart restant et estimation
   de la note nécessaire sur la prochaine évaluation. */

import { escapeHtml, formaterMoyenne } from './utilitaires.js';

export function afficherPrevisions(etat, analyse) {
    const conteneur = document.getElementById('forecast-view');
    if (!conteneur) return;

    const cartes = etat.subjects.map(matiere => {
        const stats = analyse?.statsParMatiere?.[matiere.id];
        const moyenne = stats?.average ?? null;
        const objectif = etat.objectifs?.[matiere.id];
        const ecart = (objectif !== undefined && moyenne !== null)
            ? objectif - moyenne : null;

        let message = '';
        if (moyenne === null) {
            message = 'Ajoute des notes pour voir la prévision.';
        } else if (objectif === undefined || objectif === null) {
            message = `Moyenne actuelle : ${formaterMoyenne(moyenne)} / 20. Fixe un objectif pour voir l'écart.`;
        } else if (ecart > 0) {
            message = `Il te manque ${formaterMoyenne(ecart)} point(s) pour atteindre ton objectif de ${formaterMoyenne(objectif)}.`;
        } else {
            message = `Objectif atteint ! Tu es à ${formaterMoyenne(moyenne)} / 20 (objectif ${formaterMoyenne(objectif)}).`;
        }

        return `
        <article class="bg-slate-50 border border-slate-200 rounded-2xl p-4">
            <div class="flex items-start justify-between gap-2">
                <h3 class="font-extrabold">${escapeHtml(matiere.name)}</h3>
                <span class="text-[11px] font-bold bg-white border border-slate-200 rounded-full px-2 py-0.5">Coeff. ${matiere.weight}</span>
            </div>
            <p class="text-sm text-slate-600 mt-2">${message}</p>
            <form class="flex gap-2 mt-3" data-form="objectif" data-subject="${matiere.id}">
                <input type="number" min="0" max="20" step="0.25" value="${objectif ?? ''}" placeholder="Objectif /20" class="flex-1 rounded-xl border border-slate-300 px-3 py-2 bg-white">
                <button type="submit" class="px-3 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-colors">Définir</button>
                ${objectif !== undefined ? `<button type="button" data-action="delete-objectif" data-id="${matiere.id}" class="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition-colors">Retirer</button>` : ''}
            </form>
        </article>`;
    }).join('');

    conteneur.innerHTML = `
    <div class="space-y-4">
        <p class="text-sm text-slate-500">Fixe un objectif par matière : SchoolMap t'indique l'écart restant et si tu l'as déjà atteint avec ta moyenne actuelle.</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">${cartes}</div>
    </div>`;
}
