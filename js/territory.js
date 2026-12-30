// 横屏对战独立保存位置、速度、阶段和战绩，仅复用猫咪绘制、音效与页面时钟
const territory = {
    level: 1,
    best: 0,
    streak: 0,
    portrait: matchMedia('(orientation: portrait)'),
    button: document.getElementById('yell'),
    paw: document.getElementById('brace'),
    meter: document.getElementById('meter'),
    cue: document.getElementById('cue'),
    headline: document.getElementById('headline'),
    clock: document.getElementById('clock'),
    controls: document.getElementById('arenaControls'),

    /**
     * 从模式选择和结算页启动新对局
     * @author 何齐龙
     * @date 2026/12/30 11:51
     */
    start() {
        unlockAudio()
        panel.close()
        game.dataset.scene = 'territory'
        mode = 'territory'
        this.phase = 'play'
        this.time = 0
        this.played = 0
        this.cut = 0
        this.input = null
        this.waitRotation = false
        this.waves = []
        this.effects = []
        this.banner = '把狸花震下去！'
        this.bannerTime = 1.5
        this.stats = {calls: 0, perfect: 0, distance: 0, recoil: 0, saves: 0}
        // x 是从各自初始墙边向内的米数，v 为向外滑行的速度
        this.cats = [newCat(),newCat()]
        for (const cat of this.cats) {
            Object.assign(cat,{x:2.5, v:0, impactShare:0, block:0, cool:0, used:false, reason:'', stride:0, walking:false})
        }
        this.botWait = .35
        this.botTarget = 0
        this.react = 0
        this.quick = 0
        lastFrame = performance.now()
        if (this.portrait.matches) {
            this.waitRotation = true
            this.pause()
        }
        this.draw()
    },

    /**
     * 手动暂停、失焦和手机转回竖屏时冻结全部物理时间
     * @author 何齐龙
     * @date 2026/12/30 11:51
     */
    pause() {
        if (this.phase === 'result') {
            return
        }
        this.input = null
        this.cats[0].held = -1
        quiet(0)
        quiet(1)
        const rotate = this.portrait.matches
        document.getElementById('heading').textContent = rotate ? '请横过手机' : '中场休息'
        document.getElementById('detail').textContent = rotate ?
            '吴力全开需要横屏。请关闭竖屏锁定，旋转手机，计时已暂停。' :
            '按住蓄力，松手发射。向下滑动、点抓地或按 ↓ 防御。'
        document.getElementById('confirm').hidden = rotate
        document.getElementById('confirm').textContent = '继续对战'
        document.getElementById('back').hidden = false
        if (!panel.open) {
            panel.showModal()
        }
    },

    /**
     * 暂停框恢复与结算后再战入口
     * @author 何齐龙
     * @date 2026/12/30 11:51
     */
    resume() {
        if (this.phase === 'result') {
            this.start()
            return
        }
        panel.close()
        lastFrame = performance.now()
        if (this.cats[1].held >= 0) {
            cry(1,'hold')
        }
    },

    /**
     * 从横屏对局退出，恢复经典模式使用的弹窗和时钟
     * @author 何齐龙
     * @date 2026/12/30 11:51
     */
    exit() {
        if (this.phase !== 'result') {
            this.streak = 0
        }
        quiet(0)
        quiet(1)
        panel.close()
        document.getElementById('confirm').hidden = false
        mode = 'home'
        game.dataset.scene = 'home'
        lastFrame = performance.now()
    },

    /**
     * 鼠标、触控和键盘共用输入，拉锯和自救按实际按下次数统计
     * @author 何齐龙
     * @date 2026/12/30 11:51
     * @param id 指针编号或键盘标记
     * @param y 按下时的纵坐标
     * @param block 是否直接抓地
     */
    press(id,y,block) {
        syncTime()
        if (panel.open) {
            return
        }
        if (block) {
            this.defend(0)
            return
        }
        if (this.input !== null) {
            return
        }
        const cat = this.cats[0]
        if (this.phase === 'duel') {
            this.tap(0)
        } else if (this.phase === 'hang' && this.side === 0) {
            this.score++
            if (this.score >= 10) {
                this.phase = 'climb'
                this.left = .5
                this.stats.saves++
            }
        } else if (this.phase === 'play' && cat.rest <= 0 && cat.block <= 0) {
            cat.held = 0
            cat.idle = 0
            cat.walking = false
            cry(0,'hold')
        } else {
            return
        }
        this.input = id
        this.y = y
    },

    /**
     * 指针或按键释放时按实际蓄力时长出招
     * @author 何齐龙
     * @date 2026/12/30 11:51
     * @param id 发起输入的标识
     * @param cancel 系统是否取消了手势
     */
    lift(id,cancel) {
        syncTime()
        if (id !== this.input) {
            return
        }
        this.input = null
        const cat = this.cats[0]
        if (this.phase === 'play' && cat.held >= 0) {
            if (cancel) {
                cat.held = -1
                quiet(0)
            } else {
                this.shoot(0)
            }
        }
    },

    /**
     * 玩家与电脑抓地时中断蓄力，防御结束后冷却三秒
     * @author 何齐龙
     * @date 2026/12/30 11:51
     * @param side 0 代表橘猫，1 代表狸花
     */
    defend(side) {
        const cat = this.cats[side]
        if (this.phase !== 'play' || cat.cool > 0 || cat.rest > 0) {
            return
        }
        quiet(side)
        cat.held = -1
        cat.walking = false
        cat.block = 1.5
        cat.cool = 4.5
        cat.idle = 0
        cat.say = 0
    },

    /**
     * 用恒定减速度换算初速度，声浪和后坐力均叠加到已有的滑行速度
     * @author 何齐龙
     * @date 2026/12/30 11:51
     * @param side 受力方
     * @param meters 静止时的滑行距离
     * @param reason 本次冲击来源
     */
    push(side,meters,reason) {
        const cat = this.cats[side]
        const impact = reason === '声浪' || reason === '对吴'
        if (impact && cat.block > 0) {
            meters *= .35
        }
        // 用剩余滑行距离叠加新冲击，按各自贡献统计击退与后坐距离
        const travelLeft = cat.v * cat.v / 18
        cat.impactShare = (travelLeft * cat.impactShare + (impact ? meters : 0)) / (travelLeft + meters)
        cat.v = Math.sqrt(18 * (travelLeft + meters))
        cat.reason = reason
        cat.idle = 0
        cat.walking = false
        if (impact) {
            cat.hit = .3
            this.effects.push({x:side ? 10 - cat.x : cat.x, life:.32, type:'hit'})
        }
    },

    /**
     * 两方松手和蓄力超时共用六档判定，后坐力在发射当下生效
     * @author 何齐龙
     * @date 2026/12/30 11:51
     * @param side 发射方
     */
    shoot(side) {
        const cat = this.cats[side]
        const t = Math.round(cat.held * 1e6) / 1e6
        cat.held = -1
        cat.say = .55
        if (!side) {
            this.stats.calls++
            this.quick = t < .7 ? this.quick + 1 : 0
        }
        if (t >= 2) {
            cat.word = '吴过头了！'
            cat.stun = .8
            cat.rest = 2
            this.push(side,1.2,'过载')
            cry(side,'cough')
            return
        }
        const power = t < .25 ? .25 : t < .7 ? .55 : t < 1.3 ? 1.05 : t < 1.6 ? 1.6 : 2
        const kick = t < .25 ? .05 : t < .7 ? .12 : t < 1.3 ? .30 : t < 1.6 ? .40 : .90
        cat.rest = (t < .25 ? .4 : t < .7 ? .7 : t < 1.3 ? 1 : t < 1.6 ? 1.3 : 1.8) * (this.played >= 30 ? .85 : 1)
        cat.word = t < .25 ? '吴！' : t < .7 ? '老吴！' : t < 1.3 ? '老～吴！' : t < 1.6 ? '完美吴！' : '超级吴！'
        cat.shout = .38
        if (!side && power === 1.6) {
            this.stats.perfect++
        }
        this.push(side,kick,'后坐力')
        cry(side,t < .25 ? 'short' : t >= 1.6 ? 'super' : 'call')
        // 声浪坐标统一从左向右计量，保留对手在空中拦截的时间
        this.waves.push({side, x:side ? 10 - cat.x - .7 : cat.x + .7, power})
    },

    /**
     * 对吴阶段只累计点按，不重复施加后坐力
     * @author 何齐龙
     * @date 2026/12/30 11:51
     * @param side 点按方
     */
    tap(side) {
        this.score += side ? -1 : 1
        const cat = this.cats[side]
        cat.shout = .38
        cat.say = .2
        cat.word = '吴！'
        cry(side,'short')
    },

    /**
     * 电脑按已经出现的声浪和站位作出反应，难度控制判断延迟与蓄力精度
     * @author 何齐龙
     * @date 2026/12/30 11:51
     * @param dt 本步时长，单位秒
     */
    think(dt) {
        const bot = this.cats[1]
        if (bot.block > 0 || bot.rest > 0) {
            return
        }
        const threat = this.waves.find(w => !w.side && w.power >= .55)
        if (threat && !threat.seen) {
            threat.seen = true
            this.react = [.46,.31,.17][this.level] + Math.random() * .14
            threat.brace = Math.random() < [.12,.28,.41][this.level]
        }
        if (threat && threat.brace && bot.cool <= 0 && bot.held < .65) {
            this.react -= dt
            if (this.react <= 0) {
                this.defend(1)
                return
            }
        }
        if (bot.held >= 0) {
            if (bot.held >= this.botTarget) {
                this.shoot(1)
            }
            return
        }
        this.botWait -= dt
        if (this.botWait > 0) {
            return
        }
        const roll = Math.random()
        const room = bot.x - this.cut
        if (this.quick >= 2 && roll < [.14,.46,.82][this.level]) {
            this.botTarget = .252 + Math.random() * .04
            this.botWait = [.46,.15,.035][this.level]
        } else if (room < .45 && this.level > 0 && !threat) {
            this.botTarget = .32
            this.botWait = .82
        } else {
            this.botTarget = roll < [.16,.39,.63][this.level] ? 1.32 + Math.random() * .25 :
                roll > .94 && room > 1.6 ? 1.65 + Math.random() * .27 :
                roll > .62 ? .74 + Math.random() * .49 : .13 + Math.random() * .52
            this.botWait = [.73,.28,.07][this.level] + Math.random() * [.9,.46,.2][this.level]
        }
        bot.held = 0
        bot.idle = 0
        cry(1,'hold')
    },

    /**
     * 推进声浪并先判定交汇，再对越过猫咪迎击面的剩余声浪结算
     * @author 何齐龙
     * @date 2026/12/30 11:52
     * @param dt 本步时长，单位秒
     */
    travel(dt) {
        for (const wave of this.waves) {
            wave.x += (wave.side ? -1 : 1) * 6.4 * dt
        }
        for (const a of this.waves) {
            if (a.side || a.power <= 0) {
                continue
            }
            for (const b of this.waves) {
                if (!b.side || b.power <= 0 || a.x < b.x) {
                    continue
                }
                const x = (a.x + b.x) / 2
                this.effects.push({type:'hit',x,life:.32})
                if (Math.min(a.power,b.power) >= 1.05 && Math.abs(a.power - b.power) <= .1 * Math.max(a.power,b.power)) {
                    this.phase = 'duel'
                    this.left = 3
                    this.score = 0
                    this.next = .28
                    this.tapRate = [3,4.65,5.45][this.level] + Math.random() * 2.1
                    this.input = null
                    this.waves = []
                    for (const cat of this.cats) {
                        cat.held = -1
                        cat.say = 0
                        cat.rest = 0
                    }
                    return
                }
                const delta = a.power - b.power
                a.power = Math.max(0,delta)
                b.power = Math.max(0,-delta)
                if (!a.power) {
                    break
                }
            }
        }
        for (const wave of this.waves) {
            const target = this.cats[1 - wave.side]
            const reached = wave.side ? wave.x <= target.x + .65 : wave.x >= 10 - target.x - .65
            if (wave.power > 0 && reached) {
                this.push(1 - wave.side,wave.power,'声浪')
                wave.power = 0
            }
        }
        this.waves = this.waves.filter(w => w.power > 0)
    },

    /**
     * 两方同时推进移动后统一查越界，防止先更新的一方被提前判负
     * @author 何齐龙
     * @date 2026/12/30 11:52
     * @param dt 本步时长，单位秒
     */
    step(dt) {
        this.time += dt
        this.bannerTime -= dt
        for (const fx of this.effects) {
            fx.life -= dt
        }
        this.effects = this.effects.filter(fx => fx.life > 0)
        for (const cat of this.cats) {
            cat.hit = Math.max(0,cat.hit - dt)
            cat.shout = Math.max(0,cat.shout - dt)
            cat.stun = Math.max(0,cat.stun - dt)
            cat.say -= dt
        }
        if (this.phase === 'fall') {
            this.left -= dt
            if (this.left <= 0) {
                this.finish()
            }
            return
        }
        if (this.phase === 'climb') {
            this.left -= dt
            if (this.left <= 0) {
                const cat = this.cats[this.side]
                cat.x = .8
                cat.rest = .3
                cat.word = '只是下去看看'
                cat.say = 1
                this.phase = 'play'
                this.input = null
                this.botWait = .52
            }
            return
        }
        if (this.phase === 'hang') {
            this.left -= dt
            if (this.side === 1) {
                this.score = Math.floor((2 - this.left) * this.speed)
                if (this.score >= 10) {
                    this.phase = 'climb'
                    this.left = .5
                    return
                }
            }
            if (this.left <= 0) {
                this.drop(this.side,'爪子滑了！')
            }
            return
        }
        if (this.phase === 'duel') {
            this.left -= dt
            this.next -= dt
            if (this.next <= 0 && this.left > 0) {
                this.tap(1)
                this.next = 1 / (this.tapRate)
            }
            if (this.left <= 0) {
                this.phase = 'play'
                this.input = null
                this.botWait = .6
                if (this.score === 0) {
                    this.push(0,.4,'对吴')
                    this.push(1,.4,'对吴')
                } else {
                    this.push(this.score > 0 ? 1 : 0,1.8,'对吴')
                }
                this.bannerTime = .8
                this.banner = this.score === 0 ? '不分上下' : this.score > 0 ? '对吴胜利！' : '对吴落败'
            }
            return
        }
        if (this.phase !== 'play') {
            return
        }

        this.played += dt
        if (this.played >= 30 && this.played - dt < 30) {
            this.banner = '白热化 · 喘气加快'
            this.bannerTime = 1.5
        }
        if (this.played >= 45) {
            const old = this.cut
            this.cut = (this.played - 45) * .45
            if (Math.floor(this.cut * 4) !== Math.floor(old * 4)) {
                for (const x of [this.cut,10 - this.cut]) {
                    this.effects.push({type:'brick',x,life:.72})
                }
            }
        }

        this.think(dt)
        for (const [side,cat] of this.cats.entries()) {
            cat.rest = Math.max(0,cat.rest - dt)
            cat.block = Math.max(0,cat.block - dt)
            cat.cool = Math.max(0,cat.cool - dt)
            if (cat.held >= 0) {
                cat.held += dt
                if (cat.held >= 2 - 1e-8) {
                    this.shoot(side)
                }
            }
            cat.walking = false
            if (cat.v > 0) {
                // 梯形积分处理最后一段减速，避免不同帧率改变滑行距离
                const seconds = Math.min(dt,cat.v / 9)
                const dist = (cat.v - 4.5 * seconds) * seconds
                cat.v = Math.max(0,cat.v - 9 * seconds)
                cat.x -= dist
                if (side === 1) {
                    this.stats.distance += dist * cat.impactShare
                } else {
                    this.stats.recoil += dist * (1 - cat.impactShare)
                }
            } else if (cat.rest <= 0 && cat.block <= 0 && cat.held < 0) {
                cat.idle += dt
                if (cat.idle >= .6 && cat.x < 3.7) {
                    cat.walking = true
                    cat.stride += dt * 10
                    cat.x = Math.min(3.7,cat.x + .45 * dt)
                }
            }
        }
        const out0 = this.cats[0].x <= this.cut
        const out1 = this.cats[1].x <= this.cut
        if (out0 && out1) {
            this.drop(-1,'同归于吴！')
            return
        }
        if (out0 || out1) {
            this.side = out0 ? 0 : 1
            const cat = this.cats[this.side]
            if (!cat.used && this.played < 45 && cat.reason !== '过载') {
                cat.used = true
                this.phase = 'hang'
                this.score = 0
                this.left = 2
                this.speed = [3.6,4.4,4.86][this.level] + Math.random() * 1.9
                this.input = null
                this.waves = []
                for (const [side,fighter] of this.cats.entries()) {
                    quiet(side)
                    fighter.held = -1
                    fighter.v = 0
                    fighter.say = 0
                    fighter.walking = false
                }
            } else {
                const reason = this.played >= 45 ? '没躲过塌墙！' : cat.reason === '过载' ? '叫得很好，下次别叫了' :
                    cat.reason === '后坐力' ? '被自己的实力震撼了' : '被一嗓子震下了墙'
                this.drop(this.side,reason)
            }
            return
        }
        this.travel(dt)
    },

    /**
     * 越界或挣扎失败后开始掉落动画，动画结束再弹出成绩
     * @author 何齐龙
     * @date 2026/12/30 11:52
     * @param side 落败方，双方同时掉落为 -1
     * @param reason 本次掉落的原因
     */
    drop(side,reason) {
        this.phase = 'fall'
        this.side = side
        this.reason = reason
        this.left = 1.28
        this.input = null
        this.waves = []
        for (const [i,cat] of this.cats.entries()) {
            quiet(i)
            cat.held = -1
            cat.say = 0
            cat.celebrate = side !== -1 && side !== i
            cat.stun = cat.celebrate ? 0 : 1.3
            cat.walking = false
        }
        cry(side === 1 ? 1 : 0,'cough')
    },

    /**
     * 完成抢地盘结算并单独保存本模式最高连胜
     * @author 何齐龙
     * @date 2026/12/30 11:52
     */
    finish() {
        this.phase = 'result'
        this.streak = this.side === 1 ? this.streak + 1 : 0
        if (this.streak > this.best) {
            this.best = this.streak
            try {
                localStorage.setItem('wu-territory-best',String(this.best))
            } catch (error) {
                console.error('保存抢地盘连胜失败',error)
            }
        }
        const stats = this.stats
        document.getElementById('heading').textContent = this.side === -1 ? '平局 · 同归于吴' : this.side ? '赢了！这堵墙归你' : '惜败 · 吴力回天'
        document.getElementById('detail').innerHTML =
            '<b>' + (this.side === -1 ? '' : this.side ? '狸花' : '橘座') + this.reason + '</b>' +
            '<p>用时 ' + this.time.toFixed(1) + ' 秒　发射 ' + stats.calls + ' 次　完美 ' + stats.perfect + ' 次<br>' +
            '累计击退 ' + stats.distance.toFixed(2) + ' 米　后坐滑行 ' + stats.recoil.toFixed(2) + ' 米<br>' +
            '自救 ' + stats.saves + ' 次　连胜 ' + this.streak + ' 场　最高 ' + this.best + ' 场</p>'
        document.getElementById('confirm').textContent = '再吴一把'
        document.getElementById('confirm').hidden = false
        document.getElementById('back').hidden = false
        panel.showModal()
    },

    /**
     * 每帧绘制横屏墙体、猫咪、声浪和落点，并同步操作提示
     * @author 何齐龙
     * @date 2026/12/30 11:53
     */
    draw() {
        const w = canvas.clientWidth
        const h = canvas.clientHeight
        const ratio = Math.min(devicePixelRatio,2)
        if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
            canvas.width = Math.round(w * ratio)
            canvas.height = Math.round(h * ratio)
        }
        ctx.setTransform(ratio,0,0,ratio,0,0)
        ctx.clearRect(0,0,w,h)
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        const unit = w * .076
        const size = Math.min(unit * 2.6,h * .42) / 400
        const ground = .635 * h
        const edge = w * .12 + this.cut * unit
        const duel = this.phase === 'duel'
        const hanging = this.phase === 'hang' || this.phase === 'climb'
        const falling = this.phase === 'fall' || this.phase === 'result'
        const fall = falling ? Math.min(1,(1.28 - this.left) / .78) : 0
        const hot = this.played >= 30
        if (hot || duel) {
            ctx.fillStyle = duel ? '#21194573' : '#ff5f132e'
            ctx.fillRect(0,0,w,h)
        }

        // 在原小区墙面材质两端裁去坍塌部分，保留边缘警示纹
        ctx.save()
        ctx.beginPath()
        ctx.rect(edge,ground - .035 * h,w - edge * 2,h)
        ctx.clip()
        ctx.fillStyle = '#bd5431'
        ctx.fillRect(0,ground - .035 * h,w,h)
        if (this.wall.naturalWidth) {
            ctx.drawImage(this.wall,0,650,1672,290,.12*w,ground - .035*h,.76*w,.405*h)
        }
        const shade = ctx.createLinearGradient(0,.73*h,0,h)
        shade.addColorStop(0,'#150b2100')
        shade.addColorStop(1,'#16081dbd')
        ctx.fillStyle = shade
        ctx.fillRect(0,.73*h,w,h)
        for (const side of [0,1]) {
            ctx.save()
            ctx.translate(side ? w - edge : edge,ground - .031*h)
            ctx.scale((side ? -1 : 1) * unit / 100,h / 700)
            shape('M0 0H97V29H0Z','#ffc028',2)
            for (let j = 0; j < 4; j++) {
                shape('M-5 29L10 0H23L8 29Z',ink,0)
                ctx.translate(24,0)
            }
            ctx.restore()
        }
        ctx.restore()

        for (const [side,cat] of this.cats.entries()) {
            const direction = side ? -1 : 1
            const dist = Math.max(0,cat.x - this.cut)
            const isHanging = hanging && this.side === side
            const isFalling = falling && (this.side === -1 || this.side === side)
            const binX = side ? w * .935 : w * .065
            const rim = side ? w - edge : edge
            let x = rim + direction * dist * unit
            let y = ground
            let angle = 0
            let scale = size
            cat.airborne = isHanging || isFalling
            if (isHanging) {
                const climb = this.phase === 'climb' ? 1 - this.left * 2 : 0
                x = rim + direction * unit * (-.25 + climb * 1.05)
                y += size * (131 + Math.sin(this.time * 22) * 8) * (1 - climb)
                angle = (-.76 + Math.sin(this.time * 15) * .07) * (1 - climb)
                scale *= .69 + .31 * climb
                cat.walking = true
                cat.stride = this.time * 26
            } else if (isFalling) {
                x = rim + (binX - rim) * Math.min(1,fall * 1.35)
                y += h * (.49 * fall * fall - .18 * fall)
                angle = -fall * 5.9
                scale *= 1 - fall * .66
            } else if (cat.walking) {
                y -= Math.abs(Math.sin(cat.stride)) * 7 * scale
            }

            // 屏幕边缘的垃圾桶接住掉落的猫，桶盖随撞击弹起
            ctx.save()
            ctx.translate(binX,(isHanging ? .947 : .815)*h)
            ctx.scale(unit / 100,unit / 100)
            shape('M-59 2L-46 132H46L59 2Z','#207b77',5)
            shape('M-49 2L-39 114H-21L-27 2Z','#5cbd9d',0)
            shape('M-13 30L-10 102M12 30L10 102M36 30L30 102',null,6,'#155264')
            oval(0,0,60,14,ink,3)
            ctx.restore()
            ctx.save()
            if (isFalling) {
                ctx.beginPath()
                ctx.rect(0,0,w,h * .815)
                ctx.clip()
            }
            ctx.translate(x,y)
            ctx.scale(direction * scale,scale)
            ctx.rotate(angle)
            if (cat.block > 0) {
                shape('M142 -221Q265 -131 142 -28',null,25,'#aceeffad')
                shape('M142 -221Q265 -131 142 -28',null,7,'#fffdf1')
                ctx.scale(1.05,.69)
            }
            if (cat.v > .25 && !cat.airborne) {
                for (let i = 0; i < 5; i++) {
                    const drift = (this.time * 3 + i * .2) % 1
                    oval(90 + drift * 145,-6 - drift * 42,20 * drift,18 * drift,'#fff7cebd')
                }
                ctx.rotate(-Math.min(.16,cat.v * .026))
            }
            ctx.translate(-196,-285)
            paintCat(cat,side,this.time,false)
            ctx.restore()
            if (isHanging && this.phase === 'hang') {
                ctx.save()
                ctx.translate(rim,ground)
                ctx.scale(direction*size,size)
                shape('M-46 56Q-33 10 2 -5L55 -3Q65 27 -28 69',side ? '#81899c' : '#ffa129',6)
                ctx.restore()
                oval(rim + direction * 11 * size,ground,28*size,20*size,white,4*size)
                oval(rim + direction * 58 * size,ground,27*size,19*size,white,4*size)
            }
            ctx.save()
            ctx.translate(binX,(isHanging ? .947 : .815)*h)
            ctx.scale(unit/100,unit/100)
            const bounce = isFalling ? Math.sin(Math.max(0,Math.min(1,(1.28 - this.left - .46) / .69)) * Math.PI) : 0
            ctx.translate(0,-bounce * 125)
            ctx.rotate(bounce * 1.1)
            shape('M-60 -7Q-61 -21 -44 -21H44Q61 -21 60 -7L65 -4V6H-65V-4Z','#5dc8ab',5)
            shape('M-17 -22V-32H17V-22',null,7)
            shape('M-54 -5H55',null,4,'#238477')
            ctx.restore()

            const label = cat.held >= 1.6 ? '快松手！' : cat.held >= 1.3 ? '完美！' : cat.held > .05 ? '老～～' :
                cat.block > 0 ? '抓牢！' : cat.say > 0 ? cat.word : dist < 1.1 ? '危险！' : ''
            if (label && !cat.airborne && !falling) {
                ctx.save()
                ctx.translate(x,y - size * 305)
                ctx.rotate(-direction * .06)
                ctx.font = 'italic 1000 ' + Math.max(14,44 * size) + 'px Microsoft YaHei, sans-serif'
                ctx.textAlign = 'center'
                ctx.lineWidth = Math.max(4,8*size)
                ctx.strokeStyle = ink
                ctx.fillStyle = dist < 1.1 || cat.held >= 1.3 ? '#ffda25' : white
                ctx.strokeText(label,0,0)
                ctx.fillText(label,0,0)
                ctx.restore()
            }
            const safe = document.getElementById('safe' + side)
            safe.textContent = dist.toFixed(1) + ' 米'
            safe.classList.toggle('danger',dist < 1.1)
        }

        for (const wave of this.waves) {
            ctx.save()
            ctx.translate(w * .12 + wave.x * unit,ground - 129 * size)
            const height = size * (.57 + .56 * wave.power)
            ctx.scale((wave.side ? -1 : 1)*height,height)
            ctx.shadowColor = wave.side ? '#00cafa' : '#fc6000'
            ctx.shadowBlur = 18
            for (let n = 0; n < 3; n++) {
                shape('M-40 -85Q39 0 -40 85',null,21,white)
                shape('M-40 -85Q39 0 -40 85',null,13,wave.side ? '#00c6ff' : '#ff8b0b')
                ctx.translate(-37,0)
                ctx.scale(.76,.76)
            }
            ctx.restore()
        }
        if (duel) {
            const x = w / 2 + Math.max(-1,Math.min(1,this.score / 14)) * unit
            const y = ground - 141 * size
            for (const [side,cat] of this.cats.entries()) {
                const from = side ? w - edge - (cat.x - this.cut + .8) * unit : edge + (cat.x - this.cut + .8) * unit
                ctx.save()
                ctx.translate(from,y)
                ctx.scale(x - from,size)
                ctx.fillStyle = side ? '#48d7ffbd' : '#ffa218d6'
                ctx.beginPath()
                ctx.moveTo(0,0)
                ctx.lineTo(1,-60)
                ctx.lineTo(1,60)
                ctx.closePath()
                ctx.fill()
                for (let i = 0; i < 4; i++) {
                    const at = (i * .25 + this.time * 2) % 1
                    oval(at,0,.04,30 * at,'#fffdd1e6')
                }
                ctx.restore()
            }
            ctx.save()
            ctx.translate(x,y)
            ctx.scale(size,size)
            ctx.rotate(this.time * 3)
            for (let n = 0; n < 14; n++) {
                ctx.rotate(Math.PI / 7)
                shape('M-24 -30L0 -128L24 -30Z',n % 2 ? '#ffc300' : '#fff7ab',0)
            }
            oval(0,0,64,64,'#ff841e',6)
            oval(0,0,44,44,'#fff9af')
            ctx.restore()
        }
        for (const fx of this.effects) {
            ctx.save()
            ctx.translate(w * .12 + fx.x * unit,ground)
            ctx.scale(size,size)
            if (fx.type === 'brick') {
                const t = .72 - fx.life
                ctx.translate((fx.x > 5 ? 1 : -1) * t * 90,t * t * 760)
                ctx.rotate(6 * t)
                shape('M-42 -18H42V18H-42Z','#b14b2c',4)
                shape('M-40 -17H39V-7H-40Z','#ff9865',0)
            } else {
                ctx.translate(0,-132)
                ctx.globalAlpha = fx.life / .32
                for (let j = 0; j < 10; j++) {
                    ctx.rotate(Math.PI / 5)
                    shape('M-20 -35L0 -150L20 -35Z','#ffe22c',6,white)
                }
            }
            ctx.restore()
        }
        const me = this.cats[0]
        const t = me.held
        const race = duel || hanging
        const meter = race ? (duel ? 50 + this.score * 3 : this.score * 10) : t * 50
        this.meter.classList.toggle('race',race)
        this.meter.style.setProperty('--value',Math.max(0,Math.min(100,meter)) + '%')
        this.meter.firstElementChild.style.left = 'var(--value)'
        this.controls.classList.toggle('rush',race)
        this.paw.lastElementChild.textContent = me.block > 0 ? '抓地中' : me.cool > 0 ? (me.cool - me.block).toFixed(1) + 's' : '抓地 ↓'
        this.paw.classList.toggle('rest',me.cool > 0)
        this.button.classList.toggle('boost',race || t >= 1.3 && t < 1.6)
        this.button.classList.toggle('rest',!race && (me.rest > 0 || me.block > 0))
        this.clock.textContent = this.played >= 45 ? '决' : Math.ceil(45 - this.played)
        this.headline.textContent = duel ? '巅峰对吴！' : hanging ? (this.phase === 'climb' ? '爬回来了！' : this.side ? '狸花挂墙！' : '抓紧！连点自救') :
            falling ? this.reason : this.played >= 45 ? '围墙坍塌！' : this.bannerTime > 0 ? this.banner : ''
        let cue = '按住蓄力 · 金色区松手'
        let label = '吴一把！'
        if (falling) {
            label = '本局结束'
            cue = '胜负已定'
        } else if (race) {
            cue = this.left.toFixed(1) + ' 秒 · ' + (duel ? (this.score === 0 ? '平手' : (this.score > 0 ? '领先 ' : '落后 ') + Math.abs(this.score)) : Math.min(this.score,10) + ' / 10')
            label = this.phase === 'climb' ? '自救成功' : hanging && this.side ? '对手自救' : '疯狂点击！'
        } else if (me.block > 0) {
            label = '抓地中'
            cue = '击退减少 65%'
        } else if (me.rest > 0) {
            label = '喘气 ' + me.rest.toFixed(1)
            cue = '留意脚下，别掉下去'
        } else if (t >= 0) {
            cue = t < .25 ? '试探吴' : t < .7 ? '普通吴' : t < 1.3 ? '蓄力吴 · 下滑可抓地' : t < 1.6 ? '完美吴！' : '超级吴 · 小心后坐力'
            label = t < 1.3 ? '老～～' : '松手！'
        }
        this.cue.textContent = cue
        this.button.textContent = label
    }
}

