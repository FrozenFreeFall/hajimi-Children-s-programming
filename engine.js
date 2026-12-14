// 关卡、积木执行器和过关检查。场景只需按顺序播放 run 给出的每一步。
(() => {
  'use strict';

  const move = (type, value = 1) => ({ type, value });
  const loop = (value, ...body) => ({ type: 'loop', value, body });
  const ifStar = (...body) => ({ type: 'ifStar', body });
  const resetScore = () => ({ type: 'set', value: 0 });
  const point = () => ({ type: 'add', value: 1 });

  const levels = [
    {
      name: '森林寻宝', scene: 'forest', skill: '顺序执行',
      mission: '让小猫收集 3 颗星星，走到宝箱前吧！',
      hints: [
        '从小猫脚下数起，往右走几步能到宝箱呢？',
        '每走一格就会捡起那里的星星。让小猫一共向右走 4 步吧！'
      ],
      start: [0, 1], goal: [4, 1],
      tiles: [[0,1], [1,1], [2,1], [3,1], [4,1]],
      stars: [[1,1], [2,1], [3,1]],
      solution: [move('right', 4)]
    },
    {
      name: '蘑菇小径', scene: 'forest', skill: '改变方向',
      mission: '沿着拐弯的小路捡齐星星，找到宝箱。',
      hints: [
        '先向右走到第一个拐角，再看看小路通向哪里。',
        '从下往上走，用向上的箭头。试试向右、向上、向右，每次走 2 步。'
      ],
      start: [0, 2], goal: [4, 0],
      tiles: [[0,2], [1,2], [2,2], [2,1], [2,0], [3,0], [4,0]],
      stars: [[1,2], [2,1], [3,0]],
      solution: [move('right', 2), move('up', 2), move('right', 2)]
    },
    {
      name: '山谷回廊', scene: 'forest', skill: '规划路线',
      mission: '这次从右边出发，绕过山谷，带着全部星星去开宝箱。',
      hints: [
        '用手指先走一遍。小猫要先向左走 1 步，再往下走。',
        '走到底部后，向左走 2 步。往上走回最高处，就离宝箱差 1 步啦！'
      ],
      start: [4, 0], goal: [0, 0],
      tiles: [[4,0], [3,0], [3,1], [3,2], [2,2], [1,2], [1,1], [1,0], [0,0]],
      stars: [[3,1], [2,2], [1,0]],
      solution: [move('left'), move('down', 2), move('left', 2), move('up', 2), move('left')]
    },
    {
      name: '浪花台阶', scene: 'sea', skill: '重复执行', rule: 'loop',
      mission: '用重复积木走台阶，捡齐星星，到达宝箱。',
      hints: [
        '两级台阶形状一模一样。把走一级台阶的动作放进重复积木里。',
        '每一级都向右走 2 步，再向上走 1 步。把这两个动作一起重复 2 次！'
      ],
      start: [0, 2], goal: [4, 0],
      tiles: [[0,2], [1,2], [2,2], [2,1], [3,1], [4,1], [4,0]],
      stars: [[1,2], [2,1], [4,1]],
      solution: [loop(2, move('right', 2), move('up'))]
    },
    {
      name: '贝壳海湾', scene: 'sea', skill: '循环组合', rule: 'loop',
      mission: '用重复积木绕过两个海湾，集齐星星后到达宝箱。',
      hints: [
        '先找到中间最高的那颗星。小猫走到这里，正好绕完第一个海湾。',
        '先向左走 1 步，再向下走 2 步，向左走 1 步，向上走 2 步。',
        '把这 4 个动作一起放进重复积木里，重复 2 次。'
      ],
      start: [4, 0], goal: [0, 0],
      tiles: [[4,0], [3,0], [3,1], [3,2], [2,2], [2,1], [2,0], [1,0], [1,1], [1,2], [0,2], [0,1], [0,0]],
      stars: [[3,2], [2,0], [1,2]],
      solution: [loop(2, move('left'), move('down', 2), move('left'), move('up', 2))]
    },
    {
      name: '星星蹦床', scene: 'night', skill: '条件判断', rule: 'jump',
      mission: '用条件积木让小猫在每颗星星上跳一下，再去宝箱。',
      hints: [
        '星星被捡起来后，条件积木仍能认出脚下是星星格。',
        '每向右走 1 步就检查一次。如果脚下有星星，就跳一下。',
        '把向右走和条件积木放在一起重复 4 次，最后向上走 1 步。'
      ],
      start: [0, 1], goal: [4, 0],
      tiles: [[0,1], [1,1], [2,1], [3,1], [4,1], [4,0]],
      stars: [[1,1], [3,1], [4,1]],
      solution: [loop(4, move('right'), ifStar({ type: 'jump' })), move('up')]
    },
    {
      name: '星光计分员', scene: 'night', skill: '变量计分', rule: 'score',
      mission: '先把分数设为 0，每捡一颗星加 1 分，带着 3 分到宝箱。',
      hints: [
        '分数就像一个小口袋。先用设置分数的积木把它清零。',
        '每到一颗星星的位置，就在移动积木后面加一块分数加 1。',
        '向上、向右、向下，每次走 2 步就加 1 分。最后向右走 2 步。'
      ],
      start: [0, 2], goal: [4, 2],
      tiles: [[0,2], [0,1], [0,0], [1,0], [2,0], [2,1], [2,2], [3,2], [4,2]],
      stars: [[0,0], [2,0], [2,2]],
      solution: [resetScore(), move('up', 2), point(), move('right', 2), point(), move('down', 2), point(), move('right', 2)]
    },
    {
      name: '银河大冒险', scene: 'night', skill: '综合挑战', rule: 'all',
      mission: '分数清零，用循环走路，遇星星用条件加 1 分，带着 3 分到宝箱。',
      hints: [
        '先把分数设为 0。路上有些格子没有星星，什么时候应该加分呢？',
        '每走 1 步就检查脚下有没有星星。把加 1 分的积木放进条件积木。',
        '向右走和检查一起重复 4 次。向下走 2 步后，向左走和检查也一起重复 4 次。'
      ],
      start: [0, 0], goal: [0, 2],
      tiles: [[0,0], [1,0], [2,0], [3,0], [4,0], [4,1], [4,2], [3,2], [2,2], [1,2], [0,2]],
      stars: [[1,0], [4,0], [2,2]],
      solution: [
        resetScore(), loop(4, move('right'), ifStar(point())),
        move('down', 2), loop(4, move('left'), ifStar(point()))
      ]
    }
  ];

  const samples = [
    {
      name: '小猫打招呼', actor: 'cat', scene: 'forest', stars: [[3,1]],
      blocks: [
        { type: 'say', value: '你好呀！' }, { type: 'tap' }, { type: 'sound', value: '喵喵' },
        { type: 'jump' }, move('right'), ifStar({ type: 'say', value: '星星送给你！' })
      ]
    },
    {
      name: '海边舞会', actor: 'bunny', scene: 'sea',
      blocks: [
        { type: 'sound', value: '叮咚' },
        loop(2, move('left'), { type: 'jump' }, { type: 'wait', value: 0.5 }, move('right'), { type: 'turn' }),
        { type: 'sound', value: '欢呼' }
      ]
    },
    {
      name: '小熊画方框', actor: 'bear', scene: 'night',
      blocks: [
        move('left'), move('up'), { type: 'penDown' },
        move('right', 2), move('down', 2), move('left', 2), move('up', 2),
        { type: 'penUp' }, move('right'), move('down'), { type: 'jump' }
      ]
    }
  ];

  const directions = new Map([
    ['right', [1, 0]], ['left', [-1, 0]], ['up', [0, -1]], ['down', [0, 1]]
  ]);
  const actions = new Set(['wait', 'tap', 'say', 'sound', 'jump', 'turn', 'penDown', 'penUp']);
  const at = (pos, x, y) => pos[0] === x && pos[1] === y;
  const maxSteps = 300;
  const maxDepth = 12;

  // 记录真正执行到的动作，避免把没触发的条件分支当成完成了任务。
  const evidence = new WeakMap();

  function* run(blocks, level = null, freeStars = []) {
    let [x, y] = level ? level.start : [2, 1];
    let score = 0;
    let steps = 0;
    const stars = level?.stars || freeStars;
    const collected = new Set();
    const jumped = new Set();
    const scored = new Set();
    let repeated = false;
    let initialized = false;
    let failed = false;

    function frame(block, error) {
      const step = { block, x, y, score, collected: Array.from(collected) };
      if (error) {
        failed = true;
        step.error = error;
      }
      if (level?.rule) {
        evidence.set(step, { repeated, initialized, jumped: jumped.size, scored: scored.size });
      }
      return step;
    }

    // 每次移动一格、进入一次循环或判断一次条件，都有独立的高亮步骤。
    function* execute(list, depth, inLoop, checkedStar) {
      for (const block of list) {
        const type = block?.type;
        const value = Number(block?.value ?? 1);
        const direction = directions.get(type);
        const isLoop = type === 'loop';
        const count = direction || isLoop ? value : 1;
        if (!Number.isSafeInteger(count) || count < 1 || (direction && count > 5)) {
          yield frame(block, direction ? '走路的步数要在 1 到 5 之间哦。' : '重复次数要是大于 0 的整数。');
          return;
        }
        for (let i = 0; i < count; i++) {
          if (++steps > maxSteps) {
            yield frame(block, '程序超过 300 步了，试试减少重复次数。');
            return;
          }
          const star = stars.find(p => at(p, x, y));
          if (isLoop || type === 'ifStar') {
            if (depth >= maxDepth || !Array.isArray(block.body) || !block.body.length) {
              yield frame(block, depth >= maxDepth ? '积木套得太深了，试试少套几层。' : '这里还是空的，放一块积木进去吧！');
              return;
            }
            yield frame(block);
            if (isLoop || star) {
              yield* execute(block.body, depth + 1, inLoop || (isLoop && count > 1), isLoop ? checkedStar : star);
              if (failed) return;
            }
            continue;
          }

          if (direction) {
            const nx = x + direction[0];
            const ny = y + direction[1];
            const valid = level ? level.tiles.some(p => at(p, nx, ny)) : nx >= 0 && nx < 5 && ny >= 0 && ny < 3;
            if (!valid) {
              yield frame(block, level ? '前面没有路啦！检查一下方向和步数。' : '走到舞台边缘啦！换个方向试试。');
              return;
            }
            x = nx;
            y = ny;
            if (inLoop) repeated = true;
            const found = stars.find(p => at(p, x, y));
            if (found) collected.add(found);
          } else if (type === 'set' || type === 'add') {
            const nextScore = type === 'set' ? value : score + value;
            if (!Number.isFinite(nextScore)) {
              yield frame(block, '请给分数填一个合适的数字。');
              return;
            }
            score = nextScore;
            if (type === 'set') {
              initialized = score === 0 && collected.size === 0;
              scored.clear();
            } else if (initialized && star && value === 1 && (level?.rule !== 'all' || star === checkedStar)) {
              scored.add(star);
            }
          } else if (type === 'jump' && star && star === checkedStar) {
            jumped.add(star);
          } else if (!actions.has(type)) {
            yield frame(block, '这块积木认不出来，换一块试试吧。');
            return;
          }
          yield frame(block);
        }
      }
    }

    yield* execute(blocks, 0, false, null);
  }

  function judge(level, lastStep, blocks) {
    const retry = message => ({ ok: false, message });
    if (!lastStep) return retry('先放一块积木，再运行试试吧！');
    if (lastStep.error) return retry(lastStep.error);
    if (!level) return { ok: true, message: '作品播放完啦！' };
    if (!at(level.goal, lastStep.x, lastStep.y)) return retry('还没停在宝箱前，数数还要走几步？');
    const total = level.stars.length;
    const missing = total - lastStep.collected.length;
    if (missing) return retry(`还差 ${missing} 颗星星，看看哪里还没走到？`);

    // 若调用方复制过最后一帧，就按原积木重新检查一次执行轨迹。
    let proof = evidence.get(lastStep);
    if (level.rule && !proof && blocks) {
      for (const step of run(blocks, level)) {
        if (step.error) return retry(step.error);
        proof = evidence.get(step);
      }
    }
    if (['loop', 'all'].includes(level.rule) && !proof?.repeated) {
      return retry('把走路的积木放进重复积木里，至少重复 2 次吧！');
    }
    if (level.rule === 'jump' && proof?.jumped !== total) {
      return retry('让小猫每走到一颗星星，就用条件积木判断并跳一下。');
    }
    if (['score', 'all'].includes(level.rule)) {
      if (!proof?.initialized) return retry('捡第一颗星星之前，先把分数设为 0。');
      if (proof.scored !== total || lastStep.score !== total) {
        return retry(level.rule === 'all' ? '每走到一颗星星，用条件积木给分数加 1。' : '每到一颗星星就加 1 分，最后一共是 3 分。');
      }
    }
    return { ok: true, message: '星星集齐，宝箱打开啦！' };
  }

  window.Engine = { levels, run, judge, samples };
})();
