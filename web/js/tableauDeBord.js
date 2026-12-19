/* Tableau de bord : KPI (moyenne générale, objectif, prochaine éval)
   et cartes par matière avec barre de progression. */

import { escapeHtml, formaterMoyenne, couleurPourMoyenne } from './utilitaires.js';

export function afficherTableauDeBord(etat, analyse) {
    const kpiGeneral = document.getElementById('kpi-general');
    const kpiObjectif = document.getElementById('kpi-objectif');
    const kpiProchaine = document.getElementById('kpi-next-eval');
    const conteneur = document.getElementById('subjects-overview');
    const vide = document.getElementById('dashboard-empty');

    const moyenneGenerale = analyse?.moyenneGenerale ?? null;
    kpiGeneral.textContent = moyenneGenerale !== null
        ? `${formaterMoyenne(moyenneGenerale)} / 20`
        : '-- / 20';

    // Objectif général : moyenne pondérée des objectifs par matière.
    let sommeObjectifs = 0;
    let sommeCoeffs = 0;
    for (const matiere of etat.subjects) {
        const obj = etat.objectifs?.[matiere.id];
        if (obj !== null && obj !== undefined) {
            sommeObjectifs += Number(obj) * matiere.weight;
            sommeCoeffs += matiere.weight;
        }
    }
    kpiObjectif.textContent = sommeCoeffs > 0
        ? `${formaterMoyenne(sommeObjectifs / sommeCoeffs)} / 20`
        : '-- / 20';

    // Prochaine évaluation : première épreuve manquante de la formule active.
    const prochaine = trouverProchaineEvaluation(etat, analyse);
    kpiProchaine.textContent = prochaine || '—';

    const cartes = etat.subjects.map(matiere => {
        const stats = analyse?.statsParMatiere?.[matiere.id];
        const moyenne = stats?.average ?? null;
        const pourcentage = moyenne !== null ? Math.min(100, (moyenne / 20) * 100) : 0;
        const couleur = couleurPourMoyenne(moyenne);
        const objectif = etat.objectifs?.[matiere.id];
        return `
        <article class="carte-matiere bg-slate-50 border border-slate-200 rounded-2xl p-4">
            <div class="flex items-start justify-between gap-2">
                <h3 class="font-extrabold">${escapeHtml(matiere.name)}</h3>
                <span class="text-[11px] font-bold bg-white border border-slate-200 rounded-full px-2 py-0.5">Coeff. ${matiere.weight}</span>
            </div>
            <div class="mt-3 flex items-end justify-between">
                <span class="text-2xl font-extrabold" style="color: ${couleur}">${moyenne !== null ? formaterMoyenne(moyenne) + ' / 20' : '-- / 20'}</span>
                ${objectif !== undefined ? `<span class="text-xs font-bold text-slate-500">Objectif : ${formaterMoyenne(objectif)}</span>` : ''}
            </div>
            <div class="barre-moyenne mt-2"><div style="width: ${pourcentage}%; background: ${couleur}"></div></div>
            <p class="text-xs text-slate-500 mt-2">${stats?.interrogations?.length ?? 0} interrogation(s) · ${stats?.notes?.length ?? 0} note(s)</p>
        </article>`;
    }).join('');

    conteneur.innerHTML = cartes;
    const aucuneNote = (etat.grades || []).every(g => !analyse?.statsParMatiere?.[g.subjectId]?.average);
    vide.classList.toggle('hidden', !aucuneNote && etat.grades.length > 0);
}

function trouverProchaineEvaluation(etat, analyse) {
    const tokens = etat.formulaTokens || [];
    const variables = [...new Set(
        tokens.filter(b => b.type === 'var').map(b => b.var))];
    for (const matiere of etat.subjects) {
        const stats = analyse?.statsParMatiere?.[matiere.id];
        if (!stats) continue;
        for (const cle of variables) {
            if (cle === 'interro') continue;
            if (stats.evalMap?.[cle]?.value === null) {
                const libelle = cle.replace('devoir', 'Devoir ').replace('examen', 'Examen');
                return `${matiere.name} — ${libelle}`;
            }
        }
    }
    return null;
}
