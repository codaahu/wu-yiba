const game = document.getElementById('game')
const panel = document.getElementById('panel')
const attack = document.getElementById('attack')
const power = document.getElementById('power')
const notice = document.getElementById('notice')
const speaker = document.getElementById('speaker')
const levels = document.querySelectorAll('[data-level]')
const setup = document.getElementById('setup')
let choosingArena = false
let level = 1
let mode = 'home'
let cats = [newCat(), newCat()]
let remaining = 45
let lastFrame = performance.now()
let streak = 0
let best = 0
let activePointer = null
let messageTime = 0
let clash = null
let pending = null
let stats
let elapsed = 0
let resultDelay = 0

// 部分浏览器禁止本地文件存储，仍允许在本次页面内累计连胜
try {
    best = Number(localStorage.getItem('wu-yiba-best'))
} catch (error) {
    console.error('读取最高连胜失败', error)
}
document.getElementById('best').textContent = best

/**
 * 首页展示与每局开始时建立独立的猫咪状态
 * @author 何齐龙
 * @date 2026/12/30 10:14
 * @return 初始气势为 100，held 为负数表示没有蓄力
 */
function newCat() {
    return {
        hp: 100, rage: 0, held: -1, rest: 0, stun: 0, guard: false, idle: 0,
        hit: 0, shout: 0, say: 0, loss: 0, word: '', amount: 0,
        wait: .55, target: 0, observed: false, interrupt: false
    }
}

/**
 * 首页与再战按钮共用的开局入口
 * @author 何齐龙
 * @date 2026/12/30 10:14
 */
function startMatch() {
    unlockAudio()
    panel.close()
    game.dataset.scene = 'play'
    mode = 'fight'
    cats = [newCat(), newCat()]
    remaining = 45
    stats = {calls: 0, perfect: 0, steal: 0, quick: 0, lastTap: 0}
    pending = null
    clash = null
    activePointer = null
    messageTime = 1.25
    notice.textContent = '开吴！'
    lastFrame = performance.now()
    updateHud()
}

/**
 * 结算各类攻击、装聋反伤与过载自损，按实际损失积攒怒气
 * @author 何齐龙
 * @date 2026/12/30 10:14
 * @param side 受击方
 * @param amount 本次应扣气势
 */
function hurt(side, amount) {
    const cat = cats[side]
    cat.amount = Math.min(amount,cat.hp)
    cat.hp -= cat.amount
    cat.rage = Math.min(100,cat.rage + cat.amount)
    cat.hit = .3
    cat.loss = 1
    if (cat.hp === 0) {
        finish()
    }
}

/**
 * 结算放声时的装聋状态，蓄力叫需先等待同时出招判定结束
 * @author 何齐龙
 * @date 2026/12/30 10:14
 * @param move 攻击方、基础伤害、装聋状态和完美标志
 */
function resolveHit(move) {
    const target = cats[1 - move.side]
    let damage = move.damage
    if (move.guard) {
        if (damage === 3) {
            target.rage = Math.min(100,target.rage + 5)
            target.word = '没听见～'
            target.say = .65
            hurt(move.side,2)
            return
        }
        if (damage === 8) {
            damage = 4
        } else if (move.perfect) {
            damage = Math.round(damage * 1.2)
        }
    }
    hurt(1 - move.side,damage)
}

/**
 * 玩家按下与 AI 出招共用入口，满怒气时直接释放必杀
 * @author 何齐龙
 * @date 2026/12/30 10:14
 * @param side 出招方
 */
function press(side) {
    const cat = cats[side]
    if (mode !== 'fight' || cat.rest > 0 || cat.held >= 0) {
        return
    }
    cat.idle = 0
    cat.guard = false
    cat.say = 0
    if (cat.rage === 100) {
        cat.rage = 0
        cat.shout = .38
        cat.rest = 1.5
        cat.word = '吴！！！'
        cat.say = 1
        messageTime = 1.1
        notice.textContent = side ? '对手 · 吴法吴天' : '吴法吴天！'
        cry(side,'super')
        if (!side) {
            stats.calls++
        }
        hurt(1 - side,28)
        return
    }
    if (!side) {
        cats[1].observed = false
    }
    cat.held = 0
    cry(side,'hold')
}

/**
 * 松手或超时时按蓄力秒数依次判断过载、抢吴和对吴
 * @author 何齐龙
 * @date 2026/12/30 10:14
 * @param side 放声方
 */
