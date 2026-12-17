/* Каждый сам за себя — классы бойцов, оружие, характеристики */
(function (global) {
  'use strict';

  const SKIN = [0.99, 0.82, 0.30];

  global.GAME_CLASSES = [
    {
      id: 'sword',
      name: 'Мечник',
      role: 'Гладиатор',
      weapon: 'Клинок и круглый щит',
      icon: '⚔️',
      desc: 'Надёжный боец ближнего боя. Быстрый меч и щит, который принимает удары на себя.',
      cost: 0,
      hp: 170, speed: 5.6, damage: 15, range: 2.35, arc: 1.05,
      attackDur: 0.44, hitAt: 0.20, attackType: 'melee', attackStyle: 'slash',
      bars: { hp: 3, dmg: 3, spd: 4, rng: 2 },
      special: {
        type: 'whirl', name: 'Вихрь клинков', desc: 'Круговая атака вокруг себя — задевает всё, что рядом.',
        damage: 22, cooldown: 8, dur: 0.8, hitAt: 0.30, radius: 3.0, knock: 5
      },
      palette: {
        torso: [0.69, 0.15, 0.13], arms: [0.69, 0.15, 0.13], legs: [0.34, 0.25, 0.17], boots: [0.22, 0.15, 0.10],
        accent: [0.96, 0.78, 0.30], metal: [0.70, 0.73, 0.79], cloth: [0.86, 0.19, 0.15]
      }
    },
    {
      id: 'spear',
      name: 'Копейщик',
      role: 'Легионер',
      weapon: 'Длинное копьё',
      icon: '🔱',
      desc: 'Бьёт издалека и не подпускает врага. Укол копья достаёт там, где меч не дотянется.',
      cost: 0,
      hp: 180, speed: 5.2, damage: 14, range: 3.15, arc: 0.55,
      attackDur: 0.56, hitAt: 0.25, attackType: 'melee', attackStyle: 'thrust',
      bars: { hp: 3, dmg: 3, spd: 3, rng: 4 },
      special: {
        type: 'lunge', name: 'Таран', desc: 'Стремительный рывок вперёд с ударом копья.',
        damage: 28, cooldown: 9, dur: 0.5, hitAt: 0.10, dist: 6.5, hitRadius: 1.6, knock: 6
      },
      palette: {
        torso: [0.17, 0.33, 0.63], arms: [0.17, 0.33, 0.63], legs: [0.40, 0.30, 0.20], boots: [0.24, 0.17, 0.11],
        accent: [0.92, 0.64, 0.26], metal: [0.80, 0.64, 0.38], cloth: [0.24, 0.45, 0.80]
      }
    },
    {
      id: 'bow',
      name: 'Лучник',
      role: 'Стрелок',
      weapon: 'Боевой лук',
      icon: '🏹',
      desc: 'Лёгкий и быстрый. Осыпает врага стрелами с расстояния, но в ближнем бою уязвим.',
      cost: 0,
      hp: 135, speed: 5.9, damage: 13, range: 16, arc: 0.3,
      attackDur: 0.64, hitAt: 0.34, attackType: 'ranged', attackStyle: 'shoot',
      projectileSpeed: 26,
      bars: { hp: 2, dmg: 2, spd: 4, rng: 5 },
      special: {
        type: 'volley', name: 'Тройной залп', desc: 'Три стрелы веером — трудно увернуться.',
        cooldown: 8, dur: 0.78, hitAt: 0.20, count: 3, gap: 0.12, spread: 0.17, damage: 11, speed: 24
      },
      palette: {
        torso: [0.22, 0.46, 0.23], arms: [0.22, 0.46, 0.23], legs: [0.35, 0.28, 0.18], boots: [0.24, 0.17, 0.11],
        accent: [0.58, 0.38, 0.22], metal: [0.68, 0.68, 0.72], cloth: [0.30, 0.56, 0.28]
      }
    },
    {
      id: 'axe',
      name: 'Берсерк',
      role: 'Громила с топором',
      weapon: 'Боевой топор',
      icon: '🪓',
      desc: 'Медленный, но каждый удар топора отнимает много здоровья. В ярости не замечает боли.',
      cost: 8,
      hp: 195, speed: 5.0, damage: 23, range: 2.5, arc: 1.0,
      attackDur: 0.66, hitAt: 0.31, attackType: 'melee', attackStyle: 'slam',
      bars: { hp: 4, dmg: 4, spd: 3, rng: 2 },
      special: {
        type: 'slam', name: 'Раскол', desc: 'Сокрушительный удар топором по земле перед собой.',
        damage: 30, cooldown: 10, dur: 0.85, hitAt: 0.42, radius: 3.0, reach: 1.5, armor: true, knock: 7
      },
      palette: {
        torso: [0.52, 0.30, 0.16], arms: SKIN, legs: [0.30, 0.21, 0.14], boots: [0.22, 0.15, 0.10],
        accent: [0.62, 0.18, 0.12], metal: [0.62, 0.64, 0.68], cloth: [0.42, 0.24, 0.13]
      }
    },
    {
      id: 'daggers',
      name: 'Ассасин',
      role: 'Тень арены',
      weapon: 'Два кинжала',
      icon: '🗡️',
      desc: 'Самый быстрый боец. Молниеносные удары с двух рук и рывок сквозь противника.',
      cost: 12,
      hp: 145, speed: 6.7, damage: 9, range: 1.95, arc: 1.1,
      attackDur: 0.27, hitAt: 0.11, attackType: 'melee', attackStyle: 'stab',
      bars: { hp: 2, dmg: 2, spd: 5, rng: 1 },
      special: {
        type: 'dash', name: 'Теневой рывок', desc: 'Пронзить врага насквозь и оказаться за его спиной.',
        damage: 20, cooldown: 6, dur: 0.34, hitAt: 0.05, dist: 6.8, hitRadius: 1.35, invuln: true, knock: 3
      },
      palette: {
        torso: [0.14, 0.16, 0.23], arms: [0.14, 0.16, 0.23], legs: [0.11, 0.12, 0.17], boots: [0.07, 0.08, 0.11],
        accent: [0.16, 0.68, 0.64], metal: [0.82, 0.86, 0.90], cloth: [0.13, 0.50, 0.50]
      }
    },
    {
      id: 'hammer',
      name: 'Молотобоец',
      role: 'Живая крепость',
      weapon: 'Боевой молот',
      icon: '🔨',
      desc: 'Тяжёлая броня и огромный молот. Удар сбивает с ног и проламывает любую защиту.',
      cost: 16,
      hp: 220, speed: 4.6, damage: 28, range: 2.65, arc: 1.0,
      attackDur: 0.78, hitAt: 0.38, attackType: 'melee', attackStyle: 'slam',
      bars: { hp: 5, dmg: 5, spd: 2, rng: 2 },
      special: {
        type: 'quake', name: 'Землетрясение', desc: 'Удар по земле, от которого содрогается вся арена.',
        damage: 24, cooldown: 11, dur: 1.0, hitAt: 0.50, radius: 4.2, armor: true, knock: 9
      },
      palette: {
        torso: [0.38, 0.40, 0.45], arms: [0.34, 0.36, 0.41], legs: [0.26, 0.22, 0.18], boots: [0.17, 0.14, 0.12],
        accent: [0.88, 0.68, 0.24], metal: [0.68, 0.70, 0.74], cloth: [0.55, 0.20, 0.14]
      }
    }
  ];

  global.CLASS_BY_ID = {};
  for (const c of global.GAME_CLASSES) global.CLASS_BY_ID[c.id] = c;
})(window);
