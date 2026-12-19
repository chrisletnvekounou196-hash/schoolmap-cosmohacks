export function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

export function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
}

/* Periodes selon l'organisation : codes internes T1/T2/T3 ou S1/S2,
   libelles explicites dans l'interface (Trimestre 1..., Semestre 1...). */
export function periodesOrganisation(organisation) {
    return organisation === 'semestre' ? ['S1', 'S2'] : ['T1', 'T2', 'T3'];
}

const LIBELLES_PERIODES = {
    T1: 'Trimestre 1',
    T2: 'Trimestre 2',
    T3: 'Trimestre 3',
    S1: 'Semestre 1',
    S2: 'Semestre 2'
};

export function libellePeriode(code) {
    return LIBELLES_PERIODES[code] ?? code;
}

export function periodeNormalisee(note, etat) {
    const codes = periodesOrganisation(etat?.organisation);
    if (codes.includes(note?.periode)) return note.periode;
    const correspondance = etat?.organisation === 'semestre'
        ? { T1: 'S1', T2: 'S1', T3: 'S2' }
        : { S1: 'T1', S2: 'T3' };
    return correspondance[note?.periode] ?? codes[0];
}

export function noteDansPeriodeActive(note, etat) {
    const codes = periodesOrganisation(etat?.organisation);
    const active = codes.includes(etat?.periodeActive) ? etat.periodeActive : codes[0];
    return periodeNormalisee(note, etat) === active;
}

export function refreshIcons() {
    globalThis.lucide?.createIcons();
}