function release(side) {
    const cat = cats[side]
    const other = cats[1 - side]
    const t = Math.round(cat.held * 1e6) / 1e6
    if (mode !== 'fight' || t < 0) {
        return
    }
    cat.held = -1
    cat.say = .58
    if (!side) {
        stats.calls++
        // 只记录实际听到的连续短叫，提供给对手选择装聋时机
        if (t < .25) {
            stats.quick = elapsed - stats.lastTap < 1.2 ? stats.quick + 1 : 1
            stats.lastTap = elapsed
        } else {
            stats.quick = 0
        }
    }
    if (t >= 2.2) {
        cat.word = '咳咳…'
        cat.rest = 2
        cat.stun = .8
        cry(side,'cough')
        hurt(side,5)
        return
    }

    cat.shout = .38
    cry(side,t < .25 ? 'short' : 'call')
    if (t < .25 && other.held >= .8 && other.held < 1.5) {
        quiet(1 - side)
        other.held = -1
        other.rest = .8
        other.stun = .8
        other.word = '……？'
        other.say = .8
        cat.rage = Math.min(100,cat.rage + 10)
        cat.rest = .5
        cat.word = '抢吴！'
        if (!side) {
            stats.steal++
        }
        hurt(1 - side,6)
        return
    }

    const perfect = t >= 1.5 && t < 1.8
    const strong = t >= .8 && t < 1.8
    const damage = t < .25 ? 3 : t < .8 ? 8 : t < 1.5 ? 15 : perfect ? 24 : 10
    cat.rest = t < .25 ? .5 : t < .8 ? .8 : t < 1.5 ? 1.2 : perfect ? 1.5 : 1.8
    cat.word = t < .25 ? '吴！' : t < .8 ? '老吴！' : t < 1.5 ? '老～吴！' : perfect ? '完美怒吼！' : '用力过猛…'
    if (perfect) {
        cat.rage = Math.min(100,cat.rage + 15)
        if (!side) {
            stats.perfect++
        }
    }
    const move = {side, damage, guard: other.guard, perfect, left: .15}
    if (!strong) {
        resolveHit(move)
    } else if (pending && pending.side !== side) {
        // 取消两次直接伤害，三个难度分别模拟不同点击速度
        pending = null
        clash = {left: 3, score: 0, next: .23}
        mode = 'clash'
        activePointer = null
        notice.textContent = '巅峰对吴！'
        for (const fighter of cats) {
            fighter.rest = 0
            fighter.say = 0
        }
    } else {
        pending = move
    }
}

/**
 * 处理玩家和电脑在拉锯阶段的快速短叫
 * @author 何齐龙
 * @date 2026/12/30 10:14
 * @param side 点击方
 */
function tap(side) {
    clash.score += side ? -1 : 1
    cats[side].shout = .38
    cats[side].word = '吴！'
    cats[side].say = .25
    cry(side,'short')
}

/**
 * 统一推进计时、动作、对吴及 AI，避免切到后台时继续扣血
 * @author 何齐龙
 * @date 2026/12/30 10:14
 * @param dt 经过的游戏秒数
 */
function advance(dt) {
    elapsed += dt
    if (mode === 'home') {
        return
    }
    for (const cat of cats) {
        cat.hit = Math.max(0,cat.hit - dt)
        cat.shout = Math.max(0,cat.shout - dt)
        cat.stun = Math.max(0,cat.stun - dt)
        cat.say -= dt
        cat.loss -= dt
    }
    if (mode === 'result') {
        for (const cat of cats) {
            if (cat.depart) {
                cat.walk = Math.max(0,.8 - resultDelay) / .8
            }
        }
        resultDelay -= dt
        if (resultDelay <= 0) {
            panel.showModal()
        }
        return
    }
    if (mode === 'clash') {
        clash.left -= dt
        clash.next -= dt
        if (clash.next <= 0 && clash.left > 0) {
            tap(1)
            clash.next = 1 / ([3,5,7][level] + Math.random())
        }
        if (clash.left <= 0) {
            const score = clash.score
            mode = 'fight'
            clash = null
            messageTime = 1.2
            notice.textContent = score === 0 ? '不分上下' : score > 0 ? '对吴胜利！' : '对吴落败'
            cats[1].wait = .6
            if (score !== 0) {
                const loser = score > 0 ? 1 : 0
                cats[loser].rage = Math.min(100,cats[loser].rage + 15)
                hurt(loser,25)
            }
        }
        return
    }

    remaining = Math.max(0,remaining - dt)
    messageTime -= dt
    if (messageTime <= 0) {
        notice.textContent = ''
    }
    if (pending) {
        pending.left -= dt
        if (pending.left < -1e-8 || remaining <= 0) {
            resolveHit(pending)
            pending = null
            if (mode === 'result') {
                return
            }
        }
    }
    if (remaining <= 0) {
        finish()
        return
    }
    for (const [side,cat] of cats.entries()) {
        if (cat.held >= 0) {
            cat.held += dt
            if (cat.held >= 2.2 - 1e-8) {
                release(side)
                if (mode === 'result') {
                    return
                }
            }
        } else if (cat.rest > 0) {
            cat.rest = Math.max(0,cat.rest - dt)
        } else {
            cat.idle += dt
            cat.guard = cat.idle >= 1.2
        }
    }
    think(dt)
}

