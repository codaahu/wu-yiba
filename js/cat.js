const canvas = document.getElementById('stage')
const ctx = canvas.getContext('2d')
const ink = '#201929'
const white = '#fffae6'

/**
 * 绘制身体、毛色和表情共用的贝塞尔轮廓
 * @author 何齐龙
 * @date 2026/12/30 10:12
 * @param path 轮廓路径
 * @param color 填充色，空值表示只描边
 * @param width 描边宽度，零表示只填色
 * @param stroke 描边颜色
 */
function shape(path, color, width = 5, stroke = ink) {
    const line = new Path2D(path)
    if (color) {
        ctx.fillStyle = color
        ctx.fill(line)
    }
    if (width) {
        ctx.lineWidth = width
        ctx.strokeStyle = stroke
        ctx.stroke(line)
    }
}

/**
 * 绘制眼睛、鼻尖、阴影和粒子共用的椭圆
 * @author 何齐龙
 * @date 2026/12/30 10:12
 * @param x 圆心横坐标
 * @param y 圆心纵坐标
 * @param w 横向半径
 * @param h 纵向半径
 * @param color 填充颜色
 * @param width 轮廓宽度
 */
function oval(x, y, w, h, color, width = 0) {
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
    if (width) {
        ctx.lineWidth = width
        ctx.strokeStyle = ink
        ctx.stroke()
    }
}

/**
 * 从脚掌向上绘制左右两只猫，按蓄力、受击和喘气状态驱动关节
 * @author 何齐龙
 * @date 2026/12/30 10:12
 * @param cat 猫的气势、蓄力时间及动作剩余时间
 * @param side 左侧橘猫为 0，右侧狸花为 1
 * @param time 动画时间，单位秒
 * @param menu 是否处于首页
 */
