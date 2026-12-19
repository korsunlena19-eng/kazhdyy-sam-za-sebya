/* Каждый сам за себя — классы бойцов, оружие, характеристики */
(function (global) {
  'use strict';

  const SKIN = [0.99, 0.82, 0.30];

  global.GAME_CLASSES = [
    // ================= бесплатные =================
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
      projectileSpeed: 26, projectile: 'arrow',
      bars: { hp: 2, dmg: 2, spd: 4, rng: 5 },
      special: {
        type: 'volley', name: 'Тройной залп', desc: 'Три стрелы веером — трудно увернуться.',
        cooldown: 8, dur: 0.78, hitAt: 0.20, count: 3, gap: 0.12, spread: 0.17, damage: 11, speed: 24, projectile: 'arrow'
      },
      palette: {
        torso: [0.22, 0.46, 0.23], arms: [0.22, 0.46, 0.23], legs: [0.35, 0.28, 0.18], boots: [0.24, 0.17, 0.11],
        accent: [0.58, 0.38, 0.22], metal: [0.68, 0.68, 0.72], cloth: [0.30, 0.56, 0.28]
      }
    },

    // ================= платные (по возрастанию цены) =================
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
    },
    {
      id: 'samurai',
      name: 'Самурай',
      role: 'Мастер катаны',
      weapon: 'Катана',
      icon: '🥋',
      desc: 'Быстрый и точный фехтовальщик. Молниеносный рывок с ударом катаной решает исход дуэли.',
      cost: 18,
      hp: 165, speed: 6.0, damage: 14, range: 2.4, arc: 1.1,
      attackDur: 0.40, hitAt: 0.18, attackType: 'melee', attackStyle: 'slash',
      bars: { hp: 3, dmg: 3, spd: 4, rng: 3 },
      special: {
        type: 'dash', name: 'Вспышка клинка', desc: 'Мгновенный рывок сквозь врага с разящим ударом.',
        damage: 24, cooldown: 7, dur: 0.32, hitAt: 0.05, dist: 6.5, hitRadius: 1.35, invuln: true, knock: 3
      },
      palette: {
        torso: [0.36, 0.12, 0.14], arms: [0.36, 0.12, 0.14], legs: [0.16, 0.16, 0.20], boots: [0.10, 0.10, 0.12],
        accent: [0.95, 0.76, 0.28], metal: [0.72, 0.74, 0.80], cloth: [0.62, 0.12, 0.14]
      }
    },
    {
      id: 'slinger',
      name: 'Пращник',
      role: 'Метатель камней',
      weapon: 'Праща',
      icon: '🪨',
      desc: 'Обсыпает врага градом камней с расстояния. Частые удары компенсируют малый урон.',
      cost: 20,
      hp: 145, speed: 5.8, damage: 10, range: 16, arc: 0.3,
      attackDur: 0.50, hitAt: 0.26, attackType: 'ranged', attackStyle: 'shoot',
      projectileSpeed: 24, projectile: 'stone',
      bars: { hp: 2, dmg: 2, spd: 4, rng: 5 },
      special: {
        type: 'volley', name: 'Каменный залп', desc: 'Пять камней веером — попробуй увернись!',
        cooldown: 8, dur: 0.8, hitAt: 0.22, count: 5, gap: 0.07, spread: 0.15, damage: 8, speed: 22, projectile: 'stone'
      },
      palette: {
        torso: [0.45, 0.38, 0.22], arms: [0.45, 0.38, 0.22], legs: [0.30, 0.25, 0.18], boots: [0.20, 0.16, 0.11],
        accent: [0.62, 0.45, 0.25], metal: [0.60, 0.62, 0.62], cloth: [0.52, 0.56, 0.32]
      }
    },
    {
      id: 'reaper',
      name: 'Жнец',
      role: 'Сборщик душ',
      weapon: 'Коса',
      icon: '🌾',
      desc: 'Широкий взмах косы задевает всё вокруг. В вихре жатвы не спастись бегством.',
      cost: 22,
      hp: 160, speed: 5.4, damage: 17, range: 2.75, arc: 1.35,
      attackDur: 0.55, hitAt: 0.25, attackType: 'melee', attackStyle: 'slash',
      bars: { hp: 3, dmg: 3, spd: 3, rng: 3 },
      special: {
        type: 'whirl', name: 'Жатва', desc: 'Круговая коса сметает всё в радиусе.',
        damage: 25, cooldown: 9, dur: 0.85, hitAt: 0.32, radius: 3.3, knock: 5
      },
      palette: {
        torso: [0.16, 0.14, 0.19], arms: [0.16, 0.14, 0.19], legs: [0.12, 0.11, 0.15], boots: [0.07, 0.07, 0.09],
        accent: [0.55, 0.55, 0.62], metal: [0.62, 0.66, 0.72], cloth: [0.20, 0.16, 0.26]
      }
    },
    {
      id: 'guard',
      name: 'Стражник',
      role: 'Щит и алебарда',
      weapon: 'Алебарда и башенный щит',
      icon: '🛡️',
      desc: 'Держит оборону за большим щитом и достаёт врага длинной алебардой.',
      cost: 22,
      hp: 195, speed: 5.0, damage: 15, range: 3.3, arc: 0.6,
      attackDur: 0.58, hitAt: 0.26, attackType: 'melee', attackStyle: 'thrust',
      bars: { hp: 4, dmg: 3, spd: 2, rng: 4 },
      special: {
        type: 'lunge', name: 'Прорыв стражи', desc: 'Рывок с алебардой наперевес.',
        damage: 26, cooldown: 9, dur: 0.5, hitAt: 0.10, dist: 6.5, hitRadius: 1.6, knock: 6
      },
      palette: {
        torso: [0.30, 0.38, 0.46], arms: [0.30, 0.38, 0.46], legs: [0.28, 0.24, 0.20], boots: [0.18, 0.15, 0.12],
        accent: [0.90, 0.72, 0.30], metal: [0.70, 0.73, 0.78], cloth: [0.20, 0.34, 0.56]
      }
    },
    {
      id: 'tamer',
      name: 'Укротитель',
      role: 'Хлыст и характер',
      weapon: 'Боевая плеть',
      icon: '🪢',
      desc: 'Достаёт врага на расстоянии хлыста и не даёт подойти ближе.',
      cost: 24,
      hp: 165, speed: 5.6, damage: 13, range: 3.0, arc: 0.9,
      attackDur: 0.46, hitAt: 0.20, attackType: 'melee', attackStyle: 'slash',
      bars: { hp: 3, dmg: 2, spd: 4, rng: 4 },
      special: {
        type: 'whirl', name: 'Хлыст-вихрь', desc: 'Круговая плеть рассекает всё вокруг.',
        damage: 21, cooldown: 8, dur: 0.8, hitAt: 0.30, radius: 3.2, knock: 5
      },
      palette: {
        torso: [0.42, 0.30, 0.18], arms: [0.42, 0.30, 0.18], legs: [0.26, 0.22, 0.16], boots: [0.16, 0.13, 0.10],
        accent: [0.80, 0.62, 0.28], metal: [0.62, 0.60, 0.56], cloth: [0.52, 0.34, 0.20]
      }
    },
    {
      id: 'mace',
      name: 'Булавоносец',
      role: 'Тяжёлая броня',
      weapon: 'Шипастая булава',
      icon: '⚒️',
      desc: 'Крепкая броня и тяжёлая булава. Удар сокрушает землю под ногами врага.',
      cost: 26,
      hp: 205, speed: 4.9, damage: 22, range: 2.5, arc: 1.0,
      attackDur: 0.64, hitAt: 0.30, attackType: 'melee', attackStyle: 'slam',
      bars: { hp: 4, dmg: 4, spd: 2, rng: 2 },
      special: {
        type: 'slam', name: 'Сокрушение', desc: 'Сокрушительный удар булавой по земле.',
        damage: 28, cooldown: 10, dur: 0.85, hitAt: 0.42, radius: 2.9, reach: 1.5, armor: true, knock: 7
      },
      palette: {
        torso: [0.40, 0.32, 0.26], arms: [0.38, 0.31, 0.25], legs: [0.26, 0.21, 0.17], boots: [0.16, 0.13, 0.10],
        accent: [0.85, 0.66, 0.30], metal: [0.62, 0.58, 0.52], cloth: [0.50, 0.22, 0.14]
      }
    },
    {
      id: 'flail',
      name: 'Цепник',
      role: 'Буря на цепи',
      weapon: 'Боевой цеп',
      icon: '⛓️',
      desc: 'Раскручивает шипастый шар на цепи: удар медленный, зато сокрушительный.',
      cost: 26,
      hp: 185, speed: 5.1, damage: 18, range: 2.6, arc: 1.15,
      attackDur: 0.60, hitAt: 0.28, attackType: 'melee', attackStyle: 'slam',
      bars: { hp: 4, dmg: 3, spd: 3, rng: 3 },
      special: {
        type: 'whirl', name: 'Цепная буря', desc: 'Шипастый шар описывает круг и задевает всех рядом.',
        damage: 26, cooldown: 9, dur: 0.9, hitAt: 0.35, radius: 3.4, knock: 6
      },
      palette: {
        torso: [0.44, 0.34, 0.22], arms: SKIN, legs: [0.28, 0.22, 0.16], boots: [0.17, 0.13, 0.10],
        accent: [0.58, 0.20, 0.14], metal: [0.58, 0.60, 0.64], cloth: [0.36, 0.26, 0.16]
      }
    },
    {
      id: 'brawler',
      name: 'Кулачный боец',
      role: 'Гроза арены',
      weapon: 'Боевые рукавицы',
      icon: '🥊',
      desc: 'Никакого оружия — только быстрые кулаки и тяжёлые рукавицы. Серии ударов сыплются градом.',
      cost: 28,
      hp: 185, speed: 6.3, damage: 11, range: 1.9, arc: 1.0,
      attackDur: 0.30, hitAt: 0.12, attackType: 'melee', attackStyle: 'stab',
      bars: { hp: 3, dmg: 2, spd: 5, rng: 1 },
      special: {
        type: 'dash', name: 'Удар с разбега', desc: 'Разбег и мощный удар с плеча.',
        damage: 22, cooldown: 6, dur: 0.32, hitAt: 0.05, dist: 6.5, hitRadius: 1.35, invuln: true, knock: 6
      },
      palette: {
        torso: [0.72, 0.30, 0.16], arms: SKIN, legs: [0.20, 0.22, 0.30], boots: [0.12, 0.12, 0.16],
        accent: [0.92, 0.74, 0.30], metal: [0.70, 0.72, 0.76], cloth: [0.55, 0.18, 0.14]
      }
    },
    {
      id: 'javelineer',
      name: 'Копьеметатель',
      role: 'Метатель копий',
      weapon: 'Метательное копьё',
      icon: '🪶',
      desc: 'Швыряет копья с дальней дистанции. В ближнем бою полагается на скорость.',
      cost: 28,
      hp: 150, speed: 5.7, damage: 16, range: 17, arc: 0.3,
      attackDur: 0.70, hitAt: 0.34, attackType: 'ranged', attackStyle: 'shoot',
      projectileSpeed: 28, projectile: 'javelin',
      bars: { hp: 3, dmg: 3, spd: 4, rng: 4 },
      special: {
        type: 'volley', name: 'Град копий', desc: 'Четыре копья веером летят во врага.',
        cooldown: 9, dur: 0.8, hitAt: 0.24, count: 4, gap: 0.10, spread: 0.20, damage: 12, speed: 26, projectile: 'javelin'
      },
      palette: {
        torso: [0.30, 0.42, 0.34], arms: [0.30, 0.42, 0.34], legs: [0.32, 0.26, 0.18], boots: [0.20, 0.16, 0.11],
        accent: [0.88, 0.70, 0.32], metal: [0.74, 0.74, 0.78], cloth: [0.42, 0.56, 0.36]
      }
    },
    {
      id: 'priest',
      name: 'Жрец',
      role: 'Свет и исцеление',
      weapon: 'Посох света',
      icon: '✨',
      desc: 'Служитель света. В трудный момент исцеляет себя, возвращая силы для боя.',
      cost: 28,
      hp: 175, speed: 5.4, damage: 14, range: 2.4, arc: 1.0,
      attackDur: 0.52, hitAt: 0.24, attackType: 'melee', attackStyle: 'slash',
      bars: { hp: 4, dmg: 2, spd: 3, rng: 3 },
      special: {
        type: 'heal', name: 'Свет исцеления', desc: 'Восстанавливает 30% здоровья.',
        cooldown: 15, dur: 0.7, hitAt: 0.4, healFrac: 0.30
      },
      palette: {
        torso: [0.88, 0.86, 0.80], arms: [0.88, 0.86, 0.80], legs: [0.86, 0.84, 0.78], boots: [0.74, 0.64, 0.42],
        accent: [0.95, 0.78, 0.30], metal: [0.90, 0.80, 0.50], cloth: [0.94, 0.92, 0.86]
      }
    },
    {
      id: 'pyromancer',
      name: 'Пиромант',
      role: 'Повелитель огня',
      weapon: 'Огненный посох',
      icon: '🔥',
      desc: 'Поджигает врага огненным шаром. Взрыв достаёт даже тех, кто пытается убежать.',
      cost: 30,
      hp: 140, speed: 5.5, damage: 15, range: 2.4, arc: 1.0,
      attackDur: 0.50, hitAt: 0.22, attackType: 'melee', attackStyle: 'slash',
      bars: { hp: 2, dmg: 4, spd: 3, rng: 3 },
      special: {
        type: 'orb', name: 'Огненный шар', desc: 'Шар пламени взрывается при попадании.',
        damage: 26, cooldown: 9, dur: 0.7, hitAt: 0.28, speed: 15, explosionRadius: 2.8, knock: 6
      },
      palette: {
        torso: [0.52, 0.16, 0.12], arms: [0.52, 0.16, 0.12], legs: [0.22, 0.16, 0.14], boots: [0.12, 0.10, 0.10],
        accent: [0.98, 0.62, 0.18], metal: [0.86, 0.66, 0.30], cloth: [0.58, 0.14, 0.12]
      }
    },
    {
      id: 'crossbow',
      name: 'Арбалетчик',
      role: 'Точный выстрел',
      weapon: 'Тяжёлый арбалет',
      icon: '🎯',
      desc: 'Стреляет реже лучника, но болт бьёт очень больно. Хорош в бою на дистанции.',
      cost: 30,
      hp: 140, speed: 5.2, damage: 19, range: 17, arc: 0.3,
      attackDur: 0.80, hitAt: 0.42, attackType: 'ranged', attackStyle: 'shoot',
      projectileSpeed: 30, projectile: 'bolt',
      bars: { hp: 2, dmg: 4, spd: 2, rng: 5 },
      special: {
        type: 'volley', name: 'Тройной болт', desc: 'Три тяжёлых болта веером.',
        cooldown: 9, dur: 0.8, hitAt: 0.22, count: 3, gap: 0.12, spread: 0.12, damage: 14, speed: 28, projectile: 'bolt'
      },
      palette: {
        torso: [0.34, 0.30, 0.22], arms: [0.34, 0.30, 0.22], legs: [0.26, 0.22, 0.17], boots: [0.17, 0.14, 0.11],
        accent: [0.56, 0.40, 0.24], metal: [0.66, 0.66, 0.70], cloth: [0.46, 0.40, 0.26]
      }
    },
    {
      id: 'lumberjack',
      name: 'Дровосек',
      role: 'Два топора',
      weapon: 'Два топора',
      icon: '🪵',
      desc: 'Взмахивает двумя топорами по очереди: быстрые удары сыплются один за другим.',
      cost: 32,
      hp: 170, speed: 6.1, damage: 12, range: 2.05, arc: 1.1,
      attackDur: 0.32, hitAt: 0.14, attackType: 'melee', attackStyle: 'stab',
      bars: { hp: 3, dmg: 3, spd: 4, rng: 2 },
      special: {
        type: 'whirl', name: 'Лесоповал', desc: 'Два топора рубят всё вокруг.',
        damage: 23, cooldown: 8, dur: 0.85, hitAt: 0.30, radius: 3.1, knock: 5
      },
      palette: {
        torso: [0.62, 0.22, 0.16], arms: [0.62, 0.22, 0.16], legs: [0.26, 0.24, 0.20], boots: [0.16, 0.13, 0.10],
        accent: [0.88, 0.70, 0.34], metal: [0.68, 0.70, 0.74], cloth: [0.48, 0.16, 0.12]
      }
    },
    {
      id: 'breaker',
      name: 'Бронибой',
      role: 'Пробивает защиту',
      weapon: 'Клевец',
      icon: '⛏️',
      desc: 'Клевец пробивает даже глухой блок. Рывок с разбега наказывает любителей прятаться за щитом.',
      cost: 36,
      hp: 175, speed: 5.3, damage: 20, range: 2.45, arc: 0.8,
      attackDur: 0.56, hitAt: 0.26, attackType: 'melee', attackStyle: 'slash',
      bars: { hp: 3, dmg: 4, spd: 3, rng: 3 },
      special: {
        type: 'lunge', name: 'Пробой брони', desc: 'Рывок с клевцом пробивает блок.',
        damage: 24, cooldown: 9, dur: 0.45, hitAt: 0.08, dist: 5.5, hitRadius: 1.5, pierce: true, knock: 4
      },
      palette: {
        torso: [0.36, 0.34, 0.30], arms: [0.36, 0.34, 0.30], legs: [0.24, 0.21, 0.17], boots: [0.15, 0.13, 0.10],
        accent: [0.90, 0.66, 0.26], metal: [0.66, 0.64, 0.60], cloth: [0.44, 0.30, 0.18]
      }
    },
    {
      id: 'paladin',
      name: 'Паладин',
      role: 'Святой воин',
      weapon: 'Двуручный меч',
      icon: '⚜️',
      desc: 'Тяжёлый двуручный меч и крепкая броня. Святой удар сотрясает землю и сбивает с ног.',
      cost: 40,
      hp: 215, speed: 4.8, damage: 21, range: 2.6, arc: 1.15,
      attackDur: 0.68, hitAt: 0.32, attackType: 'melee', attackStyle: 'slash',
      bars: { hp: 5, dmg: 4, spd: 2, rng: 3 },
      special: {
        type: 'slam', name: 'Святой удар', desc: 'Мощный удар мечом о землю.',
        damage: 29, cooldown: 10, dur: 0.9, hitAt: 0.45, radius: 3.0, reach: 1.6, armor: true, knock: 7
      },
      palette: {
        torso: [0.76, 0.74, 0.68], arms: [0.72, 0.70, 0.64], legs: [0.42, 0.36, 0.28], boots: [0.26, 0.22, 0.17],
        accent: [0.95, 0.78, 0.30], metal: [0.80, 0.82, 0.86], cloth: [0.86, 0.84, 0.78]
      }
    }
  ];

  global.CLASS_BY_ID = {};
  for (const c of global.GAME_CLASSES) global.CLASS_BY_ID[c.id] = c;
})(window);
