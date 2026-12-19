/* Petits utilitaires partagés : échappement HTML, clonage, périodes. */

export function escapeHtml(texte) {
    return String(texte ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

export function deepClone(valeur) {
    return JSON.parse(JSON.stringify(valeur));
}

export function codesPeriodes(organisation) {
    return organisation === 'semestre' ? ['S1', 'S2'] : ['T1', 'T2', 'T3'];
}

export function premierePeriode(organisation) {
    return codesPeriodes(organisation)[0];
}

export function convertirPeriode(code, versOrganisation) {
    const cibles = codesPeriodes(versOrganisation);
    if (cibles.includes(code)) return code;
    const correspondance = versOrganisation === 'semestre'
        ? { T1: 'S1', T2: 'S1', T3: 'S2' }
        : { S1: 'T1', S2: 'T3' };
    return correspondance[code] || cibles[0];
}

export function periodeDeNote(note, etat) {
    const organisation = etat?.organisation;
    const code = note?.periode;
    if (codesPeriodes(organisation).includes(code)) return code;
    if (code) return convertirPeriode(code, organisation);
    return premierePeriode(organisation);
}

export function noteDansPeriodeActive(note, etat) {
    return periodeDeNote(note, etat) === etat?.periodeActive;
}

export function formaterMoyenne(valeur) {
    return valeur === null || valeur === undefined ? '--' : Number(valeur).toFixed(2);
}

export function couleurPourMoyenne(moyenne) {
    if (moyenne === null || moyenne === undefined) return '#64748b';
    if (moyenne >= 16) return '#16a34a';
    if (moyenne >= 12) return '#0d9488';
    if (moyenne >= 10) return '#ca8a04';
    return '#dc2626';
}