/**
 * 血量归零或倒计时结束时统一结算并保存最高连胜
 * @author 何齐龙
 * @date 2026/12/30 10:14
 */
function finish() {
    mode = 'result'
    clash = null
    resultDelay = 1.15
    activePointer = null
    for (const [side,cat] of cats.entries()) {
        if (cat.held >= 0) {
            quiet(side)
            cat.held = -1
        }
        cat.guard = false
        cat.rest = 0
        cat.say = 0
        cat.depart = cat.hp < cats[1 - side].hp
        cat.celebrate = cat.hp > cats[1 - side].hp
    }
    const diff = cats[0].hp - cats[1].hp
    streak = diff > 0 ? streak + 1 : 0
    if (streak > best) {
        best = streak
        document.getElementById('best').textContent = best
        try {
            localStorage.setItem('wu-yiba-best',String(best))
        } catch (error) {
            console.error('保存最高连胜失败',error)
        }
    }
    notice.textContent = diff === 0 ? '平局' : diff > 0 ? '你赢了！' : '惜败！'
    document.getElementById('heading').textContent = diff === 0 ? '别吵啦！' : diff > 0 ? '吴人能挡！' : '吴能为力…'
    document.getElementById('detail').innerHTML = '<strong>' + cats[0].hp + ' ∶ ' + cats[1].hp + '</strong>' +
        (diff === 0 ? '势均力敌，改日再吴' : diff > 0 ? '狸花假装路过，溜了' : '橘座决定先舔个爪子') +
        '<p>本场叫声 ' + stats.calls + ' 次　完美 ' + stats.perfect + ' 次　抢吴 ' + stats.steal + ' 次</p>' +
        '当前连胜 <b>' + streak + '</b>　最高连胜 <b>' + best + '</b>'
    document.getElementById('confirm').textContent = '再吴一把'
    document.getElementById('back').hidden = false
}

/**
 * 刷新双方气势、怒气和玩家操作提示
 * @author 何齐龙
 * @date 2026/12/30 10:15
 */
function updateHud() {
    for (const [i,cat] of cats.entries()) {
        document.getElementById('hp' + i).textContent = cat.hp
        document.getElementById('life' + i).style.width = cat.hp + '%'
        document.getElementById('rage' + i).style.width = cat.rage + '%'
        document.getElementById('state' + i).textContent = '怒气 ' + cat.rage + ' · ' + (cat.stun > 0 ? '愣住' : cat.rest > 0 ? '喘气' : cat.held >= 0 ? '蓄力' : cat.guard ? '装聋' : '就绪')
    }
    document.getElementById('timer').textContent = Math.ceil(remaining)
    document.getElementById('fightControls').classList.toggle('clash',!!clash)
    const me = cats[0]
    const t = me.held
    const ready = me.rage === 100 && t < 0
    const steal = cats[1].held >= .8 && cats[1].held < 1.5
    let hint = cats[1].guard ? '对手装聋，试试蓄力！' : steal ? '轻点抢吴，打断对手！' : '按住蓄力，金色区松手'
    let label = '吴一把！'
    let pos = Math.max(0,t / 2.2 * 100)
    if (clash) {
        pos = Math.min(100,Math.max(0,50 + clash.score * 3))
        power.style.setProperty('--score',pos + '%')
        hint = '你 ' + (clash.score > 0 ? '+' : '') + clash.score + '　·　剩余 ' + clash.left.toFixed(1) + ' 秒'
        label = '疯狂点击！'
    } else if (me.rest > 0) {
        label = (me.stun > 0 ? '愣住 ' : '喘气 ') + me.rest.toFixed(1) + 's'
        hint = ready ? '怒气已满，下次点击释放必杀' : '恢复后再出招'
    } else if (ready) {
        label = '吴法吴天！'
        hint = '点击释放必杀 · 28 点伤害'
    } else if (t >= 0) {
        label = t < .25 ? '吴！' : t < 1.5 ? '老～～' : t < 1.8 ? '松手！' : '快松手！'
        hint = t < .25 ? '试探' : t < .8 ? '普通叫' : t < 1.5 ? '蓄力叫 · 等待金色区' : t < 1.8 ? '完美怒吼！' : '即将叫劈叉！'
    }
    power.firstElementChild.style.left = pos + '%'
    attack.classList.toggle('rest',me.rest > 0)
    attack.classList.toggle('fire',!!clash || ready || t >= 1.5 && t < 1.8)
    attack.textContent = label
    document.getElementById('hint').textContent = hint
}