function paintCat(cat, side, time, menu) {
    const base = side ? '#81899c' : '#ffa129'
    const dark = side ? '#384154' : '#d75416'
    const shade = side ? '#545d73' : '#e4761d'
    const light = side ? '#aebac6' : '#ffcc54'
    const scarf = side ? '#1cbff0' : '#f5352a'
    const charge = Math.max(0, cat.held)
    const mad = cat.hp <= 40 || charge > .8
    const pant = cat.rest > 0
    const hit = Math.max(0, cat.hit) / .3
    const yell = Math.max(0, cat.shout) / .38
    const breathe = Math.sin(time * (pant ? 12 : 3.1) + side * 2)
    const dizzy = cat.stun > 0 || cat.hp <= 0
    const sleepy = !menu && (cat.guard || cat.celebrate)
    const sway = Math.sin(time * (mad ? 12 : 3) + side * 4) * 12
    const lift = Math.min(1, charge / 1.5)
    ctx.save()
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    if (!cat.airborne) {
        oval(214, 285, 169, 13, '#56212055')
        oval(217, 283, 143, 8, '#4a23277c')
    }
    ctx.translate(20 * yell - 24 * hit - (cat.hp <= 0 ? 42 : 0), 0)

    // 卷尾和环形尾纹
    ctx.save()
    ctx.translate(100, 215)
    ctx.rotate(sway / 130 - (dizzy ? .6 : 0))
    shape('M16 28 C-41 31 -47 -7 -52 -55 C-55 -94 -93 -102 -90 -142 C-87 -172 -55 -169 -53 -144 C-50 -117 -14 -113 -12 -59 Q-10 -9 26 -16Z',base,6)
    shape('M-86 -130 Q-68 -137 -53 -143 C-57 -172 -93 -163 -86 -130',white,0)
    shape('M-75 -106 Q-70 -118 -43 -122 L-34 -111 Q-57 -107 -65 -94ZM-55 -76 Q-41 -88 -22 -87 L-18 -73 Q-34 -73 -51 -61ZM-47 -38 Q-30 -49 -13 -45 L-10 -32 Q-25 -36 -44 -24Z',dark,0)
    shape('M-83 -145Q-81 -154 -73 -154',null,4,'white')
    ctx.restore()

    // 后腿、背部和白袜
    ctx.save()
    ctx.translate(0, 280)
    ctx.scale(1, 1 + breathe * .015 + lift * .08)
    ctx.translate(0, -280)
    shape('M162 249Q135 283 208 279L262 279Q276 276 266 252L255 192L326 174L336 250Q356 254 354 270Q353 283 328 281L292 281Q273 280 267 255Z',shade,6)
    shape('M303 275Q306 244 334 250Q355 250 354 270Q352 284 322 280Z',white,4)
    shape('M67 249C32 213 54 121 119 102L111 94L144 98L143 84L178 99Q228 91 302 168L293 250Q326 254 319 275Q315 290 268 286Q244 287 237 267L225 243Q152 276 67 249Z',base,6)
    shape('M56 198Q53 143 109 111L94 132Q126 104 186 111Q104 114 56 198',light,0)
    shape('M108 110Q108 142 133 152Q127 122 132 103ZM145 103Q141 130 162 136L167 102ZM67 157Q87 158 104 173Q76 171 61 179Z',dark,0)
    shape('M126 242Q174 226 189 185L200 211L211 184L248 199L272 266Q247 271 225 237L187 254Z',shade,0)
    shape('M211 181Q225 226 252 245L253 231L268 250Q290 238 294 202Z',white,0)
    const stride = cat.walking ? Math.sin(cat.stride) : 0
    ctx.save()
    ctx.translate(-stride * 12,Math.min(0,stride * 14))
    shape('M173 254Q199 258 192 276Q188 289 133 285L87 283Q58 280 60 250C59 200 105 178 145 194Q177 207 166 232',base,5)
    shape('M64 257 Q74 279 142 263L168 281L92 280Q66 280 64 257',shade,0)
    shape('M67 223Q89 215 109 231L75 206ZM83 201Q106 210 130 213L103 193Z',dark,0)
    shape('M134 281Q137 266 147 261L141 257L156 255Q190 251 194 270Q196 285 172 285Z',white,4)
    shape('M173 283Q172 272 179 270M158 283Q156 276 161 272M166 232L159 251L174 254',null,3)
    ctx.restore()
    ctx.save()
    ctx.translate(stride * 12,Math.min(0,-stride * 14))
    shape('M244 267L256 252L260 256Q273 245 295 251Q322 251 320 274Q316 289 271 286Q248 286 244 267Z',white,4)
    shape('M301 284Q300 274 305 271M285 285Q284 276 289 272',null,3)
    if (cat.block > 0) {
        shape('M282 280L290 298L293 281M301 279L309 298L312 278',white,3)
    }
    ctx.restore()
    shape('M340 279Q339 270 344 268M224 241L217 222',null,3)
    ctx.restore()

    // 飘带、项圈与铃铛
    ctx.save()
    ctx.translate(186, 165)
    ctx.rotate(sway / 115)
    shape('M20 3Q-26 -53 -94 -32L-73 -17L-94 -3Q-42 -18 10 18Z',scarf,5)
    shape('M-74 -29Q-44 -31 -23 -20',null,3,'#fff5bf')
    ctx.restore()
    shape('M166 155Q207 205 309 174L301 206Q244 234 181 188Z',scarf,5)
    oval(272,211,15,15,'#ffcc22',4)
    shape('M264 215L280 211M273 214L275 223',null,3)
    oval(267,206,4,3,white)

    // 头部以颈部为轴，蓄力后仰、放声前探
    ctx.translate(255 - lift * 10 + yell * 9, 119 + breathe * 3 - lift * 8 + hit * 9 + (sleepy ? 9 : 0))
    ctx.rotate(-lift * .18 + hit * .18 + (sleepy ? .25 : 0) - yell * .07)
    if (mad) {
        ctx.translate(Math.sin(time * 82) * 1.8, Math.sin(time * 75) * 1.2)
    }
    // 耳朵压低时分别向两侧转动
    for (const ear of [-1,1]) {
        ctx.save()
        ctx.translate(ear * 57,-41)
        ctx.scale(ear,1)
        ctx.rotate(lift * .73 + (mad ? .18 : 0) + .035 * Math.sin(time * 6 + ear))
        shape('M-42 -6Q-10 -50 23 -62Q37 -67 36 21Z',base,6)
        shape('M-16 -15Q-6 -33 20 -46Q25 -30 23 2Z','#ff928d',3)
        shape('M-8 -14L0 -29L6 -22L14 -32L17 -13',white,0)
        ctx.restore()
    }
    shape('M-101 -3C-101 -87 58 -93 89 -32Q101 -19 100 -1L109 -5L104 17L117 19L105 37Q88 75 10 78Q-56 81 -91 52L-110 47L-103 35L-121 33L-109 16L-120 8Z',base,6)
    shape('M-97 -10Q-83 -62 -11 -63L-20 -56Q-63 -49 -97 -10',light,0)
    shape('M-107 35Q-57 68 23 62L100 40Q84 72 11 75Q-45 80 -92 48L-105 45Z',shade,0)
    shape('M-28 -61Q-22 -39 -7 -31L-7 -63ZM2 -64Q6 -37 18 -26L27 -62ZM38 -59L41 -34L57 -52ZM-98 -3L-61 12L-111 11ZM-100 23L-58 27L-89 36ZM96 0L83 12L100 10Z',dark,0)
    shape('M-81 45Q-42 44 -20 23Q-2 4 28 14Q47 0 79 19Q93 26 105 21Q98 63 27 73Q-37 80 -81 45',white,0)
    const blink = (time + side * 1.73) % 4.7 < .105
    if (sleepy || blink || hit > .42) {
        shape('M-51 -5Q-30 14 -2 0M48 0Q65 12 79 -5',null,6)
    } else if (dizzy) {
        shape('M-43 -13L-14 10M-40 11L-14 -12M50 -13L74 8M51 8L74 -13',null,6)
    } else {
        shape('M-58 -25L5 -3C-7 26 -51 23 -58 -25ZM42 -3L82 -25C83 14 56 23 42 -3Z','#fffdf0',5)
        oval(-15,1,8,11,ink)
        oval(67,-3,6,12,ink)
        oval(-13,-3,2.4,2.4,'white')
        oval(68,-7,2,2,'white')
        shape('M-65 -29Q-42 -23 5 -3M43 -3L84 -28',null,7)
    }
    oval(-48,27,14,6,'#ff807677')
    oval(86,24,8,4,'#ff807677')
    shape('M-54 23L-56 29M-46 23L-48 29M-38 23L-40 29M-58 29L-128 19M-62 40L-124 50M87 30L133 17M86 38L128 47',null,2.8)
    const mouth = Math.max(lift * 31 + (charge > 0 ? 14 : 0), yell * 60, pant ? 6 + breathe * 3 : 0)
    if (mouth > 3 && !dizzy) {
        ctx.save()
        ctx.translate(29,30)
        ctx.scale(.62 + mouth / 140,mouth / 48)
        shape('M-31 0Q-18 5 0 -5Q15 6 29 0Q23 49 0 47Q-23 50 -31 0Z','#671431',5)
        shape('M-18 32Q-2 19 16 33Q1 56 -18 32','#ff798a',0)
        shape('M-27 2L-13 3L-21 17ZM12 3L26 2L21 17Z','white',2)
        ctx.restore()
    }
    shape('M18 14Q28 9 39 14L30 22Q25 22 18 14Z','#ee8175',3)
    shape('M29 21L29 26Q14 38 -3 29M29 26Q40 38 57 28',null,4)
    if (side && !dizzy) {
        shape('M-74 -44Q-62 -27 -74 -25M-70 -46Q-60 -32 -46 -41M-49 -36Q-61 -31 -52 -18M-57 -16Q-63 -30 -76 -20',null,3.5,'#fc4735')
    }
    if (sleepy) {
        // 舔爪子时抬起近侧前掌
        ctx.save()
        ctx.translate(16,58 + Math.sin(time * 11) * 5)
        shape('M-26 66Q-22 22 -28 10C-38 -21 22 -34 29 -3Q34 12 19 27L13 61',white,5)
        shape('M-15 -16L-10 -7M1 -18L4 -9',null,3)
        shape('M2 -26Q2 -4 14 -7Q21 -8 20 -26','#ff8793',3)
        ctx.restore()
    }
    if (pant || dizzy) {
        shape('M-97 -39Q-126 -4 -102 0Q-86 0 -97 -39','#55d7ff',3)
    }
    ctx.restore()
    ctx.restore()
}