territory.wall = new Image()
territory.wall.src = 'assets/images/yard.png'
try {
    territory.best = Number(localStorage.getItem('wu-territory-best'))
} catch (error) {
    console.error('读取抢地盘连胜失败',error)
}

// 旋转后首次进入自动开局，进行中的比赛须玩家主动继续
territory.portrait.onchange = () => {
    if (mode !== 'territory' || territory.phase === 'result') {
        return
    }
    if (!territory.portrait.matches && territory.waitRotation && !document.hidden) {
        territory.waitRotation = false
        document.getElementById('confirm').hidden = false
        territory.resume()
    } else {
        territory.waitRotation = false
        territory.pause()
    }
}
territory.button.onpointerdown = event => {
    if (event.button === 0) {
        event.preventDefault()
        territory.button.setPointerCapture(event.pointerId)
        territory.press(event.pointerId,event.clientY,false)
    }
}
territory.button.onpointermove = event => {
    if (territory.input === event.pointerId && event.clientY - territory.y > Math.min(32,innerHeight * .058)) {
        syncTime()
        if (territory.cats[0].held >= 0) {
            territory.defend(0)
        }
    }
}
territory.button.onpointerup = event => territory.lift(event.pointerId,false)
territory.button.onpointercancel = event => territory.lift(event.pointerId,true)
territory.button.oncontextmenu = event => event.preventDefault()
territory.paw.onpointerdown = event => {
    if (event.button === 0) {
        event.preventDefault()
        territory.press(event.pointerId,0,true)
    }
}