/**
 * 在输入和绘制前同步游戏时钟，按小步推进以免跳过抢吴窗口
 * @author 何齐龙
 * @date 2026/12/30 10:15
 */
function syncTime() {
    const now = performance.now()
    let dt = (now - lastFrame) / 1000
    lastFrame = now
    if (panel.open) {
        return
    }
    while (dt > 0 && !panel.open) {
        const step = Math.min(dt,1 / 90)
        if (mode === 'territory') {
            territory.step(step)
        } else {
            advance(step)
        }
        dt -= step
    }
}

/**
 * 浏览器动画帧入口
 * @author 何齐龙
 * @date 2026/12/30 10:15
 */
function frame() {
    if (!panel.open) {
        syncTime()
        if (mode === 'territory') {
            territory.draw()
        } else {
            if (mode !== 'home') {
                updateHud()
            }
            renderStage(elapsed,cats,mode === 'home')
        }
    }
    requestAnimationFrame(frame)
}

/**
 * 触控、鼠标和空格按下共用入口
 * @author 何齐龙
 * @date 2026/12/30 10:15
 * @param id 指针编号或键盘标识
 */
function down(id) {
    syncTime()
    if (panel.open || activePointer !== null) {
        return
    }
    if (mode === 'clash') {
        activePointer = id
        tap(0)
    } else if (mode === 'fight' && cats[0].rest <= 0) {
        activePointer = id
        press(0)
    }
}

/**
 * 只响应发起蓄力的指针，系统取消手势时取消本次出招
 * @author 何齐龙
 * @date 2026/12/30 10:15
 * @param id 输入标识
 * @param cancel 是否取消
 */
function up(id,cancel) {
    syncTime()
    if (activePointer !== id) {
        return
    }
    activePointer = null
    if (cancel && cats[0].held >= 0) {
        cats[0].held = -1
        quiet(0)
    } else {
        release(0)
    }
}

/**
 * 手动暂停及切换后台时冻结对局
 * @author 何齐龙
 * @date 2026/12/30 10:15
 */
function pauseMatch() {
    if (mode === 'territory') {
        territory.pause()
        return
    }
    if (panel.open || mode === 'home' || mode === 'result') {
        return
    }
    activePointer = null
    cats[0].held = -1
    quiet(0)
    quiet(1)
    document.getElementById('heading').textContent = '中场休息'
    document.getElementById('detail').textContent = '对局已暂停，双方都歇口气。'
    document.getElementById('confirm').textContent = '继续对战'
    document.getElementById('back').hidden = false
    panel.showModal()
}

/**
 * 暂停、帮助、结算共用的确认按钮及键盘退出入口
 * @author 何齐龙
 * @date 2026/12/30 10:15
 */
function confirmPanel() {
    if (mode === 'territory') {
        territory.resume()
        return
    }
    if (mode === 'result') {
        startMatch()
        return
    }
    panel.close()
    lastFrame = performance.now()
    if (cats[1].held >= 0) {
        cry(1,'hold')
    }
}

for (const button of levels) {
    button.onclick = () => {
        if (choosingArena) {
            territory.level = Number(button.dataset.level)
        } else {
            level = Number(button.dataset.level)
        }
        for (const choice of levels) {
            choice.setAttribute('aria-pressed',String(choice === button))
        }
    }
}

speaker.onclick = () => {
    unlockAudio()
    muted = !muted
    master.gain.value = muted ? 0 : .74
    speaker.querySelector('use').setAttribute('href',muted ? '#mute' : '#sound')
    speaker.setAttribute('aria-label',muted ? '打开声音' : '关闭声音')
}

/**
 * 两种模式共用难度选择，分别显示规则和最高连胜
 * @author 何齐龙
 * @date 2026/12/30 11:49
 * @param arena 是否准备进入横屏抢地盘
 */
