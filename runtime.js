// 自由创作的虚拟时钟和积木解释器。浏览器负责计时、绘制、音效和输入。
(() => {
  'use strict';

  const scenes = { 森林: 'forest', 海边: 'sea', 星夜: 'night', 糖果: 'candy', 太空: 'space' };
  const messages = { 消息1: 'msg1', 消息2: 'msg2', 消息3: 'msg3' };
  const colors = { 紫色: '#8462fa', 粉色: '#f065a4', 蓝色: '#428bf2', 绿色: '#24b678', 橙色: '#ff902f' };
  const directions = { right: [80, 0], left: [-80, 0], up: [0, 66], down: [0, -66] };
  const controls = new Set(['loop', 'forever', 'ifStar', 'ifTouch', 'ifEdge', 'ifScore']);
  const clampX = x => Math.max(-200, Math.min(200, x));
  const clampY = y => Math.max(-126, Math.min(108, y));
  const gridX = col => (col - 2) * 80;
  const gridY = row => (1 - row) * 66 - 36;
  const layer = blocks => ({ blocks, cursor: 0, remaining: 0 });

  function create(project) {
    const state = {
      time: 0, scene: project.scene || 'forest', score: 0, collected: [],
      sprites: project.sprites.map(s => ({
        name: s.name, actor: s.actor, look: 0, x: clampX(s.x ?? 0), y: clampY(s.y ?? -36),
        size: s.size ?? 100, flip: !!s.flip, hidden: !!s.hidden,
        say: '', pen: false, ink: colors.紫色
      }))
    };
    const stars = (project.stars || []).map(([x, y]) => [gridX(x), gridY(y)]);
    const speakers = [];
    const scripts = [];
    project.sprites.forEach((sprite, index) => {
      sprite.scripts.forEach(({ event, blocks }, script) => {
        if (blocks.length) scripts.push({ index, script, event, blocks });
      });
    });

    // 每个脚本只有一份进度。再次收到相同事件时，连等待中的旧进度也会被替换。
    const tasks = new Map();
    function launch(event, index, due) {
      let started = 0;
      for (const key of scripts) {
        if (key.event !== event || (index != null && index !== key.index)) continue;
        tasks.delete(key);
        tasks.set(key, { key, due, stack: [layer(key.blocks)] });
        started++;
      }
      return started;
    }

    function fire(event, index) {
      return launch(event, index, state.time);
    }

    function earliest() {
      let next = null;
      for (const task of tasks.values()) {
        if (task.due !== Infinity && (!next || task.due < next.due)) next = task;
      }
      return next;
    }

    function tap() {
      let released = 0;
      for (const [key, task] of tasks) {
        if (task.due !== Infinity) continue;
        if (task.stack.length) task.due = state.time;
        else tasks.delete(key);
        released++;
      }
      return released;
    }

    function elapse(ms) {
      if (Number.isFinite(ms) && ms > 0) state.time += ms;
    }

    function stop() {
      tasks.clear();
    }

    // 走过的星星格仍可触发条件，多个角色共享同一份收集记录。
    function onStar(sprite) {
      if (sprite.hidden) return false;
      // 角色在边缘被截住后，往回走可能与格子中心错开半格。
      const i = stars.findIndex(([x, y]) => Math.abs(x - sprite.x) <= 40 && Math.abs(y - sprite.y) <= 33);
      if (i < 0) return false;
      if (!state.collected.includes(i)) state.collected.push(i);
      return true;
    }

    function move(sprite, x, y) {
      if (x !== sprite.x) sprite.flip = x < sprite.x;
      sprite.x = clampX(x);
      sprite.y = clampY(y);
      onStar(sprite);
    }

    function test(type, value, s) {
      switch (type) {
        case 'ifStar': return onStar(s);
        case 'ifEdge': return Math.abs(s.x) === 200 || s.y === 108 || s.y === -126;
        case 'ifScore': return state.score >= value;
        case 'ifTouch':
          return !s.hidden && state.sprites.some(other =>
            other !== s && !other.hidden &&
            Math.hypot(other.x - s.x, other.y - s.y) <= 0.28 * (s.size + other.size));
        default: return true;
      }
    }

    // 每次只执行一块积木或一格移动。循环本身也占一个时间片，不展开循环体。
    function step() {
      const task = earliest();
      if (!task) return null;
      const { key, stack } = task;
      const { index, script } = key;
      const s = state.sprites[index];
      const top = stack[stack.length - 1];
      const block = top.blocks[top.cursor];
      const { type, value } = block;
      const frame = { index, script, block, delay: 0 };
      state.time = Math.max(state.time, task.due);
      tasks.delete(key);
      function fail(error) {
        stop();
        return { ...frame, error };
      }

      let duration = 160;
      let repeat = 1;
      let enter = false;
      // 同一角色同时运行多个脚本时，其他脚本不会截断正在说的台词。
      if (type !== 'tap' && type !== 'wait' && !tasks.has(speakers[index])) s.say = '';

      if (Object.hasOwn(directions, type)) {
        repeat = value ?? 1;
        if (!Number.isInteger(repeat) || repeat < 1 || repeat > 5) return fail('走路的步数要在 1 到 5 之间哦。');
        const [dx, dy] = directions[type];
        move(s, s.x + dx, s.y + dy);
        duration = 420;
      } else if (controls.has(type)) {
        if (!Array.isArray(block.body) || !block.body.length) return fail('这里还是空的，放一块积木进去吧！');
        if (stack.length > 12) return fail('积木套得太深了，试试少套几层。');
        if (type === 'forever') repeat = Infinity;
        if (type === 'loop') {
          if (!Number.isSafeInteger(value) || value < 1) return fail('重复次数要是大于 0 的整数。');
          repeat = value;
        }
        enter = test(type, value, s);
      } else {
        switch (type) {
          case 'wait':
            if (!Number.isFinite(value) || value < 0 || value > 3600) return fail('请检查等待的秒数。');
            duration = Math.max(16, value * 1000);
            break;
          case 'tap': duration = Infinity; break;
          case 'stop': stop(); return frame;
          case 'broadcast':
            if (!Object.hasOwn(messages, value)) return fail('请选一条消息。');
            // 推迟一个很短的时间片，避免两个脚本互发消息让虚拟时钟停在原地。
            launch(messages[value], undefined, state.time + 16);
            break;
          case 'say':
            s.say = String(value ?? '');
            speakers[index] = key;
            duration = Math.min(3600, 1100 + s.say.length * 85);
            break;
          case 'sound': duration = 490; break;
          case 'note': duration = 280; break;
          case 'turn':
          case 'jump': duration = 480; break;
          case 'show': s.hidden = false; onStar(s); break;
          case 'hide': s.hidden = true; s.say = ''; break;
          case 'flip': s.flip = !s.flip; break;
          case 'size': s.size = value; break;
          case 'costume':
            s.look = (s.look + 1) % (project.sprites[index].costumes?.length || 1);
            break;
          case 'scene':
            if (!Object.hasOwn(scenes, value)) return fail('请选一个场景。');
            state.scene = scenes[value];
            break;
          case 'goX': move(s, value, s.y); duration = 420; break;
          case 'goY': move(s, s.x, value); duration = 420; break;
          case 'random': {
            let cell = Math.floor(Math.random() * 20);
            if (gridX(cell % 5) === s.x && gridY(Math.floor(cell / 5) - 1) === s.y) cell = (cell + 1) % 20;
            move(s, gridX(cell % 5), gridY(Math.floor(cell / 5) - 1));
            duration = 420;
            break;
          }
          case 'penDown': s.pen = true; break;
          case 'penUp': s.pen = false; break;
          case 'penColor':
            if (!Object.hasOwn(colors, value)) return fail('请选一种画笔颜色。');
            s.ink = colors[value];
            break;
          case 'erase': break; // 线条保存在舞台，由渲染端清空。
          case 'set':
          case 'add': {
            const next = type === 'set' ? value : state.score + value;
            if (!Number.isFinite(next)) return fail('请给分数填一个合适的数字。');
            state.score = next;
            break;
          }
          default: return fail('这块积木认不出来，换一块试试吧。');
        }
      }

      if (!top.remaining) top.remaining = repeat;
      if (--top.remaining === 0) top.cursor++;
      if (enter) stack.push(layer(block.body));
      while (stack.length && stack[stack.length - 1].cursor >= stack[stack.length - 1].blocks.length) stack.pop();
      // 广播可能已重启当前脚本，不能让旧进度覆盖新任务。
      if (!tasks.has(key) && (stack.length || type === 'tap')) {
        task.due = state.time + duration;
        tasks.set(key, task);
      }
      const next = earliest();
      if (next) frame.delay = Math.max(0, next.due - state.time);
      return frame;
    }

    return {
      state, fire, step, tap, stop, elapse,
      get pending() { return !!earliest(); },
      get waiting() {
        for (const task of tasks.values()) if (task.due === Infinity) return true;
        return false;
      }
    };
  }

  window.PlayRuntime = { create };
})();
