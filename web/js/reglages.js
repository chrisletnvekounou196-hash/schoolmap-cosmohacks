/* Réglages : gestion des matières, export/import JSON et réinitialisation. */

import { escapeHtml } from './utilitaires.js';

export function afficherReglages(etat) {
    const conteneur = document.getElementById('settings-view');
    if (!conteneur) return;

    const cartes = etat.subjects.map(matiere => `
        <div class="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
            <span class="text-sm"><strong>${escapeHtml(matiere.name)}</strong> <span class="text-slate-500">· coefficient ${matiere.weight}</span></span>
            <button type="button" data-action="delete-subject" data-id="${matiere.id}" class="text-red-500 hover:text-red-700 font-extrabold px-2" title="Supprimer la matière">×</button>
        </div>`).join('');

    conteneur.innerHTML = `
    <div class="space-y-6">
        <div>
            <h2 class="text-base font-extrabold mb-3">Matières</h2>
            <div class="space-y-2 mb-3">${cartes || '<p class="text-sm text-slate-400">Aucune matière.</p>'}</div>
            <form id="add-subject-form" class="flex flex-wrap gap-2">
                <input id="new-subject-name" type="text" required placeholder="Nom de la matière" class="flex-1 min-w-[12rem] rounded-xl border border-slate-300 px-3 py-2">
                <input id="new-subject-weight" type="number" min="1" max="10" value="1" required class="w-24 rounded-xl border border-slate-300 px-3 py-2">
                <button type="submit" class="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold transition-colors">Ajouter</button>
            </form>
        </div>

        <div>
            <h2 class="text-base font-extrabold mb-3">Sauvegarde</h2>
            <div class="flex flex-wrap gap-2">
                <button type="button" data-action="export-state" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors">Exporter mes données</button>
                <label class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-bold cursor-pointer transition-colors">
                    Importer des données
                    <input id="import-file" type="file" accept="application/json,.json" class="hidden">
                </label>
                <button type="button" data-action="reset-all" class="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-sm font-bold transition-colors">Réinitialiser toutes les données</button>
            </div>
            <p class="text-xs text-slate-500 mt-3">L'exportation télécharge un fichier JSON contenant matières, notes, formule, objectifs et planning. L'importation remplace alors toutes les données actuelles de votre session.</p>
        </div>
    </div>`;
}

export function telechargerExport(etat) {
    const blob = new Blob(
        [JSON.stringify(etat, null, 2)],
        { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const lien = document.createElement('a');
    const jour = new Date().toISOString().slice(0, 10);
    lien.href = url;
    lien.download = `schoolmap_${jour}.json`;
    document.body.appendChild(lien);
    lien.click();
    lien.remove();
    URL.revokeObjectURL(url);
}