function chooseMode(arena) {
    choosingArena = arena
    document.getElementById('setupName').textContent = arena ? '吴力全开 · 抢地盘' : '巅峰对吴 · 经典'
    document.getElementById('rules').innerHTML = (arena ?
        '<p>横屏操控左边的橘猫，把狸花震下围墙！上方显示离墙边的距离。</p><p><b>长按蓄力，金色区松手</b>　超过金色区后坐力更大，满 2 秒会把自己震退。</p><p><b>下滑抓地</b>　也可按爪印或 ↓。对吴连点 3 秒，挂墙时 2 秒点 10 次自救。45 秒后墙体坍塌。</p>' :
        '<p>操控左边的橘猫，让对手气势归零，或在 45 秒结束时领先。</p><p><b>长按蓄力，金色区松手</b>　对手头顶出现抢吴提示时，轻点打断。怒气满后点击释放必杀。</p>') +
        '<div style="text-align:center">本模式最高连胜　<b>' + (arena ? territory.best : best) + '</b></div>'
    for (const choice of levels) {
        choice.setAttribute('aria-pressed',String(Number(choice.dataset.level) === (arena ? territory.level : level)))
    }
    setup.showModal()
}

document.getElementById('classic').onclick = () => chooseMode(false)
document.getElementById('openArena').onclick = () => chooseMode(true)
document.getElementById('cancelSetup').onclick = () => setup.close()
document.getElementById('start').onclick = () => {
    setup.close()
    if (choosingArena) {
        territory.start()
    } else {
        startMatch()
    }
}
document.getElementById('pause').onclick = pauseMatch
document.getElementById('help').onclick = () => {
    document.getElementById('heading').textContent = '巅峰对吴 · 玩法'
    document.getElementById('detail').innerHTML =
        '<p>你是左边的橘猫。45 秒内先让对手气势归零，或在时间结束时气势领先。</p>' +
        '<p><b>按住按钮或空格</b>　松手出招。金色区（1.5～1.8 秒）打出 24 点伤害。超过 2.2 秒自损 5 点。</p>' +
        '<p><b>轻点抢吴</b>　对手头顶出现「！抢吴」时，轻点打断。喘气时无法出招。</p>' +
        '<p><b>装聋</b>　就绪后静等 1.2 秒，无视试探、减半普通伤害，但更怕完美怒吼。</p>' +
        '<p><b>巅峰对吴</b>　双方同时放重招，连点 3 秒，赢家造成 25 点伤害。</p>' +
        '<p><b>吴法吴天</b>　怒气满后点击释放必杀。</p>'
    document.getElementById('confirm').textContent = '明白了'
    document.getElementById('back').hidden = true
    panel.showModal()
}
document.getElementById('confirm').onclick = confirmPanel
document.getElementById('back').onclick = () => {
    if (mode === 'territory') {
        territory.exit()
        return
    }
    if (mode !== 'result') {
        streak = 0
    }
    panel.close()
    quiet(0)
    quiet(1)
    mode = 'home'
    cats = [newCat(),newCat()]
    game.dataset.scene = 'home'
    lastFrame = performance.now()
}
panel.oncancel = event => {
    event.preventDefault()
    if (mode === 'territory' && (territory.phase === 'result' || territory.portrait.matches)) {
        territory.exit()
        return
    }
    if (mode === 'result') {
        document.getElementById('back').click()
    } else {
        confirmPanel()
    }
}
attack.onpointerdown = event => {
    if (event.button === 0) {
        event.preventDefault()
        attack.setPointerCapture(event.pointerId)
        down(event.pointerId)
    }
}
attack.onpointerup = event => up(event.pointerId,false)
attack.onpointercancel = event => up(event.pointerId,true)
attack.oncontextmenu = event => event.preventDefault()
document.onkeydown = event => {
    if (panel.open || mode === 'home') {
        return
    }
    if (mode === 'territory' && (event.code === 'Space' || event.code === 'ArrowDown')) {
        event.preventDefault()
        if (!event.repeat) {
            territory.press('key',0,event.code === 'ArrowDown')
        }
        return
    }
    if (event.code === 'Space') {
        event.preventDefault()
        if (!event.repeat) {
            down('key')
        }
    } else if (event.code === 'Escape') {
        event.preventDefault()
        pauseMatch()
    }
}
document.onkeyup = event => {
    if (mode === 'territory') {
        if (event.code === 'Space') {
            territory.lift('key',false)
        }
        return
    }
    if (event.code === 'Space') {
        up('key',false)
    }
}
document.onvisibilitychange = () => {
    if (document.hidden) {
        pauseMatch()
    }
}
window.addEventListener('blur',pauseMatch)
requestAnimationFrame(frame)