/**
 * 按屏幕宽度安排站位并绘制双方共用的喊话和伤害反馈
 * @author 何齐龙
 * @date 2026/12/30 10:12
 * @param time 已运行秒数
 * @param cats 按玩家、对手排序的角色
 * @param menu 是否展示首页
 */
function renderStage(time, cats, menu) {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    const ratio = Math.min(devicePixelRatio, 2)
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        canvas.width = Math.round(w * ratio)
        canvas.height = Math.round(h * ratio)
    }
    ctx.setTransform(ratio,0,0,ratio,0,0)
    ctx.clearRect(0,0,w,h)
    // 对吴时镜头向两猫靠近，保留墙沿上的落脚位置
    const duel = mode === 'clash'
    const zoom = duel ? 1 + Math.min(.1,(3 - clash.left) * .6,clash.left * .65) : 1
    const scale = Math.min(w / (w < h ? 838 : 925),h / 795) * zoom
    const offset = Math.min(w * .259,h * .423) / zoom
    if (duel) {
        ctx.save()
        ctx.translate(w * .5,h * .54)
        ctx.scale(w,h)
        const shade = ctx.createRadialGradient(0,0,.06,0,0,.6)
        shade.addColorStop(0,'#fff7936e')
        shade.addColorStop(1,'#240d4aa3')
        ctx.fillStyle = shade
        ctx.fillRect(-.5,-.54,1,1)
        for (let ray = 0; ray < 58; ray++) {
            ctx.rotate(Math.PI / 29)
            const start = .29 + .12 * Math.sin(ray * 39 + time * 15)
            shape('M.8 -.018L' + start + ' 0L.8 .018Z',ray % 3 ? '#fffada70' : '#ffcf4155',0)
        }
        ctx.restore()
        ctx.save()
        ctx.translate(w / 2,h * .5)
        ctx.scale(scale,scale)
        shape('M21 -79L-25 4L-4 1L-18 64L29 -19L6 -14Z','#ffca10',5,white)
        ctx.restore()
    }
    for (const [side, cat] of cats.entries()) {
        const sign = side ? -1 : 1
        const x = w / 2 - sign * offset
        const ground = h * .721
        ctx.save()
        const walk = cat.walk || 0
        ctx.translate(x - sign * walk * (w * .33 + 180 * scale),ground - Math.abs(Math.sin(walk * 17)) * 10 * scale)
        ctx.scale((walk > 0 ? -sign : sign) * scale,scale)
        ctx.translate(-196,-285)
        if (cat.shout > 0 && (cat.word === '完美怒吼！' || cat.word === '吴！！！')) {
            ctx.save()
            ctx.translate(245,136)
            ctx.globalAlpha = Math.min(1,cat.shout * 4)
            for (let i = 0; i < 15; i++) {
                ctx.rotate(Math.PI * 2 / 15)
                const edge = (i % 2 ? 175 : 147) + (.38 - cat.shout) * 140
                shape('M75 -14L' + edge + ' 0L75 14Z','#ffcc15',3,white)
            }
            ctx.restore()
        }
        paintCat(cat,side,time,menu)
        ctx.restore()
        if (menu) {
            continue
        }
        const text = cat.held >= .8 && cat.held < 1.5 ? (side ? '！抢吴' : '老～～') : cat.held >= 1.5 && cat.held < 1.8 ? '完美！' : cat.held >= 1.8 ? '快松手！' : cat.held > .08 ? '老～～' : cat.say > 0 ? cat.word : cat.guard ? '装聋…' : ''
        ctx.save()
        ctx.translate(x,ground - (duel ? 285 : 305) * scale)
        ctx.rotate(-sign * .08)
        ctx.textAlign = 'center'
        ctx.lineJoin = 'round'
        ctx.font = '1000 ' + Math.max(19, 34 * scale) + 'px Microsoft YaHei, sans-serif'
        ctx.lineWidth = 6
        ctx.strokeStyle = ink
        ctx.fillStyle = cat.held >= .8 ? '#ffdf40' : white
        ctx.strokeText(text,0,0)
        ctx.fillText(text,0,0)
        if (cat.loss > 0) {
            const y = -30 - (1 - cat.loss) * 50
            ctx.fillStyle = '#ff633a'
            ctx.font = 'italic 1000 ' + Math.max(24, 46 * scale) + 'px Arial'
            ctx.strokeText('−' + cat.amount,0,y)
            ctx.fillText('−' + cat.amount,0,y)
        }
        if (cat.shout > 0) {
            ctx.translate(sign * 182 * scale,186 * scale)
            ctx.scale(sign * scale,scale)
            ctx.globalAlpha = Math.min(1,cat.shout * 5)
            for (let n = 0; n < 3; n++) {
                ctx.translate(21,0)
                shape('M0 -34Q28 0 0 34',null,8,white)
                shape('M0 -34Q28 0 0 34',null,4,'#ffab08')
            }
        }
        ctx.restore()
    }
}
