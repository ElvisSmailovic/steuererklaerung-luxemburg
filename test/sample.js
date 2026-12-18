'use strict';
/* Erfundener Musterhaushalt für die Tests – keine echten Personen, Adressen oder Beträge. */
module.exports = {
  hh: { regime: 'married', etatCivil: 'marie', collective: true, A: { nom: 'Muster', prenom: 'Max', matricule: '1980010112345' }, B: { nom: 'Muster', prenom: 'Mia', matricule: '1982020212345' }, adresse: { numero: '1', rue: 'Rue Test', cp: 'L-1234', localite: 'Musterdorf' } },
  children: [{ nom: 'Muster', prenom: 'Kind1', naissance: '2015-03-01' }, { nom: 'Muster', prenom: 'Kind2', naissance: '2019-11-15' }],
  items: [
    { id: 1, type: 'salary', person: 'A', data: { brut: 72000, cotis: 8000, rts: 11000, fd: 891, lieu: 'Luxembourg' } },
    { id: 2, type: 'salary', person: 'B', data: { brut: 46000, cotis: 5200, rts: 3900 } },
    { id: 3, type: 'rental', person: 'AB', shareA: 50, data: { adresse: 'Rue de l\'Exemple 5', cp: 'L-9990', localite: 'Beispielstadt', acheve: '2016-05-01', achete: '2016-08-01', prix: 280000, fraisActe: 19000, terrain: 60000, loyers: 13200, garages: 1200, amortBase: 239000, amortRate: 2, banque: 'Bank X', dette: 150000, interets: 4100, gerance: 1100, impotFoncier: 60, fraisDTotal: 900 } },
    { id: 4, type: 'homeLoan', person: 'AB', shareA: 50, data: { banque: 'Bank Y', relation: 'Kauf', dette: 250000, interets: 7000, annee: 2018, habitation: 'Musterdorf', rue: 'Rue Test 1', localite: 'Musterdorf' } },
    { id: 5, type: 'consumerLoan', person: 'A', data: { creancier: 'Bank Z', relation: 'Auto', dette: 10000, interets: 330 } },
    { id: 6, type: 'insurance', person: 'A', data: { compagnie: 'Versicherung Eins', risque: 'Haftpflicht', prime: 180 } },
    { id: 7, type: 'insurance', person: 'AB', data: { compagnie: 'Versicherung Zwei', risque: 'Leben', prime: 1200 } },
    { id: 8, type: 'prevoyance', person: 'A', data: { compagnie: 'Vorsorge AG', montant: 3200 } },
    { id: 9, type: 'childcare', person: 'AB', data: { prestataire: 'Maison relais', mensuel: 300, mois: 12 } }
  ]
};
