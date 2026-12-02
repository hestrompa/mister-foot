// Terras e clubes inventados dos campeonatos estrangeiros (Espanha, Inglaterra, Itália, Alemanha e França).
// Qualquer semelhança com um clube real é coincidência.

export interface NomesLiga {
  terras: readonly string[]
  padroes: readonly string[]
  estadios: readonly string[]
  /** Nomes e apelidos dos jogadores da casa. */
  nomes: readonly string[]
  apelidos: readonly string[]
  /** Regiões (para os dérbis), com "de". */
  regioes: { nome: string; de: string }[]
}

export const NOMES_LIGA: Record<string, NomesLiga> = {
  ES: {
    terras: [
      'Valdemora', 'Riosierra Alta', 'Castromayor', 'Puertollano del Mar', 'Villacerro', 'Montenegrillo', 'Alcarreña',
      'San Albar', 'Torrelobos', 'Navalmoral Nuevo', 'Peñaroja', 'Fuentesauco', 'Almendral', 'Robledal', 'Cabrales Bajo',
      'Santaclara del Río', 'Villaverde Alto', 'Olmedilla', 'Arenales', 'Campoalto', 'Ribadesella Vieja', 'Hontanar',
      'Villafranca del Cierzo', 'Portalegre de Castilla', 'Mirabel', 'Sotoreal', 'Calahonda', 'Torrevieja Alta',
      'Encinar', 'Valdepeña Nueva', 'Moraleda', 'Aguaviva', 'Barrancal', 'Cerromar', 'Lomas del Sur', 'Valderas',
    ],
    padroes: ['Real {T}', '{T} CF', 'Atlético {T}', 'CD {T}', 'UD {T}', 'SD {T}', 'Deportivo {T}', 'Racing {T}', 'Unión {T}', 'Sporting {T}'],
    estadios: ['Estadio Municipal de {T}', 'Campo de La Vega', 'Estadio El Pinar', 'Nuevo Estadio de {T}', 'Campo Los Olivos', 'Estadio La Ribera'],
    nomes: ['Javier', 'Sergio', 'Álvaro', 'Pablo', 'Iker', 'Marcos', 'Unai', 'Adrián', 'Raúl', 'Hugo', 'Dani', 'Óscar', 'Jorge', 'Rubén', 'Carlos', 'Mikel', 'Asier', 'Nacho', 'Borja', 'Íñigo'],
    apelidos: ['García', 'Martínez', 'López', 'Sánchez', 'Romero', 'Navarro', 'Torres', 'Iglesias', 'Garrido', 'Ocaña', 'Valverde', 'Rubio', 'Lozano', 'Arrieta', 'Cabello', 'Pacheco', 'Salinas', 'Urrutia', 'Vidal', 'Moreno', 'Herrera', 'Castillo', 'Ortega', 'Delgado'],
    regioes: [
      { nome: 'Andaluzia', de: 'da Andaluzia' }, { nome: 'Castela', de: 'de Castela' }, { nome: 'Catalunha', de: 'da Catalunha' },
      { nome: 'Galiza', de: 'da Galiza' }, { nome: 'País Basco', de: 'do País Basco' }, { nome: 'Levante', de: 'do Levante' },
    ],
  },
  EN: {
    terras: [
      'Ashbury', 'Thornwick', 'Kingsbridge', 'Marlow Heath', 'Hollinsworth', 'Bramcote', 'Fenmouth', 'Copperfield',
      'Eastleigh Vale', 'Harrowgate', 'Millbrook', 'Oakhampton', 'Redcliffe', 'Stonehaven', 'Wexley', 'Northam',
      'Ravensby', 'Ellesmoor', 'Blackwater', 'Saltby', 'Chalkford', 'Whitmore', 'Dunstable Cross', 'Ironbridge Moor',
      'Lindhurst', 'Pennington', 'Hawksworth', 'Greywell', 'Ambleside Port', 'Coldstream Lea', 'Fairhaven', 'Brookmere',
      'Highcliffe', 'Moorgate', 'Sandleigh', 'Westcombe',
    ],
    padroes: ['{T} United', '{T} Town', '{T} City', '{T} Rovers', '{T} Athletic', '{T} Wanderers', '{T} Albion', '{T} FC', '{T} County', '{T} Rangers'],
    estadios: ['{T} Park', 'The Meadow', 'Station Road', 'Riverside Ground', '{T} Lane', 'Victoria Ground', 'The Old Mill'],
    nomes: ['Jack', 'Harry', 'Oliver', 'George', 'Callum', 'Liam', 'Ryan', 'Connor', 'Jamie', 'Ben', 'Tom', 'Owen', 'Alfie', 'Charlie', 'Josh', 'Lewis', 'Danny', 'Kieran', 'Mason', 'Reece'],
    apelidos: ['Whitfield', 'Ashdown', 'Thornton', 'Pembrey', 'Hollis', 'Marsh', 'Copley', 'Radford', 'Kettle', 'Bramwell', 'Fenwick', 'Gale', 'Walker', 'Clarke', 'Hughes', 'Turner', 'Barker', 'Fletcher', 'Holt', 'Sutton', 'Price', 'Lambert', 'Moss', 'Shaw'],
    regioes: [
      { nome: 'Noroeste', de: 'do Noroeste' }, { nome: 'Midlands', de: 'das Midlands' }, { nome: 'Yorkshire', de: 'do Yorkshire' },
      { nome: 'Londres', de: 'de Londres' }, { nome: 'Nordeste', de: 'do Nordeste' }, { nome: 'Sudoeste', de: 'do Sudoeste' },
    ],
  },
  IT: {
    terras: [
      'Valcastello', 'Montebruno', 'San Vitale', 'Roccalta', 'Pietrasanta Nuova', 'Borgoverde', 'Castelfiume', 'Lagonero',
      'Monteluce', 'Villafranca Sul Po', 'Torrebianca', 'Acquaviva Alta', 'Serravalle Nuova', 'Portoferro', 'Campolungo',
      'Rivalta', 'Collemare', 'Fontanella', 'Belvedere Marittimo', 'Sant\'Orso', 'Casalnero', 'Monterosso Basso',
      'Valdarno Nuovo', 'Pianalto', 'Ripalta', 'Castrovecchio', 'Malcesine Alta', 'Olmeto', 'Cervaro', 'Pontelungo',
      'Vigneto', 'Roccaforte', 'Selvapiana', 'Marinella', 'Querceto', 'Ardesio Nuovo',
    ],
    padroes: ['AC {T}', '{T} Calcio', 'US {T}', 'Sporting {T}', 'Atletico {T}', 'Virtus {T}', 'Real {T}', 'AS {T}', 'Pro {T}', 'Juventus {T}'],
    estadios: ['Stadio Comunale di {T}', 'Stadio dei Pini', 'Stadio del Mare', 'Arena {T}', 'Stadio San Rocco', 'Stadio della Vittoria'],
    nomes: ['Luca', 'Marco', 'Matteo', 'Davide', 'Simone', 'Andrea', 'Federico', 'Lorenzo', 'Riccardo', 'Paolo', 'Nicolò', 'Gianluca', 'Alessio', 'Stefano', 'Tommaso', 'Giacomo', 'Daniele', 'Emanuele', 'Filippo', 'Pietro'],
    apelidos: ['Bertolini', 'Castellani', 'Ferraro', 'Galbiati', 'Lombardo', 'Marchetti', 'Pellegrini', 'Rinaldi', 'Sartori', 'Vitale', 'Zanetti', 'Orsini', 'Bianchi', 'Colombo', 'Moretti', 'Barbieri', 'Fontana', 'Caruso', 'Mancuso', 'Gentile', 'Longo', 'Serra', 'Testa', 'Grasso'],
    regioes: [
      { nome: 'Lombardia', de: 'da Lombardia' }, { nome: 'Piemonte', de: 'do Piemonte' }, { nome: 'Toscana', de: 'da Toscana' },
      { nome: 'Lácio', de: 'do Lácio' }, { nome: 'Campânia', de: 'da Campânia' }, { nome: 'Sicília', de: 'da Sicília' },
    ],
  },
  DE: {
    terras: [
      'Altenbruck', 'Rheinfelden Nord', 'Hohenwald', 'Eisenach am See', 'Lindenberg', 'Kaltenbach', 'Mühlhausen Ost', 'Rotenburg',
      'Steinfurt', 'Weißenau', 'Grünwalde', 'Bergheim', 'Falkenstein', 'Ostermoor', 'Neustadt am Wald', 'Birkenau',
      'Wolfsheide', 'Sonnenfeld', 'Eichenrode', 'Hagenbach', 'Kirchdorf', 'Brunnstadt', 'Marienhöhe', 'Schwarzwasser',
      'Tannenberg', 'Holzkirchen Süd', 'Adlershof', 'Seewalde', 'Dornfeld', 'Ebersbach', 'Fichtenau', 'Löwenstadt',
      'Rosenheim Alt', 'Waldhausen', 'Kronach am Fluss', 'Hammerbach',
    ],
    padroes: ['FC {T}', 'SV {T}', 'VfB {T}', 'TSV {T}', 'Borussia {T}', 'Eintracht {T}', 'Fortuna {T}', 'SC {T}', '1. FC {T}', 'Union {T}'],
    estadios: ['Stadion am {T}', 'Waldstadion', 'Sportpark {T}', '{T} Arena', 'Stadion an der Brücke', 'Rheinpark'],
    nomes: ['Lukas', 'Jonas', 'Felix', 'Leon', 'Maximilian', 'Tim', 'Niklas', 'Jannik', 'Florian', 'Kai', 'Moritz', 'Tobias', 'Paul', 'Julian', 'Sebastian', 'Fabian', 'Marvin', 'Dennis', 'Lennart', 'Erik'],
    apelidos: ['Brenner', 'Hofmann', 'Kessler', 'Lindner', 'Achterberg', 'Ritter', 'Seidel', 'Vogt', 'Wendt', 'Krämer', 'Ostermann', 'Falk', 'Schröder', 'Neumann', 'Braun', 'Zimmermann', 'Hartmann', 'Lange', 'Werner', 'Krüger', 'Fuchs', 'Scholz', 'Bauer', 'Engel'],
    regioes: [
      { nome: 'Baviera', de: 'da Baviera' }, { nome: 'Renânia', de: 'da Renânia' }, { nome: 'Vale do Ruhr', de: 'do Vale do Ruhr' },
      { nome: 'Saxónia', de: 'da Saxónia' }, { nome: 'Norte', de: 'do Norte' }, { nome: 'Suábia', de: 'da Suábia' },
    ],
  },
  FR: {
    terras: [
      'Valmont', 'Saint-Aubin-sur-Mer', 'Montclair', 'Beauregard', 'Rochefort-le-Haut', 'Villeneuve-du-Lac', 'Clairvaux',
      'Pontrieux', 'Belleville-sur-Loire', 'Saint-Rémy', 'Champfleury', 'Aigues-Vives', 'Bourg-Neuf', 'Mirabeau',
      'Fontaine-l\'Étang', 'Châteaumont', 'Port-Joli', 'Montverdun', 'Sainte-Claire', 'Lavaur-les-Pins', 'Hautemer',
      'Bois-Colombe', 'Roquebrune-la-Vieille', 'Givenchy-le-Bas', 'Saint-Ours', 'Malbosc', 'Pierrelatte-Neuve', 'Vauclair',
      'Grandpré', 'Arcis', 'Beaulieu-sur-Rance', 'Corbières', 'Saint-Loup', 'Valfleuri', 'Mareuil', 'Courcelles',
    ],
    padroes: ['Olympique {T}', 'AS {T}', 'FC {T}', 'Stade {T}', 'Racing {T}', 'US {T}', 'SC {T}', 'Girondins de {T}', 'AJ {T}', 'En Avant {T}'],
    estadios: ['Stade Municipal de {T}', 'Stade de la Route', 'Stade des Pins', 'Parc de {T}', 'Stade du Moulin', 'Stade de la Mer'],
    nomes: ['Lucas', 'Hugo', 'Théo', 'Mathis', 'Enzo', 'Kylian', 'Antoine', 'Maxime', 'Bastien', 'Yanis', 'Rémi', 'Clément', 'Julien', 'Nathan', 'Louis', 'Benoît', 'Romain', 'Quentin', 'Adrien', 'Moussa'],
    apelidos: ['Lefèvre', 'Moreau', 'Garnier', 'Chevalier', 'Rousseau', 'Faure', 'Lemaire', 'Barbier', 'Delmas', 'Perrin', 'Marchand', 'Toussaint', 'Girard', 'Bonnet', 'Mercier', 'Blanc', 'Guerin', 'Fournier', 'Diallo', 'Traoré', 'Camara', 'Lambert', 'Roux', 'Fontaine'],
    regioes: [
      { nome: 'Île-de-France', de: 'da Île-de-France' }, { nome: 'Provença', de: 'da Provença' }, { nome: 'Bretanha', de: 'da Bretanha' },
      { nome: 'Norte', de: 'do Norte' }, { nome: 'Ródano', de: 'do Ródano' }, { nome: 'Aquitânia', de: 'da Aquitânia' },
    ],
  },
}
